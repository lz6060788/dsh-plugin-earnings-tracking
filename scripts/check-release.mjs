import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import manifest from "../package.json" with { type: "json" };

const { name, version } = manifest;
const file = `.artifacts/${name}-${version}.tgz`;

async function pack() {
  if (process.platform !== "win32" || process.arch !== "x64")
    throw new Error("The bundled PDF renderer requires a Windows x64 build");
  await mkdir(".artifacts", { recursive: true });
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "pack",
      "--ignore-scripts",
      "--silent",
      "--pack-destination",
      ".artifacts",
    ],
    { stdio: "inherit" },
  );
  const files = execFileSync("tar", ["-tf", file], { encoding: "utf8" })
    .trim()
    .split(/\r?\n/)
    .map((path) => path.replace(/^package\//, ""));
  const allowed = [
    ...manifest.files,
    "package.json",
    "node_modules/zod",
    "node_modules/pdfjs-dist",
    "node_modules/@napi-rs/canvas",
    "node_modules/@napi-rs/canvas-win32-x64-msvc",
  ];
  for (const path of files) {
    if (
      path.split("/").some((part) => part.startsWith(".")) ||
      !allowed.some((entry) => path === entry || path.startsWith(entry + "/"))
    )
      throw new Error(`Unexpected release file: ${path}`);
  }
  for (const path of [
    ...Object.values(manifest.exports),
    manifest.dsh.bundle.patch,
    "node_modules/pdfjs-dist/legacy/build/pdf.mjs",
    "node_modules/zod/package.json",
    "node_modules/@napi-rs/canvas-win32-x64-msvc/skia.win32-x64-msvc.node",
    "dist/licenses/echarts-LICENSE",
    "contracts/company.v2.schema.json",
  ]) {
    if (!files.includes(path.replace(/^\.\//, "")))
      throw new Error(`Missing ${path}`);
  }
  if (
    files.filter((path) => /^skills\/[^/]+\/SKILL\.md$/.test(path)).length !==
    14
  )
    throw new Error("Missing industry templates");
  console.log(`Verified ${files.length} archive entries`);
}

async function verifyPublished() {
  const integrity =
    "sha512-" +
    createHash("sha512")
      .update(await readFile(file))
      .digest("base64");
  const url = `https://registry.npmjs.org/${name}`;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (attempt) await wait(15000);
    const response = await fetch(url, {
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) continue;
    const data = await response.json();
    const release = data.versions[version];
    if (!release || data["dist-tags"].latest !== version) continue;
    if (
      release.dist.integrity !== integrity ||
      release.releaseCommit !== process.env.GITHUB_SHA
    )
      throw new Error("Published integrity or source commit does not match");
    console.log(`Verified ${name}@${version} (${integrity})`);
    return;
  }
  throw new Error(
    "Version not yet visible on npm. Check the registry before retrying.",
  );
}

if (process.argv.includes("--published")) await verifyPublished();
else await pack();
