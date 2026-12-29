import test from "node:test";
import assert from "node:assert/strict";
import {
  securityId,
  ttm,
  singleQuarter,
  valuation,
  defaultFramework,
  pePercentile,
  latestReports,
  validateTheses,
} from "../src/core/finance.js";
import { report } from "./support.mjs";
test("A 股身份检查拒绝混合交易所与非公司证券", () => {
  assert.equal(securityId("600036").id, "600036.SH");
  assert.equal(securityId("000001").id, "000001.SZ");
  assert.equal(securityId("920001").exchange, "BJ");
  assert.throws(() => securityId("SH600036.SZ"));
  assert.throws(() => securityId("510300"));
});
test("累计利润推导 TTM 和单季；ROE、缺失值不能相减", () => {
  const rs = [
    report("2025-06-30", 40),
    report("2025-09-30", 70),
    report("2025-12-31", 100),
    report("2026-06-30", 50),
  ];
  assert.equal(ttm(rs, "profit"), 110);
  assert.equal(singleQuarter(rs, "2025-12-31", "profit"), 30);
  assert.equal(singleQuarter(rs, "2026-06-30", "profit"), null);
  assert.equal(ttm(rs, "roe", "2025-12-31"), null);
  assert.equal(singleQuarter(rs, "2025-12-31", "roe"), null);
});
test("重述按获知时间选择；历史时点排除未来披露", () => {
  const a = report("2025-12-31", 100),
    b = {
      ...report("2025-12-31", 90),
      updatedAt: "2026-10-29",
      observedAt: "2026-10-29T10:00:00Z",
    };
  assert.equal(latestReports([a, b])[0].metrics.profit, 90);
  assert.equal(latestReports([a, b], "2026-10-28")[0].metrics.profit, 100);
});
test("估值必须采用框架；亏损停用 PE；负净资产停用 PB", () => {
  const c = {
    reports: [report("2025-12-31", 100)],
    quote: { price: 20, peTtm: 10 },
  };
  assert.equal(valuation(c).available, false);
  const v = valuation(c, defaultFramework("bank"));
  assert.equal(v.ranges[1].mid, 20);
  assert.equal(v.position, "位于合理区间");
  c.reports[0].metrics.profit = -10;
  assert.equal(valuation(c, defaultFramework("general")).available, false);
  c.reports[0].metrics.bps = -1;
  assert.equal(valuation(c, defaultFramework("bank")).available, false);
});
test("百分位使用正 PE 中位秩，亏损与缺失值不参与", () => {
  const obs = Array.from({ length: 60 }, (_, i) => ({
    date: String(i),
    pe: i < 30 ? 5 : 10,
  }));
  obs.push({ pe: -5 }, { pe: null });
  const p = pePercentile(obs, 10);
  assert.equal(p.value, 75);
  assert.equal(p.count, 60);
  assert.equal(pePercentile(obs.slice(0, 20), 10).available, false);
});
test("下一季验证原 ROE 同比命题；缺同期数据为证据不足", () => {
  const t = {
    id: "thesis",
    text: "ROE企稳",
    baselinePeriod: "2026-03-31",
    metric: "roe",
    rule: "yoy_delta_gte",
    threshold: -0.2,
  };
  let v = validateTheses(
    [t],
    [report("2025-06-30", 40, 10), report("2026-06-30", 50, 9.5)],
  );
  assert.equal(v[0].state, "反证");
  assert.equal(v[0].comparison, -0.5);
  v = validateTheses([t], [report("2026-06-30", 50, 9.5)]);
  assert.equal(v[0].state, "证据不足");
});
