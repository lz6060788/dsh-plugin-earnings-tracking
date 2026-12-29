import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
const install = process.argv[2];
if (!install)
  throw new Error("Pass the installed DSH directory as first argument");
const exe = join(install, "DeepSeek Harness.exe");
const cli = join(
  install,
  "resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js",
);
const root = process.cwd(),
  home = resolve(process.argv[3] ?? ".artifacts/mvp-home");
const live = process.argv.includes("--live");
await mkdir(home, { recursive: true });
const probe = resolve(".artifacts/mvp-probe.json");
await rm(probe, { force: true });
const env = {
  ...process.env,
  ELECTRON_RUN_AS_NODE: "1",
  DSH_HOME: home,
  EARNINGS_PROBE_RESULT: probe,
  EARNINGS_LIVE_RESULT: resolve(".artifacts/live-acceptance.json"),
};
function run(args) {
  return new Promise((ok, no) => {
    const p = spawn(exe, ["--expose-internals", cli, ...args], {
      cwd: root,
      env,
      windowsHide: true,
    });
    let out = "";
    p.stdout.on("data", (x) => (out += x));
    p.stderr.on("data", (x) => (out += x));
    p.on("error", no);
    p.on("close", (code) => (code ? no(new Error(out)) : ok(out)));
  });
}
const manifest = JSON.parse(await readFile("package.json", "utf8"));
const version = (await run(["--version"])).trim();
if (version !== manifest.engines.dsh)
  throw new Error(`Unverified DSH version ${version}`);
console.log(
  await run([
    "plugin",
    "--profile",
    "web",
    "add",
    resolve(`.artifacts/${manifest.name}-${manifest.version}.tgz`),
    "--offline",
    "--ignore-scripts",
    "--force",
    "--store-dir",
    resolve(".artifacts/pnpm-store"),
  ]),
);
const host = spawn(
  exe,
  [
    "--expose-internals",
    cli,
    "web",
    "--patch",
    resolve(
      live ? "tests/fixtures/live.patch.yml" : "tests/fixtures/mvp.patch.yml",
    ),
    "--no-open",
    "--port",
    "0",
  ],
  { cwd: root, env, windowsHide: true },
);
let stdout = "";
function output(bytes) {
  const value = String(bytes);
  stdout += value;
  process.stdout.write(
    value.replace(/([?&]token=)[^\s\u001b]+/g, "$1[redacted]"),
  );
  const match = stdout.match(
    /http:\/\/127\.0\.0\.1:\d+\/\?token=[A-Za-z0-9_-]+/,
  );
  if (match)
    writeFile(
      ".artifacts/mvp-host-access.json",
      JSON.stringify({ url: match[0], pid: host.pid }),
    ).catch(() => {});
}
host.stdout.on("data", output);
host.stderr.on("data", output);
host.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
process.on("SIGINT", () => host.kill());
process.on("SIGTERM", () => host.kill());
