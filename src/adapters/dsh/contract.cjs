// Explicit, versioned boundary shared by Host and Client. No host implementation imports.
const fields = {
  list: {},
  capabilities: {},
  skillTemplates: {},
  importSkill: {id:'s',markdown:'m',expectedRevision:'i'},
  setSkill: {id:'s',skillId:'s',enabled:'b',expectedRevision:'i'},
  get: { id: "s" },
  exportCompany: { id: "s" },
  add: { code: "s" },
  refresh: { id: "s", kind: "s?" },
  runJob: { id: "s", kind: "s?" },
  analyze: { id: "s" },
  discuss: { id: "s", message: "s" },
  propose: { id: "s", expectedRevision: "i", reason: "s?", change: "o" },
  decide: {
    id: "s",
    proposalId: "s",
    digest: "s",
    expectedRevision: "i",
    decision: "s",
  },
  configureJob: {
    id: "s",
    kind: "s",
    enabled: "b",
    time: "s?",
    expectedGeneration: "i?",
  },
};
function parseRequest(method, input) {
  const value = input ?? {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("请求必须是对象");
  const shape = fields[method];
  for (const key of Object.keys(value))
    if (!Object.hasOwn(shape, key)) throw new Error(`未知参数 ${key}`);
  for (const [key, type] of Object.entries(shape)) {
    const v = value[key];
    if (v === undefined && type.endsWith("?")) continue;
    const kind = type[0];
    if(kind==='m'&&(typeof v!=='string'||!v.trim()||v.length>24000))throw new Error('Skill 内容须为 24 KB 以内文本');
    if (kind === "s" && (typeof v !== "string" || !v.trim() || v.length > 6000))
      throw new Error(`参数 ${key} 必须是有效文本`);
    if (kind === "i" && (!Number.isSafeInteger(v) || v < 0))
      throw new Error(`参数 ${key} 必须是非负整数`);
    if (kind === "b" && typeof v !== "boolean")
      throw new Error(`参数 ${key} 必须是布尔值`);
    if (kind === "o" && (!v || typeof v !== "object" || Array.isArray(v)))
      throw new Error(`参数 ${key} 必须是对象`);
  }
  if (JSON.stringify(value).length > 60000) throw new Error("请求过大");
  return value;
}
const methods = Object.keys(fields);
const descriptors = methods.map((method) => ({
  id: `dsh-plugin-earnings-tracking#earnings/${method}`,
  service: "earnings",
  namespace: "earnings",
  method,
  invocation: { kind: "direct" },
  parameters: [
    {
      name: "request",
      wire: "request",
      source: "json",
      codec: {
        mode: "strict",
        typeSymbol: `Earnings_${method}_Request_v1`,
        create: () => ({ parse: (input) => parseRequest(method, input) }),
      },
    },
  ],
  cancellation: { parameter: "signal" },
  result: { mode: "src-json" },
}));
module.exports = { methods, descriptors, parseRequest };
