# YourBuddy Desktop 0.5.0

[English](README.md) | 中文

- 发行标识 `yourbuddy-electron-v0.5.0`
- 产品通道 Apple Silicon 版 YourBuddy Desktop
- 构建来源 [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub 发行与 DMG 下载](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## 用户发布说明

YourBuddy Desktop 基于 DeepSeek Harness 桌面端开始新的 Electron 发行线。一个 DMG 内含 DSH 运行时、工作台、编码与内容创作预设、番茄钟、Media Desk 和 Codex 子代理。侧栏帮助随包提供本地使用指引。

在 Apple Silicon Mac 上打开 DMG，将 **YourBuddy Desktop.app** 拖入**应用程序**。首次启动会在独立的数据目录中建立新配置档。连接在线模型账号前即可使用本地工作台功能。应用采用临时签名，未经 Apple 公证。macOS 可能会拦截首次启动从网上下载的应用。[Apple 安全打开应用指引](https://support.apple.com/102445)

升级时请下载新 DMG，替换 **YourBuddy Desktop.app**。0.5.0 不提供应用内更新。[旧版 YourBuddy 0.4.19 发行页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

Media Desk 支持本地素材、草稿和排期。独立的 Codex Auth 主模型提供方和原 Oil Creator 发布集成暂未随包交付。

## 验证摘要

| 场景 | 状态 | 测试构建 | 证据 |
|---|---|---|---|
| DMG 镜像和应用包 | 通过 | 0.5.0，macOS 15.6.1 arm64 | `hdiutil verify` 校验镜像通过。从 DMG 安装的应用通过深度严格签名检查，版本和标识与预期一致。 |
| 本地安装与冷重启 | 通过 | 0.5.0，macOS 15.6.1 arm64 | 用标准配置档打开已安装的应用，拦截外部代理请求。检查随包帮助、两个预设、番茄钟面板及应用内更新入口已关闭。退出后重新进入工作台。 |
| 草稿与账号回调 | 原型通过 | 0.1.4，macOS 15.6.1 arm64 | 重启后 Media Desk 可重开本地草稿，回环模拟账号保留登录状态。 |
| 签名替换与真实模型提供方登录 | 超出本次发行验证范围 | 0.5.0 | 本版使用手动安装与升级。 |

0.5.0 DMG 大小为 361,479,256 字节。SHA-256 为 `eab26033e73af0ab237d42d8f10dbaba79e203995c3318a05f0e316c05ddd0ab`。本地验证于 2026-12-13（Asia/Shanghai）进行。[原型验证与范围](../../tech/202612/local-validation.zh.md)
