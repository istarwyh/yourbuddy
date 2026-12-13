# 获取 YourBuddy

[English](download.md) | 中文

当前桌面安装包适用于 Apple Silicon Mac。实测 macOS 版本以发布说明为准。

## 下载最新版本

从 [YourBuddy 最新 Release](https://github.com/istarwyh/yourbuddy/releases/latest) 下载 `yourbuddy-desktop-<version>-mac-arm64.dmg`。完整安装包自带运行时和内置插件，离线也可打开工作台。

打开 DMG，将应用复制到「应用程序」。从「应用程序」打开 `YourBuddy Desktop.app`，首次启动会创建独立配置档。macOS 若弹出提示，按该版本发布说明中的打开指引处理。发送在线模型请求前，先连接模型账号或填写凭据。

从 Tauri 版切换时，在 YourBuddy Desktop 中手动添加原来的项目文件夹作为工作区。新应用使用独立配置档；选中同一文件夹并不代表历史对话已迁移。如果还需要旧对话，请保留旧配置档。

## 更新

打开应用时，YourBuddy 会检查稳定版更新。发现新版后，应用会在后台下载完整安装包。准备就绪后，等任务结束后按 **⌘Q** 正常退出，再打开即可使用新版。关闭窗口时选择隐藏会继续运行应用。也可以从 macOS 的 **YourBuddy Desktop** 菜单选择**检查更新**，按提示安装并重启。

已经安装过 0.5.0？如果应用菜单中没有**检查更新**，请最后手动替换一次。退出应用，从上方链接下载新版 DMG，将其中的应用拖到「应用程序」并替换同名应用。之后更新使用更高的版本号，保留现有配置档。

请从可写入的「应用程序」目录启动。断网时可以继续本地工作，恢复连接后应用会重试检查。如果下载失败，检查网络和可用磁盘空间。更新需要能同时容纳下载的镜像和一份新的应用副本。

当前版本使用 YourBuddy 的发布签名和磁盘镜像校验值核对更新。应用采用临时签名，未经 Apple 公证。旧版 Tauri 更新器不会安装此版本。旧版固定下载链接见 [Tauri 安装指南](installer.zh.md)。

实测配置、校验和及已知限制见[发行状态](releases.zh.md)和[发布归档](../../releases/README.zh.md)。安装后可继续[首次使用](start.zh.md)。
