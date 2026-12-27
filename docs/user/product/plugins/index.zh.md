# 默认插件组合

[English](index.md) | 中文

YourBuddy Desktop 和 Tauri 版各自使用独立的插件配置档。两款应用共用哪些会话，详见[下载页](../download.zh.md)。

## YourBuddy Desktop

DMG 内置下列插件、编码与内容创作预设、番茄钟和 Codex 子代理。打开设置即可看到 GPT Auth 和插件市场。从 0.5.0 升级后，请在[当前配置档](../troubleshooting.zh.md)中重新核对已选插件。

## DeepSeek Harness 官方插件

从 0.5.2 起，YourBuddy 默认启用以下六项。打开**插件**，关掉不需要的功能，按提示重启即可。在当前桌面配置档中主动停用的插件，升级后仍会保持关闭。

| 插件 | 怎么用 | 数据、权限与费用 |
|---|---|---|
| [侧边对话](better-sidebar.zh.md) | 先在主会话发一条消息，再在工作台选择**侧边对话 → 新建对话**。 | 新标签页继承主会话上下文，后续回复留在分支中。 |
| 时间线 | 点输入框上方的进度条查看任务树。任务树默认替代待办清单。 | 任务进行时，定时报告可能额外调用当前模型并消耗 Token。 |
| 语音输入 | 允许麦克风访问。点麦克风开始录音，再点一次将转写文字填入草稿。 | 「自动」模式下，已登录 DeepSeek 或配置其 API Key 时，录音会发送到 DeepSeek 云端并计费。如需在本机识别，请在插件设置中选择本地识别并下载 SenseVoice。 |
| 语音朗读 | 登录 DeepSeek 或配置其 API Key，点已完成回复下方的喇叭。 | 回复会分段发送给 DeepSeek，按提交的字符数计费。提前停止播放，已请求的部分仍会计费。 |
| 会话搜索 | 询问之前会话里做过的决定。侧边栏搜索方式不变。 | **所有智能体**都可以搜索和读取工作目录完全相同的历史会话。搜索结果可能发送给当前模型。历史记录含敏感内容时，请先停用此插件。 |
| 自动电脑操作 | 要操作真实应用，请在 macOS「隐私与安全性」中为 `DSH Computer Use.app` 授予辅助功能和屏幕录制权限。 | 启用插件不会自动授予系统权限。窗口文字和截图可能发送给模型。两项权限都可以在系统设置中撤销。 |

窗口宽度超过 768 像素时，每个会话的第一棵任务树会自动展开侧栏。想让侧栏保持收起，请在**插件 → 时间线 → 任务跟踪**中关闭**自动打开侧栏**。只想看任务树时，可在同一页关闭**定时报告 → 生成定时报告**。

## 社区插件

| 插件 | 默认集成的理由 |
|---|---|
| [Codex Auth](codex-auth.zh.md) | 将已有账号连接到模型、搜索与图片能力 |
| [Better Sidebar](better-sidebar.zh.md) | 在主工作区使用文件、终端、预览、差异、任务与插件页面 |
| [Ego Browser](ego-browser.zh.md) | 在 Ego Lite 窗口中查看智能体操作并沿用登录状态，或使用独立的 Chrome 配置文件 |
| [Claude Design](../../../../apps/desktop-tauri/product/claude-design-adapter/README.zh.md) | 创建未发送的 Design 草稿，并在应用内托管编辑器打开产物 |
| [Context Doctor](context-doctor.zh.md) | 理解上下文成本、重复内容与被遮蔽技能 |
| 上下文洞察（`dsh-context`） | 跨会话查看上下文组成与用量 |
| 自媒体工作台（`dsh-media-desk`） | 管理灵感、内容和发布日历 |
| [Oil Creator](oil-creator.zh.md) | 以普通项目文件夹组织本地视频、图文与人工检查后的发布草稿 |
| [Plugin Marketplace](marketplace.zh.md) | 安装前发现并了解扩展 |
| [Harbor Evolution](harbor-evolution.zh.md) | 用任务证据支持诊断与受控改进 |

这些是 YourBuddy 选择的独立外部项目，不属于 DeepSeek Harness 官方默认发行组合。Harbor Self Evolving 是 Y8 维护者本人深度开发的独立项目。预装不代表已登录、服务可用或全部可选功能已经开启。

Claude Design 使用 YourBuddy 已配置的默认模型。预准备 Chromium 路径已验证；真实模型生成、原生导出/保存与冷启动 Session 恢复仍需验收。托管 LAN Share 不可用。使用前阅读适配器指南：内置包保留混合许可条款，上游关于 Anthropic 来源材料的许可声明仍未解决。

## 工作台与运行环境

[工作台设置](../settings.zh.md)提供品牌、网络与重启选项。Codex 子代理处理[明确委派的任务](../workspace.zh.md)，可独立于 GPT Auth 使用。DMG 已带齐 Harbor 技能、Python 运行时和适配器。部分评估仍需 Docker 引擎或模型账号。

## 更新与权限

内置快照随 YourBuddy 发行升级，用户新增包分别维护。市场 Topic 与 Star 不代表安全审查，安装代码拥有 Host 权限。使用前阅读各插件前提与[产品声明](../../../../YOURBUDDY_NOTICES.md)。

## 下一步

已安装的能力仍可能需要账号、工作目录或评测环境。先阅读对应插件的使用前提；默认组合不够时，按[扩展 Y8](../develop.zh.md)选择已有扩展、Skill 或插件开发。
