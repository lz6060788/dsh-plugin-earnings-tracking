import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import contract from "../src/adapters/dsh/contract.cjs";
import { registerTools } from "../src/adapters/dsh/tools.js";
import { openRepository } from "../src/adapters/dsh/storage-adapter.js";
import { fixture } from "./support.mjs";
test("Remote 严格契约拒绝未知字段和错误类型", () => {
  assert.throws(() =>
    contract.parseRequest("decide", {
      id: "600036",
      decision: "apply",
      admin: true,
    }),
  );
  assert.throws(() =>
    contract.parseRequest("configureJob", {
      id: "600036",
      kind: "news",
      enabled: "yes",
    }),
  );
  assert.deepEqual(contract.parseRequest("list", {}), {});
  for (const d of contract.descriptors) {
    assert.equal(d.parameters[0].codec.mode, "strict");
    assert.equal(typeof d.parameters[0].codec.create().parse, "function");
  }
});
test("对话工具没有确认入口；卸载清理全部注册", () => {
  const registered = new Map(),
    disposers = [];
  registerTools(
    {
      effect: (fn) => disposers.push(fn()),
      tools: {
        register: (t) => {
          registered.set(t.name, t);
          return () => registered.delete(t.name);
        },
      },
    },
    {},
  );
  assert.equal(registered.size, 12);
  assert.equal(registered.has("earnings_decide"), false);
  for (const d of disposers.reverse()) d();
  assert.equal(registered.size, 0);
});
test("持久化存储键遵循安装版规范，证券身份保留", async () => {
  const rows = new Map();
  let spec;
  const repo = await openRepository({
    storage: {
      domain: {
        open: async (s) => {
          spec = s;
          return {
            table: () => ({
              entries: () => rows.entries(),
              get: (k) => rows.get(k),
              put: async (k, v) => {
                assert.match(k, /^[a-zA-Z0-9_-]+$/);
                rows.set(k, v);
              },
            }),
            close: async () => {},
          };
        },
      },
    },
  });
  const f = fixture();
  await f.app.add({ code: "600036" });
  const c = f.repository.get("600036.SH");
  await repo.save(c);
  assert.equal(repo.get("600036.SH").id, c.id);
  assert.match(spec.name, /^[a-z][a-z0-9_]*$/);
  await assert.rejects(repo.save({ ...c, schemaVersion: 3 }));
  await f.app.dispose();
});
test("浏览器 bundle 注册客户端入口并等待 Remote 命名空间", async () => {
  const source = await readFile(
    new URL("../dist/client.js", import.meta.url),
    "utf8",
  );
  let entry;
  vm.runInNewContext(source, {
    navigator: { userAgent: "Node.js VM client registration probe" },
    window: { __ModuleLoader__: { load: (e) => (entry = e) } },
  });
  assert.equal(entry.id, "dsh-plugin-earnings-tracking");
  const plugin = entry.factory((name) => {
    assert.equal(name, "react");
    return {};
  });
  let mounted = false;
  const regs = [];
  const ctx = {
    remote: {
      $mount: async () => {
        mounted = true;
      },
      earnings: {},
    },
    inject: (keys, fn) => {
      assert.equal(mounted, true);
      assert.equal(keys[0], "remote.earnings");
      fn(ctx);
    },
    slots: { inject: (_slot, fn) => fn(), register: (o) => regs.push(o) },
  };
  await plugin.apply(ctx);
  assert.equal(
    regs.find((r) => r.name === "main").key,
    regs.find((r) => r.name === "sidebar.panellist").id,
  );
});
