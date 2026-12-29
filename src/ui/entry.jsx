import React from "react";
import { Page } from "./page.jsx";
import contract from "../adapters/dsh/contract.cjs";
import { Icon } from "./components.jsx";
const PANEL = "earnings-tracking";
export const inject = ["slots", "remote"];
export async function apply(ctx) {
  await ctx.remote.$mount({
    package: "dsh-plugin-earnings-tracking",
    descriptors: contract.descriptors,
  });
  ctx.inject(["remote.earnings"], (ready) =>
    ready.slots.inject("main", () =>
      ready.slots.register(
        {
          name: "main",
          key: PANEL,
          inject: () => ({ api: ready.remote.earnings }),
        },
        Page,
      ),
    ),
  );
  ctx.slots.inject("sidebar.panellist", () =>
    ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL,
        order: 30,
        label: () => "财报研究",
      },
      () => <Icon />,
    ),
  );
}
