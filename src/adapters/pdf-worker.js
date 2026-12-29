import { parentPort, workerData } from "node:worker_threads";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const root = dirname(
  createRequire(import.meta.url).resolve("pdfjs-dist/package.json"),
);
let loading;
try {
  loading = getDocument({
    data: new Uint8Array(workerData),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
    cMapUrl: join(root, "cmaps") + "/",
    cMapPacked: true,
    standardFontDataUrl: join(root, "standard_fonts") + "/",
  });
  const document = await loading.promise;
  if (document.numPages > 500)
    throw new Error("PDF 超过 500 页限制，需拆分后处理");
  const pages = [];
  let characters = 0;
  for (let page = 1; page <= document.numPages; page++) {
    const source = await document.getPage(page),
      content = await source.getTextContent();
    const text = content.items
      .map((item) => item.str + (item.hasEOL ? "\n" : " "))
      .join("")
      .trim();
    characters += text.length;
    if (characters > 2_000_000) throw new Error("PDF 文本超过 200 万字限制");
    pages.push({ page, text });
    source.cleanup();
  }
  if (characters < 300) throw new Error("PDF 缺少可提取文本；首版不执行 OCR");
  const keywords =
    /净息差|不良贷款|资本充足|净资产收益率|风险因素|风险管理|经营活动.*现金|营业收入|归属于|管理层讨论|前景展望|主要财务|关键审计/g;
  const ranked = pages
    .map((p) => ({
      ...p,
      score: (p.text.match(keywords) ?? []).length + (p.page < 10 ? 3 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)
    .sort((a, b) => a.page - b.page);
  const format = (p) => `[PDF 第 ${p.page} 页]\n${p.text}`;
  parentPort.postMessage({
    ok: true,
    pageCount: document.numPages,
    extractedPages: pages.length,
    body: pages.map(format).join("\n\n"),
    excerpts: ranked.map(format).join("\n\n").slice(0, 24000),
  });
} catch (error) {
  parentPort.postMessage({ ok: false, error: String(error.message) });
} finally {
  await loading?.destroy();
}
