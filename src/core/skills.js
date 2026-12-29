import { industryLibrary } from "./industry-library.js";
import { SkillDefinitionSchema } from "./contracts.js";
import { validateFramework, defaultFramework } from "./finance.js";
export function validateSkill(input) {
  const d = SkillDefinitionSchema.parse(input);
  if (d.framework) {
    d.framework = validateFramework(d.framework);
    if (d.framework.model !== d.model)
      throw new Error("Skill 的估值模型与情景模型不一致");
  }
  return d;
}
export function parseSkill(markdown) {
  if (typeof markdown !== "string" || markdown.length > 24000)
    throw new Error("Skill 文件须为 24 KB 以内的 Markdown");
  const m = markdown
    .replace(/^\uFEFF/, "")
    .match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/);
  if (!m)
    throw new Error(
      "需要包含 name、industry、version、model 的 SKILL.md front matter",
    );
  const metadata = {};
  for (const line of m[1].split(/\r?\n/)) {
    const p = line.match(/^([a-z_]+):\s*(.+)$/);
    if (p) metadata[p[1]] = p[2].trim().replace(/^['"]|['"]$/g, "");
  }
  const block = m[2].match(/```valuation\s*([\s\S]*?)```/);
  let framework = null;
  if (block)
    try {
      framework = JSON.parse(block[1]);
    } catch {
      throw new Error("valuation 代码块必须是严格 JSON");
    }
  return validateSkill({
    name: metadata.name,
    industry: metadata.industry,
    version: metadata.version ?? "1.0.0",
    model: metadata.model,
    instructions: m[2].replace(/```valuation[\s\S]*?```/, "").trim(),
    framework,
  });
}
export function skillMarkdown(d) {
  return `---\nname: ${d.name}\nindustry: ${d.industry}\nversion: ${d.version}\nmodel: ${d.model}\n---\n${d.instructions}\n${d.framework ? "\n```valuation\n" + JSON.stringify(d.framework, null, 2) + "\n```\n" : ""}`;
}
export function templates() {
  return [
    {
      slug: "bank-pb",
      name: "银行 · 可持续 ROE 与 PB",
      industry: "银行",
      version: "1.0.0",
      model: "PB",
      instructions:
        "以可持续 ROE、股权成本、资本约束解释 PB；观察净息差、不良生成、拨备、信用成本与分红。年化 ROE 与累计 ROE 分开。新闻只有形成可核验证据并改变假设时才建议修订。下列倍数是待审阅的起点，不能当作行业合理倍数定论。\n方法参考：https://pages.stern.nyu.edu/~adamodar/New_Home_Page/papers.html",
      framework: defaultFramework("bank"),
    },
    {
      slug: "profitable-pe",
      name: "盈利企业 · 盈利质量与 PE",
      industry: "通用盈利企业",
      version: "1.0.0",
      model: "PE",
      instructions:
        "先判断盈利可持续性，综合收入增长、利润率、现金流与竞争格局。周期行业不要机械采用峰值利润，亏损企业停用 PE。倍数须逐公司论证，下列情景仅为待审阅起点。\n方法参考：https://pages.stern.nyu.edu/~adamodar/New_Home_Page/Inv2ed.htm",
      framework: defaultFramework("general"),
    },
    ...industryLibrary.map(
      ({ slug, name, industry, model, lead, inputs, review, source }) => ({
        slug,
        name,
        industry,
        model,
        version: "1.0.0",
        framework: null,
        instructions: [
          lead,
          "所需输入：" + inputs,
          "下次复核：" + review,
          "方法参考：" + source,
        ].join("\n"),
      }),
    ),
  ].map((d) => ({ ...d, markdown: skillMarkdown(d) }));
}
