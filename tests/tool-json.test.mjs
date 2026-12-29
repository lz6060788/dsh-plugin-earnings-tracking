import test from "node:test";
import assert from "node:assert/strict";
import { fixture, approve } from "./support.mjs";
import { registerTools, toolView } from "../src/adapters/dsh/tools.js";
import { templates } from "../src/core/skills.js";
test("真实工具边界返回纯 JSON，不能把 undefined 和整份 PDF 注入对话", async () => {
  const { app } = fixture();
  await app.add({ code: "600036" });
  const original = await app.get({ id: "600036" });
  const p = await app.importSkill({
    id: original.id,
    markdown: templates()[0].markdown,
    expectedRevision: original.revision,
  });
  await approve(app, p.proposal);
  const tools = new Map();
  registerTools(
    {
      effect: (fn) => fn(),
      tools: {
        register: (t) => {
          tools.set(t.name, t);
          return () => {};
        },
      },
    },
    app,
  );
  const result = await tools.get("earnings_get").execute({ id: "600036" }, {});
  assert.deepEqual(result, JSON.parse(JSON.stringify(result)));
  assert.equal(Object.hasOwn(result, "revisions"), false);
  assert.ok(result.toolScope);
  assert.equal(result.activeSkill.definition.name, templates()[0].name);
  const full = await app.get({ id: "600036" }),
    many = Array.from({ length: 800 }, () => full.reports[0]);
  const projected = toolView({
    ...full,
    reports: many,
    latestReports: many,
    quarterly: many,
  });
  assert.equal(projected.reports.length, 9);
  assert.equal(Object.hasOwn(projected, "latestReports"), false);
  assert.equal(Object.hasOwn(projected, "quarterly"), false);
  assert.equal(Object.hasOwn(projected, "peHistory"), false);
  assert.equal(tools.has("earnings_decide"), false);
});
