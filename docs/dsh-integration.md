# 安装版本接入

DSH 0.4.0-rc.1，Windows x64。使用宿主自带 CLI `resources/runtime/cli/bin/dsh.cmd`，宿主 Node 24.22.3。

- 工具测试使用批量调用 `tools.execute({ calls, signal })`，每个调用包含 id、name 和 JSON 字符串 arguments，按顺序读取 results 中的 result。
- 注入 tools、storage、storageDomain、typert。storageDomain 是就绪令牌，实例从 storage.domain 访问。
- storage.domain.open：earnings_research，layout per-record，companies 表；键 600036_SH，业务 ID 600036.SH。
- Host 提供 earnings 服务，显式注册 Typert 描述；Client 等待 remote.$mount 完成与 remote.earnings 就绪，再注册 main 和 sidebar.panellist 插槽。
- Remote 请求启用 strict codec；无 delegated resource grants，仅所有者界面可调用确认入口。
- 工具结果必须是纯 JSON；undefined 不允许出现在 Host 工具返回值中。Agent 只拿精简研究投影，不传完整 PDF 到主对话。
- llm.prepareCall 使用当前 agentDefaultModel，流式收集正文，严格解析输出；一轮格式修复后仍错误则拒绝采用。行业方法文本不具有执行或授权能力。
- schedule.create 使用 daily.time=HH:mm:ss、daily.time_zone=Asia/Shanghai；update 传完整 expected 记录并进行 CAS 更新。监听 schedule/changed，按 lastDelivery 与任务代次去重执行。
- 插件卸载释放注册与订阅，等待执行完成并关闭存储。停用任务会撤销计划，并使旧代次结果失效。

测试入口 scripts/installed-host.mjs 接受安装目录与隔离 DSH_HOME；--live 验证公开数据和真实定时投递。它只用于验收，不作为插件运行依赖。实际资料、凭据、会话和临时测试配置均不打入 npm 安装包。
