// Public storage-domain descriptor. Validation stays plugin-owned and versioned.
import { migrateCompany } from "../../core/contracts.js";
export async function openRepository(ctx) {
  const schema = { parse: migrateCompany };
  const domain = await ctx.storage.domain.open({
    name: "earnings_research",
    version: 1,
    layout: "per-record",
    tables: { companies: { valueSchema: schema } },
  });
  const table = domain.table("companies");
  return {
    list: () => [...table.entries()].map(([, v]) => schema.parse(v)),
    get: (id) => {
      const value = table.get(id.replaceAll(".", "_"));
      return value ? schema.parse(value) : null;
    },
    async save(company) {
      const parsed = schema.parse(company);
      await table.put(company.id.replaceAll(".", "_"), parsed);
    },
    close: () => domain.close(),
  };
}
