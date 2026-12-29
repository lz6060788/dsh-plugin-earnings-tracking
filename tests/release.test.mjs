import test from "node:test";
import assert from "node:assert/strict";
import { releaseDocs, releaseVersion } from "../scripts/release-version.mjs";

const sha = "a".repeat(40);
test("更新发布说明中的包版本时保留宿主版本", () => {
  assert.equal(
    releaseDocs("DSH 0.4.0-rc.1 plugin@0.4.0 0.4.0.tgz", "0.4.0", "0.4.1"),
    "DSH 0.4.0-rc.1 plugin@0.4.1 0.4.1.tgz",
  );
});
test("显式新版本优先，连续推送按 npm 最新补丁版本递增", () => {
  const next = (base, version) => releaseVersion(base, { version }, sha);
  assert.equal(next("0.4.0", "0.3.0"), "0.4.0");
  assert.equal(next("0.4.0", "0.4.0"), "0.4.1");
  assert.equal(next("0.4.0", "0.4.9"), "0.4.10");
  assert.equal(next("0.10.0", "0.9.9"), "0.10.0");
  assert.throws(() => next("0.4.0", "0.0.0-stage"));
});
test("重复运行同一提交时跳过已发布版本", () => {
  for (const key of ["gitHead", "releaseCommit"])
    assert.equal(
      releaseVersion("0.4.0", { version: "0.4.1", [key]: sha }, sha),
      null,
    );
});
