# YourBuddy Desktop 0.5.2

[English](README.md) | 中文

## 用户说明

等主会话收到第一条回复，再从工作台打开**侧边对话**。分支继承已有消息，有独立的草稿。若之前已关闭这个插件，可点**安装并启用**，直接复用 DMG 中的副本。

桌面配置档默认开启**侧边对话、时间线、语音输入、语音朗读、会话搜索、自动电脑操作**，可在**插件**中逐项关闭。所有智能体都能检索同一工作目录的历史会话，结果可能发送给模型。时间线默认替代待办工具，定时报告可能额外消耗 Token。云端语音按用量计费，本地识别需下载 SenseVoice 模型。随包的自动电脑操作助手需在 macOS 中授权。详见[插件设置及关闭方法](../../user/product/plugins/index.zh.md)。

任务完成、更新就绪后，按 **⌘Q** 正常退出，再打开应用。首次安装请从 [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.2) 将应用拖入「应用程序」。仅支持 Apple Silicon Mac，应用使用临时签名，未经 Apple 公证。从 0.5.0 直接升级时，[独立目录的原文件](../yourbuddy-electron-v0.5.1/README.zh.md)仍保留在原处，不自动合并。

## 验证摘要

本地检查于 2026-12-13 23:29（Asia/Shanghai）开始，使用 macOS 15.6.1 arm64。候选包基于 [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/commit/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87) 和 [YourBuddy 补丁](../../../apps/desktop-yourbuddy/patches)。[标签源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.2.zip) 的 `docs/releases/yourbuddy-electron-v0.5.2/` 包含本记录。

同一个隔离配置档中，[0.5.1 显示参数错误](screenshots/sidechat-051.png)，[0.5.2 打开分支并独立编辑草稿](screenshots/sidechat-052.png)。

| 步骤 | 状态 | 观察结果 |
|---|---|---|
| 1. 重新打开 0.5.1 的测试会话 | 通过 | 复现 `pluginManager/listBundles` 缺少参数的错误。换包后从原标签页打开分支，草稿彼此独立。重载后分支恢复，日志中的用户消息、助手回复与主会话一致。 |
| 2. 关闭侧边对话，重启后从工作台重新启用 | 通过 | 重启后仍为关闭状态。阻断外部 HTTP 请求时，按钮直接启用了随包副本。[适配器测试](../../../apps/desktop-yourbuddy/product/sidebar.test.mjs)还覆盖了缺包及安装目标选择。 |
| 3. 检查自动电脑操作的 macOS 组件 | 通过 | 首次打包缺少助手。在 DSH 生成文件清单前引入官方发行包后，组件正常运行。包内助手保留上游签名。 |
| 4. 从 [DMG 安装并运行](../../../apps/desktop-yourbuddy/smoke-install.mjs) | 通过 | 配置档里六个默认项各出现一次，运行时诊断显示六项均已启动。检查首启确认、回环登录、工作台布局、内置插件、自媒体工作台及冷重启。 |
| 5. 检查更新签名 | 通过 | 生产更新读取器在 0.5.1 接受此更新，在 0.5.2 和 0.5.3 忽略它。 |

这份发布前记录不含公开下载、真实模型和云端语音请求、录音、macOS 授权或真实应用控制。[本地验证](../../tech/202612/local-validation.zh.md) · [第三方声明](../../../YOURBUDDY_NOTICES.md)

`yourbuddy-desktop-0.5.2-mac-arm64.dmg` · 464,944,769 字节 · SHA-256 `f0c4b1ca1aa332136ce95daf95167baf1bded26212bb43c5ab55cb47227c3d17`
