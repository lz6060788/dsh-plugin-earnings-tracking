// The 0.2.1-rc.3 public Typert registry contract; no imports from a DSH checkout.
import contract from "./contract.cjs";
export const { methods, descriptors } = contract;
export function registerRemote(ctx, application) {
  const receiver = {};
  for (const method of methods)
    receiver[method] = async (request, signal) =>
      application[method](request, { origin: "owner-ui", signal });
  receiver.typertRemote = Object.freeze({
    service: receiver,
    serviceKey: "earnings",
    namespace: "earnings",
  });
  ctx.provide("earnings", receiver);
  // Endpoints have no delegated resource grants; the gateway therefore admits only owner peers.
  ctx.effect(() =>
    ctx.typert.register({
      package: "dsh-plugin-earnings-tracking",
      face: "host",
      model: {},
      schemas: [],
      invocations: descriptors,
    }),
  );
}
