# 获取 YourBuddy

[English](download.md) | 中文

当前桌面安装包适用于 Apple Silicon Mac。实测 macOS 版本以发布说明为准。

## 下载最新版本

从 [YourBuddy 最新 Release](https://github.com/istarwyh/yourbuddy/releases/latest) 下载 `yourbuddy-desktop-<version>-mac-arm64.dmg`。DMG 自带运行时和[默认插件](plugins/index.zh.md)，离线也可打开工作台。本地语音输入需另行下载 SenseVoice 模型。云端语音功能需使用 DeepSeek 凭据并按用量计费。

打开 DMG，将应用复制到「应用程序」。从「应用程序」打开 `YourBuddy Desktop.app`。macOS 若弹出提示，按该版本发布说明中的打开指引处理。发送在线模型请求前，先连接模型账号或填写凭据。

## 安装 y8 命令和 Skill

外部智能体通过 `y8` 查找和编辑片库稿件。从 0.6.0 起，同一入口还可以运行创作任务和上传平台草稿。**应用运行时，同一 Mac 账户下的所有进程默认都有读写权限。** 如需限制访问，在「设置 → 通用 → YourBuddy CLI」选择「只读」或「关闭」。

将应用装入「应用程序」并打开后，在终端运行以下命令。

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
~/.local/bin/y8 capabilities --json
```

第一条命令将 `~/.local/bin/y8` 和 `~/.agents/skills/y8` 链接到应用。第二条列出当前可用的操作。将 `~/.local/bin` 加入 `PATH` 后即可直接使用 `y8`。让 Codex 等智能体重新加载技能，或手动加载 `~/.agents/skills/y8/SKILL.md`。

从 0.5.6 起，命令列表中可查找 `wechat.*`。可以让智能体[准备微信公众号草稿](plugins/oil-creator.zh.md)，也可以只生成本地预览，后者无需微信凭据。

智能体使用 `y8` 遇到问题时，先记录应用版本、复现步骤、预期结果和实际报错。移除凭据、本机路径、账号标识和稿件内容，再到 [YourBuddy 问题列表](https://github.com/istarwyh/yourbuddy/issues)查重。获得公开反馈授权后，智能体可在已有 issue 补充证据，或新建标题含 `y8` 的 issue。若未获授权，先在本地保留问题报告，供你检查。

## 历史会话

从 0.5.1 起，YourBuddy Desktop 统一使用原 Tauri 版的会话目录。在同一台 Mac 上使用同一个 macOS 账号，就能直接打开格式兼容的历史会话和本地附件。请先退出旧版。如果看不到原来的项目，请将原项目文件夹重新添加为工作区。避免用两个版本同时编辑同一会话。

从 0.5.0 升级后，独立目录中的会话和插件配置会保留在本机。YourBuddy Desktop 不会合并或显示这些会话。如需保留这些记录，请在切换前备份两处[数据目录](troubleshooting.zh.md)。

## 更新

打开应用时，YourBuddy 会检查稳定版更新。发现新版后，应用会在后台下载完整安装包。准备就绪后，等任务结束后按 **⌘Q** 正常退出，再打开即可使用新版。关闭窗口时选择隐藏会继续运行应用。也可以从 macOS 的 **YourBuddy Desktop** 菜单选择**检查更新**，按提示安装并重启。

如果 0.5.0 的应用菜单中没有**检查更新**，请最后手动替换一次。退出应用，从上方链接下载新版 DMG，将其中的应用拖到「应用程序」并替换同名应用。之后自动更新只安装版本号更高的新版。

请从可写入的「应用程序」目录启动。断网时可以继续本地工作，恢复连接后应用会重试检查。如果下载失败，检查网络和可用磁盘空间。更新需要能同时容纳下载的镜像和一份新的应用副本。

当前版本使用 YourBuddy 的发布签名和磁盘镜像校验值核对更新。应用采用临时签名，未经 Apple 公证。旧版 Tauri 更新器不会安装此版本。旧版固定下载链接见 [Tauri 安装指南](installer.zh.md)。

实测配置、校验和及已知限制见[发行状态](releases.zh.md)和[发布归档](../../releases/README.zh.md)。安装后可继续[首次使用](start.zh.md)。
