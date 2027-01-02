# YourBuddy Desktop 0.6.0

[English](README.md) | 中文

## 用户说明

选择 `y8`，告诉智能体你想检查的成果。[统一的内置创作技能](screenshots/skill.png)涵盖片库、视频、字幕、封面、多平台草稿与公众号。如果提示词指定了原来的四项内置技能，请按[迁移指南](../../upgrade-guide/v0.2.2-rc.5/y8-meta-skill/guide.zh.md)更新。自己安装的技能和原来的 17 个操作 ID 仍可用。

### 安装或升级

在 Apple Silicon Mac 上，将 DMG 中的应用拖入「应用程序」。从 0.5.7 在应用内升级时，等待任务结束、更新下载完成，按 **⌘Q** 退出后重新打开。按 [y8 安装说明](../../user/product/download.zh.md)操作，让智能体重新加载技能，保持桌面应用运行。

**请在「设置 → 通用」核对 [YourBuddy CLI 权限](screenshots/cli-access.png)。** 默认情况下，同一 Mac 账户下的其他进程可以通过运行中的应用编辑内容、执行创作任务和上传草稿。只需检查时可选只读，也可关闭访问。上传需要平台配置。

### 把修改后的版本交给智能体

请智能体用校对过的字幕准备公众号本地预览，先不上传。在[片库 → 公众号版本](screenshots/wechat-edition.png)中输入版本 ID，修改标题并保存新版本。让智能体核对新 ID 和文末参考资料。原版本仍然保留。如果视频平台需要重新登录，请先核对已保存的回执，登录后继续原任务。发表前请逐一检查草稿。详见 [Oil Creator](../../user/product/plugins/oil-creator.zh.md)。

## 验证

[产品源码](https://github.com/istarwyh/yourbuddy/commit/cfa52b42cd168b31338740f48b6853033158bf7a)在 macOS 27.3 arm64 上配合 [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json) 通过验证。详见[命令、输入与结果](checks.txt)。

| 场景 | 状态 | 证据 |
|---|---|---|
| 操作与技能 | 通过 | 40 项产品及更新测试、两条无密钥会话回放通过。安装用户链接前后均可发现技能。[随包测试](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs)将运行中的 38 项操作与产品定义逐一比对。 |
| 双向编辑 | 通过 | [片库](screenshots/library.png)和 CLI 共享录制状态与稿件版本。发生冲突时保留未保存的编辑。同一个网址引用两次只生成一条参考资料。公众号回读失败后保留本地版本和远端草稿的两个 ID。 |
| 视频草稿 | 通过 | 打包应用使用校对字幕、两种比例的封面和本地取帧。7 项发布器测试和额外的模拟登录失效测试核对了恢复过程，已成功的平台没有重复上传。单独换 B 站封面时保留了抖音草稿。 |
| 安装包 | 通过 | 9 项 DMG 检查涵盖从 0.5.7 模拟升级、冷启动、随包命令和应用签名。 |
| 浏览器源码 | 通过 | [Ego Browser 对应源码](yourbuddy-0.6.0-ego-browser-0.18.0-source.tar.gz)的 272 项校验均通过。离线重建结果与随包插件一致。见[第三方声明](../../../YOURBUDDY_NOTICES.md)。 |
| 本地网站 | 通过 | 73 项测试和 63 个本地产品页面检查通过。 |

## 交付状态

**产品。** GitHub 已将 [0.6.0](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.6.0) 标为 Latest，提供一个 Apple Silicon DMG。应用采用临时签名，未经 Apple 公证。公开下载与验收文件逐字节一致。

**归档。** 标签指向 [PR #164 的合并提交](https://github.com/istarwyh/yourbuddy/commit/ffae0cacd49fe5caef36f6e662ddd9bec46bcaaf)。[标签源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.6.0.zip) 中的 9 份发布资料均与标签提交一致。用已登录的 GitHub 响应核对更新清单，0.5.6 和 0.5.7 收到该签名更新，0.6.0 和 0.6.1 不提示更新。匿名 API 检查遇到 GitHub 限流，公开 Latest 页面可正常打开该版本。

**网站。** [部署](https://github.com/istarwyh/yourbuddy/actions/runs/53298252930)成功。线上[中文](https://istarwyh.github.io/yourbuddy/plugins/oil-creator/)和[英文](https://istarwyh.github.io/yourbuddy/en/plugins/oil-creator/)指南均说明了如何修改公众号版本。两个下载页都说明了 CLI 的新增权限并指向 Latest。

**本机升级。** 退出 0.5.7 后保留旧应用，手动安装已核对的 DMG。顶层会话加载后，运行中的 0.6.0 提供 38 个操作，包含全部 17 个旧 ID。已安装的 y8 技能只有一个入口，包含 7 个领域索引。原有会话和微信文件保留在原处，自行安装的创作技能保持原样。

**范围。** 使用合成稿件和模拟平台回执。未向真实账号上传、发表或群发，未在用户设备上验证自动替换。本版桌面应用不覆盖 Intel Mac、Windows 和 Linux。

[yourbuddy-desktop-0.6.0-mac-arm64.dmg](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.6.0/yourbuddy-desktop-0.6.0-mac-arm64.dmg) · 465,366,028 字节 · SHA-256 `75a771fdb26ddf2c07ca0eecca7679cf43f882819c8037aa9b55cfb83533fa55`
