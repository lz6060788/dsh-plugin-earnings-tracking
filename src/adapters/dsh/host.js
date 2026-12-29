import manifest from "../../../package.json" with { type: "json" };
import { randomUUID, createHash } from "node:crypto";
import { createResearchService } from "../../application/service.js";
import { registerTools } from "./tools.js";
import { openRepository } from "./storage-adapter.js";
import { registerRemote } from "./remote-adapter.js";
import { createModel } from "./llm-adapter.js";
import { createScheduler } from "./schedule-adapter.js";
import { PublicData } from "../public-data.js";

export const name = "earnings-tracking";
// storageDomain is the public readiness token in DSH; the facility is accessed on storage.domain.
export const inject = ["tools", "storage", "storageDomain", "typert"];

/** Register effects in the plugin lifetime; unloading releases every contribution. */
export async function apply(ctx) {
  const repository = await openRepository(ctx);
  const scheduler = createScheduler(ctx);
  const research = createResearchService({
    version: manifest.version,
    repository,
    data: new PublicData(),
    model: createModel(ctx),
    scheduler,
    clock: () => new Date().toISOString(),
    id: randomUUID,
    digest: (value) =>
      createHash("sha256").update(JSON.stringify(value)).digest("hex"),
  });
  let reconciling = Promise.resolve();
  ctx.effect(() => async () => {
    await research.dispose();
    await reconciling;
    await repository.close();
  });
  await research.recover();
  registerTools(ctx, research);
  registerRemote(ctx, research);
  const reconcile = () => {
    reconciling = reconciling
      .catch(() => {})
      .then(() => research.reconcile())
      .catch((error) => ctx.logger.warn(`earnings tracking: ${error.message}`));
  };
  ctx.inject(["schedule", "sessionController"], (child) => {
    child.effect(() => scheduler.onChange(reconcile));
    reconcile();
  });
}
