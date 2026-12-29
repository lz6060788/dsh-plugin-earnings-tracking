import {
  manualBasis,
  numericModels,
  isEnterpriseMultiple,
} from "./valuation-methods.js";
export const finite = (value) =>
  typeof value === "number" && Number.isFinite(value);
export const round = (value, digits = 2) =>
  finite(value) ? Number(value.toFixed(digits)) : null;
export const clone = (value) => structuredClone(value);
export function securityId(input) {
  const value = String(input ?? "")
    .trim()
    .toUpperCase();
  const match = /^(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?$/.exec(value);
  if (!match) throw new Error("请输入六位 A 股证券代码，例如 600036");
  const code = match[2];
  if (match[1] && match[3] && match[1] !== match[3])
    throw new Error("证券交易所标识冲突");
  if (!/^(60|68|00|30|43|83|87|88|92)/.test(code))
    throw new Error("仅支持 A 股公司证券代码");
  const exchange =
    match[1] ??
    match[3] ??
    (/^6/.test(code) ? "SH" : /^[489]/.test(code) ? "BJ" : "SZ");
  if (!/^(SH|SZ|BJ)$/.test(exchange)) throw new Error("仅支持 A 股");
  return {
    id: `${code}.${exchange}`,
    code,
    exchange,
    symbol: `${exchange.toLowerCase()}${code}`,
  };
}
export function latestReports(reports, asOf = "9999-12-31") {
  const selected = new Map();
  for (const r of reports) {
    if (
      r.publishedAt.slice(0, 10) > asOf ||
      (r.updatedAt ?? r.publishedAt).slice(0, 10) > asOf
    )
      continue;
    const old = selected.get(r.period);
    if (!old || r.observedAt > old.observedAt) selected.set(r.period, r);
  }
  return [...selected.values()].sort((a, b) =>
    b.period.localeCompare(a.period),
  );
}
export function ttm(reports, field, period) {
  if (!["revenue", "profit", "operatingCashFlow"].includes(field)) return null;
  const rows = latestReports(reports);
  const now = period ? rows.find((r) => r.period === period) : rows[0];
  if (!now || !finite(now.metrics[field])) return null;
  if (now.period.endsWith("12-31")) return now.metrics[field];
  const year = Number(now.period.slice(0, 4));
  const annual = rows.find((r) => r.period === `${year - 1}-12-31`);
  const prior = rows.find(
    (r) => r.period === `${year - 1}${now.period.slice(4)}`,
  );
  if (
    !annual ||
    !prior ||
    !finite(annual.metrics[field]) ||
    !finite(prior.metrics[field])
  )
    return null;
  // Flow totals only: ratios and stock balances must never be differenced.
  if (!["revenue", "profit", "operatingCashFlow"].includes(field)) return null;
  return now.metrics[field] + annual.metrics[field] - prior.metrics[field];
}
export function singleQuarter(reports, period, field) {
  if (!["revenue", "profit", "operatingCashFlow"].includes(field)) return null;
  const rows = latestReports(reports);
  const row = rows.find((r) => r.period === period);
  if (!row || !finite(row.metrics[field])) return null;
  if (period.endsWith("03-31")) return row.metrics[field];
  const priorEnd = { "06-30": "03-31", "09-30": "06-30", "12-31": "09-30" }[
    period.slice(5)
  ];
  const prior = rows.find(
    (r) => r.period === `${period.slice(0, 4)}-${priorEnd}`,
  );
  return prior && finite(prior.metrics[field])
    ? row.metrics[field] - prior.metrics[field]
    : null;
}
export function fundamentals(company) {
  const rows = latestReports(company.reports ?? []);
  const latest = rows[0];
  const profitTtm = ttm(rows, "profit");
  const price = company.quote?.price;
  // Ordinary shareholders' EPS differs from group profit for banks with preference/perpetual equity.
  // Use source-labelled TTM PE, not profit / inferred weighted shares.
  const pe =
    finite(company.quote?.peTtm) && company.quote.peTtm > 0 && profitTtm > 0
      ? company.quote.peTtm
      : null;
  const bps = latest?.metrics.bps;
  return {
    latest: latest ?? null,
    profitTtm,
    revenueTtm: ttm(rows, "revenue"),
    pe,
    peMethod: "腾讯行情 PE(TTM)，来源口径；亏损不适用",
    pb: price > 0 && bps > 0 ? price / bps : null,
    epsTtm: price > 0 && pe > 0 ? price / pe : null,
    bps: finite(bps) ? bps : null,
  };
}
export function defaultFramework(kind) {
  return kind === "bank"
    ? {
        model: "PB",
        basis: "最新归母每股净资产",
        horizonMonths: 12,
        assumptions:
          "银行 PB 情景为研究起点，需结合可持续 ROE、净息差、资产质量与资本约束调整；不是目标价承诺。",
        scenarios: [
          { name: "悲观", low: 0.55, mid: 0.7, high: 0.85 },
          { name: "合理", low: 0.85, mid: 1.0, high: 1.15 },
          { name: "乐观", low: 1.15, mid: 1.35, high: 1.55 },
        ],
      }
    : {
        model: "PE",
        basis: "行情价格 / 来源 TTM PE 推导每股盈利",
        horizonMonths: 12,
        assumptions:
          "通用盈利企业 PE 情景为研究起点，需按行业、增长、现金流和周期位置调整；亏损或周期异常时停用。",
        scenarios: [
          { name: "悲观", low: 8, mid: 10, high: 12 },
          { name: "合理", low: 12, mid: 16, high: 20 },
          { name: "乐观", low: 20, mid: 25, high: 30 },
        ],
      };
}
export function validateFramework(input) {
  if (!input || !numericModels.includes(input.model))
    throw new Error("该方法支持研究说明；自动区间需要可计算的估值模型");
  const manual = manualBasis[input.model];
  const data = input.input;
  if (
    manual &&
    (!data ||
      !finite(data.perShare) ||
      data.perShare <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.asOf) ||
      !Number.isFinite(Date.parse(data.asOf)) ||
      new Date(data.asOf).toISOString().slice(0, 10) !== data.asOf ||
      typeof data.source !== "string" ||
      !data.source.trim() ||
      data.source.length > 500 ||
      (isEnterpriseMultiple(input.model)
        ? !finite(data.bridgePerShare)
        : data.bridgePerShare !== undefined))
  )
    throw new Error(
      "请提供正数每股基准、日期及来源。企业价值倍数还需每股净索偿扣减额（净现金可为负）。",
    );
  if (!manual && data !== undefined)
    throw new Error("PE/PB 使用档案数据，不接受人工每股基准");
  if (
    !Number.isInteger(input.horizonMonths) ||
    input.horizonMonths < 1 ||
    input.horizonMonths > 60
  )
    throw new Error("估值期限需为 1–60 个月");
  if (!Array.isArray(input.scenarios) || input.scenarios.length !== 3)
    throw new Error("需要悲观、合理、乐观三个情景");
  const names = ["悲观", "合理", "乐观"];
  for (const [i, s] of input.scenarios.entries()) {
    if (
      s.name !== names[i] ||
      ![s.low, s.mid, s.high].every((n) => finite(n) && n > 0 && n <= 1000) ||
      s.low > s.mid ||
      s.mid > s.high
    )
      throw new Error("情景倍数须为正数，且下界 ≤ 参考值 ≤ 上界");
    if (i > 0 && s.mid < input.scenarios[i - 1].mid)
      throw new Error("情景参考倍数应由悲观到乐观递增");
  }
  if (
    typeof input.assumptions !== "string" ||
    input.assumptions.trim().length < 5 ||
    input.assumptions.length > 4000
  )
    throw new Error("请说明估值假设（5–4000 字）");
  return {
    model: input.model,
    ...(manual
      ? {
          input: {
            perShare: data.perShare,
            asOf: data.asOf,
            source: data.source.trim(),
            ...(isEnterpriseMultiple(input.model) && {
              bridgePerShare: data.bridgePerShare,
            }),
          },
        }
      : {}),
    basis:
      manual ??
      (input.model === "PB"
        ? "最新归母每股净资产"
        : "行情价格 / 来源 TTM PE 推导每股盈利"),
    horizonMonths: input.horizonMonths,
    assumptions: input.assumptions.trim(),
    scenarios: input.scenarios.map((s) => ({
      name: s.name,
      low: s.low,
      mid: s.mid,
      high: s.high,
    })),
  };
}
export function valuation(company, framework = company.framework) {
  if (!framework)
    return {
      available: false,
      reason: company.activeSkillId
        ? "当前方法尚无已确认的数值情景"
        : "估值框架待用户确认",
      ranges: [],
    };
  validateFramework(framework);
  const f = fundamentals(company);
  const base =
    framework.input?.perShare ?? (framework.model === "PB" ? f.bps : f.epsTtm);
  const bridge = framework.input?.bridgePerShare ?? 0;
  const priceFor = (multiple) => round(Math.max(0, multiple * base - bridge));
  if (!(base > 0))
    return {
      available: false,
      reason:
        framework.model === "PB"
          ? "每股净资产缺失或非正"
          : "TTM 盈利缺失或亏损，PE 不适用",
      ranges: [],
    };
  const ranges = framework.scenarios.map((s) => ({
    ...s,
    low: priceFor(s.low),
    mid: priceFor(s.mid),
    high: priceFor(s.high),
  }));
  const price = company.quote?.price;
  const normal = ranges[1];
  return {
    available: true,
    model: framework.model,
    base: round(base, 4),
    input: framework.input ?? null,
    basis: framework.basis,
    currency: "CNY",
    ranges,
    price: finite(price) ? price : null,
    priceAt: company.quote?.asOf ?? null,
    position: !finite(price)
      ? "缺少行情"
      : price < normal.low
        ? "低于合理区间"
        : price > normal.high
          ? "高于合理区间"
          : "位于合理区间",
    overlaps: finite(price)
      ? ranges
          .filter((r) => price >= r.low && price <= r.high)
          .map((r) => r.name)
      : [],
    toLower: price > 0 ? round((normal.low / price - 1) * 100) : null,
    toUpper: price > 0 ? round((normal.high / price - 1) * 100) : null,
    reportPeriod: f.latest?.period ?? null,
    assumptions: framework.assumptions,
    horizonMonths: framework.horizonMonths,
  };
}
export function valuationPercentile(rows, field, current, minimum = 60) {
  const values = rows.filter((row) => finite(row[field]) && row[field] > 0);
  const label = field === "pb" ? "PB(MRQ)" : "PE(TTM)";
  const meta = {
    count: values.length,
    minimum,
    from: values[0]?.date,
    to: values.at(-1)?.date,
  };
  if (!finite(current) || current <= 0)
    return {
      ...meta,
      available: false,
      reason: `最近交易日的 ${label} 缺失或非正`,
    };
  if (values.length < minimum)
    return {
      ...meta,
      available: false,
      reason: `至少需要 ${minimum} 个有效交易日，当前有 ${values.length} 个`,
    };
  const less = values.filter((row) => row[field] < current).length;
  const equal = values.filter((row) => row[field] === current).length;
  return {
    ...meta,
    available: true,
    value: round((100 * (less + equal / 2)) / values.length, 1),
    frequency: "交易日日频",
    method: `使用东方财富同口径 ${label} 正值，按中位秩处理相同倍数。`,
  };
}
export const pePercentile = (rows, current, minimum) =>
  valuationPercentile(rows, "pe", current, minimum);
export function validateThesis(thesis) {
  if (thesis && (thesis.mode === "subjective" || !thesis.rule)) {
    if (
      typeof thesis.text !== "string" ||
      !thesis.text.trim() ||
      thesis.text.length > 240 ||
      typeof (thesis.watchFor ?? "") !== "string" ||
      (thesis.watchFor ?? "").length > 400
    )
      throw new Error("主观判断须为简短描述");
    return {
      text: thesis.text.trim(),
      watchFor: (thesis.watchFor ?? "").trim(),
      mode: "subjective",
    };
  }
  if (
    !thesis ||
    typeof thesis.text !== "string" ||
    !thesis.text.trim() ||
    thesis.text.length > 1200
  )
    throw new Error("命题文本无效");
  if (
    ![
      "roe",
      "revenueGrowth",
      "profitGrowth",
      "npl",
      "netInterestMargin",
      "cashConversion",
    ].includes(thesis.metric)
  )
    throw new Error("不支持的观察指标");
  if (
    !["gte", "lte", "yoy_delta_gte", "yoy_delta_lte"].includes(thesis.rule) ||
    !finite(thesis.threshold)
  )
    throw new Error("验证规则或阈值无效");
  return {
    text: thesis.text.trim(),
    metric: thesis.metric,
    rule: thesis.rule,
    threshold: thesis.threshold,
  };
}
export function validateTheses(theses, reports) {
  const rows = latestReports(reports);
  const results = [];
  for (const t of theses) {
    validateThesis(t);
    for (const r of [...rows].reverse()) {
      if (r.period <= t.baselinePeriod) continue;
      if (t.mode === "subjective" || !t.rule) {
        results.push({
          thesisId: t.id,
          text: t.text,
          period: r.period,
          reportId: r.id,
          state: "待观察",
          note: "等待结合新披露与反向证据进行综合评价。",
        });
        continue;
      }
      const value = r.metrics[t.metric];
      let comparison = value;
      let reference = null;
      if (t.rule.startsWith("yoy_")) {
        reference = rows.find(
          (p) =>
            p.period ===
            `${Number(r.period.slice(0, 4)) - 1}${r.period.slice(4)}`,
        );
        comparison =
          reference && finite(value) && finite(reference.metrics[t.metric])
            ? value - reference.metrics[t.metric]
            : null;
      }
      const passed = finite(comparison)
        ? t.rule.endsWith("gte")
          ? comparison >= t.threshold
          : comparison <= t.threshold
        : null;
      results.push({
        thesisId: t.id,
        text: t.text,
        period: r.period,
        reportId: r.id,
        rule: t.rule,
        threshold: t.threshold,
        value: finite(value) ? value : null,
        comparison: finite(comparison) ? round(comparison, 4) : null,
        referencePeriod: reference?.period ?? null,
        state: passed === null ? "证据不足" : passed ? "支持" : "反证",
        note: "仅验证该指标条件，不能独立证明整体投资判断。",
      });
    }
  }
  return results;
}
export function initialTheses(kind, report, id) {
  if (!report) return [];
  return [
    {
      id,
      text:
        kind === "bank"
          ? "ROE 能否企稳，盈利修复是否具备持续性"
          : "盈利改善是否来自持续经营，能否延续",
      mode: "subjective",
      watchFor:
        kind === "bank"
          ? "综合观察净息差、信用成本、资产质量与资本消耗。"
          : "结合收入结构、利润率、现金回收与竞争变化。",
      baselinePeriod: report.period,
      evidenceIds: [report.id],
    },
  ];
}
