# YourBuddy Desktop

[English](README.md) | 中文

这个 Tauri 应用承载现有的 `dsh web` 客户端，并加入包括 Pomodoro 在内的 YourBuddy 产品装配层。默认 Bootstrap DMG 只携带签名 Shell、固定 pnpm Package、组件 Manifest 与桌面 Overlay。不可变 Harness、Node、pnpm Store、Harbor 与能力 Archive 随同一个 Release 发布；单独标注的 Offline DMG Seed 同一组 Archive，不创建第二套 Runtime 布局。

Bootstrap 启动页展示组件、阶段、字节数和保留的错误，页面重新加载后仍可读取。暂时性传输失败及 HTTP 408、429、500、502、503、504 最多尝试三次；响应正文停止传输时，单次读取限时 30 秒。匹配的部分下载通过 Range 和 If-Range 续传；服务器返回完整响应时则重新下载该归档。下载、解压与安装准备仅针对当前 Manifest 的目标。只有 Host 完成身份认证就绪后，才原子更新激活组件快照；准备或就绪失败保留此前快照，不启动旧版 Harness。中断的安装准备会标记为待重试；被替换的不完整目录或依赖保留在隔离目录，不直接删除。**重试启动** 只重启失败的应用一次，并复用可续传数据；**复制诊断信息** 复制当前显示的状态和错误。此恢复流程不选择旧版 Harness，也不承诺跨版本兼容性。

## 运行时布局

| 资源 | 运行时行为 |
|---|---|
| `component-channel` | 两种安装包都内嵌的签名 Release Manifest 与固定 pnpm 11.29.1 Package |
| `component-seeds` | 只在 Offline DMG 中出现的精确 Release Archive，导入共享组件 Cache |
| `YourBuddy/components` | 带 Staging 与 Active State 的签名、内容寻址 Harness、Store、Node、按需 Harbor 与能力组件 |
| `desktop-overlay` | 通过 `dsh web --patch` 选择 Codex Agent Preset，并注册通知、Codex Subagent Provider、Codex Auth/Search/Image、Better Sidebar、Ego Browser、Context Doctor、Plugin Marketplace、Personal Workbench、Oil Creator、自媒体工作台和上下文洞察；Pomodoro 包含在默认产品 Bundle 中，Harbor 通过显式安装的 Profile Bundle 启用 |
| `YourBuddy/dsh-home` | 隔离保存会话、设置、凭据和 Web Profile |
| `YourBuddy/workspace` | 没有标准 Profile 实例时供 Harbor Workbench 使用的回退根目录 |

产品源码位于 `product/harbor-evolution`、`product/harbor-python`、`product/dsh-codex-auth`、`product/dsh-better-sidebar`、`product/ego-browser`、`product/context-doctor`、`product/plugin-marketplace`、`product/pomodoro`、`product/personal-workbench`、`product/oil-creator`、`product/media-desk` 和 `product/context`。`scripts/bundle-harness-source.mjs` 把默认产品 Cordis Package 放进裁剪后的 workspace，并将它们和仓库内的 `@deepseek-ai/dsh-subagent-codex` Package 一起加入 CLI 依赖闭包，因此 Host 无需从 Registry 安装即可解析所有默认插件。生成的 Bundle Manifest 会单独记录 Codex Subagent Package 版本与产品 Agent Preset，不把它们混入由外部来源刷新的产品快照。Codex Auth、Better Sidebar、Plugin Marketplace、Pomodoro、自媒体工作台和上下文洞察固定到经过检查的 npm Tarball。Harbor 的 JavaScript 与 Python 快照来自同一个经过检查的 GitHub Release。Ego Browser、Context Doctor 与 Oil Creator 固定到经过检查的 GitHub 分支 Commit；Oil Creator 会先使用其声明的 Package Manager 构建，再冻结 npm Package 的文件选择结果。每个由外部来源刷新的快照都在 `YOURBUDDY_UPSTREAM.json` 中记录不可变来源、完整性 Hash、已提交 Tree Hash、上游许可证、精确版本的 Peer Metadata 覆盖以及经过评审的功能兼容补丁。`scripts/prepare-yourbuddy-runtime.mjs` 把已提交的 Python 快照安装进可迁移资源，也接受 `YOURBUDDY_HARBOR_PYTHON_SOURCE` 用于临时测试本地 Adapter。

Better Sidebar 的 `presentation: slot` 是低于可编辑 Profile 的 Bundle 默认值。最终桌面 Overlay 只防止重复挂载，不替换 Sidebar 配置，因此保存的 `autoOpenJobs` 和 `autoOpenSubagent` 偏好在重启后仍然有效。托管工具链提供 Node 24.24.0 LTS 和 pnpm 11.29.1；复用宿主 Node 要求版本不低于 24.9.0。Codex Auth 的实验性原生重放和压缩功能保留上游版本限制；DSH Peer 覆盖不会启用这些路径。

## 默认插件交付策略

默认外部插件以经过检查的快照进入冻结 Workspace，不会在应用启动时通过 `dsh plugin add` 下载。如果命令使用用户的 `~/.dsh`，运行时 Git 安装会写入错误的主目录；它还会让冷启动依赖 GitHub 和本机构建，并允许可变分支在没有 YourBuddy 发版的情况下改变应用。内置依赖闭包保留离线启动，并把来源、兼容性 Metadata 与传递依赖解析固定到当前发行版。刷新兼容性会使用 SemVer 预发布排序，把内置 Release Candidate Package 与 Peer Range 进行比较；精确版本的 Metadata 修正仍需在产品更新策略中明确记录。

这种策略会把每个插件的打包文件和共享 Store 条目加入安装包，也让上游更新必须随 YourBuddy 发行。Ego Browser 贡献约 314 KB 的打包载荷，解压后约为 1.2 MB，其中包含按完整性固定的 SDK Runtime，但不含 Chromium 和按需下载的可选 FFmpeg。在 macOS 上，经过评审的兼容补丁会发现标准位置中的原生浏览器，并绕过 Linux X11/Xvfb 路径。预览清理仅在捕获已经启动或正在请求启动时停止捕获；挂载空闲预览不会启动捕获 Worker。重新下载 Ego Browser 上游归档进行刷新时，会用已记录的 Runtime 替换归档中已有的 SDK 文件，仅在替换文件匹配已记录摘要时保留该产物的来源记录；摘要不匹配时，刷新会在替换任何快照前停止。每次更新 Ego Browser 或 Harness 都需要刷新来源记录、重新生成 Lockfile、验证兼容性并运行组装后的 Client Smoke。用户自行安装并启用的 Profile Bundle 会优先于名称唯一的内置 Fallback，因此仍可独立更新，但版本选择与兼容性也重新由用户负责。

Bundle Generator 会从随附的 Standard 组成派生一个 ID 为 `codex`、显示名为 **Codex** 的系统 Agent Preset，在其委派组内添加 `subagent_codex` 配置项，由 Codex Runtime 管理深度上限，并保持随附 Preset 不变。桌面 Overlay 将 Codex 设为基础默认值，因此全新 Profile 以及没有显式选择 Preset 的新 Session 可以立即委派；用户明确选择的默认 Preset 仍然优先，已有 Session 继续使用启动时记录的组成。即使用户全局安装了 `codexhost-delegation` skill，Overlay 也会阻止模型自主路由到它，让普通 Codex 委派始终使用 Preset 原生、可追踪的 `subagent_codex` 工具；用户仍可通过显式输入 `/codexhost-delegation` 选择外部路径。加载 Provider 不会启动 Codex 进程。原生委派会在 Session Workspace 内启动 Package 自带的官方 Codex Runtime，并使用原生 Codex 配置和登录状态，而不是把凭据复制到 YourBuddy Settings。

Generator 还会从 Codex 派生 **内容创作** Agent Preset。它保留完整的 Standard 工具集与原生 Codex 委派，并把编码 Persona 换成内容工作台 Persona。Oil Creator 继续作为 Host Plugin 运行，因为同一个 Package 同时拥有 Sidebar、Settings、Remote、模型工具、Skills 与 System Prompt Section；这个 Preset 只专门化 Agent，不会重复挂载 Service。插件内置视频发布、视频转文章与微信公众号草稿 Skills，并提供统一的草稿准备工具；最终发表仍由用户完成。它的 Sidebar 会保留 Personal Workbench 名称、Logo 和桌面窗口控件。Codex 仍是默认 Preset。

桌面 Overlay 将 `danger-full-access`（**完全权限**）设为新 Session 的基础权限 Preset。该 Preset 不限制文件访问，也不会为工具调用请求审批。通用设置中已保存的显式默认值仍然优先，产品基础值不会改写已有 Session。

所有面向 Agent 的 Harbor Tool 都以调用方 Session 的绝对工作目录作为根目录。因此用户在 YourBuddy Session 中选择 `/Users/me/project` 后，初始化和后续由 Agent 创建的 Harbor 产物都会留在该项目内。桌面 Overlay 配置的应用数据 `projectRoot` 只作为全局 Web Workbench／非 Agent 场景的回退；Agent Tool 既不会使用它，也不会因为它与 Session 目录不同而拒绝执行。

Harbor 会在 Job 启动前通过 Host 的 `agentDefaultModel` 与 LLM Service 解析并冻结 Candidate 模型。仅绑定 Loopback 的 Host Broker 随后通过随机的 Job 级 URL 与 Bearer Capability，把这条准确的模型路由开放给 Docker 任务。Python Adapter 会先从容器内执行健康检查，再安装和启动 Candidate；它在 `.harbor-runtime` 下生成临时 Cordis Overlay，只把 Candidate ACP 的模型路由替换为 `yourbuddy-host/<frozen-model>`。原始 Candidate 保持不可变，Codex OAuth 凭据不会进入 Candidate 文件、配置或容器环境。模型绑定属于 Evaluation Context v2，因此更换 Provider、Model、Reasoning Effort、Transport 或 Protocol 后不能复用旧的比较 Baseline。

复用宿主 Node 时会同时检查受支持版本与原生 CPU 架构。YourBuddy 不接管全局 pnpm，而是安装应用内嵌的固定 pnpm Package。Bootstrap 先针对 pnpm 的正常用户 Store 执行冻结生产安装；只有 pnpm 的终止错误 `ERR_PNPM_NO_OFFLINE_TARBALL` 或 `ERR_PNPM_NO_OFFLINE_META` 才激活签名 Store 组件，并通过显式 Store Path 重试同一个 Offline Install 一次。权限、磁盘、生命周期脚本、锁文件、超时及未分类错误都会停止预配并提示可重试，不下载 Store。诊断保留退出状态和错误码，不记录原始 pnpm 输出。宿主 Node 不兼容或缺失时同样只激活签名 Node 组件。Harbor 在没有 Python 时仍可发现；出现 `HARBOR_RUNTIME_NOT_READY` 时，错误卡片会就地安装签名 Harbor 组件，单独报告安装失败，并在成功后重新载入 Harbor。

应用会在 Host 进程树内前置其私有的 `dsh`、Node、pnpm 与 Capability Pack Shim。用户点击**启用终端命令**后，稳定的私有 Bin 目录会加入 Shell Profile，不需要全局 npm 安装。显式声明的 Capability Pack 通过同一个已安装 Package 提供其自有入口、Skill、Host/UI Bundle 与版本；协调过程会原子更新自有 Shim、报告外部同名命令冲突、在插件更新失败时保留旧 Package，并在卸载时只删除内容未被用户替换的自有 Shim。仓库 Workspace 与隔离 Web Profile 都设置 `dangerouslyAllowAllBuilds: true`，因此依赖 Lifecycle Script 无需单独经过 pnpm 审批；通用 DSH Profile 保留各自的构建策略。产品插件 Overlay 会按包名复用已激活的标准 Profile Bundle，仅在不存在先前挂载时启用名称唯一的内置 Fallback，因此用户安装的 Bundle 不会产生重复 Loader ID。升级时，原生启动链路会修复这项 Web Profile 策略，只重绑仍指向本应用旧内容寻址 Harness Tree 的 YourBuddy 托管 `link:` 依赖，并在任一操作改变托管状态时执行标准 Profile 安装；Registry 依赖以及 YourBuddy 应用数据目录之外的链接仍归用户所有，且不会被修改。

Plugin Marketplace 只把公开 GitHub `dsh-plugin` Topic 用于发现仓库。打开结果时会搜索 npm；仅当 Package 声明 `dsh.bundle.patch`，且 Metadata 通过 Repository 字段或与 GitHub Owner 同 Scope 的 DSH 上游元数据关联该仓库时才启用一键确认，因此能从同时发布 SDK、CLI 与其他 npm Package 的仓库中选出 DSH Bundle，也能解析 npm 名称不同于仓库 Basename 的 Scoped Package。Metadata 缺失、歧义或不完整时，一键确认保持禁用。用户确认后，安装流程会针对隔离的 Web Profile 执行 `dsh plugin add`，把进度或可操作的 pnpm 失败持续关联到该 Package，并授予安装代码与手动安装 DSH 插件相同的 Host 权限。仓库与 npm 链接使用固定的 iframe 消息协议；Shell 与 Rust Validator 只允许 HTTPS GitHub 仓库、npm 搜索或 npm Package 页面，再由系统浏览器打开。

桌面壳会通过 `dsh web --no-open` 启动私有 Host，并把 Loader 结算后打印的进程 Token URL 作为就绪信号。原生代码在不跟随重定向的情况下完成交换，写入返回的 Cookie，并在创建主 WebView 前丢弃 Token URL。具有原生权限的 Shell 由应用自有的随机 `127.0.0.1` 端口提供，运行时 Capability 只授权该精确 Origin 与 `main` Window。Tauri 为本地产品文档和这一个运行时 Shell 提供稳定的第一方命令入口；应用代码直接分派操作，不再维护产品级命令 ACL，因此新操作不会被过期 Capability 清单阻断。操作系统权限提示、代码签名以及用户主动安装或启用插件的边界仍然有效。Host iframe 不直接获得 Tauri Capability。它的 Origin 虽然不同，仍与 Shell 属于同一个 HTTP Site，因此原有 `HttpOnly; SameSite=Strict` Cookie 在 macOS WebKit 中保持有效。启动 URL 不会进入 Renderer、`boot.log`、面向用户的失败信息或操作系统默认浏览器。无边框主窗口把平台窗口控件投影到展开侧栏的标题行，并紧邻折叠按钮左侧；macOS 使用不带分隔线的横排红黄绿按钮。启动、重载与侧栏收起时，一个小型浮动 Shell 回退入口会继续提供这些动作，而不预留整行或整列。系统托盘仍可用于显示或退出应用。详见[桌面同站点认证说明](../../.agents/notes/implemented/bug-fix/2026-09-06-yourbuddy-desktop-same-site-authentication.zh.md)。

助手 Markdown 继续使用共享 Renderer 的 HTTP(S) 白名单。在桌面产品中，Personal Workbench Client 只拦截其中指向外部的 `_blank` Anchor，并请求父级 Shell 使用操作系统默认浏览器打开。悬停会显示目标地址，链接右键菜单可以打开或复制地址。Shell 只接受当前 Host iframe 从其精确 Origin 发出的固定版本请求；Shell 与 Rust Command 都要求有长度上限、不含凭据的 HTTP(S) URL。相对链接、同源路由、下载、文件引用以及 `javascript:`、`file:`、`data:` 等协议不会进入原生 Opener。

Release 构建读取 Tauri 内置的应用语义版本，并在主窗口打开后一次只执行一项带签名的更新检查。稳定的 `yourbuddy-updater` Manifest 必须声明更高版本，YourBuddy 才会下载内容；检查期限为 15 秒。签名产物下载另有 30 分钟总期限；超时不会改变正在运行的工作台，并会释放更新任务，允许之后手动重试。托盘会显示当前版本，并提供手动检查入口。工作台中的**设置 → 通用设置 → 应用生命周期**提供**检查并更新**、**安装 Harbor 运行时**、**启用终端命令**与**重启 YourBuddy**。Loopback Client 从当前工作台 iframe 发送固定且带版本的生命周期请求，Shell 再把它们映射到稳定的第一方入口。存在更新时，YourBuddy 会展示当前版本和目标版本，再交由 Tauri 验证并安装签名产物。手动重启和成功更新都会先停止私有 Host，再重新启动应用。这些用户操作不会执行本地发布准备或下载插件源码；内置产品插件只会随带签名的 YourBuddy Release 一起升级。

**设置 → 通用设置 → 网络代理**提供应用全局策略，而不是 Codex 专用的 Transport 开关。直连模式会移除环境中原有的代理变量；跟随系统模式通过 `/usr/sbin/scutil` 读取 macOS 固定的 HTTP 与 HTTPS Endpoint；自定义模式要求分别填写不含凭据的 HTTP 与 HTTPS URL，并可补充绕过主机。PAC、自动代理发现与只有 HTTP 的 macOS 配置会返回可操作的错误，因为它们无法被完整 Node 进程树准确复现。YourBuddy 为每个原生 reqwest 客户端的 rustls 显式配置 ring 加密提供程序和平台证书验证器，包括签名更新器和检查 Host 就绪状态的直连客户端。所有应用自有 Node 进程都会收到 `--use-system-ca`。用户还可以通过原生文件选择器选择一个 PEM 编码的 `.pem` 或 `.crt` 企业 CA Bundle；YourBuddy 会校验并规范化该文件、保存其路径、把证书加入原生平台信任，并在创建 Node Host 与插件进程前设置 `NODE_EXTRA_CA_CERTS`。显式 CA Bundle 只补充系统信任，不会关闭证书校验。测试会分别检查桌面草稿链路与正在运行的 Node Host 全局 `fetch`，并独立标注两侧的 HTTP 状态或有界的证书与 Transport 错误码、代理模式及 CA 来源，避免一条链路成功掩盖另一条链路失败；草稿与 Host 当前策略不同时，结果会要求保存、重启并再次测试。保存操作只会调用固定的网络设置 Command，再调用固定的应用重启 Command；重启会先终止并等待私有 Host 退出，重新启动后的 Host、插件、Package 安装、Runtime 预配与签名更新器都会使用同一份解析结果。Loopback 地址始终绕过代理，已经运行的进程则保留上次激活的策略，直到应用重启。

Tauri 自有的启动页与 Loopback Shell 不设置 Content Security Policy、Cross-Origin Resource Policy、Referrer Policy 或 MIME Sniffing 限制等浏览器资源策略。Host Overlay 策略允许 Loopback HTTP 媒体与 HTTP(S) 连接，因此已安装的工作台插件可以使用自己的本地 HTTP 服务。Shell Server 仍只接受精确的 Loopback `Host`，以禁止缓存的方式提供三个内嵌资源，并随应用停止。

## 本地发布准备

检查并提交发行输入前，显式执行需要联网的产品刷新：

```sh
pnpm --dir apps/desktop-tauri run prepare:release
```

DSH 策略选择不高于 `maximumVersion` 的最高官方正式 Release；仅在没有符合上限的正式 Release 时回退到最高合格 RC，并排除 Alpha、Beta、其他预发布版本、`master` 和更新但不兼容的 Release。选中的 Tag 更新时，发布准备要求 Worktree 干净，抓取并验证该 Tag 的精确 Commit，留下未提交的上游 Merge 供评审，把来源写入 `product/DSH_UPSTREAM.json`，并在兼容性检查前重新绑定经过批准的产品 Peer Metadata。其余刷新策略会获取Codex Auth、自媒体工作台和上下文洞察的精确 npm 版本、Better Sidebar、Plugin Marketplace 与 Pomodoro 的最新稳定版、Harbor 最新稳定 GitHub Release 中配套的 Cordis 插件与 Python Adapter，以及 Context Doctor 的 `main` 分支 Head。Personal Workbench 是第一方插件，只同步选中的 DSH Peer 版本。GitHub API 读取会优先使用 `GITHUB_TOKEN` 或 `GH_TOKEN`，其次复用已有的 `gh auth` 登录；凭据不会写入来源记录。命令不会向后搜索较旧的兼容 Release；如果选中的候选不兼容，流程会失败，以便评审并调整策略或代码。只有 `product/plugin-update-policy.json` 明确列出上游精确版本时，流程才接受 Peer Metadata 覆盖；功能兼容补丁必须明确写入来源记录，并持续通过完整发布 Smoke。 已提交快照及其当前版本的 Peer 覆盖以 Harness `0.2.0-rc.2` 为目标；回归检查会将它们与第一方 Workbench 一起对照实际 Workspace 版本验证。此元数据检查不能替代完整 Host 与 Client 验收。

任何受管理路径被复制或删除前，流程都会先验证策略：Destination 必须位于 `product/` 内，Source Path 必须位于下载的 Checkout 内，受管理路径必须唯一且互不重叠。所有归档都必须使用 HTTPS，并通过压缩与展开字节上限、Entry 数量上限和安全解压；npm 产物必须匹配 Registry SRI，每个归档都会记录绑定 Digest 的来源信息。整组候选会留在临时目录中，直到全部通过 Package Identity、受管理 Node 版本、DSH Peer、Bundle Patch、Host Entry、Client Entry 与 Injection、许可证和 Tree 检查。然后命令才会以一次操作替换受管理快照、使用与 Tag CI 相同的显式 Client 环境重新构建 Harness、重新生成 `product/harness-pnpm-lock.yaml`，并证明 Lockfile 与已安装 Tree 中每个产品 DSH/Cordis Peer 都指向内置 workspace，而不是第二份 Runtime。随后流程会准备绑定 Digest 的离线 Store，并执行真实的 `--prod --frozen-lockfile --offline` 安装。由于产品已经独立固定 pnpm 归档并校验 Store 与 Bundle Digest，发布验收和原生首次启动会禁止 pnpm 自动切换版本，并信任已提交的 Lockfile。Harbor 命令与完整 Host 会在已清除凭据的环境以及临时 Home、DSH 与临时目录中运行。Headless Chromium 必须收到每个默认产品 Client 脚本的 HTTP 200 响应，让每个 Client Loader Entry 在没有 Page Error 或 Console Error 的情况下激活并挂载工作台，打开自媒体工作台和上下文洞察，显示 Codex 作为默认 Agent Preset，显示 Plugin Marketplace 导航项，通过悬停、右键复制与系统浏览器命令验收安全助手链接的 DOM 约定，执行网络代理草稿测试与保存重启控件，显示应用生命周期中的更新与重启控件，在仓库只有非 DSH npm Package 时拒绝启用一键安装，在忽略同仓库 SDK Package 的同时选出名称不同的 Scoped DSH Bundle，只调用受限的通用与 Marketplace 外链、网络设置、签名更新与应用重启命令、启用安装确认，并渲染与 Package 关联的持久化失败；同一 Smoke 还会请求 Context Doctor API，并要求 Host 正常关闭。后续任何步骤失败都会还原所有受管理快照与产品 Lockfile。

默认要求受管理的产品路径保持干净。只有开发者已经检查准备由事务保留或替换的本地产品修改时，才显式使用 `pnpm --dir apps/desktop-tauri run prepare:release -- --allow-dirty`；它绝不会允许在脏 Worktree 中合并上游 DSH。成功后，DSH Merge、刷新的快照与 Lockfile 会留给人工检查并提交；`DSH_UPSTREAM.json` 记录官方 DSH Tag 与 Commit，每个 `YOURBUDDY_UPSTREAM.json` 记录外部组件的精确 Revision、归档 Hash 与 Tree Hash，生成的 `.bundle-manifest.json` 则记录这些输入与整个 Bundle 的 Hash。后续任何准备步骤失败都会中止由该流程创建的 DSH Merge，并还原受管理的产品输入。

如需仅刷新一个外部产品来源而不推进无关快照，请传入其策略 ID，例如 `pnpm --dir apps/desktop-tauri run refresh:product-plugins -- --only=harbor-evolution`。

Tag CI、普通 `prepare:dist` 与 `build` 命令都不会修改或重新解析上游输入。Tag 流水线只消费该 Tag 已提交的快照与冻结 Lockfile。手工 Workflow Dispatch 默认用于在失败后重试尚未发布的已有 Tag。若该 Tag 已经存在 GitHub Release，流水线会拒绝继续，因此修正已发布字节时必须发布新版本，不能替换安装包。

在干净的 `master` 上运行 `pnpm release:yourbuddy:prepare -- X.Y.Z`，会在不联网的情况下更新全部桌面版本源、创建双语发布归档和索引条目、记录配对文件，并写入发布说明草稿。替换全部自动生成的 `TODO`，重新记录变更配对，检查并提交。随后，`pnpm release:yourbuddy -- X.Y.Z` 只校验已提交的版本归档与 Git 状态，不重复测试、产品刷新、文档检查或官网构建。它要求 `master` 能快进 `origin/master`，拒绝已有远端 Tag，只创建或复用指向同一 Commit 的 Annotated Tag，并原子推送分支与 Tag。桌面产物仍只由桌面发布 Workflow 发布。

在 `istarwyh/yourbuddy` 首次发布 `0.4.11` 时，必须先审查工程检查结果并满足 GitHub 必需检查，再在 `master` 上以 `first-publication` 模式、`0.4.11` 版本和精确的 `verified_master_sha` 触发此 Workflow。流水线比对触发 SHA、Checkout 与刚抓取的 master，检查类型，再使用现有 Token 提供的进程级 Git 认证调用未经修改的发布脚本。由于 Token 创建的 Tag 不会触发另一个 Workflow，本次运行会继续打包。GitHub 拒绝操作时发布停止。打 Tag 后失败，仅在尚无 Release 时才能使用默认的已有 Tag 重试。SHA 输入用于固定操作者已验证的 Commit，并不自动证明 CI 成功。

在关闭验收 Issue 前，可使用相同仓库、分支、版本与 SHA 输入，以 `candidate-validation` 构建并验证带签名运行时组件的候选。它检查干净且固定的 Checkout，要求既有 macOS Accessibility 权限且不修改权限，执行完整打包检查与原生 Offline 组件安装、Host 已认证就绪，以及首次启动和随后两次冷启动验收，仅将安装包与更新文件保存为保留七天的 CI Artifact。脱敏后的原生验收证据单独保留，失败时也会上传；隔离 Home、凭据与 Cookie 不会上传。原生就绪要求名称精确匹配的 Codex 和 Account menu（账号菜单）控件，角色须为 `AXButton` 或 `AXPopUpButton`，纯文本标签不能通过。随后通过原生操作打开 Account menu → Settings（设置），要求真实 Settings 对话框，并保留菜单展开和对话框的 AX 观察。AX 错误 -1700 仅在读取单个节点角色时可略过该节点；必需控件缺失或原生操作错误仍使验收失败。受管 pnpm 的版本在独立工作区中探测，不受 Checkout 的包管理器选择影响。超时诊断描述最后一次观察，而非已恢复的 AX 错误。每个桌面发布 Tag 及其已有 Tag 重试都必须通过相同原生验收。它不会创建 Tag、GitHub Release 或生产更新 Feed；产物中的计划发布 URL 不能作为真实公开下载证据。必须先完成全部已要求的实现与验收，再使用 `first-publication`。

导航子进程保留 15 秒上限；原生工作台与设置观察共用既有 60 秒软预算。每轮 `boot-N-navigation-observations.jsonl` 保留每次导航调用的动作、开始及耗时、状态、信号、错误码和脱敏 stdout/stderr。静态 stderr 标记区分窗口及作用域后代枚举、作用域及控件扫描和按压阶段。超时、信号或非零退出会拒绝该次导航调用；对话框轮询保留既有预算。阶段诊断不会授予 Accessibility 权限，也不建立超时原因。

每个桌面发布 Tag 及其已有 Tag 重试的 macOS 流水线还负责在组件打包前验收所有默认 Client 以及安装 Harbor 后新增的 Client。它从准备好的 Store 归档安装精确冻结的依赖，缓存命中时也执行安装，并提供生产 Rust Overlay，不刷新上游输入。验收器来自可信的工作流提交，临时放在 Tag 中的脚本辅助模块旁运行以保持相对导入语义，无论成功失败都会移除；产品源代码和发布 Tag 保持不变。文件检查从默认中间工作台打开合成的 PDF、DOCX、PPTX 和 XLSX 文件，要求已有 DSH 查看器显示两页文档或两个工作表，且不替换 Files 文件树。每种格式都关闭后重新打开，并保留由核心接管的 `.fods` 文本回退和 Better Sidebar `.txt` Editor 检查。Codex 凭据锁测试和二进制 Fixture 与验收器取自同一工作流提交，用于验证 Tag 中的产品。全部文件检查成功后，通过界面恢复侧栏原先的折叠状态，再让桌面 iframe 打开同一 Session；内容检查失败时保留现场供诊断。验证成功后会清理临时工作区依赖与展开的 Store，随后打包继续使用原始归档；组件归档排除的 Python 字节码也会在计算组件 ID 前移除。独立的七天证据制品保留源代码与工作流提交、Chromium 视频、最近一次捕获的工作台截图、早期失败截图、脱敏页面错误与侧栏请求路径及状态（不含请求头、查询参数或正文）、组件 Manifest、归档大小，以及已完成的更新器校验和。Chromium 检查覆盖真实 Host 与 Profile；桌面命令桩仍然只是桥接证据。原生 WebView 控件和实测网络流量需要各自的验收观察。

只读的 `Released managed Node acceptance` 工作流在临时 macOS runner 上运行公开的 0.4.17 Offline 应用。它将该冻结公开应用绑定到兼容的不可变原生验收器，并将 Checkout 的 `acceptanceSourceSha` 与 `nativeVerifierSourceSha` 分别记录；这不是 rc.5 导航验收。调用进程在源码 Checkout 外运行，避免其包管理器选择覆盖冻结 pnpm 的版本探测。其 `--managed-node` smoke 模式从子进程 PATH 移除宿主 Node，使用私有 HOME，并在任何绝对路径或 HOME 下的 Node 探测候选仍存在时拒绝继续，不修改已安装工具。验收要求签名受管 Node 激活、可安全加入 PATH 的运行时路径、固定的 Node/pnpm 版本、通过认证的原生工作台 readiness，以及随后两次冷启动。这与允许使用 runner Node 的发布 smoke 分开；不覆盖旧布局迁移、已安装版本升级、真实模型或 Design 导出。工作流在失败时保留验收/发布身份及已经产生的原生证据；预检和下载失败记录在步骤日志中。它绝不发布版本。

## 组件契约

pnpm Store 组件归档使用排序后的条目、固定所有者与时间戳，以及不含扩展属性的 GNU 格式 tar 头，并保留文件内容与权限位。打包只规范化临时副本，不修改已准备的 Store；不支持写时复制时，发布构建机需要额外容纳一份展开后的 Store。使用相同归档工具时，等价 Store 目录即使源时间戳与创建顺序不同，也会得到相同的归档 SHA-256 与大小。复用仍要求匹配签名归档摘要；首次采用规范化归档时，即使内容派生的 Store ID 不变，也可能需要重新下载。此机制不提供对象级 Store 共享或变更内容的增量下载，也不会重写已发布归档。

签名通道采用与应用版本精确对应的 schema 2。每个压缩包都声明版本、用途、类别，以及由组件键和精确不可变标识组成的依赖。类别为 `core-runtime`、`runtime-fallback`、`capability-on-demand` 和 `optional`。核心组件的依赖不能引入可选能力，fallback 也不会通过依赖边自动安装。当前默认行为仍是启动时准备 Harness，仅在既有 fallback 检查确认需要时准备 Node 和 pnpm Store，以及按需准备依赖当前 Harness 的 Harbor。

组件缓存目录将标识键内的 `:` 编码为 `%3A`，使内置 Node 能加入子进程的 `PATH`；逻辑 ID 和压缩包摘要保持不变。准备操作与租约使用同一编码路径。旧的含冒号安装目录保持原样且不再复用：当前签名压缩包会通过 Offline 种子或下载在新路径重新准备。运行时 manifest 若记录了无法加入 PATH 的 Node，会重新触发准备；兼容的主机 Node 复用行为不变。

原生安装预览返回依赖优先的 Prepare/Reuse 步骤，不修改文件。管理器在一个组件事务内执行同一精确闭包：启动只选择核心组件，fallback 和能力准备均需显式请求。复用要求当前签名标识与压缩包校验后写入的完成标记一致；目录存在不足以证明可复用。`prepareArchiveBytes` 是仍需准备的压缩包大小之和，不是网络流量：缓存种子可以减少传输，重试则可能增加流量。准备、挂载和激活能力包属于独立操作。后端就绪只提交核心与 fallback 记录；准备好的能力包仅在确认当前 Host 挂载了该精确标识后写入 active 记录。

旧通道 schema 会被拒绝。打包后的 splash 回归仅用真实签名的 `0.4.8` 通道证明先验签、后拒绝旧 schema，以及改动字节会导致验签失败。测试会恢复该 fixture，再检查原生 splash 恢复行为。当前 schema 的签名安装与就绪正向验收必须使用本轮 candidate-validation 产物；旧 fixture 不能作为这项正向证据。

**设置 → 通用 → 组件** 展示经过签名的版本、用途、Archive 大小、准备状态与固定交付策略。安装先确认依赖计划，准备精确 Archive，再通过 Profile 所有者的受控操作链接可选的 Harbor 插件。页面取消等待不会放弃安装任务。所有者在 Profile 锁内比较先前依赖与原始链接；操作失败后，仅在能够确认恢复完成时报告已还原管理状态。准备好的 Package 与已挂载插件分别记录；只有当前 Host 代次、安装轮次的 Token 与真实 Active Fiber 观察相符时，才能提交激活记录。未知用户自有链接保持不变。安装后大小在完成受管存储扫描前显示为未测量。交付策略只读；此页面不能删除运行中的安装目录。

只有未改变的 Profile 记录指向应用精确的旧 Harness 包路径时，缺失的 Harbor 链接才在启动检查中归为可选。原记录、Bundle 选择、用户 Patch 与设置保持不变；Loader 跳过这个不可用的可选 Bundle，默认插件继续启动。设置页提供明确的 Harbor 修复安装入口。修复在 Profile 写锁内比较原记录，并在重新启动的 Host 确认修复后的包身份后才显示为已激活。未知外部引用与未解析的必需依赖仍保留原有错误。

组件准备成功后，会在组件事务锁内、已校验的安装目录原子就位之后，删除本次使用的下载归档及续传元数据。删除失败只记录日志，不使安装失败。中断下载保留可续传文件；解压或安装失败保留已校验的下载归档。无效下载仍按现有规则丢弃；Offline 种子、已安装组件的快速路径以及其他发行版本不执行自动清理。

下载缓存清理先预览当前签名 Catalog 对应的 Archive、下载分片与续传元数据，再要求明确确认。确认 Token 绑定当前 Host 代次且仅可消费一次；文件变化、再次预览、安装器忙碌或操作失败后都需要重新预览。Unix 上的清理在同一个永久事务锁内重新核对文件身份与内容，排除链接和未知条目；若某次删除失败，会如实报告此前已删除的部分。它不会选择安装目录、Staging、Profile 数据、统计或锁文件。Windows 与已知旧 CLI 布局拒绝清理。这些检查协调当前版本的应用操作，不支持旧 PID 锁实现同时运行。

组件计数仅保存在本机 `components/statistics`。它们聚合当前发行版的采集起点、已认证 Catalog 的启动尝试、Client 工作台提交后的就绪、归属于当前 Harness 组件的计时器真实开始／继续结果、已读取下载 Payload 字节、重传重叠量，以及验证通过的 Cache 或 Offline Seed Archive 复用量。界面把这些调用计数标为番茄钟操作次数，不代表所有核心功能的使用情况。挂载与安装不计为使用。下载计数不包含未读取的错误正文及传输协议开销；取消、异常退出或批量事件中途写入失败可能少记。这些尽力记录的计数既不是网卡流量账单，也不是经过身份认证的用户分析。指标失败只产生本地诊断，不改变安装或就绪结果；超出 JavaScript 精确整数范围的计数不会在 UI 中显示，也不会舍入。

工作台生成的 Harbor Shim 在版本探测时返回 Package 版本元信息。元信息探测成功不证明上游 CLI 已加载；打包检查会另行执行真实 `setup --help` 入口。这个直接 Shim 不在原生 Helper 的继承租约覆盖内，因此运行目录清理仍不可用。

发布验收器消费 `scripts/native-overlay-renderer` 直接调用生产 Rust 渲染函数生成的 Overlay；除正常 JavaScript 构建工具外还需要 Rust/Cargo。只读渲染器从 stdin 接收有界 JSON 路径，经 stdout 输出 YAML，不打开应用数据。验收先要求所有默认产品 Client、Codex 默认与 Creator Preset 可用，再向同一隔离 Profile 安装 Harbor 并要求 Harbor Client 可用。这验证原生配置生成与真实 Host 装配，不替代签名 macOS 应用及 WebView 验收。

## 组件清单

准备好 Harness 后，在仓库根目录执行 `pnpm exec tsx scripts/yourbuddy-component-inventory.ts --harness apps/desktop-tauri/bundled/harness`。这个只读命令输出可复现的 JSON，列出暂存包、CLI 生产依赖闭包、Client 注入、Bundle/Preset 声明的插件引用，以及实际暂存文件字节数。`--root <package>` 选择其他分析起点；`--platform darwin|linux|win32` 解析平台字面条件。缺少必需 workspace 包，或所选包的插件引用不在闭包中时，命令会失败。报告不会合成原生桌面 overlay，也不能证明启动就绪。

添加 `--components apps/desktop-tauri/component-release/yourbuddy-components-0.4.9.json`，可测量提供的压缩包，并与该 manifest 的大小及 SHA-256 比较；报告会标明该 manifest 的应用版本和目标平台。没有压缩包时，压缩包成本为 `null`。安装占用和网络传输始终为 `null`：暂存文件大小和压缩包大小都不能替代这两项测量。压缩包检查不会认证 manifest，也不能证明其中的 Harness 与单独提供的暂存目录一致。

对于已安装的应用，在仓库根目录运行 `node apps/desktop-tauri/scripts/inspect-component-storage.mjs --root "$HOME/Library/Application Support/YourBuddy"`。此 macOS/Linux 只读诊断会盘点组件集合、旧 Harness 目录与运行时文件，不启动应用、不获取锁，也不删除数据。JSON 使用相对路径，并以十进制字符串表示普通文件的字节数。逻辑字节数包含每个硬链接；唯一文件与已分配字节总量按整个扫描范围内的设备/inode 身份去重。已分配字节使用文件系统块数，不对 APFS 克隆区块去重，也不代表独占物理空间。因此，各条目的总量之和不一定等于全局总量。

记录的引用仅来自 `components/active.json`、`runtime/manifest.json` 和 `bin/dsh-launch.json`，不代表当前仍在使用。目录树稳定时，诊断不检查符号链接目标、Profile、会话、凭据或外部 pnpm Store；并发替换路径可能使这些排除失效。采集报告时请退出应用，并避免改动被扫描的目录。所有条目均保留：租约活动与 Profile 引用未经验证，可回收字节数为 `null`。缺失的元数据标为不可用；元数据格式错误或扫描错误会输出不完整的 JSON，并以状态码 2 退出。计数是不持有事务锁时的尽力观测，不是清理计划或就绪结果。除非打算分享其中的目录名，否则请将报告保留在本机。

## 独立安装与对话内升级

[安装器指南](../../docs/user/product/installer.zh.md)说明受支持的终端入口、官方首次引导信任、本地归档、代理选项、操作回执与恢复步骤。Release 包含 `install-yourbuddy.sh`；内置辅助程序独立于应用 Host 运行，验证安装载荷，仅在已安装版本、Host 与前端均就绪后报告成功。Personal Workbench 升级工具会在交接前保存请求会话，拒绝与其他活动工作并行，并且不会在重启后自动继续 agent。

## 发布文档与官网

每次发布使用 [dsh-doc-writing](../../.agents/skills/dsh-doc-writing/SKILL.md)准备[版本归档](../../docs/releases/README.zh.md)。产品官网的下载页和发行页使用 GitHub 稳定的 `releases/latest` 与 Release 历史 URL，因此普通桌面发布不需要后续修改或部署官网。只有产品指南或其他站点内容发生变化时才更新并部署官网。

## 命令

在仓库根目录执行：

```sh
pnpm install --frozen-lockfile
DSH_CLIENT_TITLE=YourBuddy pnpm run build
pnpm --dir apps/desktop-tauri run test:bundle
pnpm --dir apps/desktop-tauri run test:offline
pnpm --dir apps/desktop-tauri run test:overlay
pnpm --dir apps/desktop-tauri run test:installer
pnpm --dir apps/desktop-tauri run test:update-manifest
pnpm --dir apps/desktop-tauri run test:release-version
pnpm --dir apps/desktop-tauri run sync:dsh -- --dry-run
pnpm --dir apps/desktop-tauri run prepare:release
pnpm --dir apps/desktop-tauri run prepare:product-runtime
pnpm --dir apps/desktop-tauri run build
pnpm release:yourbuddy:prepare -- X.Y.Z
pnpm release:yourbuddy -- X.Y.Z
```

`test:bundle` 会先分别检查桌面测试的 Host 和 Client 程序，再运行 Bundle 组装与设置持久化回归。单独检查这两个测试程序时可运行 `typecheck:tests`。

当前目标固定为 `aarch64-apple-darwin`；发布流水线有意不包含 Windows、Intel macOS 或 Linux 矩阵。

macOS arm64 发布流水线会校验 Tag 与所有桌面版本真源的一致性，构建并签署一份组件 Manifest，再用同一组件集合生成 Bootstrap 与 Offline DMG，并随 Size Report 发布组件 Archive。Bootstrap DMG 超过 30,000,000 字节，或包含 Harness Tree、Node Archive、pnpm Store、Harbor Runtime、Offline Seed 时会直接拒绝发布。Bootstrap 装配与发布资源检查共用 `scripts/prepare-managed-toolchain.mjs` 中的 pnpm 制品声明。`latest.json` 指向已签名 Offline 应用 Archive，因此自动更新会在重启前安装该 Release 的全部 Seed。流水线还会搬移公开 Harbor 组件并运行两个 Entry Point，随后才为全部制品计算校验和并发布。
