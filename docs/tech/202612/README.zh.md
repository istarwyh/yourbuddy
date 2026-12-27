---
description: "持续跟进 DeepSeek Harness 桌面端，由 YourBuddy 统一验证、打包和自动升级应用、运行时与内置插件。"
---

# YourBuddy 持续兼容 DeepSeek Harness 桌面端与自动升级方案

[English](README.md) | 中文

## 摘要

**只需手动下载一次 DMG。** 在 Apple Silicon Mac 上安装用 `--dmg` 构建的 YourBuddy Desktop，应用会自动检查新版，后台下载完整 DMG。Host 空闲时，正常退出会安装更新并保持应用关闭。用户也可以选择立即重启。

从 0.5.1 起，Electron 应用和随包 `dsh` 命令 统一使用原 Tauri 版的会话目录。已安装的 `--manual` 版本没有更新能力，需要手动覆盖安装一次 `--dmg` 版才能启用自动升级。[发行与升级](release-updates.zh.md) · [首发扩展](extensions.zh.md) · [本地验证](local-validation.zh.md)

外部 agent 如何与桌面应用共用 DSH 能力，见 [YourBuddy CLI 与 Skill 技术方案](cli-skill.zh.md)。

## 首发构建基线

| 来源 | 首发怎样使用 |
|---|---|
| YourBuddy 产品代码 | 从原版工作台、个人预设及公共插件清单选取新版所需组件，逐项确认打包输入与许可。Tauri 和 Electron 各自使用独立的插件配置档和更新渠道。[现有插件清单](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json) |
| DSH 桌面源码 | 首个构建候选固定为 `deepseek-ai/deepseek-harness` 的 `dsh-v0.3.0-rc.1`，目标平台为 macOS arm64。现有检出的 `upstream` 指向 Sakana 的 Tauri 仓库，构建应按装配清单从 DSH 官方仓库取指定标签。[官方标签](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1) · [桌面源码](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/apps/desktop) |

## 一个 DMG 里装什么

| 内容 | 构建与首次启动行为 |
|---|---|
| 应用与运行时 | 从固定的上游版本一起构建 Electron 壳、私有 Desktop Host 和 Web 客户端，带上匹配的 Node、pnpm 与平台运行时。安装包、品牌和更新通道归 YourBuddy，保留上游包名、许可与署名。[桌面运行时](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md) · [品牌指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/BRAND_GUIDELINES.md) |
| 默认工作台 | 首次打开时启用产品 UI、编码预设 `codex`、创作预设 `creator` 和[随包插件](../../user/product/plugins/index.zh.md)。[官方插件清单](../../../apps/desktop-yourbuddy/product/official-bundles.mjs)指定默认启用的 DSH 功能。 |
| 可选能力 | 其余 DSH 可选插件由用户按需启用。Harbor 配套的 JS 包、Python 适配器、wheel 和命令随包交付。特定任务可能需要外部服务账号或容器引擎。未完成兼容验收或分发许可待确认的组件列入发行差距。[现有离线组件](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/README.md) |
| 首次使用与后续扩展 | 本地首用说明随包交付。允许跳过账号设置，离线也能进入工作台使用本地功能。用户日后可在插件管理器添加其他扩展。打开工作台无需手工安装插件或补下载依赖。本地语音识别按需下载 SenseVoice。 |

首次安装、后台升级和恢复共用一个 Apple Silicon DMG。每个版本都包含配套的桌面端、Host、运行时、预设和内置插件。即使只修复一个插件，应用也会下载完整镜像。[构建与发布命令](../../../apps/desktop-yourbuddy/README.zh.md)

## 如何沿用上游构建

1. **固定构建输入。** 在 `istarwyh/yourbuddy` 维护装配清单，记录上游标签与实际修订、YourBuddy 版本、平台、各插件和适配器的精确修订、原生与 Python 产物、必要补丁、许可及默认启用状态。每次从该修订的干净源码树构建；产品组合包、素材、发行配置和少量适配补丁由 YourBuddy 管理。更新上游版本时复核完整差异。[现有 Harness 版本记录](../../../apps/desktop-yourbuddy/assembly.json) · [插件输入清单](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json)
2. **把运行所需文件装进包。** 上游从 `@deepseek-ai/dsh` 和私有 Desktop Host 两个根包计算依赖集合。YourBuddy 在这一步把产品组合包显式增加为根包，单传 `--from` 候选 tarball 不会选中它们。构建时用冻结的锁文件完成生产依赖安装、生成目标平台的文件树并重建运行时描述文件。纳入 Client 构建产物、Skills 及静态资源；原生可执行文件和可迁移的 Python 环境放在操作系统可执行的实体目录。应用移动位置后也要实测。[包集合计算](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-package-set.ts) · [运行时准备](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-dsh.ts)
3. **分开管理内置文件和用户选择。** 产品依赖放在只读应用资源中。扩展 Desktop 配置档初始化，在配置档锁内仅为新配置写一次默认选择。可选组件使用随包资源启用；需要显式安装来源的组件，提供锁定全部依赖的本地安装，并在缓存为空时验证。升级时按包 ID 处理已声明的变更，保留用户覆盖、停用项和自装插件。构建缺少清单中必需文件时直接失败。[Desktop 配置档管理](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)
4. **让预装插件也能被恢复模式停用。** 上游初始化和修复配置档时使用同一份内置组合包列表。YourBuddy 要为恢复单独保留只含上游桌面必需项的最小列表。预装插件导致启动失败时，恢复模式能停用故障项、保留用户数据并重新打开工作台。用一个启动必然失败的预装测试插件验证重启全过程。[恢复实现](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)

## 应用身份、更新与数据

`YourBuddy Desktop.app` 有独立的应用标识、名称和图标。`--dmg` 版采用临时代码签名，未经 Apple 公证。应用用内置的 Ed25519 公钥验证发行元数据。独立的 `--release` 构建使用 Apple Developer ID、公证和上游 ZIP 更新器。

保持桌面源码与 `@deepseek-ai/dsh` 版本匹配。每次发行都递增 YourBuddy 版本号，包括单独修复插件时。`istarwyh/yourbuddy` 的 GitHub Latest 指向验收后的 DMG，发行说明附带已签名的版本号、大小和 SHA-256。[更新协议](release-updates.zh.md)

从 0.5.1 起，macOS 版 YourBuddy 为桌面 Host 和随包 `dsh` 命令 设置相同的 `DSH_HOME`，路径为 `~/Library/Application Support/YourBuddy/dsh-home`。Tauri 和 Electron 从 `sessions` 与 `attachments` 直接读取兼容的会话和本地附件。两个版本分别使用该目录下的独立插件配置档，Tauri 使用 `profiles/web`，Electron 使用 `profiles/desktop`。

在 `~/Library/Application Support/YourBuddy Desktop/` 下，`electron-user-data` 继续存放原生设置、浏览器数据和升级状态。`DSH_AGENTS_HOME` 仍指向这里的 `agents-home`。0.5.0 的独立 `dsh-home` 保留在原处。桌面应用不合并其中的数据，也不列出其中的会话。回滚只恢复应用包，两个目录都保留最新状态。

## 实施顺序与发行条件

| 阶段 | 交付物 | 验收条件 |
|---|---|---|
| 1 · 单包原型 | 从固定源码构建内部 arm64 DMG，带 YourBuddy 身份、工作台、编码及创作预设，以及一个公共插件。 | 在包缓存为空、未装系统 Node 或 pnpm 的测试环境，只拷入 DMG，断开外网后安装、启动。在空工作区新建会话，操作预装插件，退出再冷启动。 |
| 2 · 完整装配 | 固定本版的默认插件与按需启用组件，登记各自的许可、完整依赖和启用状态。 | 在无官方桌面、空包缓存的环境重跑断网安装。逐一检查随包插件的本地功能，验证停用后重启仍生效。恢复联网后验证真实登录及模型任务。 |
| 3 · 首个支持自动升级的 DMG | 用 `--dmg` 构建内含公钥和替换工具的应用。 | 验证全新安装、离线启动工作台、复用配置档、公开下载包和签名元数据。 |
| 4 · 后续发行 | 递增 YourBuddy 版本，依次验收插件修复和 DSH 升级。 | 验证后台下载、任务保护、退出替换、设置保留、首次启动和恢复。 |

放行依据是新版承诺的功能。随包组件缺少运行文件、必需插件无法合法分发、干净安装无法启动，均阻断本版发布。工作台布局及各项插件的取舍按本版任务验收。[扩展的交付与验收](extensions.zh.md)

## 持续跟进上游

[上游检查工作流](../../../.github/workflows/yourbuddy-upstream.yml)每天检查 DSH 发行版。维护者选择输入、解决补丁冲突、核对许可并测试完整产品后才发布。上游发布新版时，已安装的用户继续使用原有 YourBuddy 版本。[发布与恢复](release-updates.zh.md) · [上游升级指南](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/docs/upgrade-guide)
