import { executeTool } from "./execute-tool.mjs";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
export const name = "earnings-live-acceptance";
export const inject = ["tools", "earnings", "schedule", "sessionController"];
export function apply(ctx) {
  const output = process.env.EARNINGS_LIVE_RESULT;
  if (!output) throw new Error("EARNINGS_LIVE_RESULT required");
  const abort = new AbortController(),
    checks = [];
  let cleanupJob = null;
  const save = (value) =>
    writeFile(
      output,
      JSON.stringify(
        { at: new Date().toISOString(), checks, ...value },
        null,
        2,
      ),
    );
  const run = (async () => {
    try {
      await save({ stage: "public-data" });
      let added = await executeTool(ctx, {
        name: "earnings_add",
        arguments: { code: "600036" },
        callId: "live-add",
        signal: abort.signal,
      });
      if (added.isError) throw new Error(JSON.stringify(added));
      if (added.value.existing)
        added = await executeTool(ctx, {
          name: "earnings_refresh",
          arguments: { id: "600036.SH", kind: "all" },
          callId: "live-refresh",
          signal: abort.signal,
        });
      if (added.isError) throw new Error(JSON.stringify(added));
      let c = added.value.company;
      assert.ok(c.reports.length > 8);
      assert.ok(
        c.documents.some(
          (d) => d.extractedPages === d.pageCount && d.pageCount > 100,
        ),
      );
      assert.ok(
        c.events.some((e) => e.kind === "news" && e.bodyStatus === "retrieved"),
      );
      assert.equal(added.value.run.status, "succeeded");
      checks.push(
        "installed tool → public reports/PDF/news/quote/history → durable aggregate",
      );
      const timeOf = (d) =>
        `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
      const near = new Date(Date.now() + 8 * 3600000 + 120000),
        later = new Date(near.getTime() + 60000);
      c = (
        await ctx.earnings.configureJob({
          id: c.id,
          kind: "quote",
          enabled: true,
          time: timeOf(later),
        })
      ).company;
      cleanupJob = c.id;
      const first = c.jobs.find((j) => j.kind === "quote");
      assert.ok(first.scheduleId);
      checks.push("dashboard service → native schedule.create");
      c = (
        await ctx.earnings.configureJob({
          id: c.id,
          kind: "quote",
          enabled: true,
          time: timeOf(near),
          expectedGeneration: first.generation,
        })
      ).company;
      const edited = c.jobs.find((j) => j.kind === "quote");
      assert.equal(edited.scheduleId, first.scheduleId);
      checks.push("native CAS schedule.update");
      await save({
        stage: "awaiting-native-delivery",
        scheduledAt: edited.scheduledAt,
        scheduleId: edited.scheduleId,
      });
      const deadline = Date.now() + 230000;
      while (Date.now() < deadline && !abort.signal.aborted) {
        await new Promise((r) => setTimeout(r, 2000));
        c = await ctx.earnings.get({ id: c.id });
        const receipt = c.runs.find(
          (r) => r.jobId === edited.id && r.status === "succeeded",
        );
        if (receipt) {
          checks.push(
            "native due time → persisted delivery → plugin data update",
          );
          const count = c.runs.filter((r) => r.jobId === edited.id).length;
          // A catalog change causes reconciliation again; the occurrence must stay unique.
          await ctx.schedule.catalog();
          await new Promise((r) => setTimeout(r, 2500));
          c = await ctx.earnings.get({ id: c.id });
          assert.equal(
            c.runs.filter((r) => r.jobId === edited.id).length,
            count,
          );
          checks.push("delivery occurrence applied once");
          c = (
            await ctx.earnings.configureJob({
              id: c.id,
              kind: "quote",
              enabled: false,
              expectedGeneration: edited.generation,
            })
          ).company;
          assert.equal(c.jobs.find((j) => j.kind === "quote").enabled, false);
          assert.ok(
            !(await ctx.schedule.catalog()).some(
              (t) => t.id === edited.scheduleId,
            ),
          );
          cleanupJob = null;
          checks.push(
            "disable removes native schedule and retains execution history",
          );
          await save({
            ok: true,
            stage: "complete",
            company: {
              id: c.id,
              reports: c.reports.length,
              documents: c.documents.map((d) => ({
                id: d.id,
                pages: d.pageCount,
              })),
              news: c.events.filter((e) => e.kind === "news").length,
            },
            receipt,
          });
          return;
        }
      }
      throw new Error("Native delivery did not complete before deadline");
    } catch (error) {
      await save({ ok: false, stage: "failed", error: String(error.stack) });
    } finally {
      if (cleanupJob)
        try {
          const c = await ctx.earnings.get({ id: cleanupJob }),
            j = c.jobs.find((j) => j.kind === "quote");
          await ctx.earnings.configureJob({
            id: c.id,
            kind: "quote",
            enabled: false,
            expectedGeneration: j.generation,
          });
        } catch {}
    }
  })();
  ctx.effect(() => async () => {
    abort.abort();
    await run;
  });
}
