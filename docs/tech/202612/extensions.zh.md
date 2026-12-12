---
description: "YourBuddy 全新 Electron 发行版的工作台、预设、随包插件范围与离线验收方案。"
---

# YourBuddy Electron 首发工作台与插件清单

[English](extensions.md) | 中文

## 摘要

用户下载一个 YourBuddy DMG，即可在 Apple Silicon 上使用编码与内容创作工作台。首发建议固定 DeepSeek Harness Desktop 与 Host 的版本，内置两套产品预设和一组精选插件。断网首启即可开始本地工作，需要在线服务时再连接账号。后续由产品更新器整体交付验证过的桌面与插件组合。[发行总案](README.zh.md)。

## 目录

- [首发工作流](#presets)
- [工作台接入](#workbench)
- [随包插件选型](#plugins)
- [打包与验收](#distribution)
- [开发备注](#dev-note)

<a id="presets"></a>
## 首发工作流

| 用户任务 | 首发设计 | 安装包验收 |
|---|---|---|
| 在本地工作区编码 | 默认使用 `codex` 预设，组合上游编码工具和 Codex 子代理。主模型认证与任务委派可独立配置，权限沿用上游初始设置。 | 断网选择目录、创建会话、打开源码并使用终端。联网配置获授权的模型后，委派一项任务，核对其工作目录。[Codex 子代理](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/subagent/subagent-codex/README.md)。 |
| 创作内容 | 内置 `creator` 预设，围绕本地脚本、素材和待审核草稿组织工具。两套预设均通过 `@deepseek-ai/dsh-agent-preset` 声明。上游用于插件开发的 `cordis` 在界面也叫 Creator，本产品使用清晰的「内容创作」名称。 | 分别新建两个预设的会话，核对各自的角色设定和工具。创作预设下断网选素材库，写脚本后重新打开，发布前由用户审核准备好的草稿。[预设声明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/bundle/web-app/presets/cordis.patch.yml)。 |
| 定制工作台 | YourBuddy 组合包负责显示名称、Logo 和帮助入口，使用 `sidebar.brand.name`、`sidebar.brand.mark`、`sidebar.footer.action`。首次使用说明随包提供，在线文档链接单独标注。 | 修改名称与 Logo、重启、恢复默认，再在断网时打开帮助。[侧栏插槽](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar/src/client/contract/slots.ts)。 |

<a id="workbench"></a>
## 工作台接入

首个候选以 `dsh-v0.3.0-rc.1` 提供的公开接口为准。既有 YourBuddy 产品插件和补丁可作为设计参考，按本版承诺的任务与后续跟进上游的维护成本选实现。[产品组装参考](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/scripts/bundle-harness-source.mjs)、[补丁参考](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/DSH_UPSTREAM.json)。

| 组件 | 首发实现 |
|---|---|
| 会话、文件与编辑 | 聊天区使用上游 `main` 主视图，文件、终端和预览使用 `rightbar` 标签页，素材库使用独立页面。新建两个会话，打开文件和终端后切换，验证内容及终端可继续使用。更多分栏布局留给后续实际使用反馈。[框架插槽](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-layout/src/client/index.ts)、[框架渲染](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-layout/src/client/AppFrame.tsx)。 |
| 打开资源 | 当前标签使用自身绑定的操作，当前会话可用公开的 `ISidebarRight` 方法。后台任务生成文件时，在所属会话提供打开入口。B 可见时，A 的产物不会被放进 B。[右侧栏控制器](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar-right/src/client/service.ts)、[标签页操作](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar-right/src/client/contract/slots.ts)。 |
| 原生控件与设置 | 复用 Electron 的窗口、外部链接、登录 Shell、重启和更新器实现，更新器指向 YourBuddy 自己的签名发行渠道。插件设置使用上游插件管理页插槽。从 Finder 启动安装版，检查终端工具、设置面板、窗口控件、本地预览和打开外部链接。[桌面运行时](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md)、[插件设置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-plugin-manager/README.md)。 |

<a id="plugins"></a>
## 随包插件选型

下表是建议的首发选择。**默认启用**项在全新产品配置档中直接可用；**内置可选**项将可分发的本地依赖装入安装包，用户可断网启用；**待确认**项保留在产品范围讨论中，列明实现或授权上的待决问题；冻结首发时落实原实现、可用替代，或明确约定延期。若上游已有可维护的等效实现，可直接承担表内任务。验证完成后，产品清单锁定实际包版本及许可。[组件来源参考](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json)、[归属与许可声明](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/YOURBUDDY_NOTICES.md)。

| 能力与候选实现 | 建议交付 | 验收任务 |
|---|---|---|
| Personal Workbench | 默认启用 | 显示品牌与本地帮助，在本次安装内保存一项偏好并恢复默认。 |
| 编码模型与委派 · Codex Auth 和上游 Codex 子代理 | 默认启用 | 预置模型提供方与子代理条目。断网打开账号设置查看连接状态；联网后用获授权账号完成一次真实对话与任务委派。若对外提供搜索、图像，分别验证。 |
| 文件、终端、文档预览 · 上游面板或 Better Sidebar | 默认启用 | 打开源码及文档，在选定目录使用终端，切换会话并重开预览。由 Better Sidebar 提供其负责的工作台功能；若上游面板已能承接同一产品任务，则可验收后直接采用。 |
| 本地内容创作 · Oil Creator、Media Desk | 默认启用 | 素材库、脚本、日历界面和静态资源一起交付。断网新建节目、编辑脚本、加入日历，重启后可重新打开。在线发布草稿按已配置账号、逐平台实测情况另行开放。 |
| 番茄钟 · `@xiaohui-wang/dsh-pomodoro` | 默认启用 | 断网开始、暂停和继续计时。 |
| 上下文诊断 · Context Doctor、Context Insights（`dsh-context`） | 内置可选 | 从本地资源启用，检查新建会话的重复指令及用量组成，再重新打开诊断结果。 |
| Agent 浏览器 · Ego Browser | 内置可选 | 连同获准分发的浏览器引擎打包，或验证可等效工作的本地运行时。断网打开本地页面，验证实时画面和人工接管。需要登录的网站另行验收。 |
| 任务评估 · Harbor Evolution | 内置可选 | 配套打入插件、Skill、Python 运行时、CLI 和适配器。断网启用，运行 Doctor，查看本地样例。依赖 Docker 或模型的评估列出前置条件，另行联网验证。 |
| 插件管理与发现 · 上游管理器、Plugin Marketplace | 默认提供本地管理，内置在线发现 | 断网配置、启停已装插件。将兼容的社区市场随包，用于 GitHub 主题搜索和模型解读，或对这两项能力采用等效实现。分别联网验收。用户也可在启动后通过上游索引发现额外扩展。 |
| 可视化设计 · YourBuddy Design | 随包分发方式待确认 | 产品方案保留集成设计能力。`dsh-claude-design`、`dsh-claude-artifacts` 和编辑器涉及多种许可，须落实授权或采用可分发的等效编辑器。将 worker、静态资源共同打包，验证新建设计、重新打开、导出及评论送达所属会话。两条路径均未就绪时，应明确约定该能力的发布范围，再对外说明。[组件许可记录](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/claude-design-adapter/UPSTREAM.json)。 |

**客户端构建。** 首个候选使用宿主共享的 React 19。将 `react`、`react/jsx-runtime`、`react-dom`、`react-dom/client` 设为外部模块，使用匹配的类型编译，并在桌面端运行实际打包产物。通过 `/client` 导入 UI Slots、Primitives 与 Dockkit，使用上游默认组合提供的条目。DSH peer 范围按实际构建与实测版本声明。[React 指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.md)、[客户端模块指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/client-packages-dynamic-plugins/guide.md)。

**包解析。** 组合包插入的条目从该包声明的 `dependencies` 或 `optionalDependencies` 解析；多个包都声明相同条目包时，按 `dsh.profile.bundles` 顺序决定。共享的 DSH 接口放入 `peerDependencies` 和 `devDependencies`。在安装版检查实际 Host/Client 激活记录，例如启用 Codex 搜索后对应提供方在配置档只注册一次。[包解析规则](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/bundle-row-package-selection/guide.md)。

<a id="distribution"></a>
## 打包与验收

1. 按目标平台冻结首发清单，记录固定的运行时、选定组件的精确版本与来源、传递依赖、原生工具、许可、默认启用状态及需要的在线服务。对外承诺随包交付的每项功能都必须有可用、可分发的实现；尚未入选的候选不写进产品功能列表。
2. 在构建阶段把锁定的包加入上游生产运行时输入，为目标架构生成 Host 包、编译后的客户端模块、静态资源和辅助程序。原生可执行文件与库放到运行时可访问的解包位置，可选功能的资源同样放入本地安装包。核对最终文件清单，签名应用并生成单个 YourBuddy DMG。[运行时打包](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/packaging/README.md)。
3. 在测试机的全新账户上清空包缓存，使用未装系统开发工具的环境。阻断外网，仅用该 DMG 安装；打开工作台，分别用两种预设新建会话，执行承诺的离线任务，并从本地启用内置可选项。冷启动两次；要求额外下载、资源缺失、默认状态错误或入选组件不可用，都判该构建未通过。账号与真实在线服务单独联网验收。
4. 应用资源保持只读，品牌、预设和插件启停选择写入产品配置档。后续 Electron 发行线内的更新用两个产品构建 `N` 和 `N+1` 验收：在 `N` 更换 Logo、停用一个默认插件、启用一个内置可选项，通过 YourBuddy 渠道更新，再在 `N+1` 检查用户选择及随包组件版本。[更新验收](release-updates.zh.md)。
5. 安装后的额外扩展可通过精选 `index.json` 分发。用户可打开**插件 → 实验性插件 → 自定义插件索引**，在**发现**中添加 HTTPS 索引。首启不依赖索引，随包组件的修复通过签名的 YourBuddy 产品更新交付。[索引生成器](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/plugin-market-generator/README.md)、[发现流程](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/user/guide/plugin-market.md)。

<a id="dev-note"></a>
## 开发备注

以上为建议的首发范围与验收任务。实际组件版本、验收结果和已支持的在线服务须归档到最终签名构建。
