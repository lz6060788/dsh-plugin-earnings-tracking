# 兼容性与升级

唯一实测基线为已安装 DSH 0.4.0-rc.1。插件 API 仍在预览阶段，不承诺未来升级无需适配；manifest 只声明已验证版本。

依赖方向：UI → Remote DTO；DSH / 数据适配器 → 应用服务 → 纯业务规则与 Zod 契约。核心不接触宿主 Context、文件路径或网络，前端不导入其他宿主插件的内部组件。构建脚本只封装公开 client-package 加载协议。无 DSH / React 副本。

公开宿主依赖集中于 src/adapters/dsh：tools、storage.domain、typert、llm、agentDefaultModel、schedule、sessionController。存储版本与业务 schemaVersion 分离。缺少模型时可保留数据事实；缺少调度时拒绝创建计划；失败不回写成功。

v2 对旧记录迁移保留报告、原文、研究、讨论与历史；原阈值规则留在 migration 记录，当前观察点改为主观描述。已确认估值迁移为「已确认的原估值框架」Skill，保留原假设。迁移前备份本插件档案，不复制凭据。未知未来记录版本拒绝覆盖。

宿主升级后先在隔离 DSH_HOME 安装真实包，检查组件加载、工具 JSON 输出、Remote 严格编解码、存储重启、模型结构化回复、原生计划创建／更新／投递／关闭，再扩展 engines.dsh；不要绕过版本校验。Windows 原生 PDF 模块可能占用目录，升级前正常退出 DSH。关闭研究任务应在面板完成，直接卸载插件不会替用户删除已经存在的宿主计划。

已核验的 npm 构建／校验方案依据 [esbuild](https://esbuild.github.io/getting-started/) 与 [Zod](https://zod.dev/basics) 官方文档，依赖精确锁定。运行时 Node 来自已安装 DSH；本机开发 Node 22.17 低于 PDF 包要求，会产生引擎警告，真实宿主验收使用 Node 24.22.3。
