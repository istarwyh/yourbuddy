# YourBuddy Desktop

[English](README.md) | 中文

<img src="apps/desktop-tauri/app-icon.png" width="96" height="96" alt="YourBuddy" />

YourBuddy 把 [DeepSeek Harness 桌面端](https://github.com/deepseek-ai/deepseek-harness)、运行时和[内置插件](docs/user/product/plugins/index.zh.md)打包进一个适用于 Apple Silicon Mac 的 DMG。宽屏下，文件、预览和工具在中间打开，对话留在右侧。按 **⌥⌘B** 可完全收起工作台，再按一次即可恢复。

[下载最新发行版](https://github.com/istarwyh/yourbuddy/releases/latest) · [英文官网](https://istarwyh.github.io/yourbuddy/en/) · [中文官网](https://istarwyh.github.io/yourbuddy/) · [反馈问题](https://github.com/istarwyh/yourbuddy/issues)

## 快速开始

1. 打开 DMG，把 **YourBuddy Desktop.app** 拖进「应用程序」。当前版本采用临时签名，未经 Apple 公证。首次打开前请阅读[安装指引](docs/user/product/download.zh.md)和发行说明。
2. 从「应用程序」打开应用。离线时也可以打开本地工作区。使用在线模型前需连接相应账号。
3. 应用会检查更高的稳定版并在后台下载完整更新包。更新就绪后，等任务完成，按 **⌘Q** 正常退出即可安装。也可以在菜单中选择 **YourBuddy Desktop → 检查更新**。

如果已安装的 0.5.0 没有「检查更新」菜单，请用最新版 DMG 手动覆盖一次。从 0.5.1 起，YourBuddy Desktop 直接读取兼容的 Tauri 历史会话。0.5.0 独立目录中的会话仍保留在本机，不会出现在新版中。详见[会话存储位置](docs/user/product/troubleshooting.zh.md)。

## 仓库导航

| 位置 | 用途 |
| --- | --- |
| [桌面打包](apps/desktop-yourbuddy/README.zh.md) | 构建 Electron 应用、测试升级、签署发行版。 |
| [桌面集成](docs/tech/202612/README.zh.md) | 了解如何跟进上游桌面端和维护 YourBuddy 扩展。 |
| [发行归档](docs/releases/README.zh.md) | 查看实测版本、校验值和已知限制。 |
| [应用](apps/)与[框架包](packages/README.zh.md) | 查找 CLI、Web 界面和框架代码。 |
| [配置](config/README.zh.md)、[脚本](scripts/)与[工作流](.github/) | 查找构建、测试和自动化工具。 |
| [旧版 Tauri 应用](apps/desktop-tauri/README.zh.md) | 查看基于 [Sakana-yuyu 桌面发行版](https://github.com/Sakana-yuyu/deepseek-harness-desktop)的早期实现。 |

<a id="run"></a>

## 运行 DSH Web 界面

安装 Node.js 后，在终端启动上游 Web 界面。

```sh
npx @deepseek-ai/dsh web
```

<a id="run-from-source"></a>

### 从源码运行

开发 Web 界面时，请先按[开发指南](docs/development.zh.md)准备环境，再执行以下命令。构建桌面 DMG 请参考[桌面打包指南](apps/desktop-yourbuddy/README.zh.md)。

```sh
git clone https://github.com/istarwyh/yourbuddy.git
cd yourbuddy
pnpm install
pnpm run build
pnpm run start:web
```

## 贡献与许可

请参阅[贡献指南](.github/CONTRIBUTING.zh.md)、[架构说明](docs/architecture.zh.md)、[安全说明](docs/project/SAFETY.zh.md)和[品牌指南](docs/brand/BRAND_GUIDELINES.zh.md)。

本项目使用 [MIT 许可证](LICENSE)。随包组件的许可和归属见[第三方声明](THIRD_PARTY_NOTICES.md)及 [YourBuddy 产品声明](YOURBUDDY_NOTICES.md)。
