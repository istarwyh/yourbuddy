---
description: "在 Apple Silicon 上构建和测试 YourBuddy Electron 应用及配套更新产物。"
---

# YourBuddy Desktop 打包

[English](README.md) | 中文

## 摘要

YourBuddy 用同一个 Apple Silicon DMG 完成首次安装和后台升级，内含 DeepSeek Harness 桌面端、Host、托管运行时及 `product/pack.mjs` 选定的插件。`--dmg` 构建采用临时代码签名，未经 Apple 公证。YourBuddy 用 Ed25519 单独签署更新元数据。[升级行为](../../docs/tech/202612/release-updates.zh.md)

从 0.5.1 起，随包 Host 和 `dsh` 命令与 Tauri 共用 `~/Library/Application Support/YourBuddy/dsh-home`。0.5.0 的独立目录及其会话和设置保留在本机。详见[数据目录](../../docs/tech/202612/README.zh.md)。

<a id="cli"></a>
## 安装 YourBuddy CLI 和 Skill

从应用的固定安装位置运行一次 `setup`。它会在 `~/.local/bin` 安装 `y8` 命令，在 `~/.agents/skills` 安装 `y8` Skill，两者都链接到应用。若 `yourbuddy` 命令名尚未占用，还会创建同名兼容别名。将 `~/.local/bin` 加入终端的 `PATH`，让 agent 重新加载 Skill。为其他支持本地命令的 agent 加载完整的 `y8` Skill 目录，包括 `references/`。

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
```

保持桌面应用运行。同一 Mac 账户下的所有本地进程默认可以读写稿件、运行创作任务和上传平台草稿。如需限制访问，可在「设置 → 通用 → YourBuddy CLI」选择「只读」或「关闭」。先查看[当前可用操作](../../docs/tech/202612/cli-skill.zh.md)，再按稿件 ID 读写。最后一条命令会用文件内容替换整篇脚本。

```sh
y8 capabilities --json
y8 describe library.set-script --json
y8 library list --json
y8 library get --id "$id" --json
y8 library set-script --id "$id" --stdin --json < script.txt
```

使用微信公众号前，运行 `y8 describe wechat.article.prepare --json`，确认当前 Host 和访问权限支持[公众号草稿工作流](../../docs/tech/202612/cli-skill.zh.md#wechat)。有编辑权限的本地进程还可以使用 Host 已配置的公众号上传图片和保存草稿。CLI 止于草稿，不会发表或群发。 新排版默认保留微信文章链接，将其余外链列为编号脚注。用 `--externalLinks inline` 保留外部超链接。

两种草稿核对方式都会保留单词之间的分隔和代码缩进，将普通正文中的连续空白视为一个空格。字数统计不计空白，即使字数相同也需要核对正文。

在仓库根目录运行 `node --test apps/desktop-yourbuddy/product/cli/*.test.mjs apps/desktop-yourbuddy/product/cli/wechat/*.test.mjs`。打包后用 `node apps/desktop-yourbuddy/product/cli/smoke.mjs "$app" "$playwright"` 验证。两个参数分别指向构建的 `.app` 和 Playwright 包目录。

## 构建支持自动升级的 DMG

使用装有 Xcode、Rust、pnpm 及带 Node-API 头文件的 Node 24.24.0 或受支持更新版本的 Apple Silicon Mac。将[装配清单](assembly.json)固定的标签检出到独立目录。

```sh
pnpm --filter . install --frozen-lockfile --ignore-scripts
git clone --branch dsh-v0.3.0-rc.5 --depth 1 https://github.com/deepseek-ai/deepseek-harness.git /tmp/yourbuddy-dsh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.5.2 --dmg
```

构建将补丁依次应用到固定版本的源码，准备上游软件包。产品装配使用仓库快照、锁定版本的 npm 包和 YourBuddy 0.4.19 的可迁移 Harbor 运行环境。构建时使用该环境中的 pip 从 PyPI 安装与 Harbor 插件版本一致的适配器 wheel 包。在 DSH 记录运行时文件清单前，构建会将插件组合包写入随包 CLI 的依赖。不要直接改生成的运行时。修改上游源码后完整构建，仅修改产品插件时可使用 `--refresh-product`。

构建脚本编译[应用替换工具](update/Swap.swift)，将其放在 `Contents/Resources/yourbuddy-swap`。仅当上游源码、补丁、插件和运行时都未变动时才用 `--reuse-prepared`。独立的 `--manual` 选项会关闭更新。公开发行使用 `--dmg`。

## 默认插件

桌面应用和外部智能体共用一个 [y8 入口](product/cli/SKILL.md)。新增领域时，在 `product/cli/references/<domain>/index.md` 中写入标题、一段摘要和任务链接。[构建脚本](product/skill.mjs)自动生成描述和导航，检查每页是否可达。用户自行安装的技能独立保留。

在 Typert 描述或 DSH 工具上声明公开操作。[领域加载器](product/domain.mjs)自动挂载 `product/cli/*/service.js` 及其可选的 Host `TYPERT` 定义。使用生成方法时一并导出生成器的 `packageModel`，并用 `@product <id> <effect>` 标注。[创作适配](product/creator-product.patch)保留[快照](../desktop-tauri/product/oil-creator/skills/)中的执行依赖。修改这些依赖时同步更新[刷新补丁](../desktop-tauri/product/patches/oil-creator-yourbuddy.patch)和[来源记录](../desktop-tauri/product/oil-creator/YOURBUDDY_UPSTREAM.json)。

[官方插件清单](product/official-bundles.mjs)同时用于桌面配置档的默认启用项与组件诊断。[Better Sidebar 适配器](product/sidebar.mjs)按侧边对话包名查询当前固定版本的插件管理器。[插件清单补丁](patches/99d-sidechat-plugin-list.patch)让用户在插件页管理侧边对话。已有随包副本时直接复用，缺包时保留管理器返回的安装目标。修改清单或升级 DSH 时，请核对[插件前提](../../docs/user/product/plugins/index.zh.md)和[配置档升级行为](../../docs/tech/202612/local-validation.zh.md)。

新建桌面配置档默认启用自动电脑操作。[配置档更新逻辑](patches/60-product-profile-reconciliation.patch)将旧插件的启用状态迁移到内置的自动电脑操作开关。已关闭的插件仍保持关闭。可在**插件 → 内置插件配置**中调整。

[Ego Browser](../../docs/user/product/plugins/ego-browser.zh.md) 使用上游设置页。[桌面适配器](product/ego-lite/runtime.mjs)在首次执行浏览器操作时选择运行时，优先使用官方 Ego Lite 命令行工具及其任务空间。若 Ego Lite 不可用，内置运行时会使用本机安装的 Chromium 系浏览器和独立配置文件。适配器会保留这次选择直至重启，并优先采用显式设置的 `egoBin` 和 `chromePath`。

[Electron 打包配置](electron-builder.mjs)将 Chrome 扩展、画面采集进程和浏览器命令行程序放在 ASAR 归档之外，[产品适配器](product/extensions.mjs)向 Host 提供它们的磁盘路径。原始脚本与结构化工具共用浏览器执行锁。切换工具模式时，插件更新可用工具，并移除上一模式为各智能体注册的工具。

打包自动电脑操作功能时，[构建脚本](build.mjs)在 DSH 生成运行时文件清单前，用同版本的官方 `@deepseek-ai/dsh-cua-macos` npm 发行包替换缺少原生助手的本地包。这样可保留 `DSH Computer Use.app` 的上游签名和 macOS 授权时识别的应用身份。DMG 已包含该辅助程序，用户无需另行安装，使用前仍需在 macOS 中授权。

## 验证全新安装

向[安装版冒烟测试](smoke-install.mjs)传入 DMG 和 Playwright 模块目录。测试挂载镜像，复制并校验应用，再用临时主目录启动。它检查工作台分栏、收起和恢复、全屏、文件保存、Git 差异和终端命令，还检查帮助、双预设、番茄钟、品牌保存、原生设置、Codex 可用性、插件市场、两个上下文插件、浏览器设置与后台进程、Harbor、片库脚本、设计草稿与预览。

```sh
node apps/desktop-yourbuddy/smoke-install.mjs \
  /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-artifacts/0.5.2/yourbuddy-desktop-0.5.2-mac-arm64.dmg \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
```

测试保留 Chromium 沙箱，并通过本地代理拒绝外部 HTTP 请求。加上 `--media-desk`，可验证带有本地图片的日程草稿和重启后重新打开。加上 `--sign-in`，可用回环平台验收浏览器授权回跳和重启后的登录状态。加上 `--after-update 0.5.1`，可在隔离环境预置上一版的安装交接记录，并验证工作台首启确认。

对解包后的应用单独检查菜单栏和 Codex。菜单栏测试拦截退出与重启请求。Codex 测试用本地服务模拟授权和模型响应。

```sh
node apps/desktop-yourbuddy/product/tray-smoke.mjs "/Applications/YourBuddy Desktop.app" /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
node apps/desktop-yourbuddy/product/codex-auth-smoke.mjs "/Applications/YourBuddy Desktop.app"
```

## 测试本地更新

首次完整构建后，为两个测试版本使用同一组临时密钥和回环更新源。[冒烟测试](smoke-auto-update.mjs)在端口 4177 提供签名发行信息，在临时主目录内运行旧版，检查下载次数和退出时替换，再打开同一配置档。测试镜像单独存放在 `dmg-test-artifacts`。两个包使用同一份源码。请另用两个不同的数据目录完成[会话目录验收](../../docs/tech/202612/local-validation.zh.md)。

```sh
keys=$(mktemp -d)
node --input-type=module - "$keys" <<'JS'
import { generateKeyPairSync } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
writeFileSync(process.argv[2] + '/private.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
writeFileSync(process.argv[2] + '/public.pem', publicKey.export({ type: 'spki', format: 'pem' }))
JS
for version in 0.5.1 0.5.2
do
  node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version "$version" --dmg --reuse-prepared \
    --feed http://127.0.0.1:4177/latest --test-public-key "$keys/public.pem"
done
testdir=/tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-test-artifacts
node apps/desktop-yourbuddy/smoke-auto-update.mjs \
  "$testdir/0.5.1/mac-arm64/YourBuddy Desktop.app" \
  "$testdir/0.5.2/yourbuddy-desktop-0.5.2-mac-arm64-local.dmg" \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright "$keys/private.pem"
node --test apps/desktop-yourbuddy/update/release.test.mjs apps/desktop-yourbuddy/update/swap.test.mjs
```

## 签署并发布下一版 DMG

选用高于 GitHub Latest 的稳定版本号。在 `docs/releases/yourbuddy-electron-vX.Y.Z/` 准备双语归档，将面向用户的发行说明写入 `notes.md`。仓库只保存[公钥](update/public.pem)。匹配的 Ed25519 私钥保存在仓库外，通过 `--key` 传入路径。以下以 0.5.2 为例。

```sh
version=0.5.2
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version "$version" --dmg
dmg="/tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-artifacts/$version/yourbuddy-desktop-$version-mac-arm64.dmg"
node apps/desktop-yourbuddy/update/release.mjs "$version" "$dmg" notes.md --key /path/to/private.pem
```

[发布脚本](update/release.mjs)默认仅打印带签名的发行说明，将可选占位符 `@SIZE@` 和 `@HASH@` 替换为字节数和 SHA-256。检查输出并测试 DMG。发布前，用具有写权限的账号登录 `gh`，把验收过的提交推到 `istarwyh/yourbuddy`。命令默认使用 `HEAD`，也可用 `--commit` 传入完整的提交 SHA。

```sh
node apps/desktop-yourbuddy/update/release.mjs "$version" "$dmg" notes.md --key /path/to/private.pem --publish
```

加上 `--publish` 后，脚本会挂载镜像，检查应用、更新配置、替换工具和密钥。脚本要求使用新标签，只向草稿上传 DMG。核对上传摘要和发行说明后，再将草稿设为 Latest。草稿校验失败时，先检查留存的草稿再重试。发布后匿名验证下载并在发行归档记录结果。

## 单独构建 Apple Developer ID 签名与公证版

用 `CSC_LINK` 和 `CSC_KEY_PASSWORD` 提供 Apple Developer ID Application p12，再配置 `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` 和 `DSH_DESKTOP_MACOS_TEAM_ID`。按[上游配置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/apps/desktop/scripts/desktop-release-environment.mjs)设置一组 Apple 公证凭据。构建将证书导入临时钥匙串，沿用上游的 macOS 运行时签名与公证流程。

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0 --release --feed https://updates.example.com/yourbuddy/mac-arm64/
```

将 `--feed` 设置为提供 ZIP 和更新元数据的 YourBuddy HTTPS 目录。应用、DMG 和更新产物存放在上游检出目录中 `apps/desktop/.desktop-build/targets/mac-arm64/artifacts/` 下按版本命名的目录，随后由发行流程发布。

### Apple 签名版的 GitHub Actions

构建前在 `docs/releases/yourbuddy-electron-vX.Y.Z/` 准备双语发行归档。[Electron 发布工作流](../../.github/workflows/yourbuddy-electron-release.yml) 从 `master` 运行。在仓库 Secrets 中配置 `CSC_LINK`（Base64 编码的 Developer ID Application p12）和 `CSC_KEY_PASSWORD`。在仓库 Variables 中配置 `DSH_DESKTOP_MACOS_SIGNING_IDENTITY`（证书名去掉 `Developer ID Application:` 前缀）和 `DSH_DESKTOP_MACOS_TEAM_ID`。公证可在 Secrets 中配置 `APPLE_ID` 与 `APPLE_APP_SPECIFIC_PASSWORD`，或配置 `APPLE_API_KEY`（`.p8` 文件内容）、`APPLE_API_KEY_ID` 与 `APPLE_API_ISSUER`。

按目标版本运行 `build-candidate`。下载安装工作流生成的 DMG，验收签名应用和升级路径，记录运行编号及源码 SHA。再带上同一版本、运行编号及验收过的源码 SHA 运行 `publish-candidate`，发布不可变的发行产物并更新独立的 `yourbuddy-electron-updater` 更新源。

Apple 签名版工作流可以切换 GitHub Latest。它发布 ZIP 更新元数据，发行说明中缺少 `--dmg` 客户端需要的 Ed25519 签名。单 DMG 通道应使用上方的发布脚本。
