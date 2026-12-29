import test from "node:test";
import assert from "node:assert/strict";
import { fixture, approve, report } from "./support.mjs";
import { templates, parseSkill } from "../src/core/skills.js";
import { migrateCompany, AnalysisSchema } from "../src/core/contracts.js";
test("结构化导出保留公司外键、独立行和可恢复的完整聚合", async () => {
  const { app, repository } = fixture();
  await app.add({ code: "600036" });
  await app.analyze({ id: "600036" });
  const c = await app.get({ id: "600036" });
  const p = await app.importSkill({
    id: c.id,
    markdown: templates()[0].markdown,
    expectedRevision: c.revision,
  });
  await approve(app, p.proposal);
  const exported = await app.exportCompany({ id: c.id });
  assert.equal(exported.format, "earnings-relational-export");
  assert.equal(exported.version, 2);
  assert.deepEqual(exported.aggregate, repository.get(c.id));
  assert.equal(exported.tables.reports.length, c.reports.length);
  assert.equal(exported.tables.skills.length, 1);
  assert.equal(exported.tables.proposals[0].status, "applied");
  for (const [name, rows] of Object.entries(exported.tables)) {
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, name);
    if (name !== "companies")
      assert.ok(rows.every((r) => r.companyId === c.id));
  }
  assert.doesNotThrow(() =>
    migrateCompany(JSON.parse(JSON.stringify(exported.aggregate))),
  );
});
test("错误的当期复核被拒绝，模型仅有一次纠错机会且修订仍待确认", async () => {
  const { app, model } = fixture();
  await app.add({ code: "600036" });
  await app.analyze({ id: "600036" });
  const before = await app.get({ id: "600036" });
  let count = 0;
  model.complete = async (_s, input) => {
    count++;
    const payload = JSON.parse(input),
      c = payload.originalRequest ?? payload;
    assert.deepEqual(c.reviewTargets, []);
    return {
      route: { model: "fixture" },
      value: {
        summary: "等待新季报验证盈利趋势。",
        positives: [
          {
            text: "资本缓冲仍需结合后续披露判断。",
            evidenceIds: [c.reports[0].id],
          },
        ],
        risks: [],
        limitations: "仅测试纠错",
        reviews:
          count === 1
            ? [
                {
                  thesisId: c.theses[0].id,
                  period: c.theses[0].baselinePeriod,
                  state: "支持",
                  comment: "错误地使用基线期",
                  evidenceIds: [c.reports[0].id],
                },
              ]
            : [],
        events: [],
      },
    };
  };
  const result = await app.analyze({ id: before.id });
  assert.equal(count, 2);
  assert.equal(result.proposal.status, "pending_confirmation");
  assert.deepEqual(result.proposal.change.research.reviews, []);
  assert.equal((await app.get({ id: before.id })).revision, before.revision);
});
test("Skill 导入、确认、停用、恢复及对话修订均有独立版本", async () => {
  const { app, model } = fixture();
  await app.add({ code: "600036" });
  let c = await app.get({ id: "600036" });
  const p = (
    await app.importSkill({
      id: c.id,
      markdown: templates()[0].markdown,
      expectedRevision: c.revision,
    })
  ).proposal;
  assert.equal((await app.get({ id: c.id })).activeSkillId, null);
  await approve(app, p);
  c = await app.get({ id: c.id });
  assert.equal(c.activeSkill.definition.model, "PB");
  const original = c.activeSkillId;
  model.complete = async () => ({
    value: {
      answer: "方法已提出修订，待确认。",
      skill: {
        ...c.activeSkill.definition,
        version: "1.1.0",
        instructions: "先评估资本约束，结合资产质量变化解释估值。",
      },
    },
    route: { model: "fixture" },
  });
  const d = await app.discuss({ id: c.id, message: "修改方法" });
  assert.equal((await app.get({ id: c.id })).activeSkillId, original);
  await approve(app, d.proposal);
  c = await app.get({ id: c.id });
  assert.equal(c.skills.length, 2);
  assert.notEqual(c.activeSkillId, original);
  const off = (
    await app.setSkill({
      id: c.id,
      skillId: c.activeSkillId,
      enabled: false,
      expectedRevision: c.revision,
    })
  ).proposal;
  await approve(app, off);
  c = await app.get({ id: c.id });
  assert.equal(c.valuation.available, false);
  assert.equal(c.skills.length, 2);
  const on = (
    await app.setSkill({
      id: c.id,
      skillId: original,
      enabled: true,
      expectedRevision: c.revision,
    })
  ).proposal;
  await approve(app, on);
  assert.equal((await app.get({ id: c.id })).valuation.available, true);
});
test("旧档案无损迁移；读模型不能作为写行，未知字段和未来版本拒绝写入", async () => {
  const { app, repository } = fixture();
  await app.add({ code: "600036" });
  const original = repository.get("600036.SH");
  const old = { ...original, schemaVersion: 1 };
  delete old.skills;
  delete old.activeSkillId;
  old.theses[0] = {
    ...old.theses[0],
    metric: "roe",
    rule: "gte",
    threshold: 0,
  };
  const c = migrateCompany(old);
  assert.equal(c.schemaVersion, 2);
  assert.equal(c.theses[0].mode, "subjective");
  assert.equal(c.migration.theses[0].threshold, 0);
  assert.deepEqual(c.reports, original.reports);
  assert.throws(() => migrateCompany({ ...c, admin: true }));
  assert.throws(() => migrateCompany({ ...c, schemaVersion: 99 }));
  assert.throws(() =>
    migrateCompany({ ...c, reports: [...c.reports, c.reports[0]] }),
  );
  assert.throws(() => migrateCompany(awaitNever()));
  function awaitNever() {
    return { ...c, activeSkillId: "missing" };
  }
});
test("新闻标签与主观复核经验证和确认才成为正式结论", async () => {
  const { app, state, model } = fixture({ canAnalyze: true });
  await app.add({ code: "600036" });
  const t = (await app.get({ id: "600036" })).theses[0];
  state.reports.push(report("2026-06-30", 60, 9.5));
  state.news = [
    {
      id: "news-a",
      title: "真实测试证据",
      kind: "news",
      bodyStatus: "retrieved",
      body: "经营变化正文",
      publishedAt: "2026-10-29",
      contentHash: "abc",
    },
  ];
  model.complete = async (_s, input) => {
    const c = JSON.parse(input);
    return {
      value: {
        summary: "盈利修复尚待确认。",
        positives: [],
        risks: [],
        limitations: "测试数据",
        reviews: [
          {
            thesisId: t.id,
            period: "2026-06-30",
            state: "待观察",
            comment: "变化尚不足以判断趋势反转。",
            evidenceIds: [c.reports[0].id],
          },
        ],
        events: [
          {
            eventId: "news-a",
            sentiment: "中性",
            comment: "暂不足以修改长期假设。",
            evidenceIds: ["news-a"],
          },
        ],
      },
      route: { model: "fixture" },
    };
  };
  const r = await app.refresh({ id: "600036", kind: "all" });
  assert.equal(r.company.events[0].sentiment, undefined);
  const p = r.company.proposals.find(
    (p) => p.status === "pending_confirmation",
  );
  await approve(app, p);
  const c = await app.get({ id: "600036" });
  assert.equal(c.events[0].sentiment, "中性");
  assert.equal(c.validations.at(-1).comment, "变化尚不足以判断趋势反转。");
  assert.equal(t.threshold, undefined);
});
test("Agent 输出只接受约定字段、证据与简短文本；导入文件不能执行代码", () => {
  assert.throws(() =>
    AnalysisSchema.parse({
      summary: "x",
      positives: [],
      risks: [],
      sql: "DELETE",
    }),
  );
  assert.throws(() =>
    AnalysisSchema.parse({
      summary: "x".repeat(300),
      positives: [],
      risks: [],
    }),
  );
  assert.throws(() => parseSkill('console.log("not a skill")'));
  assert.throws(() =>
    parseSkill(templates()[0].markdown.replace('"low": 0.55', '"low": -1')),
  );
});
