import test from "node:test";
import assert from "node:assert/strict";
import { periodBars, movingAverage } from "../src/core/candles.js";
import {
  valuationPercentile,
  valuation,
  defaultFramework,
  validateFramework,
} from "../src/core/finance.js";
import { templates, parseSkill } from "../src/core/skills.js";
import { fixture, approve } from "./support.mjs";

test("周 K 跨年按周一分组，月 K 按自然月，均线使用所选周期的收盘价", () => {
  const dates = ["2025-12-31", "2026-01-02", "2026-01-05"];
  const bars = dates.map((date, i) => ({
    date,
    open: 11 + i,
    close: 10 + i,
    high: 13 + i,
    low: 9 + i,
    volume: 100 + i,
  }));
  const weeks = periodBars(bars, "week");
  assert.deepEqual(weeks[0], {
    date: dates[1],
    from: dates[0],
    open: 11,
    close: 11,
    high: 14,
    low: 9,
    volume: 201,
  });
  assert.equal(weeks.length, 2);
  assert.deepEqual(movingAverage(weeks, 2), [null, 11.5]);
  assert.equal(periodBars(bars, "month")[1].volume, 203);
  assert.equal(bars[0].volume, 100);
});

test("PB 分位独立于 PE，最新交易日分母无效时不回退到旧倍数", () => {
  const rows = Array.from({ length: 80 }, (_, i) => ({
    date: String(i),
    pe: -1,
    pb: i < 40 ? 1 : 2,
  }));
  assert.equal(valuationPercentile(rows, "pb", 2).value, 75);
  assert.equal(valuationPercentile(rows, "pe", -1).available, false);
  assert.equal(valuationPercentile(rows, "pb", null).available, false);
  assert.equal(valuationPercentile(rows, "pb", 1.5).value, 50);
});

test("行业框架经导入确认后按每股 EBITDA 扣净索偿，研究版不产生价格区间", async () => {
  for (const t of templates())
    assert.equal(parseSkill(t.markdown).name, t.name);
  const { app } = fixture();
  const { company } = await app.add({ code: "600036" });
  const t = templates().find((x) => x.model === "EV/EBITDA");
  const framework = {
    ...defaultFramework("general"),
    model: t.model,
    input: {
      perShare: 3,
      bridgePerShare: 4,
      asOf: "2026-06-30",
      source: "半年度报告测试输入",
    },
  };
  assert.throws(() =>
    validateFramework({
      ...framework,
      input: { ...framework.input, bridgePerShare: undefined },
    }),
  );
  const p = await app.importSkill({
    id: company.id,
    expectedRevision: company.revision,
    markdown:
      t.markdown + "\n```valuation\n" + JSON.stringify(framework) + "\n```",
  });
  assert.equal((await app.get({ id: company.id })).valuation.available, false);
  await approve(app, p.proposal);
  const current = await app.get({ id: company.id });
  assert.equal(current.valuation.ranges[1].mid, 16 * 3 - 4);
  const method = templates().find((x) => x.model === "rNPV");
  const research = await app.importSkill({
    id: company.id,
    expectedRevision: current.revision,
    markdown: method.markdown,
  });
  await approve(app, research.proposal);
  assert.equal((await app.get({ id: company.id })).valuation.available, false);
  assert.equal(
    valuation(company, framework).input.source,
    framework.input.source,
  );
});

test("行情源失败时保留已缓存 K 线，在追踪首页仍可打开档案", async () => {
  const { app, data } = fixture();
  const { company } = await app.add({ code: "600036" });
  data.candles = async () => {
    throw new Error("行情源离线");
  };
  const result = await app.refresh({ id: company.id, kind: "quote" });
  assert.equal(result.run.status, "partial");
  assert.deepEqual(result.company.candles, company.candles);
  assert.match(result.company.health.candles.error, /离线/);
  assert.equal((await app.list())[0].id, company.id);
});
