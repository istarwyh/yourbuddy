# YourBuddy Desktop 0.5.5

[English](README.md) | 中文

## 用户说明

现在可以让 Codex 等本地智能体在 YourBuddy 片库里查找稿件、修改脚本，再读回核对。`y8` 命令和 `y8` Skill 与桌面应用共用正在运行的 DSH Host。打开片库里的同一篇稿件即可查看结果。若编辑器里还有未保存的修改，请先在桌面应用中完成编辑，再让智能体重新读取稿件后替换脚本。

**桌面应用运行时，同一 Mac 账户下的所有进程默认都能读取和编辑稿件。** 即使尚未安装命令链接，这项权限也已生效。如需限制访问，请在「设置 → 通用 → YourBuddy CLI」选择「只读」或「关闭」。已保存的选择优先于默认值。

### 安装命令和 Skill

在 Apple Silicon Mac 上，将 DMG 中的 YourBuddy Desktop 拖到「应用程序」。从 0.5.4 升级时，待更新就绪且任务结束后，按 **⌘Q** 退出并重新打开应用。保持应用运行，在终端执行以下命令。

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
~/.local/bin/y8 capabilities --json
~/.local/bin/y8 library list --json
```

第一条命令将 `~/.local/bin/y8` 和 `~/.agents/skills/y8` 链接到已安装的应用。若 `yourbuddy` 命令名尚未占用，还会添加同名兼容别名。将 `~/.local/bin` 加入 `PATH` 后即可直接使用 `y8`。让智能体重新加载技能，或指定 `~/.agents/skills/y8/SKILL.md`。后两条命令分别列出当前可用操作和稿件。[命令示例](../../../apps/desktop-yourbuddy/README.zh.md#cli)

### 公众号发布

如果项目的 `.agents/skills/wechat-publisher/` 里有发布说明和配套脚本，「编码」和「内容创作」预设都会使用这份技能。将自定义说明放在这里，升级应用时即可保留。片库的草稿按钮仍调用内置发布脚本。

## 验证记录

2026 年 12 月 28 日 10:37（上海时间）起，在 macOS 27.3 arm64 上使用[产品源码](https://github.com/istarwyh/yourbuddy/commit/e20906db038755cb90bedc844e582d8f091c82eb)和 [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json) 构建并验证 `yourbuddy-electron-v0.5.5` 候选包。测试使用临时主目录、模拟稿件和本地登录服务。[命令与结果](checks.txt)

| 场景 | 状态 | 证据 |
|---|---|---|
| 安装和更新 | 通过 | [安装测试](../../../apps/desktop-yourbuddy/smoke-install.mjs)从磁盘镜像复制应用，核验签名、首次启动、冷重启和模拟的 0.5.4 升级回执。更新器为 0.5.3、0.5.4 提供签名更新，对 0.5.5、0.5.6 不提示更新。 |
| 命令和 Skill | 通过 | 连续运行两次 `setup`。两个命令入口的帮助一致。Codex 在用户目录只发现一份已启用的 `y8` Skill，指向应用内文件。桌面端关闭时命令返回 `HOST_NOT_RUNNING`。 |
| 本机权限 | 通过 | 连接后即可编辑。[切换权限](screenshots/cli-access.png)到关闭时无法访问，只读时可以列稿，不能创建或改写。 |
| 片库和会话 | 通过 | [成品 CLI 测试](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs)创建并写入稿件。延后一次自动保存后，外部写入返回 `CONFLICT`。失焦保存后 CLI 读到修改，再次写入时[打开的编辑器](screenshots/library.png)同步刷新。另一次测试中 CLI 抢先保存，编辑器保留可复制的只读旧稿。重新打开稿件后可编辑和保存最新版本。新会话的创作指南返回片库就绪。 |
| 公众号发布 | 通过 | 项目 Skill 选择的无密钥回放通过。打包检查比对内置说明和刷新补丁。未向公众号发送内容。 |

## 源码和发布状态

[Ego Browser 源码包](yourbuddy-0.5.5-ego-browser-0.18.0-source.tar.gz)内 272 项校验通过。断网打包和 TypeScript 重编得到的插件都与构建输入逐字节一致。[第三方声明](../../../YOURBUDDY_NOTICES.md) · [包含本目录的版本源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.5.zip)

**发布。** [0.5.5](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.5) 使用单个 [Apple Silicon DMG](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.5/yourbuddy-desktop-0.5.5-mac-arm64.dmg)，应用使用临时签名，未经 Apple 公证。

**网站。** [中英文下载说明](../../user/product/download.zh.md)包含安装步骤和权限范围。本地构建和 63 个页面的链接检查通过。

**未覆盖范围。** 未调用在线模型，未实测 Antigravity 或真实账号登录。本次桌面发布不覆盖 Intel Mac、Windows 和 Linux。

## 发布后验证

GitHub 已将 [0.5.5](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.5) 标为 Latest，标签指向 [PR #145 的合并提交](https://github.com/istarwyh/yourbuddy/commit/d4b1689435a0db7cca8abc2375d82a6023f18b92)。匿名下载的 DMG 与实测文件逐字节一致。匿名访问更新接口时 GitHub 返回 HTTP 403 并报告配额用尽。登录后读取的同一更新清单通过签名验证，向 0.5.3 和 0.5.4 提供新版本，对 0.5.5 和 0.5.6 无更新。标签源码 ZIP 中的七个归档文件与发布前记录一致。

在 Apple Silicon Mac 上，退出 0.5.4 后，用公开 DMG 中的应用替换原应用，再启动 0.5.5。应用签名有效，原有数据目录保留。运行 `y8 setup` 后，Codex 刷新发现一份已启用的用户级 `y8` Skill。`y8 capabilities --json` 和 `y8 describe library.set-script --json` 均通过本机 Host 返回结果。未改写用户稿件，也未验证真实设备的自动下载与替换。

[网站部署](https://github.com/istarwyh/yourbuddy/actions/runs/52212714069)完成后，已核对[中文](https://istarwyh.github.io/yourbuddy/download/)和[英文](https://istarwyh.github.io/yourbuddy/en/download/)安装命令及 Skill 路径。两个语言版本的发布页均指向 GitHub 最新版本，Ego Browser 页面仍说明如何使用 Ego Lite。

`yourbuddy-desktop-0.5.5-mac-arm64.dmg` · 465,006,441 字节 · SHA-256 `bce004d9d222d27864a0186bab0ad036200a212694aa285b3fb19fe4d2171ee9`
