---
description: "持续跟进 DeepSeek Harness 桌面端，由 YourBuddy 统一验证、打包和自动升级应用、运行时与内置插件。"
---

# YourBuddy 持续兼容 DeepSeek Harness 桌面端与自动升级方案

[English](README.md) | 中文

## 摘要

**用户下载一个完整 DMG。** 桌面、Host、运行时、工作台、预设和内置插件随同一个产品版本交付。安装带签名且支持自动更新的版本后，应用会检查 YourBuddy 更新通道，在后台下载通过验收的版本，待正常退出或下次启动且没有活跃任务时完成升级。用户可以推迟，也可以在工作告一段落时选择「立即重启」。

本次方案按**全新发行**设计。Apple Silicon 用户从一个完整 DMG 安装，首次启动时创建空白工作区和新版专属配置档。当前使用 Tauri 版的用户也走相同的新装流程。0.5.0 提供独立 DMG，采用手动更新。签名更新通道完成验收后启用。[持续发版与自动升级](release-updates.zh.md) · [首发扩展清单](extensions.zh.md) · [实现与本地验证](local-validation.zh.md)

## 首发构建基线

| 来源 | 首发怎样使用 |
|---|---|
| YourBuddy 产品代码 | 从现有工作台、个人预设及公共插件清单选取新版所需组件，逐项确认打包输入与许可。旧版本仅作为源码和功能参考。首发没有旧应用的升级桥接，也不导入旧会话、插件配置或凭据。[现有插件清单](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json) |
| DSH 桌面源码 | 首个构建候选固定为 `deepseek-ai/deepseek-harness` 的 `dsh-v0.3.0-rc.1`，目标平台为 macOS arm64。现有检出的 `upstream` 指向 Sakana 的 Tauri 仓库，构建应按装配清单从 DSH 官方仓库取指定标签。[官方标签](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1) · [桌面源码](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/apps/desktop) |

## 一个 DMG 里装什么

| 内容 | 构建与首次启动行为 |
|---|---|
| 应用与运行时 | 从固定的上游版本一起构建 Electron 壳、私有 Desktop Host 和 Web 客户端，带上匹配的 Node、pnpm 与平台运行时。安装包、品牌和更新通道归 YourBuddy，保留上游包名、许可与署名。[桌面运行时](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md) · [品牌指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/BRAND_GUIDELINES.md) |
| 默认工作台 | 内置产品 UI、编码预设 `codex`、创作预设 `creator` 和首发清单中的默认插件。在新配置档中一次启用，首次打开工作台就能选择预设并新建会话。[首发扩展清单](extensions.zh.md) |
| 可选能力 | 同样带齐可分发的组件及平台依赖。例如 Harbor 保留按需启用，匹配的 JS 包、Python 适配器、wheel 和命令随包交付，点启用时从本地取用。特定任务需用外部服务账号或容器引擎的，在该功能内标明。未完成兼容验收或分发许可待确认的组件列入发行差距。[现有离线组件](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/README.md) |
| 首次使用与后续扩展 | 本地首用说明随包交付。允许跳过账号设置，离线也能进入工作台使用本地功能。用户日后可在插件管理器添加其他扩展。标准安装的验收指标为手工安装插件 0 次、补下载依赖 0 次。 |

产品下载页只提供一个完整 DMG，用于全新安装、离线安装及恢复。0.5.0 安装包不配置更新源。发布签名更新时，先写入 YourBuddy 更新源配置 `Contents/Resources/app-update.yml` 并签名，再从同一份应用生成 DMG 和供更新器后台使用的 ZIP。逐版记录安装包与更新的下载体积、安装后占用和冷启动时间。[上游 macOS 打包说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/packaging/README.md)

## 如何沿用上游构建

1. **固定构建输入。** 在 `istarwyh/yourbuddy` 维护装配清单，记录上游标签与实际修订、YourBuddy 版本、平台、各插件和适配器的精确修订、原生与 Python 产物、必要补丁、许可及默认启用状态。每次从该修订的干净源码树构建；产品组合包、素材、发行配置和少量适配补丁由 YourBuddy 管理。更新上游版本时复核完整差异。[现有 Harness 版本记录](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/DSH_UPSTREAM.json) · [插件输入清单](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json)
2. **把运行所需文件装进包。** 上游从 `@deepseek-ai/dsh` 和私有 Desktop Host 两个根包计算依赖集合。YourBuddy 在这一步把产品组合包显式增加为根包，单传 `--from` 候选 tarball 不会选中它们。构建时用冻结的锁文件完成生产依赖安装、生成目标平台的文件树并重建运行时描述文件。纳入 Client 构建产物、Skills 及静态资源；原生可执行文件和可迁移的 Python 环境放在操作系统可执行的实体目录。应用移动位置后也要实测。[包集合计算](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-package-set.ts) · [运行时准备](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-dsh.ts)
3. **分开管理内置文件和用户选择。** 产品依赖放在只读应用资源中。扩展 Desktop 配置档初始化，在配置档锁内仅为新配置写一次默认选择。可选组件使用随包资源启用；需要显式安装来源的组件，提供锁定全部依赖的本地安装，并在缓存为空时验证。升级时按包 ID 处理已声明的变更，保留用户覆盖、停用项和自装插件。构建缺少清单中必需文件时直接失败。[Desktop 配置档管理](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)
4. **让预装插件也能被恢复模式停用。** 上游初始化和修复配置档时使用同一份内置组合包列表。YourBuddy 要为恢复单独保留只含上游桌面必需项的最小列表。预装插件导致启动失败时，恢复模式能停用故障项、保留用户数据并重新打开工作台。用一个启动必然失败的预装测试插件验证重启全过程。[恢复实现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)

## 应用身份、更新与数据

先构建并签署 `YourBuddy Desktop.app`，再生成 DMG。Electron 版使用自己的应用标识、图标、显示名称及链接入口。命令注册只作用于 YourBuddy 自有入口；登录等需要唤回应用的功能要实测完整往返。签名更新通道使用 Developer ID 签名和 Apple 公证。0.5.0 独立 DMG 采用临时签名。[上游应用打包配置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/electron-builder-config.mjs)

准备运行时时，保持上游桌面源码版本与 `@deepseek-ai/dsh` 精确匹配。外层安装包和 Electron 更新器采用单调递增的 **YourBuddy 发行版本**，只修内置插件也能独立发版。新发行线使用自己的更新源与更新策略；首版 DMG 通过 GitHub Releases 发布。签名更新通道的客户端会自动取得后续通过验收的版本。[上游版本处理](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-build-version.mjs) · [更新策略配置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-policy-environment.mjs)

首次启动时，在获取单实例锁和启动 Host 前选定新版专属目录。建议在 `~/Library/Application Support/YourBuddy Desktop/` 下用 `dsh-home` 存放会话和 `profiles/desktop`，用 `electron-user-data` 存放原生设置和浏览器数据。直接在这里初始化新配置；后续同线更新沿用这些目录，保留本版创建的会话及用户设置。

## 实施顺序与发行条件

| 阶段 | 交付物 | 验收条件 |
|---|---|---|
| 1 · 单包原型 | 从固定源码构建内部 arm64 DMG，带 YourBuddy 身份、工作台、编码及创作预设，以及一个公共插件。 | 在包缓存为空、未装系统 Node 或 pnpm 的测试环境，只拷入 DMG，断开外网后安装、启动。在空工作区新建会话，操作预装插件，退出再冷启动。 |
| 2 · 完整装配 | 固定本版的默认插件与按需启用组件，登记各自的许可、完整依赖和启用状态。 | 在无官方桌面、空包缓存的环境重跑断网安装。逐一检查随包插件的本地功能，验证停用后重启仍生效。恢复联网后验证真实登录及模型任务。 |
| 3 · 首次发行 | 发布临时签名的 0.5.0 DMG 及发行归档。 | 从 DMG 安装，启动工作台，沿用同一配置档重启并核对公开下载。 |
| 4 · 签名更新通道 | 从同一候选生成签名 DMG 和更新资产，再分别为插件修复和 DSH 升级生成候选。 | 通过 DMG 安装首个签名版。用两个连续签名版检验后台下载、推迟安装、安全切换、设置保留和故障恢复，再逐步放量。 |

放行依据是新版承诺的功能。随包组件缺少运行文件、必需插件无法合法分发、干净安装无法启动，均阻断本版发布。工作台布局及各项插件的取舍按本版任务验收。[扩展的交付与验收](extensions.zh.md)

## 持续跟进上游

拟建的发布流程自动监测受支持的上游标签及插件来源，按新修订创建候选。CI 重放少量产品补丁、重建完整包，验证全新安装及已安装版本的升级。兼容修复、许可决定和需要判断的故障由维护者接手。通过验收的签名组合才进入 YourBuddy 更新通道；候选受阻期间，用户继续使用当前可用版本。[自动发版与回退](release-updates.zh.md) · [上游升级指南](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/docs/upgrade-guide)
