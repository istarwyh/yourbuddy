# YourBuddy Desktop 0.5.0

[English](README.md) | 中文

- 发行标识 `yourbuddy-electron-v0.5.0`
- 产品通道 Apple Silicon 版 YourBuddy Desktop
- 归档状态 草稿
- 构建来源 [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)

## 用户发布说明

YourBuddy Desktop 开始一条新的 Electron 发行线。在 Apple Silicon Mac 上安装完整 DMG，即可使用工作台、编码与内容创作预设、番茄钟、Media Desk 和 Codex 子代理。安装包内含 DSH 运行时及已选插件。侧栏帮助随包提供本地使用说明。

首次启动会创建全新配置档。新版使用专属数据目录和更新源。安装后，通过验收的更新会在后台下载，并在合适的退出或下次启动时安装。连接在线模型账号前也可以使用本地功能。

本地测试包在 Apple Silicon 的 macOS 15.6.1 上完成验证。本版 Media Desk 支持本地素材、草稿和排期。独立的 Codex Auth 主模型提供方和既有 Oil Creator 发布集成暂未随包交付。

## 验证摘要

| 场景 | 状态 | 测试构建 | 证据 |
|---|---|---|---|
| 全新安装与随包插件 | 通过 | 本地 0.1.4，macOS 15.6.1 arm64 | 从 DMG 安装，切换预设，启动与暂停番茄钟，冷重启后重开 Media Desk 草稿。 |
| 登录与工作台就绪 | 通过 | 本地 0.1.4 和回环模拟账号 | 授权返回 YourBuddy。重启后登录状态保留，工作台在模拟替换后完成首启确认。 |
| 更新故障恢复 | 通过 | 本地 0.1.4 和回环模拟更新目标 | Squirrel 拒绝临时签名后，应用重开工作台，同一进程发现下一候选。 |
| 公证安装包与签名更新替换 | 待验证 | 公开 0.5.0 候选待生成 | 需要 Developer ID 签名、公证、全新安装及签名替换验收。 |

本地验证在 2026-12-13（Asia/Shanghai）进行，使用模拟账号、模型及更新目标验证本机应用行为。受测版本及验证范围见实现记录。[本地验证](../../tech/202612/local-validation.zh.md)

## 交付状态

公开 0.5.0 构建和发布验证归档尚待完成。生成候选包需要 Developer ID 证书和 Apple 公证凭据。公开下载和更新源需要实测，本版成为最新发行前还需同步产品下载说明。

真实在线提供方登录、两个使用同一 Developer ID 签署的版本之间成功替换，以及其余插件移植均未纳入本地验收。
