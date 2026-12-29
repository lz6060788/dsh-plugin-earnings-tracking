# 数据契约 v2

所有正式数据经过 `src/core/contracts.js` 校验，JSON Schema 位于 `contracts/`。Agent 仅能填写严格的 Analysis / Discussion 命令对象，不能写存储文件、传任意 SQL 或修改整个公司对象。未知字段、越界文本、伪造证据 ID、失效引用与过期版本会拒绝采用。

| 逻辑表 | 主键 / 关联 | 维护规则 |
| --- | --- | --- |
| companies | code.EX | 公司身份、研究版本、证据版本 |
| reports / documents / events | id + companyId | 外部事实、原文、发布日期、获得时间、来源与内容摘要；重述留历史 |
| research | companyId + revision | 简短摘要、正反面因素；每点有 evidenceIds |
| theses / validations | thesisId + period | 主观描述、下期观察内容、后续综合评价与证据；不强制阈值 |
| skills | id + companyId | 行业方法版本、模型、说明、可选情景；版本不可就地覆盖 |
| proposals | id + baseRevision + baseEvidenceRevision | before / change / digest / 状态；用户确认后原子采用 |
| revisions / analyses / discussions | id + companyId | 当时快照、模型路由、采用来源与讨论上下文 |
| jobs / runs | jobId + generation + occurrence | 原生计划、执行状态、错误、投递去重 |

存储使用 DSH 公开的 `storage.domain`：`earnings_research/companies`，每家公司是一次原子写入的聚合记录，逻辑表在聚合内维护。这样确认一份提案时，正式结论、Skill 状态和版本快照一起提交，避免跨表只写入一半。这里没有额外启动 SQL 服务，也不借用 DSH 内部数据库。导出包含按逻辑表组织的 `tables`（含 companyId 外键）及原始 `aggregate`，可进入后续数据库管线。

协议分层：UI/工具严格请求参数 → 应用服务业务校验 → 领域行校验 → 公共存储适配器。主对话只有“提出修改”能力；确认入口仅面板所有者 Remote 可调用，工具清单不暴露确认命令。

v1 → v2 迁移保留财报、原文、讨论、提案与历史快照；旧阈值命题转为主观观察，并在 `migration` 保存原命题及验证结果。未来未知 schemaVersion 拒绝读取/覆盖。`storage.domain.version` 保持 1（存储布局未变），业务记录 `schemaVersion` 为 2。旧插件不支持读取 v2，回退需使用升级前备份，而不能混用两个写入版本。

行业 Skill 是受限研究方法，不是可执行代码。支持 `.md` 文件或文本导入。Front matter: name、industry、version、model（见 skill.v2.schema.json 枚举），正文为方法说明；可选 `valuation` JSON 代码块指定三个区间。导入、停用、重新启用、对话修改均生成提案；确认才生效。停用使当前估值暂停，历史仍可回溯。模板倍数仅是起点，需要逐公司审阅。


0.3.0 对原档案增量读取：旧记录缺少 candles 时作为 null 打开。日线以 companyId + date 唯一，保存不复权 OHLC、成交量（手）、数据源、读取时间。周月线和 MA 按需计算。peHistory 继续保存原供应商的 pe 与 pb，PE/PB 分位以最新历史交易日同源倍数分别比较 3／5 年有效样本。升级前导出原档案，以便回退旧程序。

数值模型分两类。PE/PB 使用档案数据；正常化PE、P/EV、P/NAV、EV/EBITDA、EV/Sales 需要每股基准 input.perShare、基准日 asOf 和可复核来源 source。后两种另需 bridgePerShare（净债务、少数权益等净索偿/股），权益价值取 max(0, 倍数 × 每股基准 − 每股净索偿)。DCF、rNPV、SOTP 通过 framework:null 表示研究方法；不会生成自动区间。所有模型的修订仍需提案确认。
