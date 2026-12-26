# YourBuddy Desktop 0.5.3

[English](README.md) | 中文

## 用户说明

在「设置」中打开 [Agent 浏览器](../../user/product/plugins/ego-browser.zh.md)，指定本机的 Chrome、Chromium、Brave 或 Edge。在「性能与回收」中设置空闲回收时间。请智能体打开一个公开网页，在侧栏查看操作，需要时可以接手。

Ego Browser 从 0.8.5 升级到 0.18.0。桌面端随包提供配套的 Ego Lite、预览进程和扩展，仍需本机安装浏览器。Better Sidebar、Context、插件市场、Harbor 和 Design 也已更新。以前关闭过自动电脑操作的用户，升级后仍保持关闭。

从 0.5.2 升级时，等任务完成且更新就绪，按 **⌘Q** 正常退出后再打开。首次安装或没有「检查更新」菜单时，从[发行页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.3)下载 DMG，将应用拖入「应用程序」。仅适用于 Apple Silicon Mac。应用使用临时签名，未经 Apple 公证。直接从 0.5.0 升级时，[旧目录的会话](../yourbuddy-electron-v0.5.1/README.zh.md)保留在原处，不会自动合并。

## 验证摘要

2026 年 12 月 26 日 23:23（Asia/Shanghai）开始验证，环境为 macOS 27.3 arm64。在隔离目录使用合成数据与本地模拟服务，检查由 [YourBuddy 产品代码](https://github.com/istarwyh/yourbuddy/commit/eead83ab35e459024ee62e3df0d7c48f98b16320) 与 [DSH 0.3.0-rc.5](https://github.com/deepseek-ai/deepseek-harness/commit/42235f1263a2e7bd2e07617d27f498dcbb77a261) 生成的 0.5.3 候选包。Electron 使用固定上游的 Node.js 24.22.3、pnpm 11.28.5 和 Python 3.12.14。

| 操作和预期结果 | 状态 | 实际观察 |
|---|---|---|
| 1. 在临时 Chrome 中点击按钮，检查页面快照 | 通过 | 使用同一插件的独立运行时，按钮文字由 Press 变为 42，随后正常关闭浏览器。 |
| 2. [安装 DMG](../../../apps/desktop-yourbuddy/smoke-install.mjs)，检查启动与重启 | 通过 | 模拟 0.5.2 的更新交接，确认启动成功。检查应用身份、签名、六项默认功能、工作台和终端，冷启动后可重新打开自媒体草稿。 |
| 3. [保存浏览器设置](../../../apps/desktop-yourbuddy/product/extensions-smoke.mjs)，检查 Host 返回值 | 通过 | 在侧栏打开 Agent 浏览器，将空闲回收时间设为 7 分钟，保存接口返回 7。[设置页面截图](screenshots/agent-browser.png) |
| 4. 已关闭的自动电脑操作在迁移后保持关闭 | 通过 | 在安装包中迁移模拟的 0.5.2 配置，再次冷启动后，Host 仍返回 `ui-cua.enabled=false`。 |
| 5. 使用[更新读取器](../../../apps/desktop-yourbuddy/patches/99b-dmg-updater.patch)检查签名和版本选择 | 通过 | 0.5.1、0.5.2 接受更新，0.5.3、0.5.4 忽略本次更新。 |
| 6. [并发调用浏览器工具](../../../apps/desktop-tauri/scripts/ego-browser-tool-session.test.mjs)，切换工具模式 | 通过 | 两个原始工具均等待前一会话释放浏览器。模拟浏览器离线后清除会话标识。切换模式时，上一模式按智能体注册的工具随之移除。 |
| 7. 在「会话与工具」中依次保存 Lite、Auto、Full | 通过 | 三次保存均返回 HTTP 200。同一桌面 Host 进程中的浏览器工具从 38 个变为 20 个、8 个，再恢复至 38 个。逐项核对工具名称。 |

## 源码与交付范围

[Ego Browser 对应源码](yourbuddy-0.5.3-ego-browser-0.18.0-source.tar.gz)包含上游源码、修改、许可证与构建说明。268 项文件校验通过，重建的插件包与本次打包输入逐字节相同。本体采用 GPL-3.0-only，内置 Ego Lite 保留 MIT，详见[第三方声明](../../../YOURBUDDY_NOTICES.md)。

本记录随标签保存在[源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.3.zip) 的 `docs/releases/yourbuddy-electron-v0.5.3/`。

## 发布后验证

GitHub Latest 已指向 0.5.3。[公开 DMG](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.3/yourbuddy-desktop-0.5.3-mac-arm64.dmg) 匿名下载后与测试包逐字节一致，磁盘镜像校验通过。更新读取器接受了公开签名，版本选择与第 5 项相同。公开源码 ZIP 中的说明、截图和插件源码包均与[标签提交](https://github.com/istarwyh/yourbuddy/commit/485cfb382be167cd17321e47352e6472619bf039)一致。

[官网部署](https://github.com/istarwyh/yourbuddy/actions/runs/51968709871)已完成。已核对[中文](https://istarwyh.github.io/yourbuddy/plugins/ego-browser/)和[英文](https://istarwyh.github.io/yourbuddy/en/plugins/ego-browser/)浏览器指南、下载页和发行状态页。

没有使用真实账号导入登录态、调用付费模型、授予系统权限或操作个人应用。未验证 Intel Mac、Windows 或 Linux。

`yourbuddy-desktop-0.5.3-mac-arm64.dmg` · 464,711,879 字节 · SHA-256 `63bd73de425660ce6f8ee393dc4059dd3473dda06bb7791910b606985276110e`
