# 发布说明与验证资料归档

[English](README.md) | 中文

本参考定义每次发布随仓库交付的记录。它在现有发布流程之上补充面向用户的说明与可审阅证据，不重新定义版本、Tag、构建命令、注册表或审批设置。

## 版本索引

归档存在于 Tag 所指向的 Commit 后，把最新版本放在最前面。发布标识应链接到归档的 `README.md`，不得链接到移动分支。

| 发布版本 | 渠道 | 用户说明 | 验证资料 | 产品状态 |
|---|---|---|---|---|
| [yourbuddy-electron-v0.6.0](yourbuddy-electron-v0.6.0/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | y8 统一创作入口、双向编辑和草稿恢复 | Apple Silicon DMG 已验收，待发布 |
| [yourbuddy-electron-v0.5.7](yourbuddy-electron-v0.5.7/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | y8 公众号文章链接与编号尾注 | Apple Silicon DMG 已发布并验证 |
| [yourbuddy-electron-v0.5.6](yourbuddy-electron-v0.5.6/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | y8 公众号草稿排版、备份与回读核对 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.5](yourbuddy-electron-v0.5.5/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | y8 命令和 Skill、片库双向编辑、安装与签名更新 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.4](yourbuddy-electron-v0.5.4/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | 复用 Ego Lite、安装、Chrome 回退、插件源码与更新签名 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.3](yourbuddy-electron-v0.5.3/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | Agent 浏览器设置、插件源码、安装及更新签名 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.2](yourbuddy-electron-v0.5.2/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | 侧边对话分支、六项默认插件、原生助手与更新签名 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.1](yourbuddy-electron-v0.5.1/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | 共用会话目录、安装包与更新签名 | 单个 Apple Silicon DMG |
| [yourbuddy-electron-v0.5.0](yourbuddy-electron-v0.5.0/README.zh.md) | YourBuddy Electron 桌面端 | 已包含 | 更新后的 DMG、插件验收与冷重启 | 单个 Apple Silicon DMG |
| [yourbuddy-v0.4.19](yourbuddy-v0.4.19/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 源码、GUI 及公开源码 ZIP 已检查；首次原生验收失败 | 未发布；待完成原生恢复 |
| [yourbuddy-v0.4.18](yourbuddy-v0.4.18/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已验证预打包与原生启动、公开附件和线上网站 | 已发布 |
| [yourbuddy-v0.4.17](yourbuddy-v0.4.17/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 预备／原生验收、全部公开下载／签名、源码 ZIP 与在线网站已核验 | 已发布；限制已记录 |
| [yourbuddy-v0.4.16](yourbuddy-v0.4.16/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 完整输入预检通过；记录发行 Settings 生命周期失败 | 打包／发布前失败 |
| [yourbuddy-v0.4.15](yourbuddy-v0.4.15/README.zh.md) | YourBuddy 桌面版 | 已包含 | 已记录源码检查与预准备 peer 计数失败；标签保留 | 附件发布前失败 |
| [yourbuddy-v0.4.14](yourbuddy-v0.4.14/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 必需组件 fixture 检查失败；保留不可变标签 | 打包/发布前失败；接续版本 0.4.15 |
| [yourbuddy-v0.4.13](yourbuddy-v0.4.13/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录原生/浏览器验收及有限范围公开 Hash/签名 | 已发布；限制已记录 |
| [yourbuddy-v0.4.12](yourbuddy-v0.4.12/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录原生/浏览器验收与限定范围公开证据 | 已发布；下载限制已注明 |
| [yourbuddy-v0.4.11](yourbuddy-v0.4.11/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 运行 68 准备/原生验收、17 个公开下载、Hash、签名/Feed、源代码 ZIP 与双语网站均已检查 | 已发布；已记录剩余清单/恢复范围 |
| [yourbuddy-v0.4.10](yourbuddy-v0.4.10/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 运行 67 的 prepared/原生验收、全部 17 个公开下载、Hash、更新签名/Feed 及双语站点已检查 | 已发布；记录剩余原生恢复范围 |
| [yourbuddy-v0.4.9](yourbuddy-v0.4.9/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 运行 66 的 prepared 与 Offline 原生结果；记录剩余验收 | 已发布；验证归档不完整 |
| [yourbuddy-v0.4.8](yourbuddy-v0.4.8/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Agent Browser 样式、片库、公共产物、签名 Offline 更新包与发布 Bundle 重放 | 已发布，并在所述限制内独立检查 |
| [yourbuddy-v0.4.7](yourbuddy-v0.4.7/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Offline 自动更新 Payload、源码检查、Workflow 37172836595、16 个公开制品、选定 Hash、稳定 Updater 元数据与 Archive 访问 | 已发布并在声明范围内完成独立检查 |
| [yourbuddy-v0.4.6](yourbuddy-v0.4.6/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录官方 DSH 记录、发布恢复、源码检查、14 个公开产物、Hash、更新元数据、最新版本渠道、匿名 DMG 访问和 Bootstrap DMG 完整性 | 已发布并在声明范围内完成独立检查 |
| [yourbuddy-v0.4.5](yourbuddy-v0.4.5/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录源码检查与过期 DSH 发布元数据导致的失败 | 产物发布前失败；由 0.4.6 取代 |
| [yourbuddy-v0.4.4](yourbuddy-v0.4.4/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Issue #36-#38、Harbor 0.10.3、已修正的产品快照元数据、实际 Bundle 回归、14 个公开产物、Hash、Updater 元数据、DMG 完整性与 30 MB 门禁 | 已发布并在声明范围内完成独立检查 |
| [yourbuddy-v0.4.3](yourbuddy-v0.4.3/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录发布前检查与干净 Checkout 中的 Harbor Python 快照 Hash 失败 | 产物发布前失败；由 0.4.4 取代 |
| [yourbuddy-v0.4.2](yourbuddy-v0.4.2/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Better Sidebar 启动热修复与实际发布 Bundle 回归测试 | 候选版本；待核验发布 |
| [yourbuddy-v0.4.1](yourbuddy-v0.4.1/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Issue #35 启动、可选插件激活、工作台布局、组件签名与 30 MB Bootstrap 门禁检查 | 已发布；Better Sidebar 启动问题由 0.4.2 取代 |
| [yourbuddy-v0.4.0](yourbuddy-v0.4.0/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录 Bootstrap 与 Offline 渠道、30 MB 门槛、组件检查、搬移 Harbor Smoke、14 个公开制品、匿名 Hash、Updater Metadata、DMG 完整性与双语网站 | 已发布并在说明范围内完成独立检查 |
| [yourbuddy-v0.3.24](yourbuddy-v0.3.24/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录跨引擎 JSON 容器、Session 打开失败终态、重试操作、发布工作流、5 个公开产物、独立下载、Hash 与 Updater Metadata | 已发布并在说明范围内完成独立检查 |
| [yourbuddy-v0.3.23](yourbuddy-v0.3.23/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录源码终端生命周期、保留 Web Replay、按要求删除的覆盖、CI 基线失败、5 个公开产物、Checksum、Updater Metadata 与打包后交互限制 | 已发布并在说明范围内完成检查 |
| [yourbuddy-v0.3.22](yourbuddy-v0.3.22/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录独立下载的 DMG、打包后有界面浏览器、产品刷新回归、Node.js 24 发布工作流、5 个产物、校验和与 Updater Metadata | 已发布并在说明范围内完成独立检查 |
| [yourbuddy-v0.3.21](yourbuddy-v0.3.21/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录源码、独立下载的 DMG、打包后 macOS 有界面浏览器、5 个公开产物、校验和、Updater Metadata 与网站部署 | 已发布并在说明范围内完成独立检查 |
| [yourbuddy-v0.3.20](yourbuddy-v0.3.20/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录发布工作流与 5 个产物；后续首次使用发现 macOS Agent Browser Runtime 缺陷 | 已发布，Agent Browser 由 0.3.21 取代 |
| [yourbuddy-v0.3.19](yourbuddy-v0.3.19/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录源码检查与干净 Checkout 的快照 Hash 失败 | 产物发布前失败；由 0.3.20 取代 |
| [yourbuddy-v0.3.18](yourbuddy-v0.3.18/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录发布工作流、5 个公开附件、稳定 Updater 元数据、耗时与保留的原生安装限制 | 已在说明范围内发布 |
| [yourbuddy-v0.3.17](yourbuddy-v0.3.17/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 在声明限制内完整；已记录源码、CI、公开文件、Updater 签名、App 标识、产品来源、迁移运行时、官网与可下载归档；原生启动仍未验证 | 已发布并在声明限制内完成独立核验 |
| [yourbuddy-v0.3.16](yourbuddy-v0.3.16/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 部分完成；已记录源码、组装浏览器、公开文件、Updater 签名、App 标识、产品来源记录、迁移运行时、官网与可下载归档；交互录制待补 | 已发布并在声明限制内完成独立核验 |
| [yourbuddy-v0.3.15](yourbuddy-v0.3.15/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 在声明限制内完整；已记录源码、公开文件、Updater 签名、App 标识、生成的发布器模块、产品来源记录、迁移运行时、网站与可下载归档 | 已发布并在声明限制内完成独立核验 |
| [yourbuddy-v0.3.14](yourbuddy-v0.3.14/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已保留发布前检查与干净 Checkout 失败证据 | 在产物发布前失败；由 0.3.15 取代 |
| [yourbuddy-v0.3.13](yourbuddy-v0.3.13/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已保留发布前检查与失败 Workflow 证据 | 在产物发布前失败；由 0.3.15 取代 |
| [yourbuddy-v0.3.12](yourbuddy-v0.3.12/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录 Harbor 0.9.8 根因、源码与公开包回归、公开文件、Updater 签名、安装包 Adapter、网站与可下载归档；新的打包版 Historical Job 仍未验证 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.11](yourbuddy-v0.3.11/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、公开文件、Updater 签名、App 标识、Oil Creator 来源记录、迁移运行时、网站、可下载归档，以及保留的原生启动、安装包 WebView、OAuth、可选集成与真实模型限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.10](yourbuddy-v0.3.10/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、公开文件、Updater 签名、App 标识、产品来源记录、迁移运行时、官网、可下载归档，以及保留的原生启动、打包 WebView、OAuth 与真实模型限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.9](yourbuddy-v0.3.9/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、截图、CI、公开文件、Updater 签名、App 标识、迁移运行时、官网、可下载归档，以及保留的原生启动、打包 WebView、OAuth 与真实模型限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.8](yourbuddy-v0.3.8/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、公开文件、Updater 签名、App 标识、迁移运行时、官网、可下载归档，以及保留的原生启动、打包 WebView、OAuth 与真实模型限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.7](yourbuddy-v0.3.7/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、截图、公开文件、Updater 签名、App 标识、来源记录补丁、迁移运行时、官网、可下载归档与原生启动跳过 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.6](yourbuddy-v0.3.6/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、公开文件、更新签名、App 标识、迁移运行时、官网、可下载归档与原生启动跳过；产品限制保持明确 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.5](yourbuddy-v0.3.5/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录源码、CI、公开文件、更新签名、App 标识、迁移运行时、官网、可下载归档与原生启动跳过；保留安装包 WebView 与真实 OAuth 限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.4](yourbuddy-v0.3.4/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；记录七张历史源码图、公开产物、更新签名、迁移运行时、隔离启动、官网与可下载归档；保留可视窗口限制 | 已发布并在声明范围内完成独立核验 |
| [yourbuddy-v0.3.3](yourbuddy-v0.3.3/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已记录公开产物、校验和、Updater 元数据与认证启动；保留窗口截图和 Updater 安装限制 | 已发布并在声明范围内完成独立验证 |
| [yourbuddy-v0.3.2](yourbuddy-v0.3.2/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；提供不可变证据与已核验下载；保留真实浏览器限制 | 已发布并完成独立验证 |
| [yourbuddy-v0.3.1](yourbuddy-v0.3.1/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已完成；提供不可变证据与验证资料下载 | 已发布并独立验证 |
| [yourbuddy-v0.3.0](yourbuddy-v0.3.0/README.zh.md) | YourBuddy 桌面应用 | 已包含 | 已保留发布前与失败证据 | 在产物发布前失败；由 0.3.1 取代 |

首个条目使用[可复制的发布目录](_template/README.zh.md)。

## 现有发布渠道

各渠道的既有文件仍是版本、命令与发布方式的权威来源。归档目录使用完整发布 Tag 命名，避免相互独立的版本线发生冲突：`docs/releases/<release-tag>/`。

| 渠道 | 发布标识 | 现有流程 | 需要核验的发布结果 |
|---|---|---|---|
| YourBuddy Electron 桌面应用 | `yourbuddy-electron-vX.Y.Z` | [Electron 发布指南](../../apps/desktop-yourbuddy/README.zh.md)与[发布工作流](../../.github/workflows/yourbuddy-electron-release.yml) | 独立 DMG，或已公证 DMG、签名更新产物及已验证的 Electron 更新源 |
| YourBuddy Tauri 桌面应用 | `yourbuddy-vX.Y.Z` | [桌面发布指南](../../apps/desktop-tauri/README.zh.md)与 [macOS 工作流](../../.github/workflows/desktop-release.yml) | GitHub Release 中的 DMG、带签名的更新归档及签名、`SHA256SUMS.txt` 和稳定更新 Manifest |
| DSH 包与文档 | `dsh-vX.Y.Z` | [npm 打包工作流](../../.github/workflows/release.yml)、[手动 npm 发布](../../.github/workflows/release-publish.yml)和[文档部署](../../.github/workflows/docs-pages.yml) | npm 上已发布的版本与文件、安装后 Smoke，以及可以访问的文档站点 |
| Vendored Cordis 包 | `vendor-<package>-vX.Y.Z` | [Vendor 打包工作流](../../.github/workflows/release-vendor.yml)和[手动 npm 发布](../../.github/workflows/release-vendor-publish.yml) | npm 上每个计划发布的包版本及其注册表完整性 |
| Python SDK 与运行时 | `python-vX.Y.Z` | [Python 贡献者指南](../../python/development.zh.md)、[GitHub 发布](../../.github/workflows/python-release.yml)和 [GitLab 发布](../../.gitlab-ci.yml) | 每个选定 PyPI 注册表中的 SDK 与全部目标运行时 Wheel 包，以及安装 Wheel 包后的 Smoke |

当次发布未涉及的渠道在版本页中标记为不适用。不得为了让归档看似完整而运行无关发布家族。

YourBuddy 产品官网使用 GitHub 稳定的最新 Release 与 Release 历史 URL，因此普通桌面发布不需要官网 Commit 或部署。只有产品指南发生变化时才更新站点；产品官网与 SDK 文档工作流仍与桌面产物发布相互独立。

## 单版本归档

YourBuddy Tauri 在干净的 `master` 上运行 `pnpm release:yourbuddy:prepare -- X.Y.Z`；该命令不联网，会更新版本源，并创建双语归档、索引、配对记录与发布说明草稿。发布前必须替换全部自动生成的 `TODO`。其他渠道把 `docs/releases/_template/` 复制到 `docs/releases/<release-tag>/`。`README.md`、`README.zh.md` 及其配对记录必须保持完整；只在确有有用资料时创建 `screenshots/` 与 `evidence/`。

```text
docs/releases/<release-tag>/
  README.md
  README.zh.md
  README.i18n.yaml
  screenshots/
  evidence/
```

版本页是完整验证报告的真源。渠道专用发布说明可以重复其界面需要的简短用户摘要，然后链接到不可变证据 Commit 中的本归档。

## 面向用户的发布说明

开头回答四个问题：改了什么、解决了什么用户问题、用户在哪里找到它，以及如何体验。先使用产品语言描述可观察行为，再介绍实现名称或提交历史。

适用时说明安装或升级步骤、支持的平台与版本、迁移或数据影响、兼容性限制及已知限制。省略某一项只表示它不适用，不代表已经在未说明的情况下完成验证。

## 证据记录

每个验证场景记录：

- 日期、本地时间与时区；
- 准确的发布标识、版本与 Commit；
- 环境，包括操作系统、架构、相关依赖与外部服务；
- 受测构建：源码 Checkout、本地构建包、候选发布版本或正式发布产品；
- 证据来源：本次发布实测，或已明确标记的历史资料；
- 数据分类：合成数据或经过脱敏的真实数据；
- 模型或服务分类：Mock、受控服务或具名真实供应商；
- 编号操作、预期结果、实际结果与状态；
- 相对证据链接，以及所有失败、恢复操作、跳过原因或未验证范围。

场景状态使用 `passed`、`failed`、`skipped` 或 `not verified`。源码测试不能验证正式安装包，Mock 不能验证真实供应商，组件测试不能验证完整产品旅程。只能陈述记录中的观察直接支持的结论。

若桌面 Release 改动 `WebviewUrl::External` Shell、运行时 Capability、Permission 或应用 Command，JavaScript `invoke` Stub 只能作为 Bridge 证据。资料必须记录真实 Tauri Runtime Authority 结果，并从打包后的 WebView 操作每个受影响 Control；缺失的安装包覆盖必须保留在未验证范围内，且不能支撑“这些 Control 已通过”的结论。

## 截图、日志与敏感数据

当相关状态有助于他人评估产品旅程时，记录操作前、执行中、结果和失败恢复等状态。截图没有数量指标：非 UI 改动可以改用命令输出、日志、校验和、包元数据或可下载产物证据。

使用清晰可读的 PNG 或 WebP，并通过相对链接配上简短说明。受限文本日志应记录命令、退出状态与相关输出；源码与 CI 运行使用固定到 Commit 或具体运行的链接。历史截图必须保留历史标记，不能作为本次实测。

提交或上传前检查每个文件。凭据、Token、账号标识、个人信息、私有业务内容、代理凭据与私有路径不得进入 Git 历史或发布附件。在仓库外创建脱敏副本，只添加该副本；不得先添加敏感原图，再尝试删除。

## 发布与不可变链接

打 Tag 前，完成版本归档并更新本索引，检查全部相对链接与图片渲染，并确认下载资料解压后包含文档列出的文件。现有文档检查可以辅助发现 Markdown 完整性问题，但不能证明发布状态或所记录的产品行为。

当现有渠道支持附件时，使用该机制提供独立的 `<release-tag>-verification.zip`。否则链接不可变 Tag 自动提供的源码下载归档，并说明验证目录在该归档中的位置。公开发布页应链接到包含图集和归档的 Commit，不得链接到移动分支。

发布后，在产品的真实目的地核验：根据渠道下载并检查或安装桌面产物、查询并安装 npm 或 PyPI 包、打开已部署文档。记录实际检查过的公开 URL、文件名、版本、Hash、更新元数据和安装后行为。工作流绿色或只有已上传的工作流产物都不能证明发布完成。

不得移动公开 Tag 或替换已发布安装包来修补归档。已发布字节或面向用户的结论需要修正时，应发布新版本。

## 交付状态

每个版本页与交接说明分别报告：

- **产品发布状态：**哪些渠道和产品文件确实可以下载或安装、哪些失败、哪些不适用。
- **验证资料归档状态：**完整、部分完成或缺失；可用时附上证据 Commit 与下载位置；部分完成或缺失时逐项列出待补资料，并在已知时说明下一步。
- **站点同步状态：**YourBuddy 记录待同步、已部署待核验、已部署且已核验或失败，附官网 Commit、工作流运行、线上 URL 与待核验项；无关渠道标为不适用。
- **未验证范围：**全部跳过、失败、仅有历史资料、仅测源码、仅测特定平台、仅测 Mock 或其他未实测结论。

交付清单属于复制后的版本页。共享的 [_template](_template/README.zh.md)必须保持未勾选，避免它被误认为某个版本的证据。

## 流程范围

这是一项文档与证据约定，不增加自定义校验脚本、CI 要求、人工审批、凭据流程或重复发布命令。
