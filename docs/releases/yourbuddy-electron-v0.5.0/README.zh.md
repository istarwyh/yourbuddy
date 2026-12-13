# YourBuddy Desktop 0.5.0

[English](README.md) | 中文

- 发行标识 `yourbuddy-electron-v0.5.0`
- 产品通道 Apple Silicon 版 YourBuddy Desktop
- 构建来源 [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub 发行与 DMG 下载](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## 用户发布说明

更新后的 0.5.0 DMG 包含[内置插件](../../user/product/plugins/index.zh.md)和 Harbor 的 Python 环境。如果已安装的 0.5.0 应用菜单没有「检查更新」，请退出后用新 DMG 覆盖一次。原有 Electron 配置档会保留。重新打开设置即可看到 GPT Auth 和插件市场。

在 Apple Silicon Mac 上打开 DMG，将 **YourBuddy Desktop.app** 拖入**应用程序**。首次启动会在独立的数据目录中建立新配置档。连接在线模型账号前即可使用本地工作台功能。应用采用临时签名，未经 Apple 公证。macOS 可能会拦截首次启动从网上下载的应用。[Apple 安全打开应用指引](https://support.apple.com/102445)

应用在后台下载并校验更高稳定版的完整 DMG，任务空闲且更新就绪时，按 **⌘Q** 退出即可安装。隐藏窗口不会安装。也可以从应用菜单检查更新并选择重启安装。请保持安装目录可写，预留镜像和解包空间。[更新与恢复](../../tech/202612/release-updates.zh.md) · [旧版 YourBuddy 0.4.19 发行页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

侧栏提供片库、作品、自媒体工作台和上下文洞察。输入框旁可打开 Context Doctor。宽屏下，文件、Git、终端、Agent Browser 与片库在中间工作台打开，右侧保留对话。拖动分隔线调整宽度，点击**收起工作台**或按 **⌥⌘B** 切换至完整对话。再次打开可继续编辑。macOS 菜单栏可显示窗口、配置关闭行为、重启或退出。通用设置可定制工作台、查看权限、配置代理和管理随包的 `dsh` 命令。新会话沿用 DSH 的工作区内修改权限。

## 验证摘要

本次复测覆盖完整 DMG、安装、冷启动、工作台和插件冒烟测试，以及下列升级场景。未变更插件的专项结果沿用[上次构建](https://github.com/istarwyh/yourbuddy/commit/dbaf70241be44fb6f20ecc9f3bb85adf66b7c869)的记录。

| 场景 | 状态 | 测试构建 | 证据 |
|---|---|---|---|
| DMG 镜像和应用包 | 通过 | 0.5.0，macOS 15.6.1 arm64 | `hdiutil verify` 校验镜像通过。从 DMG 安装的应用通过深度严格签名检查，版本和标识与预期一致。 |
| 工作台与冷重启 | 通过 | 0.5.0，macOS 15.6.1 arm64 | 验证标准配置档和隔离的新配置档，检查帮助、双预设、番茄钟、侧栏文件读取、桌面设置、个性化持久化、检查更新菜单及稳定版更新接口。 |
| 自动升级 | 本地验证 | 0.4.99 → 0.5.0，macOS arm64 | 使用隔离密钥和回环源，实测一次后台下载、退出后原子替换、冷启动确认、设置保留和旧副本清理。篡改镜像后，应用拒绝下载结果，保留原版。 |
| 公开更新通道 | 通过 | 本地 0.4.99 → 公开 0.5.0，macOS arm64 | 隔离的测试客户端从 GitHub Latest 读取签名，只下载一次正式 DMG，退出替换后重开工作台，设置保留。应用资源与正式构建一致。通过标签和 Latest 匿名下载的 DMG 均与本地文件逐字节一致。 |
| 断网恢复 | 通过 | 0.4.99 → 0.5.0，macOS arm64 | 下载后关闭测试更新源，退出时推迟安装，离线仍可重开原工作台。更新源恢复后延迟 6.5 秒响应，应用复用已暂存的副本，退出安装，重开后清理旧包。 |
| 更新与恢复 | 通过 | macOS arm64 | 87 项更新相关测试通过。实测替换工具的退出、重新打开、启动失败回退、后续恢复和标识不符场景。核对正式 DMG 中的更新地址和公钥，用客户端验证签名说明、同版本跳过和防降级。 |
| 工作台与 Better Sidebar | 通过 | 0.5.0，macOS arm64 | 拖动分隔线、保存文件、核对 Git 差异、执行终端命令并读取文件。全屏、收起至零宽度、恢复标签和输入草稿、重新开会话保持收起。布局与侧栏相关的 171 项测试通过。 |
| 文档预览 | 通过 | 0.5.0，macOS arm64 | 直接打开 0.4.19 的 PDF、DOCX、PPTX、XLSX 样本，未触发下载。字体替换可能影响排版，表格查看使用缓存值。 |
| Codex Auth 与子代理 | 本地验证 | 0.5.0，macOS arm64 | 修复设备码丢失、图片大小限制与生成图片归类。使用模拟登录命令和本地模型响应，实际调用随包子代理进程，检查搜索、生成图片后的下一轮、图片列表和任务完成信号。 |
| Ego Browser | 通过 | 0.5.0，macOS arm64 | 修复保存设置时报错。修改超时并读回，检查后台进程，用浏览器工具访问本地页面。 |
| Context Doctor 与上下文洞察 | 通过 | 0.5.0，macOS arm64 | 核对 AGENTS.md 的字节数与 Token 统计，读取会话汇总和技能列表。 |
| 插件市场 | 本地验证 | 0.5.0，macOS arm64 | 修复内置版本空白。在新包刷新并核对版本。另用隔离的 0.5.0 和本地包源验证安装、升级、卸载及每次重启后的实际功能。 |
| Oil Creator 与片库 | 通过 | 0.5.0，macOS arm64 | 片库在工作台打开。修复快速切换草稿时丢失最后一次修改的问题，重新打开核对脚本、视频与字幕。 |
| Design 与作品 | 通过 | 0.5.0，macOS arm64 | 检查未发送草稿、编辑画板并核对落盘内容和 HTML 预览。 |
| 自媒体工作台 | 通过 | 0.5.0，macOS arm64 | 编辑带图内容、排期、导出，冷重启后核对草稿。 |
| Harbor Evolution | 通过 | 0.5.0，macOS arm64 | 切换项目，读取面板与技能注册状态，用内置 Python 命令创建并校验快照。 |
| 菜单栏与组件 | 本地验证 | 0.5.0，macOS arm64 | 实测中英文菜单、隐藏与恢复、关闭偏好持久化、组件状态和番茄钟启动计数。退出和重启仅核对发出的请求。 |
| 外部依赖 | 未实测 | 0.5.0 | 未进行真实账号登录、在线模型调用、对外发布、Docker 评估、系统通知送达或从正式 0.5.0 向下一公开版本升级。通知授权可打开系统设置，应用内不读取或请求通知权限。Ego Browser 需要本机兼容的 Chromium 浏览器。设计组件许可见[第三方声明](../../../YOURBUDDY_NOTICES.md)。 |

2026-12-13（Asia/Shanghai）替换的 `yourbuddy-desktop-0.5.0-mac-arm64.dmg` 大小为 463,403,806 字节。SHA-256 为 `129f79b173ed9b92717c848c1bf63efc0f99e66e5a92c4aa86027f379c091707`。[构建提交](https://github.com/istarwyh/yourbuddy/commit/c5fbf97a3d16809d2863c68491125854efb58f98)。原标签仍指向首次构建。[原型验证与范围](../../tech/202612/local-validation.zh.md)
