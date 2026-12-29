import { readFile, writeFile, appendFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// package.json sets the minimum release. CI advances the patch without
// writing a bot commit back to main or triggering another release.
export function releaseVersion(base, latest, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Missing commit SHA");
  const parse = (s) => {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(s))
      throw new Error(`Expected a stable version, received ${s}`);
    return s.split(".").map(Number);
  };
  const target = parse(base);
  const current = parse(latest.version);
  if (latest.gitHead === sha || latest.releaseCommit === sha) return null;
  for (let i = 0; i < 3; i++) {
    if (target[i] > current[i]) return base;
    if (target[i] < current[i]) break;
  }
  current[2]++;
  return current.join(".");
}

export function releaseDocs(text, base, version) {
  // The host can share the same numbers, e.g. DSH 0.4.0-rc.1.
  const pattern = new RegExp(
    `(?<![\\d.])${base.replaceAll(".", "\\.")}(?![-\\d]|\\.\\d)`,
    "g",
  );
  return text.replace(pattern, version);
}

async function prepare() {
  const {
    GITHUB_SHA: sha,
    GITHUB_OUTPUT: output,
    GITHUB_REPOSITORY,
    GITHUB_REF,
  } = process.env;
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  if (
    !output ||
    GITHUB_REF !== "refs/heads/main" ||
    pkg.repository.url !== `git+https://github.com/${GITHUB_REPOSITORY}.git`
  )
    throw new Error(
      "Expected a main branch build from the declared repository",
    );
  const response = await fetch(`https://registry.npmjs.org/${pkg.name}`, {
    headers: { "cache-control": "no-cache" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`npm registry returned ${response.status}`);
  const packument = await response.json();
  const latest = packument.versions[packument["dist-tags"].latest];
  if (latest.name !== pkg.name) throw new Error("Unexpected npm package");
  const version = releaseVersion(pkg.version, latest, sha);
  if (!version) {
    console.log("This commit is already published");
    await appendFile(output, "publish=false\n");
    return;
  }
  if (packument.versions[version])
    throw new Error(`${version} is already taken`);
  for (const path of ["README.md", "docs/quick-start.md"]) {
    const md = await readFile(path, "utf8");
    await writeFile(path, releaseDocs(md, pkg.version, version));
  }
  pkg.version = version;
  pkg.releaseCommit = sha;
  await writeFile("package.json", JSON.stringify(pkg, null, 2) + "\n");
  console.log(`Preparing ${pkg.name}@${version} for ${sha}`);
  await appendFile(output, `publish=true\nversion=${version}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await prepare();
