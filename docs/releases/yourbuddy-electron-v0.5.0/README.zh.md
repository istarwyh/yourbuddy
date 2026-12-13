# YourBuddy Desktop 0.5.0

[English](README.md) | 中文

- 发行标识 `yourbuddy-electron-v0.5.0`
- 产品通道 Apple Silicon 版 YourBuddy Desktop
- 构建来源 [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub 发行与 DMG 下载](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## 用户发布说明

更新后的 0.5.0 DMG 包含[内置插件](../../user/product/plugins/index.zh.md)和 Harbor 的 Python 环境。已装第一版 0.5.0 的用户请退出应用，用新 DMG 替换同名应用。重新打开设置即可看到 GPT Auth 和插件市场。

在 Apple Silicon Mac 上打开 DMG，将 **YourBuddy Desktop.app** 拖入**应用程序**。首次启动会在独立的数据目录中建立新配置档。连接在线模型账号前即可使用本地工作台功能。应用采用临时签名，未经 Apple 公证。macOS 可能会拦截首次启动从网上下载的应用。[Apple 安全打开应用指引](https://support.apple.com/102445)

升级时请下载新 DMG，替换 **YourBuddy Desktop.app**。0.5.0 不提供应用内更新。[旧版 YourBuddy 0.4.19 发行页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

侧栏提供片库、作品、自媒体工作台和上下文洞察。输入框旁可打开 Context Doctor。右侧栏提供文件、Git 和 Agent Browser，终端在底部面板。通用设置可定制工作台、查看权限、配置代理和管理随包的 `dsh` 命令。新会话沿用 DSH 的工作区内修改权限。

## 验证摘要

| 场景 | 状态 | 测试构建 | 证据 |
|---|---|---|---|
| DMG 镜像和应用包 | 通过 | 0.5.0，macOS 15.6.1 arm64 | `hdiutil verify` 校验镜像通过。从 DMG 安装的应用通过深度严格签名检查，版本和标识与预期一致。 |
| 工作台与冷重启 | 通过 | 0.5.0，macOS 15.6.1 arm64 | 验证标准配置档和隔离的新配置档，检查帮助、双预设、番茄钟、侧栏文件读取、桌面设置、个性化持久化及更新入口禁用。 |
| 内置扩展 | 通过 | 0.5.0，macOS arm64 | 读取 Codex 模型目录和本机状态，打开市场与两个上下文插件，保存片库脚本，开始未发送的设计草稿，重启后重开排期草稿。Ego Browser 成功访问本地页面。运行 CLI 和 Harbor 命令后签名仍然有效。 |
| 外部依赖 | 未实测 | 0.5.0 | 未进行真实账号登录、在线模型调用、对外发布、Docker 评估、系统通知送达或签名自动替换。Ego Browser 需要本机兼容的 Chromium 浏览器。设计组件许可见[第三方声明](../../../YOURBUDDY_NOTICES.md)。 |

2026-12-13（Asia/Shanghai）替换的 `yourbuddy-desktop-0.5.0-mac-arm64.dmg` 大小为 463,310,133 字节。SHA-256 为 `f9d9bfab5a764e021d77a0e3661dd0150913ad7d87e27669a0da7f821be6a912`。[构建提交](https://github.com/istarwyh/yourbuddy/commit/f6d2fec89936dfd9562444c8c2e47423fe08170c)。原标签仍指向首次构建。[原型验证与范围](../../tech/202612/local-validation.zh.md)
