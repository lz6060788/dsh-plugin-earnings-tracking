import { build } from "esbuild";
import {
  readFile,
  mkdir,
  writeFile,
  copyFile,
  readdir,
} from "node:fs/promises";
import { Script } from "node:vm";
import { templates } from "../src/core/skills.js";
const manifest = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const result = await build({
  entryPoints: ["src/ui/entry.jsx"],
  bundle: true,
  write: false,
  format: "cjs",
  platform: "browser",
  target: "chrome120",
  external: ["react"],
  loader: { ".css": "text" },
  jsx: "transform",
  minify: true,
  legalComments: "none",
});
const bundle = `/* DSH public client-package adapter 0.2.1-rc.3 */\nwindow.__ModuleLoader__.load({id:${JSON.stringify(manifest.name)},factory(require){const module={exports:{}};const exports=module.exports;\n${result.outputFiles[0].text}\nreturn module.exports;}});`;
new Script(bundle);
await mkdir("dist", { recursive: true });
await writeFile("dist/client.js", bundle);
for (const template of templates()) {
  const dir = "skills/" + template.slug;
  await mkdir(dir, { recursive: true });
  await writeFile(dir + "/SKILL.md", template.markdown + "\n");
}
await mkdir("dist/licenses", { recursive: true });
for (const name of ["echarts", "zrender", "tslib"]) {
  for (const file of await readdir("node_modules/" + name))
    if (/^(LICENSE|NOTICE|CopyrightNotice)(\.txt)?$/i.test(file))
      await copyFile(
        "node_modules/" + name + "/" + file,
        "dist/licenses/" + name + "-" + file,
      );
}
for (const file of await readdir("node_modules/echarts/licenses"))
  await copyFile(
    "node_modules/echarts/licenses/" + file,
    "dist/licenses/echarts-" + file,
  );
console.log(`Built ${manifest.name} / React components + scoped CSS`);
