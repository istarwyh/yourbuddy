# 获取 YourBuddy

[English](download.md) | 中文

当前桌面安装包适用于 Apple Silicon Mac。实测 macOS 版本以发布说明为准。

## 下载最新版本

从 [YourBuddy 最新 Release](https://github.com/istarwyh/yourbuddy/releases/latest) 下载 `yourbuddy-desktop-<version>-mac-arm64.dmg`。完整安装包自带运行时和内置插件，离线也可打开工作台。

打开 DMG，将应用复制到「应用程序」。从「应用程序」打开 `YourBuddy Desktop.app`，首次启动会创建独立配置档。macOS 若弹出提示，按该版本发布说明中的打开指引处理。发送在线模型请求前，先连接模型账号或填写凭据。

从 Tauri 版切换时，在 YourBuddy Desktop 中手动添加原来的项目文件夹作为工作区。新应用使用独立配置档；选中同一文件夹并不代表历史对话已迁移。如果还需要旧对话，请保留旧配置档。

## 更新

手动更新时，请退出 YourBuddy Desktop，用新 DMG 中的副本替换应用程序里的 `YourBuddy Desktop.app`。各版本支持的更新方式见发行说明。

当前 DMG 采用临时签名，未经 Apple 公证，不提供应用内自动更新。旧版 Tauri 的更新器不会安装此版本。如需固定版本下载链接，请查看 [Tauri 安装指南](installer.zh.md)。

实测配置、校验和及已知限制见[发行状态](releases.zh.md)和[发布归档](../../releases/README.zh.md)。安装后可继续[首次使用](start.zh.md)。
