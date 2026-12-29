# DSH 财报持续研究

A 股财报、新闻、研究判断和估值的持续工作台。插件版本 **0.4.0**，开发基线为已安装 **DSH 0.4.0-rc.1**。

- React 组件化面板、响应式布局、交互财务趋势图、三情景估值、历史 PE/PB 分位和数据健康。
- 简短的支持／风险卡片，来源按需展开；新闻支持利好、利空、中性及待研判筛选。
- 侧边研究对话与修订审阅；DSH 主对话也可通过工具讨论、取数、提出修改。
- 行业估值 Skill 支持 Markdown 导入、停用、恢复、版本化及对话修订；内置 14 份可导入研究模板。
- 主观观察点持续跟踪，下一期财报进入后续复核；原始证据与历史判断保留。
- DSH 原生每日调度，面板可调整时间、停用和检查执行记录。
- 严格 JSON 数据契约、版本冲突检查、证据关联和用户确认，Agent 不直接写数据库。

查看[安装和使用说明](docs/quick-start.md)。新版首页汇总所有追踪公司，详情可查看 PE/PB 分位、带提示框的财报图和日／周／月 K 线。

## 使用

在 DSH 侧栏打开「财报研究」→ 添加六位证券代码 → 更新／解读财报。选择或导入行业 Skill，在侧边审阅后确认。后续讨论修改先形成提案，只有确认后才影响正式判断。

主对话示例：「读取招商银行的财报研究档案」「讨论这家银行的 ROE 是否企稳」「为当前行业方法增加资本约束的考虑，先生成提案」。工具包含 earnings_list/get/add/refresh/analyze/discuss/propose/tracking/status 及 earnings_skill_templates/import/set；没有自动确认工具。

## 从 npm 安装或升级

Windows x64 版 DSH 完整退出后，在 PowerShell 中执行以下命令。旧版 DSH 0.2.1-rc.3 对应插件 0.3.0。升级前建议先在「历史」导出档案。

```powershell
$dsh = Join-Path (Read-Host 'DSH 安装目录') 'resources\runtime\cli\bin\dsh.cmd'
& $dsh plugin --profile desktop add dsh-plugin-earnings-tracking@0.4.0 --registry=https://registry.npmjs.org/ --ignore-scripts
```

## 开发与离线安装

```powershell
npm ci --ignore-scripts
npm run verify
npm run pack:local
node scripts/verify-distribution.mjs '<DSH安装目录>'
& '<DSH安装目录>\resources\runtime\cli\bin\dsh.cmd' plugin --profile desktop add '<绝对路径>\dsh-plugin-earnings-tracking-0.4.0.tgz' --offline --ignore-scripts
```

Windows 若提示文件占用，正常退出 DSH 后安装，再重新打开。安装包捆绑 PDF 解析与契约校验依赖；当前离线产物面向 Windows x64。前端使用宿主 React，构建器 esbuild 不进入宿主运行依赖。没有引用旧 DSH 源码或修改宿主内部数据库。

源代码：`src/ui` 为组件、图表、状态 Hook 和独立 CSS；`src/core` 为财务规则与数据契约；`src/application` 为研究工作流；`src/adapters` 为宿主、公开数据与 PDF 适配。

- [数据契约与存储](docs/data-contract.md)
- [升级兼容约束](docs/compatibility.md)
- [安装版本接口](docs/dsh-integration.md)
- [行业 Skill 示例](skills/bank-pb/SKILL.md)

公开数据来自东方财富财务／公告、腾讯行情和新浪公司新闻备用源。新闻不保证全量覆盖；有正文才作为分析证据。自动估值支持 PE、PB 和已确认输入的行业倍数。DCF、rNPV、SOTP 作为研究方法使用。定时任务需要 DSH 运行，模型使用用户已配置路由。框架倍数是需审阅的假设，不自动把新闻情绪转换成价格。

## 主分支自动发布

推送到 `main` 后，[GitHub Actions](https://github.com/lz6060788/dsh-plugin-earnings-tracking/actions/workflows/publish.yml) 在 Windows x64 上安装锁定依赖、构建、测试并检查压缩包，再通过 npm Trusted Publishing 发布到 [npm](https://www.npmjs.com/package/dsh-plugin-earnings-tracking)。工作流使用 OIDC 获取短期凭据。仓库不需要配置 npm 令牌。

- `package.json` 指定版本下限。它高于 npm 的 `latest` 时，按指定版本发布。否则自动增加线上补丁号。发布只改构建目录，不回写主分支。
- 工作流串行运行，已被后续提交取代的排队任务会跳过。重新运行当前已发布的提交不会产生新版本。发布后检查 `latest`、归档完整性以及 `releaseCommit`。
- 若更改仓库名称或工作流文件名，需要同步更新 npm 可信发布设置。升级宿主前请先运行上面的隔离安装测试，再调整兼容范围。
