// DSH 0.4 accepts model tool calls as a batch of JSON-encoded arguments.
export async function executeTool(
  ctx,
  { name, arguments: args, callId, signal },
) {
  const { results } = await ctx.tools.execute({
    calls: [{ name, id: callId, arguments: JSON.stringify(args) }],
    signal,
  });
  if (results.length !== 1 || results[0].callId !== callId)
    throw new Error("Unexpected DSH tool result");
  return results[0].result;
}
