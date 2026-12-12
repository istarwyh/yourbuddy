# 默认插件组合

[English](index.md) | 中文

各桌面版本的内置插件不同。可在[下载页](../download.zh.md)核对已安装的应用。

## YourBuddy Desktop

Electron 版内置工作台、编码和内容创作预设、番茄钟、自媒体工作台及上游 Codex 子代理。安装包的具体内容以所选版本的发布说明为准。

## Tauri 版

| 插件 | 默认集成的理由 |
|---|---|
| [Codex Auth](codex-auth.zh.md) | 将已有账号连接到模型、搜索与图片能力 |
| [Better Sidebar](better-sidebar.zh.md) | 在主工作区使用文件、终端、预览、差异、任务与插件页面 |
| [Ego Browser](ego-browser.zh.md) | 通过实时画面和人工接管操作真实浏览器 |
| [Claude Design](../../../../apps/desktop-tauri/product/claude-design-adapter/README.zh.md) | 创建未发送的 Design 草稿，并在应用内托管编辑器打开产物 |
| [Context Doctor](context-doctor.zh.md) | 理解上下文成本、重复内容与被遮蔽技能 |
| 上下文洞察（`dsh-context`） | 跨会话查看上下文组成与用量 |
| 自媒体工作台（`dsh-media-desk`） | 管理灵感、内容和发布日历 |
| [Oil Creator](oil-creator.zh.md) | 以普通项目文件夹组织本地视频、图文与人工检查后的发布草稿 |
| [Plugin Marketplace](marketplace.zh.md) | 安装前发现并了解扩展 |
| [Harbor Evolution](harbor-evolution.zh.md) | 用任务证据支持诊断与受控改进 |

这些是 YourBuddy 选择的独立外部项目，不属于 DeepSeek Harness 官方默认发行组合。Harbor Self Evolving 是 Y8 维护者本人深度开发的独立项目。预装不代表已登录、服务可用或全部可选功能已经开启。

Claude Design 使用 YourBuddy 已配置的默认模型。预准备 Chromium 路径已验证；真实模型生成、原生导出/保存与冷启动 Session 恢复仍需验收。托管 LAN Share 不可用。使用前阅读适配器指南：内置包保留混合许可条款，上游关于 Anthropic 来源材料的许可声明仍未解决。

## Tauri 版的其他组成

YourBuddy 自有 Personal Workbench 提供[品牌、网络、更新与重启设置](../settings.zh.md)。仓库内 Codex Subagent 提供[明确任务委派](../workspace.zh.md)，与 Codex Auth 的主模型接入不同。Harbor Skill 与 Python Adapter 是配套组成，无需当作额外产品重复安装。

## 更新与权限

内置快照随 YourBuddy 发行升级，用户新增包分别维护。市场 Topic 与 Star 不代表安全审查，安装代码拥有 Host 权限。使用前阅读各插件前提与[产品声明](../../../../YOURBUDDY_NOTICES.md)。

## 下一步

已安装的能力仍可能需要账号、工作目录或评测环境。先阅读对应插件的使用前提；默认组合不够时，按[扩展 Y8](../develop.zh.md)选择已有扩展、Skill 或插件开发。
