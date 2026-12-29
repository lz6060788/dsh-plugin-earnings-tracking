import { z } from "zod";
import { numericModels, skillModels } from "./valuation-methods.js";
export const text = (max) => z.string().trim().min(1).max(max);
const evidence = z.array(text(200)).min(1).max(20);
export const PointSchema = z
  .object({ text: text(180), evidenceIds: evidence })
  .strict();
export const ReviewSchema = z
  .object({
    thesisId: text(200),
    period: text(10),
    state: z.enum(["支持", "反证", "待观察", "证据不足"]),
    comment: text(220),
    evidenceIds: evidence,
  })
  .strict();
export const EventAssessmentSchema = z
  .object({
    eventId: text(200),
    sentiment: z.enum(["利好", "利空", "中性"]),
    comment: text(160),
    evidenceIds: evidence,
  })
  .strict();
export const AnalysisSchema = z
  .object({
    summary: text(240),
    positives: z.array(PointSchema).max(5),
    risks: z.array(PointSchema).max(5),
    limitations: z.string().max(500).default(""),
    reviews: z.array(ReviewSchema).max(24).default([]),
    events: z.array(EventAssessmentSchema).max(12).default([]),
  })
  .strict();
export const SkillDefinitionSchema = z
  .object({
    name: text(80),
    industry: text(80),
    version: text(40),
    model: z.enum(skillModels),
    instructions: text(16000),
    framework: z.record(z.string(), z.unknown()).nullable().default(null),
  })
  .strict();
export const SubjectiveThesisSchema = z
  .object({
    id: text(200).optional(),
    text: text(240),
    watchFor: z.string().max(400).default(""),
  })
  .strict();
export const FrameworkSchema = z
  .object({
    model: z.enum(numericModels),
    input: z
      .object({
        perShare: z.number().positive(),
        asOf: z.iso.date(),
        source: text(500),
        bridgePerShare: z.number().finite().optional(),
      })
      .strict()
      .optional(),
    basis: z.string().optional(),
    horizonMonths: z.number().int().min(1).max(60),
    assumptions: text(4000),
    scenarios: z
      .array(
        z
          .object({
            name: z.enum(["悲观", "合理", "乐观"]),
            low: z.number().positive().max(1000),
            mid: z.number().positive().max(1000),
            high: z.number().positive().max(1000),
          })
          .strict(),
      )
      .length(3),
  })
  .strict();
export const ChangeCommandSchema = z
  .object({
    framework: FrameworkSchema.optional(),
    theses: z.array(SubjectiveThesisSchema).max(12).optional(),
    skill: z
      .discriminatedUnion("action", [
        z
          .object({
            action: z.literal("import"),
            definition: SkillDefinitionSchema,
          })
          .strict(),
        z
          .object({ action: z.enum(["activate", "disable"]), id: text(200) })
          .strict(),
      ])
      .optional(),
  })
  .strict();
export const DiscussionSchema = z
  .object({
    answer: text(2400),
    change: AnalysisSchema.nullable().optional(),
    framework: z.record(z.string(), z.unknown()).nullable().optional(),
    skill: SkillDefinitionSchema.nullable().optional(),
    theses: z.array(SubjectiveThesisSchema).max(12).nullable().optional(),
    disableSkill: z.boolean().optional(),
  })
  .strict();
const row = z.object({ id: text(250) }).passthrough();
const datedRow = z
  .object({
    id: text(250),
    period: text(10),
    metrics: z.record(z.string(), z.number().finite().nullable()),
  })
  .passthrough();
const point = z
  .object({ text: text(1200), evidenceIds: z.array(z.string()) })
  .passthrough();
const research = z
  .object({
    summary: text(5000),
    positives: z.array(point),
    risks: z.array(point),
    origin: text(80),
    reviews: z.array(ReviewSchema).optional(),
    events: z.array(EventAssessmentSchema).optional(),
  })
  .passthrough();
export const CompanySchema = z
  .object({
    schemaVersion: z.literal(2),
    id: z.string().regex(/^\d{6}\.(SH|SZ|BJ)$/),
    code: z.string().regex(/^\d{6}$/),
    exchange: z.enum(["SH", "SZ", "BJ"]),
    symbol: text(8),
    name: text(120),
    kind: text(60),
    createdAt: text(50),
    updatedAt: text(50),
    revision: z.number().int().nonnegative(),
    evidenceRevision: z.number().int().nonnegative().optional(),
    researchUpdatedAt: z.string().nullable(),
    reports: z.array(datedRow),
    documents: z.array(row),
    events: z.array(row),
    quote: z.record(z.string(), z.unknown()).nullable(),
    candles: z
      .object({
        source: text(100),
        url: z.string().url(),
        observedAt: text(50),
        adjustment: z.literal("不复权"),
        volumeUnit: z.literal("手"),
        bars: z
          .array(
            z
              .object({
                date: z.iso.date(),
                open: z.number().positive(),
                close: z.number().positive(),
                high: z.number().positive(),
                low: z.number().positive(),
                volume: z.number().nonnegative(),
              })
              .strict(),
          )
          .min(1)
          .max(800),
      })
      .nullable()
      .default(null),
    peHistory: z.record(z.string(), z.unknown()).nullable(),
    research: research.nullable(),
    framework: z.record(z.string(), z.unknown()).nullable(),
    theses: z.array(row),
    validations: z.array(
      z
        .object({ thesisId: text(250), period: text(10), state: text(40) })
        .passthrough(),
    ),
    revisions: z.array(row),
    proposals: z.array(row),
    discussions: z.array(row),
    analyses: z.array(row),
    jobs: z.array(row),
    runs: z.array(row),
    health: z.record(z.string(), z.unknown()),
    coverage: z.record(z.string(), z.unknown()),
    sessionId: z.string().nullable(),
    lastCheckedAt: z.string().optional(),
    skills: z
      .array(
        z
          .object({
            id: text(200),
            definition: SkillDefinitionSchema,
            status: z.enum(["active", "disabled"]),
            createdAt: text(50),
          })
          .passthrough(),
      )
      .default([]),
    activeSkillId: z.string().nullable().default(null),
    migration: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export function migrateCompany(value) {
  const c = structuredClone(value);
  if (c.schemaVersion === 1) {
    c.migration = {
      from: 1,
      at: new Date().toISOString(),
      theses: structuredClone(c.theses ?? []),
      validations: structuredClone(c.validations ?? []),
    };
    c.schemaVersion = 2;
    c.skills = [];
    c.activeSkillId = null;
    if (c.framework) {
      const skillId = `legacy-framework-v${c.revision}`;
      c.skills.push({
        id: skillId,
        status: "active",
        createdAt: c.researchUpdatedAt ?? c.createdAt,
        definition: {
          name: "已确认的原估值框架",
          industry: c.kind === "bank" ? "银行" : "公司定制",
          version: "1.0.0",
          model: c.framework.model,
          instructions: c.framework.assumptions,
          framework: structuredClone(c.framework),
        },
      });
      c.activeSkillId = skillId;
    }
    c.theses = (c.theses ?? []).map((t) => ({
      id: t.id,
      text: t.text.replace(/（[^）]*）/g, ""),
      watchFor: "结合下一期财报与反向证据综合判断，不使用机械阈值。",
      mode: "subjective",
      baselinePeriod: t.baselinePeriod,
      evidenceIds: t.evidenceIds ?? [],
    }));
    c.validations = (c.validations ?? []).map((v) => ({
      ...v,
      state: "待观察",
      note: "由旧量化规则迁移，待重新综合评价。",
    }));
  }
  const parsed = CompanySchema.parse(c);
  for (const key of [
    "reports",
    "documents",
    "events",
    "theses",
    "skills",
    "proposals",
    "runs",
    "revisions",
    "discussions",
    "analyses",
    "jobs",
  ]) {
    const ids = parsed[key].map((r) => r.id);
    if (new Set(ids).size !== ids.length)
      throw new Error(`${key} 主键重复，未写入`);
  }
  if (
    parsed.activeSkillId &&
    !parsed.skills.some(
      (s) => s.id === parsed.activeSkillId && s.status === "active",
    )
  )
    throw new Error("估值 Skill 外键失效");
  return parsed;
}
export function exportRows(c) {
  const tables = {
    companies: [
      {
        id: c.id,
        code: c.code,
        name: c.name,
        kind: c.kind,
        revision: c.revision,
        activeSkillId: c.activeSkillId,
      },
    ],
    research: c.research
      ? [
          {
            id: `${c.id}-research-${c.revision}`,
            companyId: c.id,
            ...c.research,
          },
        ]
      : [],
  };
  tables.candles = (c.candles?.bars ?? []).map((bar) => ({
    ...bar,
    id: c.id + "-" + bar.date,
    companyId: c.id,
    adjustment: c.candles.adjustment,
    volumeUnit: c.candles.volumeUnit,
  }));
  for (const key of [
    "reports",
    "documents",
    "events",
    "theses",
    "validations",
    "skills",
    "proposals",
    "revisions",
    "discussions",
    "analyses",
    "jobs",
    "runs",
  ])
    tables[key] = c[key].map((row, i) => ({
      companyId: c.id,
      id: row.id ?? `${key}-${c.id}-${i}`,
      ...row,
    }));
  return {
    format: "earnings-relational-export",
    version: 2,
    tables,
    aggregate: c,
  };
}
