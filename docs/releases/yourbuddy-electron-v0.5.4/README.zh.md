# YourBuddy Desktop 0.5.4

[English](README.md) | 中文

## 用户说明

请智能体打开网页。YourBuddy 会优先连接 Mac 上的 [Ego Lite](https://lite.ego.app/)，在任务空间中打开网页。你可以在浏览器窗口查看操作，继续前请确认当前登录的账号。

未安装时，选择「安装 Ego Lite」将应用下载到 `~/Applications` 并完成设置，也可以选择「使用 Chrome」。如果取消、提示超时、首次设置未完成或安装失败，YourBuddy 会尝试使用已安装的 Chrome 或兼容浏览器，使用独立的资料目录。完成设置后，重启 YourBuddy 即可再次尝试 Ego Lite。[浏览器选择和自定义配置](../../user/product/plugins/ego-browser.zh.md)

从 0.5.3 升级时，待更新就绪且任务结束后，按 **⌘Q** 退出并重新打开 YourBuddy。首次安装请将 [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.4) 内的应用拖到「应用程序」。仅支持 Apple Silicon Mac。应用使用临时签名，未经 Apple 公证。

## 验证记录

本地测试于 2026 年 12 月 27 日 13:55（上海时间）在 macOS 27.3 arm64 上开始。候选版本采用 [YourBuddy](https://github.com/istarwyh/yourbuddy/commit/d75b0475039bbac1b46e3a3d5f1d9e34625bf328) 和 [DSH 0.3.0-rc.5](https://github.com/deepseek-ai/deepseek-harness/commit/42235f1263a2e7bd2e07617d27f498dcbb77a261)。两个隔离的桌面配置均通过成品应用的 Host 工具访问本地测试页，读取快照，点击快照中的按钮，再次读取快照并检查运行时路径。

| 场景 | 状态 | 实测结果 |
|---|---|---|
| 复用已运行的 Ego Lite | passed | 临时命令入口转发到本机现有的 0.6.5.39 助手程序。Host 使用随包提供的桥接脚本。原生命令行从同一任务空间读到了点击后的随机值。浏览器保持打开，未创建 Chrome 资料目录。 |
| 导航前回退 | passed | 模拟的原生命令以状态码 74 退出。Host 选用内置启动器，在真实 Google Chrome 中完成相同操作，使用独立的临时资料目录，测试后关闭该浏览器。 |
| 安装提示和应用复制 | passed | 使用测试标题和较短的超时检查了[英文](screenshots/en-dialog.png)和[中文](screenshots/zh-dialog.png)提示。下载官方 arm64 DMG，将 0.6.6.28 安装到临时目录，未启动该副本。修复挂载点短暂占用的问题后，复测通过，映像已卸载，临时文件已清理。 |
| 浏览器选择与生命周期 | passed | [安装器](../../../apps/desktop-yourbuddy/product/ego-lite-install.test.mjs)和[运行时](../../../apps/desktop-yourbuddy/product/ego-lite.test.mjs)共 12 项测试全部通过，覆盖并发安装、显式配置、旧版本地适配和取消操作。 |
| 旧版适配迁移 | passed | 首次构建仍引用缺失的本地脚本。修正配置值和 macOS 路径别名的识别后，保留旧设置且移除本地脚本的测试配置成功使用内置适配器。 |
| 安装与重启 | passed | [DMG 安装测试](../../../apps/desktop-yourbuddy/smoke-install.mjs)验证了模拟的 0.5.3 升级、回环登录、六项默认插件、浏览器设置保存和冷启动后的草稿恢复。 |
| 读取签名更新 | passed | 正式版更新读取器向 0.5.2 和 0.5.3 提供 0.5.4，0.5.4 和 0.5.5 忽略该更新。 |

[Agent 浏览器预览提示](screenshots/native-window.png) · [测试命令与结果](checks.txt)

## 源码和发布状态

[Ego Browser 源码包](yourbuddy-0.5.4-ego-browser-0.18.0-source.tar.gz)包含插件、桌面端修改、许可证和构建说明。272 项校验全部通过。离线打包和从 TypeScript 重新编译两种方式生成的插件均与发布构建所用的插件逐字节一致。[第三方声明](../../../YOURBUDDY_NOTICES.md)

[标签源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.4.zip) 包含这份档案。

## 发布后验证

GitHub 已将 [0.5.4](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.4) 标为 Latest。匿名下载的 [DMG](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.4/yourbuddy-desktop-0.5.4-mac-arm64.dmg) 与实测安装包逐字节一致，磁盘映像校验通过。匿名接口首次请求触发限流，返回 HTTP 403。额度恢复后返回 HTTP 200，公开更新签名的验证结果及适用版本与上表一致。公开标签 ZIP 内的发布说明、截图、测试记录和插件源码与[标签提交](https://github.com/istarwyh/yourbuddy/commit/0d42965b5fc0ed79891680aee9525a05adb099fe)一致，单独下载的插件源码包也与归档文件一致。

[网站部署](https://github.com/istarwyh/yourbuddy/actions/runs/52067672832)完成后，已确认[中文](https://istarwyh.github.io/yourbuddy/plugins/ego-browser/)和[英文](https://istarwyh.github.io/yourbuddy/en/plugins/ego-browser/)指南均已显示 Ego Lite 安装选项。两种语言的下载页和版本页均指向 GitHub Latest。

回退到 Chrome 时，测试中原先关闭的「Agent 浏览器」页签未自动打开。手动打开后，在配置的共享测试空间中看到了点击后的页面标题。Host 已在打开预览前完成网页操作。

未验证全新安装后的首次设置。未让新用户完成账号设置、导入凭据或调用付费模型。模拟升级确认未覆盖真实设备的在线升级。本次发布不含 Intel Mac、Windows 和 Linux。

`yourbuddy-desktop-0.5.4-mac-arm64.dmg` · 465,022,119 字节 · SHA-256 `d3713099d7d2acc8a75a3476b58f5880b17b401bfe4675866cefd315d286fd3f`
