export function createScheduler(ctx) {
  return {
    available: () =>
      Boolean(ctx.get("schedule") && ctx.get("sessionController")),
    async ensureSession(company) {
      if (company.sessionId) return company.sessionId;
      const result = await ctx.get("sessionController").create({});
      return result.sessionId;
    },
    async create(company, job) {
      return ctx.get("schedule").create(company.sessionId, {
        title: `财报研究 · ${company.name} · ${job.kind}`,
        prompt: `财报研究插件任务 ${job.id}（代次 ${job.generation}）。实际抓取由插件监听 DSH 投递回执后执行。请勿再次抓取或调用研究工具；本条仅是宿主调度投递记录，研究结果以财报研究看板为准。`,
        ...(job.onceSeconds
          ? { after_seconds: job.onceSeconds }
          : { daily: { time: `${job.time}:00`, time_zone: "Asia/Shanghai" } }),
      });
    },
    async list() {
      return ctx.get("schedule").catalog();
    },
    async remove(company, id) {
      const r = await ctx
        .get("schedule")
        .delete({ sessionId: company.sessionId, id });
      if (r.code && r.code !== "schedule_not_found") throw new Error(r.code);
      return r;
    },
    async update(company, id, time, job) {
      const records = await ctx
        .get("schedule")
        .list({ sessionId: company.sessionId });
      const expected = records.find((x) => x.id === id);
      if (!expected) throw new Error("底层任务已不存在，请关闭后重新开启");
      const result = await ctx.get("schedule").update({
        sessionId: company.sessionId,
        id,
        expected,
        prompt: `财报研究任务 ${job.id}（代次 ${job.generation}），由插件处理投递回执，勿重复抓取，结果见看板。`,
        change: {
          kind: "daily",
          daily: { time: `${time}:00`, time_zone: "Asia/Shanghai" },
        },
      });
      if (result.code) throw new Error(`调度修改失败：${result.code}`);
      return result.record;
    },
    async history(company, id) {
      const r = await ctx
        .get("schedule")
        .history({ sessionId: company.sessionId, id, limit: 50 });
      return r;
    },
    onChange: (callback) => ctx.on("schedule/changed", callback),
  };
}
