# 发行状态

[English](releases.md) | 中文

首次安装只需一个 DMG。带有「检查更新」菜单的版本会自动下载后续更新。

## 当前版本

[打开最新发行版](https://github.com/istarwyh/yourbuddy/releases/latest)，下载适用于 Apple Silicon Mac 的完整安装包。已安装且更新就绪时，等任务结束，按 **⌘Q** 正常退出后重新打开。菜单里没有「检查更新」时，请[手动替换一次](download.zh.md)。

## 升级后怎样检查插件设置？

请智能体打开一个公开网页。[Agent 浏览器](plugins/ego-browser.zh.md)优先使用 Ego Lite，尚未安装时会提示安装。你可以在 Ego Lite 窗口中查看操作，使用 Chrome 时则在侧栏中查看。

新配置默认启用六项[官方插件](plugins/index.zh.md)。打开「插件」查看权限和费用，按需逐项关闭。如果此前已关闭自动电脑操作，升级后仍会保持关闭。

## 升级后，历史会话在哪里？

从 0.5.1 起，桌面应用与随包命令行都使用原 YourBuddy 的数据目录。请先退出旧版，再打开原项目文件夹，查看兼容的会话和本地附件。

**在 0.5.0 新建的会话会从列表里消失。** 文件和插件配置保留在独立目录，不会自动合并。工作台名称和首页标题也属于该配置，如需沿用，请在「通用设置」中重新填写。切换前请备份[两处数据目录](troubleshooting.zh.md)。

## 历史版本与证据

[全部 GitHub Releases](https://github.com/istarwyh/yourbuddy/releases)保留可下载版本。仓库中的不可变[发布归档](../../releases/README.zh.md)保留各版本的证据与已知限制。构建成功本身不能证明原生启动、Updater 安装、Apple Developer 签名或公证；这些结果以所选版本的记录为准。

继续前往[下载页](download.zh.md)或[首次使用](start.zh.md)。
