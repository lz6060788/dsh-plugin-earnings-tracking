import manifest from "../package.json" with { type: "json" };
import { createHash } from "node:crypto";
import { createResearchService } from "../src/application/service.js";
export const clone = structuredClone;
export const report = (period, profit, roe = 10) => ({
  id: `r-${period}-${profit}-${roe}`,
  period,
  publishedAt: period,
  updatedAt: period,
  observedAt: "2026-10-29T00:00:00Z",
  metrics: {
    profit,
    revenue: profit * 5,
    roe,
    bps: 20,
    profitGrowth: 10,
    revenueGrowth: 5,
  },
  url: "https://example.com/report",
});
export function fixture({ canAnalyze = false } = {}) {
  let n = 0;
  const records = new Map(),
    tasks = [];
  const repository = {
    get: (key) => (records.has(key) ? clone(records.get(key)) : null),
    list: () => [...records.values()].map((x) => clone(x)),
    save: async (c) => records.set(c.id, clone(c)),
  };
  const state = {
    reports: [
      report("2025-03-31", 20, 5),
      report("2025-06-30", 45, 10),
      report("2025-09-30", 70, 14),
      report("2025-12-31", 100, 18),
      report("2026-03-31", 25, 4.8),
    ],
    news: [],
    calls: 0,
  };
  const data = {
    financials: async () => {
      state.calls++;
      return { name: "测试银行", kind: "bank", reports: clone(state.reports) };
    },
    quote: async () => ({
      price: 20,
      peTtm: 10,
      asOf: "2026-10-29T10:00:00+08:00",
    }),
    candles: async () => ({
      source: "报价测试",
      url: "https://example.com/day",
      observedAt: "2026-10-29T10:00:00Z",
      adjustment: "不复权",
      volumeUnit: "手",
      bars: [
        {
          date: "2026-10-28",
          open: 18,
          close: 20,
          high: 21,
          low: 17,
          volume: 10,
        },
      ],
    }),
    history: async () => ({
      observations: Array.from({ length: 70 }, (_, i) => ({
        date: `2026-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`,
        pe: 10 + i / 100,
      })),
    }),
    announcements: async () => ({ items: [], truncated: false }),
    news: async () => ({ items: clone(state.news), truncated: false }),
  };
  const model = {
    available: () => canAnalyze,
    complete: async (_system, input) => {
      const c = JSON.parse(input);
      return {
        value: {
          summary: "根据已披露数据观察盈利趋势",
          positives: [
            { text: "盈利有待持续验证", evidenceIds: [c.reports[0].id] },
          ],
          risks: [],
          limitations: "样本用于测试",
        },
        route: { provider: "test", model: "deterministic" },
      };
    },
  };
  const scheduler = {
    available: () => true,
    ensureSession: async (c) => c.sessionId ?? "session-test",
    create: async (c, j) => {
      const t = {
        id: `task-${++n}`,
        sessionId: c.sessionId,
        time: j.time,
        scheduledAt: "2026-10-30T10:00:00Z",
      };
      tasks.push(t);
      return clone(t);
    },
    update: async (c, id, time) => {
      const t = tasks.find((t) => t.id === id);
      if (!t) throw new Error("missing");
      t.time = time;
      return clone(t);
    },
    remove: async (c, id) => {
      const i = tasks.findIndex((t) => t.id === id);
      if (i >= 0) tasks.splice(i, 1);
    },
    list: async () => clone(tasks),
  };
  const app = createResearchService({
    version: manifest.version,
    repository,
    data,
    model,
    scheduler,
    clock: () => "2026-10-29T08:00:00.000Z",
    id: () => `id-${++n}`,
    digest: (value) =>
      createHash("sha256").update(JSON.stringify(value)).digest("hex"),
  });
  return { app, repository, state, data, model, scheduler, tasks, records };
}
export async function approve(app, p) {
  return app.decide(
    {
      id: "600036.SH",
      proposalId: p.id,
      digest: p.digest,
      expectedRevision: p.baseRevision,
      decision: "apply",
    },
    { origin: "owner-ui" },
  );
}
