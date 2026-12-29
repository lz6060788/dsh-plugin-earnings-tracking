import { executeTool } from "./execute-tool.mjs";
import { writeFile } from "node:fs/promises";
export const name = "earnings-mvp-probe";
export const inject = ["tools", "earnings"];
export async function apply(ctx) {
  const output = process.env.EARNINGS_PROBE_RESULT;
  if (!output) throw new Error("probe output required");
  const checks = [];
  try {
    const status = await executeTool(ctx, {
      name: "earnings_status",
      arguments: {},
      callId: "mvp-status",
      signal: new AbortController().signal,
    });
    if (status.isError || !status.value.researchAvailable)
      throw new Error("Status tool failed");
    checks.push("real tool pipeline");
    const caps = await ctx.earnings.capabilities({});
    checks.push("host service");
    await writeFile(
      output,
      JSON.stringify({ ok: true, checks, status: status.value, caps }, null, 2),
    );
  } catch (e) {
    await writeFile(
      output,
      JSON.stringify({ ok: false, checks, error: String(e.stack) }, null, 2),
    );
  }
}
