import { spawn } from "node:child_process";
import { resolve, join } from "node:path";
import { readFile, writeFile, mkdir, mkdtemp } from "node:fs/promises";
const install = process.argv[2];
if (!install) throw new Error("Pass installed DSH directory");
const root = process.cwd();
const manifest = JSON.parse(await readFile("package.json", "utf8"));
await mkdir(".artifacts", { recursive: true });
const temp = await mkdtemp(resolve(".artifacts/host-"));
console.log(temp);
const home = join(temp, "home"),
  store = join(temp, "store"),
  output = join(temp, "smoke.json");
const exe = join(install, "DeepSeek Harness.exe"),
  cli = join(
    install,
    "resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js",
  );
const env = {
  ...process.env,
  ELECTRON_RUN_AS_NODE: "1",
  DSH_HOME: home,
  EARNINGS_VERSION: manifest.version,
  DSH_TEST_VERSION: manifest.engines.dsh,
  EARNINGS_DISTRIBUTION_RESULT: output,
  EARNINGS_DISTRIBUTION_PACKAGE: join(
    home,
    "profiles/web/node_modules/dsh-plugin-earnings-tracking",
  ),
};
await mkdir(home, { recursive: true });
const launch = (args) =>
  spawn(exe, ["--expose-internals", cli, ...args], {
    env,
    cwd: root,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
const run = (args) =>
  new Promise((ok, no) => {
    const p = launch(args);
    let out = "";
    p.stdout.on("data", (b) => (out += b));
    p.stderr.on("data", (b) => (out += b));
    p.on("error", no);
    p.on("exit", (code) => (code ? no(new Error(out)) : ok(out)));
  });
if ((await run(["--version"])).trim() !== manifest.engines.dsh)
  throw new Error("Unverified host version");
const tgz = resolve(
  process.argv[3] ?? `.artifacts/${manifest.name}-${manifest.version}.tgz`,
);
{
  const log = await run([
    "plugin",
    "--profile",
    "web",
    "add",
    tgz,
    "--offline",
    "--ignore-scripts",
    "--store-dir",
    store,
  ]);
  await writeFile(join(temp, "install.log"), log);
  console.log("Offline install in isolated web profile succeeded.");
}

const host = launch([
  "web",
  "--patch",
  resolve("tests/fixtures/distribution.patch.yml"),
  "--no-open",
  "--port",
  "0",
]);
let logs = "";
host.stdout.on("data", (b) => (logs += b));
host.stderr.on("data", (b) => (logs += b));
let exitCode = null;
host.on("exit", (code) => {
  exitCode = code ?? -1;
});
try {
  let result;
  for (let i = 0; i < 50; i++) {
    try {
      result = JSON.parse(await readFile(output, "utf8"));
      break;
    } catch {}
    if (exitCode !== null) throw new Error("Host exited: " + exitCode);
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!result) throw new Error("Host probe timed out");
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) throw new Error("Smoke check failed");
} finally {
  host.kill();
  await writeFile(
    join(temp, "host.log"),
    logs.replace(/([?&]token=)[^\s\u001b]+/g, "$1[redacted]"),
  );
}
