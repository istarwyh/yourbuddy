# 故障排查

[English](troubleshooting.md) | 中文

从失败的具体操作开始，并保留诊断信息。

| 现象 | 下一步检查 |
|---|---|
| 输入框不可用 | 先选择工作区再开始会话 |
| 找不到历史会话 | 核对应用版本、macOS 账号和原项目文件夹。参见[历史会话](download.zh.md) |
| 模型请求失败 | 检查当前模型、登录或密钥、额度与网络状态 |
| 找不到生成的文件 | 检查会话目录与真实工具结果，不只看助手概述 |
| 没有 Context Doctor | 先建立已有会话；尚无标识的新会话不显示会话级审计控件 |
| 插件安装后没有界面 | 核对目标配置档。YourBuddy Desktop 使用 `profiles/desktop`，Tauri 版使用 `profiles/web`。再通过应用生命周期重启 |
| 侧边对话提示 `pluginManager/listBundles expected 1 argument(s), got 0` | [升级](download.zh.md)到 0.5.2 或更高版本。如果**侧边对话**已关闭，请在工作台点**安装并启用**。创建分支前，[先在主会话发一条消息](plugins/better-sidebar.zh.md)。 |
| 无法录音、朗读或操作电脑 | 核对[插件设置与权限](plugins/index.zh.md)。语音输入需麦克风权限，朗读需 DeepSeek 凭据，自动电脑操作需另行授予 macOS 权限。 |
| 插件市场无法安装 | npm 包可能缺少明确的 Bundle 元数据，GitHub Topic 本身不足以证明可安装 |
| 代理测试成功但请求失败 | 同时查看桌面与 Host 结果；修改后保存、重启并重新测试 |
| Harbor 找不到历史 | 使用有已完成业务会话的精确目录，或提供明确任务 |
| 评测结果未评分 | 检查证据和覆盖率，信息不足时可以正常弃权 |
| 帮助页面打不开 | 若使用 Tauri 版的帮助菜单，复制地址后在浏览器中检查网络。YourBuddy Desktop 提供本地帮助 |
| 开发教程找不到插件文件 | 使用教程中的绝对路径，并从已准备好的 DSH 源码仓库运行命令 |

要检查六个官方插件，请在[组件与本机统计](settings.zh.md)中展开组件列表，查看版本和运行状态。

## 启动与系统提示

运行时准备失败时保留启动诊断，不要首先删除应用数据目录。macOS 若弹出打开提示，按所选版本的发布说明处理。YourBuddy Desktop 的启动恢复窗口提供停用第三方插件后重启的选项。

## 数据目录

在「访达」中选择「前往 → 前往文件夹」，输入 `~/Library/Application Support/`。切换版本前请备份两个文件夹，避免将它们互相覆盖。

| 目录 | 内容 |
|---|---|
| `YourBuddy/dsh-home` | 从 0.5.1 起，YourBuddy Desktop 和 Tauri 版共用 `sessions` 和 `attachments`。两款应用各自使用独立的插件配置档。 |
| `YourBuddy Desktop/dsh-home` | YourBuddy Desktop 0.5.0 的会话和插件设置，可用原来的 0.5.0 打开。 |
| `YourBuddy Desktop/electron-user-data` | 原生窗口偏好、浏览器数据和升级状态。 |

项目产物保存在选定工作区。

## 提供有用的问题信息

附上应用版本、系统与架构、失败操作和可见错误。去掉凭据、私有任务内容与敏感文件路径。

详细前提见[模型配置](models.zh.md)、[设置](settings.zh.md)或对应[插件页](plugins/index.zh.md)。[反馈问题](https://github.com/istarwyh/yourbuddy/issues)。
