# YourBuddy Desktop 0.5.1

[English](README.md) | 中文

## 用户说明

退出 Tauri 版，启动 YourBuddy Desktop，打开原项目文件夹。桌面应用和随包的 `dsh` 命令恢复使用 `~/Library/Application Support/YourBuddy/dsh-home`，可直接读取格式兼容的历史会话和本地附件。如列表缺少项目，请把原文件夹重新添加为工作区。避免用两个版本同时编辑同一会话。

**0.5.0 新建的会话将不再显示在列表中。** `YourBuddy Desktop/dsh-home` 下的原文件和插件配置保留在原处，不会自动合并。请备份两处目录。如需访问这些会话，可使用 [0.5.0](../yourbuddy-electron-v0.5.0/README.zh.md)。Electron 偏好和更新状态保存在原位置。[数据目录与恢复](../../user/product/troubleshooting.zh.md)

更新就绪且任务完成后，按 **⌘Q** 正常退出，再打开应用。首次安装或菜单中没有「检查更新」时，从 [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.1) 将应用拖入「应用程序」。仅支持 Apple Silicon Mac，使用临时签名，未经 Apple 公证。

## 验证摘要

本地验证于 2026-12-13 16:35–16:44（Asia/Shanghai）在 macOS 15.6.1 arm64 上运行。候选包基于 [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/commit/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87) 和 [YourBuddy 补丁](../../../apps/desktop-yourbuddy/patches)。[标签源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.1.zip) 的 `docs/releases/yourbuddy-electron-v0.5.1/` 包含本记录。私人会话数据不随包发布。

| 步骤 | 状态 | 观察结果 |
|---|---|---|
| 1. 安装 DMG 并运行[安装验收](../../../apps/desktop-yourbuddy/smoke-install.mjs) | 通过 | 已校验镜像、应用标识、版本与签名。桌面端和无界面 CLI 在共享目录创建配置档。Electron 保留独立偏好目录。 |
| 2. 用隔离副本打开兼容的历史会话 | 通过 | 安装包界面展示了历史会话和消息正文。DSH 读取了三个格式版本的兼容日志。DSH 逐个读出会话引用的本地图片，摘要全部一致。样本中没有普通文件附件。 |
| 3. 打开不兼容的 v3 日志 | 失败 | DSH 在转换时拒绝异常的轮次顺序。原文件保留。共享目录不能保证所有历史格式都可读。 |
| 4. 备份两个目录后启动本机安装版 | 通过 | 应用进程打开了原目录。会话文件、附件和 0.5.0 独立目录的内容与备份逐字节一致。 |
| 5. 验证登录和未登录的配置档 | 通过 | 回环登录测试最初停在「账户」页。脚本改为明确选择「通用设置」后通过。在阻断外部请求时检查设置、工作台、随包插件、自媒体工作台和冷启动。 |
| 6. 校验更新签名并模拟首次启动 | 通过 | 正式更新读取逻辑向 0.5.0 提供新版，0.5.1 和 0.5.2 忽略该更新。模拟替换后，工作台确认启动。 |

这份发布前记录未覆盖公开下载、真实账号与模型调用，也未遍历所有插件和附件。参见[本地验收](../../tech/202612/local-validation.zh.md)与[第三方说明](../../../YOURBUDDY_NOTICES.md)。

`yourbuddy-desktop-0.5.1-mac-arm64.dmg` · 463,403,170 字节 · SHA-256 `5d8bc05982ffeec982c0a2cf6ef382d1fbbee18c8d7e02c3b6317835d9af8860`
