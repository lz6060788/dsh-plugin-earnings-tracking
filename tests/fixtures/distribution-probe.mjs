import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
export const name = "earnings-distribution-probe";
export const inject = ["earnings", "tools"];
function samplePdf() {
  const stream =
    "BT /F1 12 Tf 20 760 Td 18 TL " +
    Array.from(
      { length: 20 },
      (_, i) => `(Distribution package check line ${i + 1}) Tj T*`,
    ).join(" ") +
    " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n",
    offsets = [0];
  for (const [i, obj] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf));
}
export async function apply(ctx) {
  const checks = [];
  try {
    const caps = await ctx.earnings.capabilities({});
    assert.equal(caps.version, process.env.EARNINGS_VERSION);
    checks.push("installed host loads the expected plugin version");
    assert.deepEqual(await ctx.earnings.list({}), []);
    checks.push("fresh profile contains no company or personal data");
    const { results } = await ctx.tools.execute({
      calls: [
        "earnings_status",
        "earnings_list",
        "earnings_skill_templates",
      ].map((name) => ({
        id: "distribution-" + name,
        name,
        arguments: "{}",
      })),
      signal: new AbortController().signal,
    });
    assert.equal(results.length, 3);
    for (const { result } of results)
      assert.equal(result.isError, false, JSON.stringify(result.error));
    assert.equal(results[0].result.value.researchAvailable, true);
    assert.deepEqual(results[1].result.value, []);
    assert.equal(results[2].result.value.length, 14);
    checks.push("public tool pipeline");
    assert.equal((await ctx.earnings.skillTemplates({})).length, 14);
    checks.push("industry Skill templates");
    const base = process.env.EARNINGS_DISTRIBUTION_PACKAGE;
    const require = createRequire(join(base, "package.json"));
    assert.ok(
      require("@napi-rs/canvas").createCanvas(1, 1).toBuffer("image/png")
        .length,
    );
    checks.push("bundled Windows x64 native dependency");
    const { extractPdf } = await import(
      pathToFileURL(join(base, "src/adapters/pdf.js")).href
    );
    const pdf = await extractPdf(samplePdf());
    assert.ok(JSON.stringify(pdf).includes("Distribution package check"));
    checks.push("bundled PDF worker parses a real one-page PDF");
    await writeFile(
      process.env.EARNINGS_DISTRIBUTION_RESULT,
      JSON.stringify(
        { ok: true, checks, hostVersion: process.env.DSH_TEST_VERSION, caps },
        null,
        2,
      ),
    );
  } catch (e) {
    await writeFile(
      process.env.EARNINGS_DISTRIBUTION_RESULT,
      JSON.stringify({ ok: false, checks, error: String(e.stack) }, null, 2),
    );
  }
}
