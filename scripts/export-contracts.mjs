import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import {
  CompanySchema,
  AnalysisSchema,
  DiscussionSchema,
  SkillDefinitionSchema,
  ChangeCommandSchema,
} from "../src/core/contracts.js";
import { templates } from "../src/core/skills.js";
await mkdir("contracts", { recursive: true });
for (const [name, schema] of Object.entries({
  company: CompanySchema,
  analysis: AnalysisSchema,
  discussion: DiscussionSchema,
  skill: SkillDefinitionSchema,
  change: ChangeCommandSchema,
}))
  await writeFile(
    `contracts/${name}.v2.schema.json`,
    JSON.stringify(z.toJSONSchema(schema), null, 2) + "\n",
  );
for (const [i, t] of templates().entries()) {
  const path = `skills/${i === 0 ? "bank-pb" : "profitable-pe"}`;
  await mkdir(path, { recursive: true });
  await writeFile(`${path}/SKILL.md`, t.markdown);
}
console.log("Published v2 JSON Schemas and importable industry Skills");
