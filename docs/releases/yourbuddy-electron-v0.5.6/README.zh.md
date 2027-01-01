# YourBuddy Desktop 0.5.6

[English](README.md) | 中文

## 用户说明

现在可以请本地智能体把博客文章排成微信公众号图文，先看手机宽度的预览。这一步无需微信凭据。需要存入微信时，请智能体复用已有草稿，先备份，再将保存后的内容与本地版本核对。查看报告中的链接缺失、图片顺序变化，以及文字、表格、代码和公式差异。

草稿保存成功也可能未通过核对。写入中断后请先重新打开草稿，发表前请在手机上预览。[公众号工作流](../../user/product/plugins/oil-creator.zh.md)复用本机的 `wechat-publisher` 配置调用微信接口。原生视频和多图文请在已登录的后台编辑器处理。若账号没有已发表文章的接口权限，请在后台核对「发表记录」。`y8` 命令不能发表或群发。

### 安装或升级

在 Apple Silicon Mac 上，将 DMG 中的 YourBuddy Desktop 拖到「应用程序」。从 0.5.5 升级时，待更新就绪且任务结束后，按 **⌘Q** 退出并重新打开应用。按 [y8 安装指南](../../user/product/download.zh.md)完成设置，让智能体重新加载 Skill，并保持桌面应用运行。在终端查找 `wechat.*` 命令，查看本地排版参数。

```sh
~/.local/bin/y8 capabilities --json
~/.local/bin/y8 describe wechat.article.prepare --json
```

**桌面应用运行时，同一 Mac 账户下的所有进程默认都能读取和编辑稿件。** 当本机已配置公众号凭据时，这项权限也适用于微信操作。如需限制访问，请在「设置 → 通用 → YourBuddy CLI」选择「只读」或「关闭」。

发布工具按公众号区分令牌、正文图片和封面缓存。升级后首次使用时，若旧缓存没有标明所属账号，工具会重新获取令牌或重新上传相应素材。已有草稿和历史记录保持不变。

智能体使用 y8 遇到问题时，应先收集最小复现步骤。如有微信错误码，请一并记录 `error.wechatCode`。移除隐私信息后，到 [YourBuddy 问题列表](https://github.com/istarwyh/yourbuddy/issues)查重。获得公开反馈授权后，可以在已有问题中补充证据，或新建以 `[y8]` 开头的 issue。若未获授权，先把问题报告留在本地供你检查。

## 验证

`yourbuddy-electron-v0.5.6` 的[产品源码](https://github.com/istarwyh/yourbuddy/commit/6fc85745dae70ef3c52713dcb640489d5cf8840a)验证环境为 macOS 27.3 arm64、Node.js 26.1.0 和 [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json)。[命令、输入与结果](checks.txt)

| 场景 | 状态 | 证据 |
|---|---|---|
| DMG 安装 | 通过 | 9 项检查全部通过，包括模拟从 0.5.5 升级、本地回环登录、冷启动后检查 Media Desk 定时草稿和应用签名复核。 |
| 微信公众号草稿 | 通过 | [源码测试](../../../apps/desktop-yourbuddy/product/cli/wechat/drafts.test.mjs)和使用模拟微信响应的隔离 Host 验证了链接缺失、图片顺序、跨页查重、备份和旧版本冲突。[问题 #156](https://github.com/istarwyh/yourbuddy/issues/156) 的回归测试区分了英文单词合并和排版空白变化。模拟保存成功但回读失败时，返回 `saved: true` 和 `verified: false`。 |
| 打包后的命令 | 通过 | [CLI 测试](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs)覆盖离线排版、只读核对与[权限切换](screenshots/cli-access.png)。[片库编辑器](screenshots/library.png)在 CLI 写入后刷新，发生冲突时保留未保存的修改。 |
| 浏览器源码 | 通过 | [Ego Browser 源码包](yourbuddy-0.5.6-ego-browser-0.18.0-source.tar.gz)中的 272 项校验和全部通过。离线打包与 TypeScript 重建得到的插件包逐字节一致。[第三方声明](../../../YOURBUDDY_NOTICES.md) |
| 网站 | 通过 | 本地按生产配置构建，73 项测试通过，检查了 63 个产品页面的链接和资源，包括中英文下载页与 Oil Creator 指南。 |

## 交付状态

**产品。** [0.5.6 发布页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.6)已提供单个 Apple Silicon DMG。应用采用临时代码签名，未经 Apple 公证。公开下载已通过核验。

**归档。** [Tag 源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.6.zip)包含本目录。签名更新清单为 0.5.4 和 0.5.5 选中实测 DMG，对 0.5.6 和 0.5.7 不提示更新。

**网站。** [网站部署 53123607180](https://github.com/istarwyh/yourbuddy/actions/runs/53123607180) 已发布提交 [72b96bd](https://github.com/istarwyh/yourbuddy/commit/72b96bd50915dbe26d30197735babc91f84b6c56)。已在线核实[中文](https://istarwyh.github.io/yourbuddy/download/)和[英文](https://istarwyh.github.io/yourbuddy/en/download/)下载页的问题反馈说明，以及 Oil Creator [中文](https://istarwyh.github.io/yourbuddy/plugins/oil-creator/)和[英文](https://istarwyh.github.io/yourbuddy/en/plugins/oil-creator/)指南中的草稿核对与手机预览步骤。

**范围。** 模拟服务未执行真实的素材上传、草稿写入、手机预览、发表或群发。[问题 #154](https://github.com/istarwyh/yourbuddy/issues/154) 记录了权限错误的处理。隔离环境中的 CLI 返回数字错误码 48001，未暴露模拟服务端消息。桌面版本不涵盖 Intel Mac、Windows 和 Linux。

## 发布后验证

GitHub 将 0.5.6 标为 Latest，标签指向 [PR #157 的合并提交](https://github.com/istarwyh/yourbuddy/commit/e724be8701987fdd06bbfaf411b3c6389e01eed7)。从公开地址下载的 DMG 与实测安装包逐字节一致。标签源码 ZIP 中的 7 个归档文件均与发布前一致。本机匿名请求 GitHub 更新接口时返回 HTTP 403，可用配额为 0。登录后读取的同一更新清单通过签名验证。

在 Apple Silicon Mac 上退出 0.5.5，移除临时插件覆盖，手动替换应用并启动 0.5.6。签名有效，原有会话和微信文件保留。CLI 和 Skill 指向应用内置资源。运行中的 Host 提供 11 个微信命令，离线核对能识别缺失链接和英文单词合并。未实测自动下载和替换。

[yourbuddy-desktop-0.5.6-mac-arm64.dmg](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.6/yourbuddy-desktop-0.5.6-mac-arm64.dmg) · 465,217,124 字节 · SHA-256 `725506df8238d54cee0b8825f4e9bb04144001f9369f0bb13ae84aee4996445a`
