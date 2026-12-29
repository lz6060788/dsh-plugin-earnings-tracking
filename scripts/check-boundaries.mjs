import { readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const rootPath = fileURLToPath(new URL("../", import.meta.url));
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? files(resolve(dir, entry.name))
          : [resolve(dir, entry.name)],
      ),
    )
  ).flat();
}
for (const layer of ["core", "application"]) {
  for (const file of await files(resolve(rootPath, "src", layer))) {
    const text = await readFile(file, "utf8");
    if (/@deepseek-ai|\bctx\.|adapters\/|node:/.test(text))
      throw new Error(`Host dependency in ${relative(rootPath, file)}`);
    for (const match of text.matchAll(
      /(?:\bfrom\s+|\bimport\s*\(\s*)['"]([^'"]+)['"]/g,
    )) {
      const specifier = match[1];
      if (layer === "core" && specifier === "zod") continue;
      const target = resolve(file, "..", specifier);
      const allowed = layer === "core" ? ["core"] : ["core", "application"];
      if (
        !specifier.startsWith(".") ||
        !allowed.some((name) =>
          target.startsWith(
            resolve(rootPath, "src", name) +
              (process.platform === "win32" ? "\\" : "/"),
          ),
        )
      ) {
        throw new Error(
          `Forbidden dependency in ${relative(rootPath, file)}: ${specifier}`,
        );
      }
    }
  }
}
const manifest = JSON.parse(
  await readFile(resolve(rootPath, "package.json"), "utf8"),
);
if (manifest.engines.dsh !== "0.2.1-rc.3")
  throw new Error(
    "Update the verified compatibility matrix before expanding engines.dsh",
  );
if (
  Object.keys(manifest.dependencies ?? {}).some((name) =>
    name.startsWith("@deepseek-ai/"),
  )
)
  throw new Error("Do not bundle a second DSH runtime");
console.log(
  "Domain/application independence and declared host version checked",
);
