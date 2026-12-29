import { writeFile } from "node:fs/promises";

// Mounted only by the isolated installed-runtime test; never distributed in the plugin.
export const name = "earnings-integration-probe";
export const inject = ["tools"];
export function apply(ctx) {
  const resultPath = process.env.EARNINGS_PROBE_RESULT;
  if (!resultPath)
    throw new Error("EARNINGS_PROBE_RESULT is required for the test probe");
  let stopped = false;
  let timer;
  ctx.effect(() => {
    const run = async () => {
      if (stopped) return;
      if (!ctx.tools.get("earnings_status")) {
        timer = setTimeout(run, 100);
        return;
      }
      try {
        const outcome = await ctx.tools.execute({
          name: "earnings_status",
          arguments: {},
          callId: "earnings-installed-probe",
          signal: new AbortController().signal,
        });
        await writeFile(
          resultPath,
          JSON.stringify({ ok: !outcome.isError, outcome }, null, 2),
        );
      } catch (error) {
        await writeFile(
          resultPath,
          JSON.stringify({ ok: false, error: String(error) }, null, 2),
        );
      }
    };
    timer = setTimeout(run, 100);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  });
}
