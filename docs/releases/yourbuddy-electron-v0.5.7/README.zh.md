# YourBuddy Desktop 0.5.7

[English](README.md) | 中文

## 用户说明

微信保存草稿时可能会移除外链。现在用 `y8` 排版，读者可以在文末的**参考资料**中找到完整网址，复制到浏览器打开。原文中的链接文字后会加上 `[1]` 这样的编号。两处链接指向同一网址时，沿用同一个编号，文末只列一次。

请在「发表记录」中核实公众号文章链接。如果引用的内容也发过公众号，可通过 `--links` 把原网址或短语映射到核实过的公众号文章，读者可以直接点击。**阅读原文**仍会打开你的博客原文。

已保存的版本保留原有链接。新排版时如需[保留外部超链接](../../upgrade-guide/v0.2.2-rc.5/y8-wechat-endnotes/guide.zh.md)，可加上 `--externalLinks inline`。微信保存时仍可能移除这些链接。

### 安装或升级

在 Apple Silicon Mac 上，将 DMG 中的应用拖到「应用程序」。从 0.5.6 升级时，待更新就绪且任务结束后，按 **⌘Q** 退出并重新打开应用。按 [y8 安装指南](../../user/product/download.zh.md)完成设置，让智能体重新加载 Skill，并保持桌面应用运行。

### 试用本地预览

选一篇两次引用同一网页的博客，让智能体[准备公众号图文](../../user/product/plugins/oil-creator.zh.md)，只生成本地预览。核对两处编号是否一致，再从文末唯一对应的条目复制完整网址。本地预览无需微信凭据。

把草稿交给他人前，请检查每个网址是否适合完整展示。保存后重新打开草稿，核对正文、参考资料和公众号链接。发表前请在手机上预览。`y8` 命令不能发表或群发。

## 验证

`yourbuddy-electron-v0.5.7` 的[产品源码](https://github.com/istarwyh/yourbuddy/commit/4aa81326c0500fe3239323c75f34ece85cc7168a)验证环境为 macOS 27.3 arm64 和 [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json)。[命令、输入与结果](checks.txt)

| 场景 | 状态 | 证据 |
|---|---|---|
| 图文排版 | 通过 | [源码测试](../../../apps/desktop-yourbuddy/product/cli/wechat/article.test.mjs)覆盖重复网址和公众号链接。离线重排两篇文章，一篇保留 6 个公众号链接并生成 1 条尾注，另一篇将 15 处引用整理为 13 条尾注，保留 6 张图片、2 张表格和 2 个公式。 |
| 草稿核对 | 通过 | 隔离的 Host 配合模拟微信响应处理了 44 次 CLI 调用。尾注缺失、公众号链接被移除、回读失败时均返回 `saved: true` 和 `verified: false`。另行核对的 0.5.6 旧稿保留了行内链接，原文件未变。 |
| 打包后的命令 | 通过 | [CLI 测试](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs)确认两处引用共用一条尾注。修改网址后，只读核对发现差异。测试还覆盖了[权限设置](screenshots/cli-access.png)和[片库编辑](screenshots/library.png)。 |
| DMG 安装 | 通过 | 9 项检查全部通过，包括模拟从 0.5.6 升级、本地回环登录、冷启动后检查 Media Desk 定时草稿和应用签名复核。 |
| 浏览器源码 | 通过 | [Ego Browser 源码包](yourbuddy-0.5.7-ego-browser-0.18.0-source.tar.gz)中的 272 项校验和全部通过。重建的插件与安装包中的版本一致。[第三方声明](../../../YOURBUDDY_NOTICES.md) |
| 本地网站 | 通过 | 按生产配置在本地构建，73 项测试通过，检查了 63 个产品页面。中英文 Oil Creator 指南均说明了尾注编号、`--links` 和阅读原文。 |

## 交付状态

**产品。** [0.5.7 发布页](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.7)已提供单个 Apple Silicon DMG。应用采用临时代码签名，未经 Apple 公证。已核验公开下载和更新清单。

**归档。** 本地验证记录已就绪，[Tag 源码 ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.7.zip)已通过公开下载核验。签名更新清单为 0.5.5 和 0.5.6 选中实测 DMG，对 0.5.7 和 0.5.8 不提示更新。

**网站。** [站点部署](https://github.com/istarwyh/yourbuddy/actions/runs/53142699455)已完成。已在线核对[中文](https://istarwyh.github.io/yourbuddy/plugins/oil-creator/)和[英文指南](https://istarwyh.github.io/yourbuddy/en/plugins/oil-creator/)中的脚注规则。两种语言的下载页均指向最新发布版本。

**范围。** 离线回放和模拟服务未执行真实微信素材上传、草稿写入、手机预览、发表或群发。未在真实设备上实测自动替换。桌面版本不涵盖 Intel Mac、Windows 和 Linux。

yourbuddy-desktop-0.5.7-mac-arm64.dmg · 465,226,060 字节 · SHA-256 `487e275864254ed93724b17f8b8fb22be261bac0c90b31f0ce3f38280a25bc56`

## 发布后验证

GitHub 将 0.5.7 标为 Latest，标签指向 [PR #162 的合并提交](https://github.com/istarwyh/yourbuddy/commit/d6930239719652f275444938c75b32e39d1ff721)。公开下载的 DMG 与实测安装包逐字节一致，标签源码 ZIP 内的 7 个归档文件也与发布前一致。匿名和登录后读取的更新清单均通过签名验证。

在 Apple Silicon Mac 上退出 0.5.6，使用与公开下载逐字节一致的 DMG 手动升级至 0.5.7。签名有效，原有会话和微信文件保留。运行中的桌面应用提供 11 个微信命令，CLI 和 Skill 使用内置资源。两篇历史文章的离线回放结果与打包前一致，去掉上标后核对失败。

[yourbuddy-desktop-0.5.7-mac-arm64.dmg](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.7/yourbuddy-desktop-0.5.7-mac-arm64.dmg) · 465,226,060 字节 · SHA-256 `487e275864254ed93724b17f8b8fb22be261bac0c90b31f0ce3f38280a25bc56`
