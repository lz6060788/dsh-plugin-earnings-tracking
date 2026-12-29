import contract from "./contract.cjs";
import { z } from "zod";
import { ChangeCommandSchema } from "../../core/contracts.js";
const idProperty = {
  type: "string",
  description: "A 股代码或 code.EX，例如 600036.SH",
};
export function toolView(value) {
  if (value?.company) return { ...value, company: toolView(value.company) };
  if (!value?.id || !Array.isArray(value.reports)) return value;
  return {
    id: value.id,
    name: value.name,
    kind: value.kind,
    schemaVersion: value.schemaVersion,
    revision: value.revision,
    evidenceRevision: value.evidenceRevision,
    activeSkillId: value.activeSkillId,
    activeSkill: value.activeSkill,
    framework: value.framework,
    research: value.research,
    theses: value.theses,
    validations: value.validations.slice(-12),
    quote: value.quote,
    fundamentals: value.fundamentals,
    valuation: value.valuation,
    percentiles: value.percentiles,
    pbPercentiles: value.pbPercentiles,
    candles: value.candles
      ? {
          source: value.candles.source,
          adjustment: value.candles.adjustment,
          observedAt: value.candles.observedAt,
          latest: value.candles.bars.at(-1),
        }
      : null,
    quoteStale: value.quoteStale,
    health: value.health,
    jobs: value.jobs,
    reports: value.latestReports?.slice(0, 9) ?? value.reports.slice(-9),
    documents: value.documents
      .slice(-3)
      .map(({ body, excerpts, ...metadata }) => ({
        ...metadata,
        excerpt: (excerpts ?? body ?? "").slice(0, 1500),
      })),
    events: [...value.events]
      .filter((e) => e.bodyStatus === "retrieved")
      .slice(-8)
      .map((e) => ({ ...e, body: e.body.slice(0, 1500) })),
    discussions: value.discussions.slice(-3),
    runs: value.runs.slice(-6),
    proposals: value.proposals.slice(-5).map(({ before, ...p }) => p),
    toolScope: {
      reports: "最近9个披露期",
      documents: "正文摘录，完整档案在看板导出",
      totalReports: value.reports.length,
      totalDocuments: value.documents.length,
      totalEvents: value.events.length,
    },
  };
}
const operations = [
  [
    "earnings_skill_templates",
    "skillTemplates",
    "读取可导入的行业估值 Skill 模板",
    {},
    [],
  ],
  [
    "earnings_skill_import",
    "importSkill",
    "导入 SKILL.md 并生成待确认提案；不直接启用",
    {
      id: idProperty,
      markdown: { type: "string" },
      expectedRevision: { type: "integer" },
    },
    ["id", "markdown", "expectedRevision"],
  ],
  [
    "earnings_skill_set",
    "setSkill",
    "提出启用或停用行业估值 Skill；须用户在看板确认",
    {
      id: idProperty,
      skillId: { type: "string" },
      enabled: { type: "boolean" },
      expectedRevision: { type: "integer" },
    },
    ["id", "skillId", "enabled", "expectedRevision"],
  ],
  ["earnings_list", "list", "列出持久化公司档案", {}, []],
  [
    "earnings_get",
    "get",
    "读取财报、利好风险、验证、估值和待确认提案",
    { id: idProperty },
    ["id"],
  ],
  [
    "earnings_add",
    "add",
    "按 A 股代码建档并获取公开数据",
    { code: idProperty },
    ["code"],
  ],
  [
    "earnings_refresh",
    "refresh",
    "更新公开数据并验证跨期命题",
    {
      id: idProperty,
      kind: { type: "string", enum: ["all", "reports", "news", "quote"] },
    },
    ["id"],
  ],
  [
    "earnings_analyze",
    "analyze",
    "解读已入档财报；对已有判断的修改保存为待确认提案",
    { id: idProperty },
    ["id"],
  ],
  [
    "earnings_discuss",
    "discuss",
    "基于公司档案讨论；修订必须由用户在看板确认",
    {
      id: idProperty,
      message: { type: "string", minLength: 1, maxLength: 6000 },
    },
    ["id", "message"],
  ],
  [
    "earnings_propose",
    "propose",
    "保存框架或观察命题的修改提案，不直接采用。引导用户在看板确认",
    {
      id: idProperty,
      expectedRevision: { type: "integer", minimum: 0 },
      reason: { type: "string" },
      change: {
        ...z.toJSONSchema(ChangeCommandSchema),
        description:
          "结构化修订。theses 为全量主观观察点，含已有 id、text、watchFor，不使用阈值；行业方法导入也可使用 earnings_skill_import。不得提供确认标志。",
      },
    },
    ["id", "expectedRevision", "change"],
  ],
  [
    "earnings_tracking",
    "configureJob",
    "开启、调整或关闭 DSH 每日追踪，时间为北京时间",
    {
      id: idProperty,
      kind: { type: "string", enum: ["all", "reports", "news", "quote"] },
      enabled: { type: "boolean" },
      time: { type: "string" },
      expectedGeneration: { type: "integer", minimum: 0 },
    },
    ["id", "kind", "enabled"],
  ],
];
export function registerTools(ctx, app) {
  for (const [name, method, description, properties, required] of operations)
    ctx.effect(() =>
      ctx.tools.register({
        name,
        description,
        parameters: {
          type: "object",
          properties,
          required,
          additionalProperties: false,
        },
        output: {
          schema: {},
          render: (_args, result) => [
            { type: "text", text: JSON.stringify(result) },
          ],
        },
        execute: async (args, call) =>
          JSON.parse(
            JSON.stringify(
              toolView(
                await app[method](contract.parseRequest(method, args), {
                  origin: "tool",
                  signal: call?.signal,
                }),
              ),
            ),
          ),
        isConcurrencySafe: () => ["list", "get"].includes(method),
        presentCall: () => ({
          card: "generic",
          title: description,
          kind: ["list", "get"].includes(method) ? "read" : "write",
        }),
      }),
    );
  ctx.effect(() =>
    ctx.tools.register({
      name: "earnings_status",
      description: "查询财报研究 MVP 能力",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: {
        schema: {},
        render: (_a, r) => [{ type: "text", text: JSON.stringify(r) }],
      },
      execute: () => app.status(),
      isConcurrencySafe: () => true,
      presentCall: () => ({
        card: "generic",
        title: "财报研究状态",
        kind: "read",
      }),
    }),
  );
}
