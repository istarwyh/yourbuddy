---
description: "在 Apple Silicon 上构建和测试 YourBuddy Electron 应用及配套更新产物。"
---

# YourBuddy Desktop 打包

[English](README.md) | 中文

## 摘要

YourBuddy 从固定的 DeepSeek Harness Desktop 源码构建 Apple Silicon DMG。配置更新源的构建还会生成配套的更新 ZIP。安装包带上 Desktop Host、托管运行时及 `product/pack.mjs` 选定的产品插件。YourBuddy 使用自己的应用标识、更新源和发行版本号。

## 构建本地安装包

使用装有 Xcode、Rust、pnpm 及带 Node-API 头文件的 Node 24.22.3 或受支持更新版本的 Apple Silicon Mac。将[装配清单](assembly.json)固定的标签检出到独立目录。

```sh
git clone --branch dsh-v0.3.0-rc.1 --depth 1 https://github.com/deepseek-ai/deepseek-harness.git /tmp/yourbuddy-dsh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0
```

构建将补丁依次应用到固定版本的源码，准备上游软件包。产品装配使用仓库快照、锁定版本的 npm 包和 YourBuddy 0.4.19 的可迁移 Harbor 运行环境。在 DSH 记录运行时文件清单前，构建会将插件组合包写入随包 CLI 的依赖。不要直接改生成的运行时。修改上游源码后完整构建，仅修改产品插件时可使用 `--refresh-product`。

## 验证全新安装

向[安装版冒烟测试](smoke-install.mjs)传入 DMG 和 Playwright 模块目录。测试挂载镜像，复制并校验应用，再用临时主目录启动。它检查工作台分栏、收起和恢复、全屏、文件保存、Git 差异和终端命令，还检查帮助、双预设、番茄钟、品牌保存、原生设置、Codex 可用性、插件市场、两个上下文插件、浏览器设置与后台进程、Harbor、片库脚本、设计草稿与预览。

```sh
node apps/desktop-yourbuddy/smoke-install.mjs \
  /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/unsigned-artifacts/0.1.0/yourbuddy-desktop-0.1.0-mac-arm64-local.dmg \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
```

测试保留 Chromium 沙箱，并通过本地代理拒绝外部 HTTP 请求。加上 `--media-desk`，可验证带有本地图片的日程草稿和重启后重新打开。加上 `--sign-in`，可用回环平台验收浏览器授权回跳和重启后的登录状态。加上 `--after-update 0.1.3`，可在隔离环境预置上一版的安装交接记录，并验证工作台首启确认。

对解包后的应用单独检查菜单栏和 Codex。菜单栏测试拦截退出与重启请求。Codex 测试用本地服务模拟授权和模型响应。

```sh
node apps/desktop-yourbuddy/product/tray-smoke.mjs "/Applications/YourBuddy Desktop.app" /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
node apps/desktop-yourbuddy/product/codex-auth-smoke.mjs "/Applications/YourBuddy Desktop.app"
```

## 测试本地更新

挂载 DMG 并安装 `YourBuddy Desktop.app`。本地构建使用临时签名和回环更新源。从同一个准备好的运行时生成编号更高的应用版本，然后验证升级流程。

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.1 --reuse-prepared
python3 -m http.server 4177 --bind 127.0.0.1 --directory /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/unsigned-artifacts/0.1.1
```

本地服务器供应第二个构建的 `stable-mac.yml`、ZIP 和 blockmap。应用默认检查 `http://127.0.0.1:4177/`。若使用其他回环更新源，为两次构建传入相同的 `--feed`。临时签名的构建用于验证打包和更新下载。发行前用同一签名身份验证应用替换。

测试时可在启动本地构建时设置绝对路径 `YOURBUDDY_DATA_DIR`，将数据写入一次性目录。`--reuse-prepared` 用于只为同一份应用与运行时生成编号更高的产品版本。只修改产品插件源码时，可用 `--refresh-product` 沿用上游构建并重新生成包集合与运行时。改动上游补丁或修订后，从源码重新构建。

## 构建独立发行 DMG

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.5.0 --manual
```

构建会将 DMG 写入 `apps/desktop/.desktop-build/targets/mac-arm64/manual-artifacts/` 下按版本存放的目录。应用采用临时签名，跳过公证，使用 YourBuddy 标准配置档并关闭应用内更新。发行时仅上传 DMG，在发行说明中提供安装和手动更新指引。

## 构建签名发行产物

用 `CSC_LINK` 和 `CSC_KEY_PASSWORD` 提供 Apple Developer ID Application p12，再配置 `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` 和 `DSH_DESKTOP_MACOS_TEAM_ID`。按[上游配置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-release-environment.mjs)设置一组 Apple 公证凭据。构建将证书导入临时钥匙串，沿用上游的 macOS 运行时签名与公证流程。

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0 --release --feed https://updates.example.com/yourbuddy/mac-arm64/
```

将 `--feed` 设置为提供 ZIP 和更新元数据的 YourBuddy HTTPS 目录。应用、DMG 和更新产物存放在上游检出目录中 `apps/desktop/.desktop-build/targets/mac-arm64/artifacts/` 下按版本命名的目录，随后由发行流程发布。

## 通过 GitHub Actions 发布

构建前在 `docs/releases/yourbuddy-electron-vX.Y.Z/` 准备双语发行归档。[Electron 发布工作流](../../.github/workflows/yourbuddy-electron-release.yml) 从 `master` 运行。在仓库 Secrets 中配置 `CSC_LINK`（Base64 编码的 Developer ID Application p12）和 `CSC_KEY_PASSWORD`。在仓库 Variables 中配置 `DSH_DESKTOP_MACOS_SIGNING_IDENTITY`（证书名去掉 `Developer ID Application:` 前缀）和 `DSH_DESKTOP_MACOS_TEAM_ID`。公证可在 Secrets 中配置 `APPLE_ID` 与 `APPLE_APP_SPECIFIC_PASSWORD`，或配置 `APPLE_API_KEY`（`.p8` 文件内容）、`APPLE_API_KEY_ID` 与 `APPLE_API_ISSUER`。

按目标版本运行 `build-candidate`。下载安装工作流生成的 DMG，验收签名应用和升级路径，记录运行编号及源码 SHA。再带上同一版本、运行编号及验收过的源码 SHA 运行 `publish-candidate`，发布不可变的发行产物并更新独立的 `yourbuddy-electron-updater` 更新源。

发布后匿名验证下载。同步[公开安装指南](../../docs/product-website.zh.md#release-synchronization)，再将已验收的 Electron 版设为最新 YourBuddy 发行版。候选构建阶段只向 GitHub Actions 上传产物，发布阶段由维护者另行切换最新发行链接。
