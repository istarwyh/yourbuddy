# 获取 YourBuddy

[English](download.md) | 中文

YourBuddy 适用于运行 macOS 13.5 或更高版本的 Apple Silicon Mac。所选版本的发布说明列有实测系统版本及可选工具的前置要求。

## 下载最新版本

打开 [YourBuddy 最新 Release](https://github.com/istarwyh/yourbuddy/releases/latest)，按文件名选择安装包。

| 如果看到 | 选择方式 |
|---|---|
| `yourbuddy-desktop-<version>-mac-arm64.dmg` | 下载完整的 Electron 安装包。运行时及该版本内置的插件随包提供，离线也可打开工作台。 |
| `yourbuddy-<version>-bootstrap-macos-arm64.dmg` 和 `yourbuddy-<version>-offline-macos-arm64.dmg` | Bootstrap 安装包体积较小，首次启动可下载缺失组件。Offline 安装包带齐组件种子。 |

打开 DMG，将应用复制到「应用程序」。Electron 版显示为 `YourBuddy Desktop.app`，首次启动会创建独立配置档。macOS 若弹出提示，按该版本发布说明中的打开指引处理。发送在线模型请求前，先连接模型账号或填写凭据。

## 更新

Electron 版会从自己的更新通道后台下载更新。需要手动检查时，在应用菜单选**检查更新…**。Tauri 版通过**设置 → 通用设置 → 应用生命周期 → 检查更新**更新。[终端安装指南](installer.zh.md)适用于包含 `install-yourbuddy.sh` 的版本。

实测配置、校验和及已知限制见[发行状态](releases.zh.md)和[发布归档](../../releases/README.zh.md)。安装后可继续[首次使用](start.zh.md)。
