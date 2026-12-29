import test from "node:test";
import assert from "node:assert/strict";
import { fixture, report, approve } from "./support.mjs";
import { defaultFramework } from "../src/core/finance.js";
const key = "600036.SH";
test("新增已读取新闻使旧提案失效，不能覆盖更新后的证据", async () => {
  const { app, state } = fixture();
  await app.add({ code: "600036" });
  const p = await proposal(app);
  state.news.push({
    id: "news-1",
    kind: "news",
    title: "新披露",
    publishedAt: "2026-10-29",
    bodyStatus: "retrieved",
    body: "新的公开证据",
    hash: "news-hash",
  });
  await app.refresh({ id: key, kind: "news" });
  await assert.rejects(approve(app, p), /变化/);
  assert.equal((await app.get({ id: key })).valuation.available, false);
  await app.dispose();
});
async function proposal(app) {
  const c = await app.get({ id: key });
  return (
    await app.propose({
      id: key,
      expectedRevision: c.revision,
      change: { framework: defaultFramework("bank") },
    })
  ).proposal;
}
test("建档、自动解读、提案、用户确认、可重复读取完整闭环", async () => {
  const { app } = fixture({ canAnalyze: true });
  const a = await app.add({ code: "600036" });
  assert.equal(a.company.name, "测试银行");
  assert.equal(a.company.research.origin, "model-analysis");
  assert.equal(a.run.analysisStatus, "succeeded");
  const p = await proposal(app);
  assert.equal((await app.get({ id: key })).valuation.available, false);
  await approve(app, p);
  const c = await app.get({ id: key });
  assert.equal(c.valuation.available, true);
  assert.equal(c.proposals[0].status, "applied");
  assert.equal(c.revisions.at(-1).framework.model, "PB");
  assert.equal((await app.add({ code: "600036" })).existing, true);
  await app.dispose();
});
test("确认拒绝代理工具、篡改摘要、过期档案与重复错误回执", async () => {
  const { app, state } = fixture();
  await app.add({ code: "600036" });
  const p = await proposal(app);
  const r = {
    id: key,
    proposalId: p.id,
    digest: p.digest,
    expectedRevision: p.baseRevision,
    decision: "apply",
  };
  await assert.rejects(app.decide(r, { origin: "tool" }), /用户/);
  await assert.rejects(
    app.decide({ ...r, digest: "wrong" }, { origin: "owner-ui" }),
    /变化/,
  );
  state.reports.push(report("2026-06-30", 60, 9.5));
  await app.refresh({ id: key, kind: "reports" });
  await assert.rejects(app.decide(r, { origin: "owner-ui" }), /变化/);
  const p2 = await proposal(app);
  await approve(app, p2);
  assert.equal((await approve(app, p2)).alreadyApplied, true);
  await assert.rejects(
    app.decide(
      { ...r, proposalId: p2.id, digest: "wrong" },
      { origin: "owner-ui" },
    ),
    /变化/,
  );
});
test("拒绝修订不改变正式框架与研究版本", async () => {
  const { app } = fixture();
  await app.add({ code: key });
  const p = await proposal(app);
  await app.decide(
    {
      id: key,
      proposalId: p.id,
      digest: p.digest,
      expectedRevision: p.baseRevision,
      decision: "reject",
    },
    { origin: "owner-ui" },
  );
  const c = await app.get({ id: key });
  assert.equal(c.revision, p.baseRevision);
  assert.equal(c.framework, null);
  assert.equal(c.proposals[0].status, "rejected");
});
test("新增命题保留旧命题身份和基线，后续季度仍可验证", async () => {
  const { app, state } = fixture();
  await app.add({ code: key });
  let c = await app.get({ id: key });
  const old = c.theses[0];
  const p = (
    await app.propose({
      id: key,
      expectedRevision: c.revision,
      change: {
        theses: [
          {id:old.id,text:old.text,watchFor:old.watchFor},
          {
            text: "盈利改善能否持续",
            watchFor:'结合经营现金流与收入结构观察。',
          },
        ],
      },
    })
  ).proposal;
  await approve(app, p);
  c = await app.get({ id: key });
  assert.deepEqual(c.theses[0], old);
  state.reports.push(report("2026-06-30", 60, 9.5));
  await app.refresh({ id: key, kind: "reports" });
  c = await app.get({ id: key });
  assert.equal(
    c.validations.find((v) => v.thesisId === old.id).state,
    "待观察",
  );
  assert.equal(c.theses[0].baselinePeriod, "2026-03-31");
});
test("新闻新证据触发分析提案；重复抓取不重复修改", async () => {
  const { app, state } = fixture({ canAnalyze: true });
  await app.add({ code: key });
  const before = await app.get({ id: key });
  state.news = [
    {
      id: "n1",
      kind: "news",
      title: "净息差讨论",
      publishedAt: "2026-10-29",
      body: "公开的新闻正文",
      bodyStatus: "retrieved",
      contentHash: "h1",
    },
  ];
  const r = await app.refresh({ id: key, kind: "news" });
  assert.equal(r.run.analysisStatus, "pending_confirmation");
  assert.deepEqual(r.company.research, before.research);
  const again = await app.refresh({ id: key, kind: "news" });
  assert.equal(again.run.newEvents, 0);
  assert.equal(again.company.proposals.length, 1);
  assert.equal(again.company.revision, before.revision);
});
test("模型失败或来源失败不覆盖最后成功数据", async () => {
  const { app, data, model, state } = fixture({ canAnalyze: true });
  await app.add({ code: key });
  const before = await app.get({ id: key });
  data.quote = async () => {
    throw new Error("HTTP 503");
  };
  model.complete = async () => {
    throw new Error("model unavailable");
  };
  state.reports.push(report("2026-06-30", 60));
  const r = await app.refresh({ id: key, kind: "all" });
  assert.equal(r.run.status, "partial");
  assert.equal(r.run.analysisStatus, "failed");
  assert.deepEqual(r.company.quote, before.quote);
  assert.deepEqual(r.company.research, before.research);
  assert.match(r.company.health.quote.error, /503/);
});
test("调度创建、调整、投递去重、关闭以及旧代次结果取消", async () => {
  const { app, data, tasks } = fixture();
  await app.add({ code: key });
  let c = (
    await app.configureJob({
      id: key,
      kind: "quote",
      enabled: true,
      time: "18:00",
    })
  ).company;
  const scheduleId = c.jobs[0].scheduleId;
  await assert.rejects(
    app.configureJob({
      id: key,
      kind: "quote",
      enabled: true,
      time: "19:00",
      expectedGeneration: 0,
    }),
    /变化/,
  );
  c = (
    await app.configureJob({
      id: key,
      kind: "quote",
      enabled: true,
      time: "19:00",
      expectedGeneration: 1,
    })
  ).company;
  assert.equal(c.jobs[0].scheduleId, scheduleId);
  tasks[0].lastDelivery = {
    messageId: "delivery1",
    deliveredAt: "2026-10-29T08:01:00.000Z",
  };
  await app.reconcile();
  const count = (await app.get({ id: key })).runs.length;
  await app.reconcile();
  assert.equal((await app.get({ id: key })).runs.length, count);
  let release;
  const gate = new Promise((r) => (release = r));
  data.quote = async () => {
    await gate;
    return { price: 999 };
  };
  const j = c.jobs[0];
  const running = app.refresh({
    id: key,
    kind: "quote",
    jobId: j.id,
    generation: j.generation,
    occurrence: "test-inflight",
  });
  await new Promise((r) => setImmediate(r));
  await app.configureJob({
    id: key,
    kind: "quote",
    enabled: false,
    expectedGeneration: 2,
  });
  release();
  const result = await running;
  assert.equal(result.run.status, "cancelled");
  assert.equal(result.company.quote.price, 20);
  assert.equal(tasks.length, 0);
});
test("重启恢复中断记录；外部删除底层任务会在看板显式标记", async () => {
  const { app, repository, tasks } = fixture();
  await app.add({ code: key });
  await app.configureJob({
    id: key,
    kind: "news",
    enabled: true,
    time: "18:00",
  });
  tasks.splice(0);
  await app.reconcile();
  let c = await app.get({ id: key });
  assert.equal(c.jobs[0].status, "missing");
  c = repository.get(key);
  c.runs.push({ id: "crashed", status: "running" });
  await repository.save(c);
  await app.recover();
  c = await app.get({ id: key });
  assert.equal(c.runs.at(-1).status, "interrupted");
});
test("缺乏来源的模型判断被拒绝，不能直接伪造研究记录", async () => {
  const { app, model } = fixture();
  await app.add({ code: key });
  model.complete = async () => ({
    value: {
      summary: "无证据的推断",
      positives: [{ text: "伪造", evidenceIds: ["not-existing"] }],
      risks: [],
    },
  });
  await assert.rejects(app.analyze({ id: key }), /证据/);
  const c = await app.get({ id: key });
  await assert.rejects(
    app.propose({
      id: key,
      expectedRevision: c.revision,
      change: { research: { summary: "直接覆盖" } },
    }),
    /直接编辑/,
  );
});
