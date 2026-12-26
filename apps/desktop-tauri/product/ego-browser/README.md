# ego-browser — 看得见的 Agent 浏览器

<p align="center">
  <a href="https://dshfind.com/zh/plugins/Fisfzy/ego-browser?ref=badge"><img src="https://dshfind.com/api/badge/Fisfzy/ego-browser?lang=zh" alt="dshfind - ego-browser"></a>
  <a href="https://dshfind.com/zh/plugins/Fisfzy/ego-browser"><img src="https://dshfind.com/api/card/Fisfzy/ego-browser?lang=zh" alt="ego-browser card"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/DSH-%3E%3D0.1.2--rc.1-blue" alt="DSH >= 0.1.2-rc.1">
  <img src="https://img.shields.io/badge/DSH--better--sidebar-%3E%3D0.12.2(optional)-red" alt="dsh-better-sidebar >= 0.12.2 (optional)">
  <img src="https://img.shields.io/badge/Node-%3E%3D22-brightgreen?logo=node.js&logoColor=white" alt="Node >= 22">
  <a href="https://www.npmjs.com/package/dsh-ego-browser"><img src="https://img.shields.io/npm/v/dsh-ego-browser?logo=npm" alt="npm version"></a>
  <a href="https://github.com/omdsh-dev/dsh-ego-browser/releases"><img src="https://img.shields.io/github/v/release/omdsh-dev/dsh-ego-browser" alt="GitHub release"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--only-blue" alt="license GPL-3.0-only"></a>
</p>

> **仓库**：`github.com/omdsh-dev/dsh-ego-browser`｜当前版本 **v0.18.0**｜版本历史见 [CHANGELOG.md](CHANGELOG.md)｜详情页：[dshfind](https://dshfind.com/zh/plugins/Fisfzy/ego-browser)

<p align="center">
  <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-ego-browser/master/docs/assets/panel-live-view.png"
       alt="Agent 浏览器侧栏：在观察窗里直接打开并操作 DSH 自己的 Web 界面（127.0.0.1:56140）"
       width="760">
  <br>
  <sub>右侧边栏实时显示 agent 正在操作的页面——这里 agent 用 <code>ego_dsh_open</code> 登录并打开了 DSH 自己的 Web 界面（127.0.0.1:56140）。可直接点击 / 滚动 / 输入，或点「弹出窗口」接管。</sub>
</p>

**目录**：[快速启动](#-快速启动) · [核心优势](#我们的真正优势不是口号是能对照代码和竞品核实的能力) · [近期亮点](#-近期亮点) · [运行时选型](#运行时选型内置运行时-vs-官方-ego-lite) · [安装](#安装) · [在 dsh-TUI 中](#在-dsh-tui-中) · [工具清单](#工具清单full-档-38-个前缀-ego_-完整索引见-ego_help) · [观察窗怎么用](#观察窗怎么用) · [工作原理](#工作原理) · [已知限制](#已知限制诚实说明) · [开发](#开发)

### 版本兼容矩阵

| 依赖 | 最低版本 | 推荐版本 | 说明 |
|---|---|---|---|
| **DSH** (DeepSeek Harness) | `0.1.2-rc.1` | `≥ 0.1.2-rc.1`（v0.8.6 起适配 0.1.7 settings；v0.8.8 起支持原生右侧边栏；v0.17.0 起在 `0.2.2-rc.5` / `0.2.3-alpha.x` / `0.3.0-alpha.1` 上验证通过；v0.17.3 在 `0.3.0-rc.2` 桌面上验证；v0.18.0 在 `0.3.0-rc.4` / `0.4.0-alpha.1` 上验证） | 顶层 `engines.dsh` 声明地板（v0.17.0 起；宿主一旦读到该字段就忽略 peer）。范围故意不设上界：本插件用到的宿主能力全部探测后降级，硬上界只会在宿主升版时把用户挡成 `incompatible`。0.1.0-rc.x / 0.1.1-rc.x 请使用 v0.8.0 及更早版本 |
| **dsh-better-sidebar** | `0.12.2`（可选） | `≥ 0.17.1` | 官方右侧边栏不可用时的可选侧栏回退（v0.9.3 起不再回退浮动球）；`< 0.12.2` 可运行但外部链接拦截（`urlTarget`）静默降级 |
| **dsh-TUI**（可选） | — | 提供 `tuiSettingsSections` / `tuiStatus` / `tuiToast` / `tuiPanels` 的版本 | 按服务能力启用设置页、底栏状态、通知、纯文字侧栏面板；缺席时静默跳过，无额外 I/O |
| **Node.js** | `22` | — | harness 环境自带 |

**DSH 全版本适配说明**：v0.17.0 已在 DSH `0.1.2-rc.1` 至 `0.3.0-alpha.1`（含 0.2.2-rc.5 / 0.2.3-alpha.x 桌面端、DS Bot 0.4.8 同类宿主）上验证；核心 API（`defineTool`、`ctx.tools.register`、`ctx.subprocess.spawn`、`ctx.webServer.register`、`ctx.inject`、`ModuleLoader` CJS factory、`cordis.patch.yml`）在 v0.1.0-rc.7 → v0.3.0-alpha.1 无破坏性变更。0.1.2-alpha.x 系列按声明可装但未实测。

**0.3.0 适配要点**（v0.17.0）：`sessionProjections.stateOf` 在 0.3 里 deprecated（每个 key 一条 warning，且对 stopped unit 仍会抛），交付卡片改优先读 `ctx.agents.turnBoundaryOf(session)?.lastTurn`，没有该方法时回退到投影注册表；`engines.dsh` 提到顶层。开发树仍编译在 0.2.2-rc.5 的类型上——插件运行时行为全部靠探测，类型版本不随宿主漂移。

**dsh-better-sidebar 适配说明**：ego-browser 通过 `ctx.betterSidebar` 服务（try-catch 防御性获取）注册侧边栏 Tab 并监听外部链接。关键 API 引入版本：

| API | ego-browser 用法 | better-sidebar 引入版本 |
|---|---|---|
| `registerTab()` / `openTab()` / `ctx.betterSidebar` | Tab 注册 + 打开 | v0.9.0+ |
| `TabDescriptor.single` | 单实例 Tab | v0.9.0+ |
| `TabDescriptor.urlTarget` | 外部链接拦截 | **v0.12.2+**（低于此版本链接拦截静默失效） |

---

**DSH 版本支持详情**：v0.8.2 → v0.8.3 主要变更：合并 6 个社区 PR（root/xvfb/macOS headless 适配、rc.1 兼容、Windows 稳定性），修复无认证 `/api/ego/*` 路由安全漏洞、无 dsh-better-sidebar 宿主 client 启动失败（#29）、Windows 冷启动回归（#22 引入的 Xvfb 误判），并修复 gateway 设置白名单缺 `egoCliArgs`/`chromeArgs`。适配点：client 运行时改名（`@deepseek-ai/dsh-client-store`）、client 模块注册 id 与装载行名按声明包名、`dsh.client.inject` 仅声明真实模块图行、`webServer` 以嵌套注入交付（可选服务），并同步侧边栏 Tab（dsh-better-sidebar）模式。

**侧边栏支持**：v0.8.8 起优先注册进 **DSH 原生右侧边栏**（`@deepseek-ai/dsh-client-ui-sidebar-right`，DSH ≥ 0.2.1 桌面端自带）——「Agent 浏览器」出现在侧边栏「+」的新标签页列表里（带自绘图标），点击打开并随侧边栏抽屉固定展示；agent 首次调用 `ego_*` 工具时自动打开该 Tab（按调用会话作用域，多会话不会弹错位置）。宿主没有原生右侧边栏时，回退到 [dsh-better-sidebar](https://www.npmjs.com/package/dsh-better-sidebar)（推荐 ≥ v0.12.2）的原生 Tab；两者都没有时不显示侧栏面板。两种 Sidebar 形态共用同一套 SSE 实时推流 / 点击 / 输入 / 下载捕获能力。观察窗还提供一个「弹出窗口」按钮：无头（headless）运行的 agent 浏览器可一键替换为同 Profile 的有头窗口（标签页保留），方便手动接管。

**登录态导入（v0.8.5 新增；v0.9.4 起 #69 安全重构）**：工具 `ego_login_import` 把你日常 Chrome/Edge/Brave 里的登录 cookie **按域名**复制进 agent 浏览器。现在有两条安全路径：

1. **扩展桥接（推荐，Chrome 保持打开，支持 Chrome 127+ ABE）**：在 Agent 浏览器面板点 **「连接 Chrome 登录态」** → 面板显示 6 位配对码；在 Chrome 的 `chrome://extensions` 开启开发者模式 → **Load unpacked** 选择插件目录下的 `extension/`，打开扩展弹窗输入配对码并点 **Pair**。之后每次只需在面板点 **「复用 Chrome 登录态」**——扩展在后台轮询本地桥接（30 秒内）并自动导出当前网站 cookie，不需要再打开 Chrome UI、不需要手动点 Export，也不需要复制 token。Agent 侧仍可调用 `ego_login_import`（`source: "extension"`，带 `domains`），行为相同。全程不复制 profile、不关闭浏览器、不做离线解密。扩展随 npm 包（`extension/`）与 GitHub Release 的 `extension.zip` 分发，安装一次即可。
2. **安全复制（旧版浏览器 / 已关闭的浏览器）**：只复制 `Local State` + Cookies 数据库到临时目录再用无头浏览器读取；**真实 profile 从不被浏览器打开、也不会被写入**。Chrome/Edge 127+ 的 ABE 绑定原始路径，复制会读到 0 条 cookie，工具会明确报错并提示改用扩展路径。

cookie 值不出现在任何日志与输出中；导入是单次快照。配合磁盘持久化 Profile，导入的登录态跨重启保留。

> ⚠️ **Windows + Chrome/Edge ≥127 的 profile 复制路径会被拒绝**（ABE 导致 0 cookies，旧 junction 真实 profile 启动路径已在 0.9.4 删除）。请使用上面的扩展桥接；`EGO_LINUX_LOGIN_IMPORT_FORCE=1` 仅作为老版本浏览器的调试开关。

**常驻执行器（v0.8.8，可选，默认关闭）**：设置页「常驻执行进程」开启后，`ego_*` 调用复用同一个 `ego-browser --serve` 进程——首次调用支付启动开销，之后每次 **~1–2 ms**（一次性 spawn 基准 ~340 ms）。浏览器被空闲回收或崩溃后，下一次调用自动回退到一次性 spawn 并重新拉起浏览器（带启动重试），随后恢复常驻；**已经写出的请求不会重试**，避免重复点击/填表。空闲停止时间可配（默认 30 分钟）。

把 [CitroLabs/ego-lite](https://github.com/CitroLabs/ego-lite)（给 AI Agent 用的 Chromium）接入 DeepSeek Harness：以 **默认 `full` 档 38 个结构化 `ego_*` 工具**驱动浏览器，并配一套**实时观察前端口**——agent 后台操作网页时，你能像看直播一样看到它正在浏览的每个页面，还能直接操作它。

**一点私藏的独特之处（self-observation）**：agent 用的就是这一个 Chromium——连它操作 **DSH 自身**（管理会话、任务看板、调设置）时，观察窗也实时显示、你能随时接手。不只是"看得见 agent 在网页上干活"，连 agent 操作 DSH 界面本身都是全程可见、可掌控的。

**开箱即用**：插件包内置 ego 运行时（`runtime/`，MIT，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）——无需克隆官方仓库、无需手动构建，`--no-sandbox` wrapper 随包自带，root / Docker / 无显示器一键跑。

---

## 🚀 快速启动

```sh
# 安装（任选一种；桌面端也可以走 插件 → 添加插件）
dsh plugin --profile desktop add dsh-ego-browser@0.18.0
```

1. 在 DSH 会话里说一句让 agent 用浏览器的话，例如：
   > 打开 https://example.com ，截图并告诉我页面标题
2. agent 第一次调用 `ego_*` 时，右侧边栏的「Agent 浏览器」标签会自动出现（没有原生侧边栏时回退到 `dsh-better-sidebar`；两者都没有时不显示侧栏面板），实时显示它正在操作的页面。
3. 想接手时，直接在观察窗里点击 / 输入 / 滚动；需要完整浏览器窗口就点面板上的「弹出窗口」。

> 宿主侧无需配置：Chrome/Edge/Brave 自动探测，root / 无头自动兜底。第一次启动约 2–4 秒。如果观察窗没出现，先跑一次 `ego_doctor` 看环境；更换浏览器路径后需要让 agent 浏览器冷启动才生效（见「已知限制」）。

---

## 我们的真正优势（不是口号，是能对照代码和竞品核实的能力）

同样把 ego-lite 接进 DSH，市面上已有同类插件用它**只做了 3 个工具**——一个 `run` 脚本、一个 `help` 指南、一个 `status` 体检，浏览器仍是**后台黑盒**。`ego-browser` 走的是另一条路：**把黑盒打开，并且一上来就把"看"和"控"的能力做到位**。

| 能力 | ego-browser（本仓库） | 同类插件（Da1dr1em/dsh-ego-browser） |
|---|---|---|
| 结构化工具数 | **38 个**，职责单一、可确定性调用 | **3 个**（`run`/`help`/`status`） |
| 实时观察窗（CDP JPEG / FFmpeg H.264 双后端 + 标签条 + 历史抽屉） | ✅ 有 | ❌ 无 |
| 监控窗鼠标**直接操作**真实浏览器（点击/拖拽/滚动回传 CDP） | ✅ 有 | ❌ 无 |
| worker 单实例守卫 + 崩溃/重复自愈 | ✅ 有 | ❌ 无 |
| 下载捕获 `ego_download` / 人机验证检测 `ego_captcha`/`ego_page_info` | ✅ 有 | ❌ 无 |
| 平台自适应（Linux/Windows/macOS 自动探测 + root/无头/`--no-sandbox` 兜底） | ✅ 三平台开箱用（macOS 由社区真机验证） | 仅 Windows 预览宿主，需手动配 |
| 登录态落盘持久化 `ego_auth_flush` | ✅ 有 | ⚠️ 仅文档级说明 |

**关键差异两条：**
- **看得到**：别家是"跑完告诉你结果"的黑盒；我们实时推流，你**看着 agent 操作**，卡在验证码/走岔立刻发现。
- **控得住**：别家只读；我们监控窗**直接驱动**同一个 agent 浏览器，需要时你亲手接管（缩放/拖拽/点击），不必打断 agent 重来。

> 以上对比基于公开可见的可核实事实：本仓库代码（`bin/ego-cast-worker.mjs` 实时推流 + CDP 输入回传、`lib/index.js` 38 个注册工具、`src/cast-server.ts`（构建进 `lib/index.js`）host 桥接）与同类插件的源码/README。此文档不含对任何他人的贬低——我们只陈述自己多实现并验证了哪些能力。

**相对 [ego-lite](https://github.com/CitroLabs/ego-lite) 本体，我们多做了这些（都可对照本仓库代码核实）：**

| 能力 | 说明（对应代码） |
|---|---|
| **观察窗前端口** | ego-lite 本体是无头 CLI（只有 heredoc 脚本 + 文本输出）；我们在其上加了 **SSE 实时推流 + 标签条 + 历史抽屉 + 监控窗鼠标直操**（`bin/ego-cast-worker.mjs`、`src/cast-server.ts`（构建进 `lib/index.js`）、`lib/client.js`），让"看"和"控"成为一等能力 |
| **开箱即用 + 跨平台自足** | `resolveEgoEnv` 自动探测 Chrome/Edge/Brave，内置 `--no-sandbox` wrapper，root / Docker / 无显示器免配置（`lib/index.js`）；不必像官方那样先装一个 GUI 宿主 |
| **健壮性层** | 冷启动自动重试（只重试 CDP 瞬态，不吞真错）、worker 单实例守卫 + 崩溃自动重启、插件卸载 fire-and-forget 不阻塞宿主退出、前端帧缓存上限（`withWarmupRetry` / `makeEnsureWorker` / `frameCache`） |
| **运维型工具** | `ego_doctor`（环境体检）、`ego_captcha`（人机验证探测）、`ego_auth_flush`（登录落盘）、`ego_login_import`（系统浏览器登录态导入）、`ego_http`（浏览器上下文请求）等，是原生 CLI helper 没有的一层 |
| **self-observation** | agent 操作 DSH 自身界面时同样实时可见、可接手 |

> 我们不声称媲美官方 macOS App 的内核级快照或原生多窗口体验；本仓库解决的是"把同一套浏览器能力带进 DSH + Linux/WSL + 看得见"这件事。

---

## 它解决什么问题

通用浏览器不是为 agent 设计的，而 Web 上大量交互（登录态、验证码、动态渲染、表单、需真人会话的站点）只有真浏览器能面对——这正是 ego 系 **"让 agent 用你已登录的浏览器，而不打扰你"**（[官网](https://github.com/CitroLabs/ego-lite)）的由来。

`ego-browser` 把它接进 DSH，并把最痛的一点——**你看不见 agent 在干什么、也插不上手**——用一套观察窗解决：

> 🌐 小球一点看直播；🟦 标签条切换/关闭；🕘 历史抽屉回看；🔍 缩放拖拽；🖱️ 监控窗直接接管真实浏览器。**一句话：让 agent 在浏览器里干活，你在旁边既看得见、又随时能接手。**

### 几个常见的上手场景

- **文献 / 数据抓取**：让 agent 登录知网 / 谷歌学术翻页收集，你在观察窗看着它滚动、点下一页、下载 PDF，中途卡住立刻能发现。
- **表单与登录**：agent 填表到一半，观察窗弹出验证码——你直接接管把验证码点了，再交还给 agent 继续。
- **QA / 冒烟测试**：让 agent 在自己产品上点一圈，观察窗等于一台"会说话的录屏"，顺手还能回看历史轨迹。
- **看 agent 操作 DSH 自身**（self-observation）：agent 在管理会话 / 调设置时，观察窗同样全程可见、可接手。

---

## ✨ 近期亮点（最近三个版本）

- **v0.18.0**：**DSH 0.4.0-alpha.1 适配 + `toolProfile: auto` 按会话生效（#144/#148）+ macOS 原生 DPR（#143）+ DS Bot 铺满（#147）** —— `auto` 挂载时只注册 8 个核心工具，首次 `ego_*` 调用后经 `agent.ctx` 只为本会话补齐其余 30 个；删掉 0.4 已移除的 `dsh-client-ui-settings-plugins` 声明；DS Bot 观察窗按舞台尺寸铺满并随缩放重发；macOS Retina 不再被强制 DPR=1。
- **v0.17.3**：**登录 Cookie 真正落盘 + 快照 ref 跨快照保留（#139 / #141）** —— `ego_auth_flush` 不再调用不存在的 `Storage.flushCookies`，改为读取 jar 后优雅关闭浏览器（`Browser.close`）并等它真正退出才返回 `ok:true`（`flushed` 只计可跨重启保留的持久 Cookie，失败如实报错）；快照 `ref=N`（CDP `backendNodeId`）在同一文档内节点存活期间跨快照有效，节点重建时 `STALE_REF` 会指出新 ref，失效 ref 回退 role+name 时只在唯一匹配时重绑、歧义则报错不误点。
- **v0.17.2**：**设置页分类抽屉 + 自动打开本机 DSH Web** —— 「设置 → Agent 浏览器」从一长列平铺改为 6 张分类卡片，点开右侧抽屉管理（Esc / 遮罩 / × 关闭）；补齐此前没露面的 8 个选项（每会话独立空间、操作规则注入、轨迹、固定视口等）与 `toolProfile: auto`；新增 `ego_dsh_open`：用 DSH 官方 `webserver/entry-url` 的 loopback 登录入口自动换票，打开并操作本机 DSH Web（token 不进返回值、提示或轨迹）。

## 前置条件

| 要求 | 说明 |
|---|---|
| Node ≥ 22 | harness 环境自带 |
| **任意 Chrome / Chromium / Brave / Edge** | 自动发现，或 `EGO_LINUX_CHROME` 指定；root 下用自带 wrapper |
| DSH（插件装载） | 插件页添加，或 `dsh plugin --profile <profile> add dsh-ego-browser`；npm 包名 `dsh-ego-browser` |
| 带图形界面的 DSH Web（观察窗） | headless 会话仍可用 `ego_*` 工具，仅无观察窗 |

## 运行时选型：内置运行时 vs 官方 ego lite

插件默认使用**内置运行时**（`runtime/ego-linux`，随 npm 包分发），它会自己拉起受管 Chrome 并通过 CDP 提供 `page` / `browser` / `ego` 门面。另一条线是**官方 ego lite**（独立桌面程序 `ego-browser.exe`），只有你明确需要官方程序时才使用。

| | 内置 `runtime/ego-linux`（默认） | 官方 ego lite |
|---|---|---|
| 形态 | JS 运行时 + 受管 Chrome/CDP 宿主 | 独立桌面程序 `ego-browser.exe` |
| 安装 | 随插件 npm 包提供，无需另装 | 用户自行安装 |
| `egoBin` | 默认指向内置 `ego-browser.mjs` | **不能直接填 exe**，需要自写 Node `.mjs` 桥 |
| `--serve` 常驻 | 支持 | 取决于桥 |
| `waitForResponse` 缓冲回放 | 支持（0.9.6+） | 取决于桥/官方能力 |
| `ego_tabs` open/close | 支持 | 需要运行时提供 `ego.createTab` / `browser.closeTab` |
| 元素级截图 | 支持 | 官方可能只能整页 |
| Windows | 社区移植，实验性；失败需按下方排查 | 以官方 ego lite 为准 |

### 接官方 ego lite：两个设置 + 一个桥（#132）

不需要开关，也不需要额外插件：写一个 Node 桥脚本，然后改两个设置即可接管**你正在用的** ego lite（同一个窗口、同一个 Profile、登录态直接可用）。

```yaml
# cordis.patch.yml
- id: ego-browser
  name: "dsh-ego-browser"
  config:
    egoBin: 'C:\Users\you\.dsh\ego-bridge.mjs'   # 你的桥
    residentExecutor: false                      # 接管模式没有 --serve
```

桥最少要做三件事：把 `nodejs` 子命令翻译成 `ego-browser.exe nodejs --sdk-path <包内 runtime/ego-browser/dist/out/index.js>`；把带 `@@DSH_RESULT@@` 的行从 **stderr 镜像到 stdout**（官方 CLI 的 `console.log` 走 stderr，且成功也可能以非 0 退出，所以以哨兵为准）；对 `--stop` / `--open` 直接 no-op（**绝不能关掉用户的应用**）。完整实现见 [#132](https://github.com/omdsh-dev/dsh-ego-browser/issues/132) 里的示例。

插件侧从 0.17.1 起会自动识别这种外部运行时（`egoBin` 不是内置 `ego-browser.mjs`），并修掉两处只对内置运行时成立的假设：

- **只读探测**：`ego_tabs({action:"list"})` 不再读 `browser.json`（外部运行时没有这个文件），改为向桥发一条 `taskSpaces.list()` 探活（2s 缓存）。
- **空间 pin**：官方 SDK 的 `browser.listTabs()` 是任务空间级的，`list` 在外部运行时下会 pin 当前会话的空间，否则报 `Task space not selected`。内置运行时仍是只读不建空间（#134）。

实测（ego lite 0.6.5.30，37 个工具逐个跑）：**33/37 可用**，单次 250–450ms。已知限制：

- `ego_screenshot` 要求 ego lite 窗口**可见**：被其他窗口遮住时 SDK 的 `Page.captureScreenshot` 会挂到 15s 超时；切到前台后 0.4s 成功。后台长跑请用 `ego_snapshot` / `ego_read_element` 代替视觉证据。
- `ego_wait_for_response` 观察不到应用的网络流量（页面确实发过请求也等到 10s 超时），改用 `ego_wait_for_selector` / `ego_verify`。
- `ego_cdp` 只覆盖应用总线接通的域：`Page.*` / `DOM.*` / `Network.*` 可用，`Browser.*` / `Target.*` 报 `… wasn't found`。
- 观察窗没有画面（采集链路盯的是内置浏览器），接管时画面在 ego lite 应用里看；`ego_auth_flush` 返回 `no live browser`（Cookie 由应用自己管）。

**`egoBin` 是被 `node` 执行的脚本，不是浏览器可执行文件。** 设置页「运行时脚本（egoBin）」留空即使用内置运行时；填入 `.exe` / `.cmd` / `.bat` 会被拒绝并提示原因。若要接官方 ego lite，需要写一个 Node 桥脚本（实现 `nodejs` 子命令、`@@DSH_RESULT@@` 哨兵、以及插件期望的 `browser` / `ego` 方法），例如：

```yaml
# cordis.patch.yml
- id: ego-browser
  name: "dsh-ego-browser"
  config:
    egoBin: 'C:\Users\you\.dsh\ego-bridge\ego-cli.mjs'
    isolateSpaces: false
```

桥接注意：**只能给已有 `ego` 对象补方法，不能整体替换**（否则 `listTaskSpaces` 等会丢失）；官方 CLI 的 `console.log` 可能走 stderr，桥需把带 `@@DSH_RESULT@@` 哨兵的行镜像到 stdout。工具在运行时缺少 API 时会返回明确的 `runtime capability missing` 错误，而不是脚本异常。

### macOS：内置运行时与官方 ego lite

内置运行时现在也会在 PATH 之外检查 macOS 的 `.app` 安装位置：`/Applications` 与 `~/Applications` 下的 Google Chrome、Chromium、Microsoft Edge、Brave Browser、Tungsten Edge。PATH 中的二进制仍优先；如果使用非标准 bundle，显式设置 `EGO_LINUX_CHROME` 或 `egoBin`。

接官方 ego lite 时，`.app` 内的 `ego-browser` 不能被 `node` 直接执行，仍需一个 `.mjs` 桥（CLI 候选可用 `$HOME/.local/bin/ego-browser`、`/opt/homebrew/bin/ego-browser`、`/Applications/ego lite.app/Contents/MacOS/ego lite`）。macOS 桥要额外处理：

- 官方只有 `taskSpace(name).page(label)` / `.newPage()`，没有全局 `page`；桥需要注入 Proxy 门面
- `console.log` 可能写 stderr，桥需把含 `@@DSH_RESULT@@` 的行镜像到 stdout
- `task.newPage()` 不接受参数；`task.page(label)` 只能引用已有页，复用前先探测 label
- 官方不支持 `--serve`，桥可把 `--serve` 当作一次性调用处理

完整桥接思路见 [#95](https://github.com/omdsh-dev/dsh-ego-browser/issues/95)。macOS 真机复测仍需社区用户协助。

### macOS Cookie 落盘排查

**已确认成因（#93）**：macOS 26/27 + Chrome 156 上，Chrome 走登录 Keychain 的加密/写入路径时，cookie jar 只在内存里、`Default/Cookies` 不落盘（`ego_auth_flush` 返回非零 `{total, flushed}`，但磁盘 0 行，重启后登录态丢失）。这不是任务空间配置或 profile 路径问题，而是 Chrome/Keychain 持久化层的问题；用 `--use-mock-keychain` 让 Chrome 改用 mock/test Keychain 即可恢复落盘（社区真机已验证：重启后探针 cookie 仍在）。

> `ego_auth_flush` 的落盘方式（#139）：CDP 没有可用的 cookie 落盘命令，Chromium 只在干净退出时提交 cookie jar。因此 flush 现在读取 jar 后**优雅关闭 agent 浏览器**（`Browser.close`），等浏览器确实退出才返回 `ok:true`；下一次 `ego_*` 调用会在同一 profile 上冷启动新浏览器（期间观察窗无画面）。`total` 是 jar 里的 cookie 数，`flushed` 是其中可跨重启保留的持久 cookie 数（`session` cookie 不计）。浏览器没能在时限内退出时返回 `ok:false`，不再假报成功。

**打开方式**：设置 → 插件 → ego-browser → **「macOS Cookie 落盘修复」** 选择「开启」（配置键 `useMockKeychain`，默认关闭、仅 macOS 生效），然后让浏览器**冷启动**一次（`ego-browser --stop` 或重启 DSH）——该开关只影响 Chrome 启动参数，浏览器是单例常驻，热改不会立即生效。

**验证时注意**：现在 `ego_auth_flush` 返回 `ok:true` 时浏览器已完成优雅退出，可以直接检查 `Default/Cookies`，或者立刻重新调用一次 `ego_*` 冷启动后看登录 cookie 是否还在（#139 的实测方式）。如果 macOS 上 `ok:true` 后磁盘仍没有该行，就仍是上面 #93 的 Keychain 加密/写入问题，需要开 `--use-mock-keychain` 对照。

> ⚠️ **开关开启后，只通过插件/DSH 启动浏览器。** 手工直接跑 `node runtime/ego-linux/bin/ego-browser.mjs` 或官方 CLI 会**绕过**插件的环境变量注入：Chrome 会以普通登录 Keychain 启动，无法解密此前用 mock Keychain 加密的 cookie，**已落盘的 cookie 会被清空**（#93 社区实测：1 行 → 0 行）。需要手工启动时，先关掉该开关并冷启动一次，再改用 `EGO_LINUX_USE_MOCK_KEYCHAIN=1` 自行注入。

**代价**：mock Keychain 会降低 cookie 的静态加密强度，因此该开关是 opt-in、默认关闭；只在确实遇到登录态丢失时开启。若不想改设置，等价的诊断/临时做法是在 `cordis.patch.yml` 里写：

```yaml
- id: ego-browser
  config:
    chromeArgs: "--use-mock-keychain"   # 等价于打开该设置；需冷启动
```

运行时的 `EGO_LINUX_USE_MOCK_KEYCHAIN=1` 效果相同，适合接官方 ego lite 的桥（桥需要把这个环境变量透传给官方 Chrome，插件只在 bundled runtime 上自动加这个参数）。

> 该开关不解决 App-Bound Encryption 导致 `ego_login_import(source=chrome)` 读到 0 条的问题——那是另一层（ABE 绑定原始安装路径），与本开关无关。

### 保存密码气泡

agent profile 默认关闭 Chrome 的密码管理器，避免原生“保存密码？”气泡暂停页面/screencast（CDP 无法关闭它）。cookie 与登录态不受影响；如需重新开启 Chrome 密码管理器，冷启动前设置 `EGO_LINUX_DISABLE_PASSWORD_MANAGER=0`。

### Windows 内置运行时排查

内置运行时在 Windows 是社区移植、实验性支持。若出现：

```text
Chrome came up on port 6668 but exposed no WebSocket URL within 20000ms
```

请先收集 `/json/version` 的返回、Chrome 完整版本、`--user-data-dir`、6668 端口占用，以及是否同时开着官方 ego lite / 另一个 Chrome；这些信息能区分是 Chrome 启动参数、profile 锁还是官方程序占端口。插件会在错误里保留该提示；`ego_doctor` 可查看 `egoBin`、Chrome 路径与运行时状态。

> 安装日志中出现 `cpu-features` / `ssh2` 原生编译失败属于可选依赖噪音，**不是本插件运行所需**，不影响插件加载与 `ego_*` 工具。

## 安装

**方式 A：桌面端插件页**：插件 → 添加插件 → 搜索 `dsh-ego-browser`。

**方式 B：命令行（npm，推荐）**：

```sh
dsh plugin --profile <profile> add dsh-ego-browser@0.18.0
dsh plugin --profile <profile> list                 # 应看到 dsh-ego-browser
# 升级
dsh plugin --profile <profile> add dsh-ego-browser@latest
```

**方式 C：git / tarball**（离线或固定提交）：

```sh
dsh plugin --profile <profile> add https://github.com/omdsh-dev/dsh-ego-browser.git
dsh plugin --profile <profile> add ./dsh-ego-browser-0.18.0.tgz
```

> **从旧版本升级（DSH Desktop 2.0.5+）**：本插件包名是 **`dsh-ego-browser`**（非 `@dsh-external/ego-browser`）。DSH Desktop 2.0.5 起增加了「profile 依赖名 == 包实际 name」的一致性校验，若 profile 仍用旧名 `@dsh-external/ego-browser` 引用，启动会挂进恢复模式（`profile package identity is invalid for @dsh-external/ego-browser`）。升级到 2.0.5 后请把 profile 的 `package.json` 依赖键 **和** `dsh.profile.bundles` 条目**两处**都改为 `dsh-ego-browser`：

   ```diff
   - "@dsh-external/ego-browser": "git+https://github.com/Fisfzy/ego-browser.git",
   + "dsh-ego-browser": "git+https://github.com/omdsh-dev/dsh-ego-browser.git",
   ```

   ```diff
   - "@dsh-external/ego-browser",
   + "dsh-ego-browser",
   ```

观察窗设置中可选 `captureBackend=auto|cdp|ffmpeg`（默认 `auto`，当前解析为 CDP）、画质档位、CDP FPS/JPEG 质量/最大宽度，以及 FFmpeg FPS/最大宽度/码率/编码器/自定义路径。插件先检测自定义路径、系统 PATH 和托管缓存；检测到兼容 FFmpeg 前，设置页禁止选择 FFmpeg，并提供固定版本的一键下载。GitHub 下载可用 `githubMirror` 替换 `https://github.com`，例如 `https://gh-proxy.com/github.com`。FFmpeg 码率范围为 500-20000 kbps，低/平衡/高档默认 2000/4000/8000 kbps。

其他开关：`isolateSpaces`（任务空间沙盒隔离，默认关）、`sessionScopedSpaces`（**每个 DSH 会话一个独立任务空间**，默认开——会话/子代理互不抢标签；关闭后所有会话共用一个空间）、`idleTimeoutMin`（空闲 N 分钟后自动回收后台浏览器，默认 0=关）、`headless`（**无头模式**，默认关）、`disableFrameRelay`（**禁用画面回传**，默认关）。

**无头模式（`headless`）**：不显示窗口、不在 Dock 出现（macOS 上每个有头 Chrome 都会在 Dock 里冒出一个图标并可能抢焦点）；需要接管时在观察窗点「弹出窗口」。下次浏览器冷启动生效（`ego-browser --stop` 或等空闲回收）。显式设置的 `EGO_LINUX_HEADLESS` 环境变量（包括 `0`）优先于该设置；设置关闭时不会强制有头。

**手动释放**：在观察窗打开「⋯」，选择「释放浏览器」后再点一次确认，停止后台浏览器（`POST /api/ego/release`，与空闲回收是同一条停止路径；本来就没在运行时返回 `{"ok":true,"stopped":false}`），下次 `ego_*` 调用自动冷启动。

**禁用画面回传（`disableFrameRelay`）**：开启后插件不再回传任何画面——不启动 ego-cast worker（因此不会做 CDP/WGC 屏幕采集、不会 ffmpeg 拉流与 fMP4 封装），`/api/ego/stream`、`/api/ego/video` 及 worker 相关路由改为返回 `{"ok":false,"reason":"frame relay disabled"}`，观察窗不再建立任何拉流连接并显示禁用态提示。`ego_*` 工具本身完全不受影响（浏览器照常开，快照/点击/输入/截图照常工作）。开关是配置项，保存后立即生效：正在跑的 worker 会被停掉，重新开启后自动恢复。

无需宿主侧任何配置：`resolveEgoEnv` 自动探测 root / 无显示器并兜底。观察窗 host 路由（`/api/ego/spaces` 等）仅在有 HTTP server 时注册，headless 是安全 no-op。

### Termux / Android

`dsh-ego-browser` 在 Termux 上可开箱使用（社区实测：Android 16 / arm64，Chromium 155 from `x11` repo）：

```sh
pkg install chromium            # Termux x11 仓库；约 159 MB deb / 644 MB 安装后
dsh plugin --profile <profile> add dsh-ego-browser@0.18.0
```

- `chromium-browser` 已在 `COMMON_CHROME_BINS` 中，`ego_doctor` 会自动探测 `/data/data/com.termux/files/usr/bin/chromium-browser`，**无需**设置 `chromePath`
- 没有 `$DISPLAY`、也没有 Xvfb 时会自动选择 headless；`ego_navigate` / `ego_screenshot` / `ego_snapshot` / `ego_fill` / `ego_click` / 脚本求值均可用
- Android 版 Chromium 不需要 `--no-sandbox`（干净 profile 的 `--headless=new --dump-dom` 可直接渲染）
- stderr 里的 `Failed to connect to the bus` / NetworkManager DBus 报错是无害噪音
- 手机终端建议在设置里开启 `disableFrameRelay: true`：不传任何画面、不启动 cast worker，只保留 `ego_*` 工具
- headless UA 的版本号会从实际二进制探测（#79），与 `navigator.userAgentData` 保持一致

## 在 dsh-TUI 中

提供可选 `tuiSettingsSections`、`tuiStatus`、`tuiToast` 服务的 DSH TUI 宿主会按能力启用以下功能：

- **设置页**：`Agent Browser / Agent 浏览器` 页面实际注册九项设置：空间隔离、空闲回收分钟数、常驻执行器、常驻空闲分钟数、浏览器路径、采集后端、画质预设、FFmpeg 路径和默认关闭的面板自动打开开关。字段标签与说明提供中英文；画质值为 `low / balanced / high`，与运行时配置一致。配置保存与校验仍由宿主设置服务负责。
- **状态栏**：在 `right-head` 显示 `◎ ego_click` 等当前工具，空闲时显示 `◎ idle`，最多占 24 个终端单元。详情包含当前动作和最近错误；动作定位摘要按终端显示宽度截断。执行计时从取得已有浏览器锁后开始；独立工具也记录开始与完成。
- **精简通知**：在确认空闲回收实际停止了浏览器、浏览器冷启动重试最终失败，或侧栏首次检测到人机验证时显示 toast。每次插件激活最多每分钟 20 条；普通工具成功、普通页面错误不会弹通知。

工具卡标题在 Web 与 TUI 共用：例如 `ego_navigate · github.com/foo`、`ego_fill · #email`。摘要只读取允许的定位字段，不显示填入文本、键盘输入、HTTP 请求头或请求体、JS/script/CLI 源码；URL 去掉用户名、密码、查询串及 fragment，终端控制序列被清理。动作历史在内存中保留最近十项，不写入文件。

这些服务各自可选并独立注入。缺席服务的对应功能静默跳过；所有 TUI 服务都缺席时不会因 TUI 集成新增文件读取、轮询或 worker 启动。卸载时清理状态订阅与注册项；不声明未实现的 Scene，也不自动打开浏览器窗口。已有 Web 观察窗、侧边栏及其启动逻辑保持原样。

离线验证覆盖类型、行为测试与构建；真实 DSH TUI 视觉效果及 Chrome 人工接管仍需在安装环境验证。

### 浏览器侧栏面板

提供 `tuiPanels` 的宿主会注册 **◎ Agent Browser** 面板（最窄 28 列）。它展示浏览器运行/无头状态、活动页标题与 URL、标签列表、人机验证提示，以及最近最多 5 次工具调用的结果与耗时。浏览器状态是**所有会话共享的全局状态**；现有 worker 提供平铺标签；面板只读同目录的 `task-spaces.json`，按持久化 `targetIds` 与实时标签精确匹配到真实空间名称。未归属标签列在 `Unassigned / global`；元数据缺失、损坏或没有匹配时使用 `Global/default group`，不按 URL 猜测、不调用有清理副作用的空间协调方法。长 URL、中文标题、组合字符按终端显示宽度截断。

面板有焦点时：`↑/↓` 选择标签，`o` 通过现有入口打开浏览器窗口接管，`x` 关闭所选标签，`f` 刷新落盘 cookies，`r` 立即刷新状态。关闭标签优先使用宿主确认对话框；宿主未提供对话框时，需要连续按两次 `x`，选择变化或其他按键会取消待确认状态。分屏操作不依赖鼠标事件。

默认首次 `ego_*` 调用只增加提示角标，**不会自动打开面板**。设置 `tuiAutoOpenPanel=true` 可选择自动打开；面板打开请求至少间隔 5 秒。人机验证首次出现时增加 warning 角标并显示按 `o` 接管的通知，底栏状态变为 warning，点击可打开面板；持续验证不会重复通知。下载完成通知暂未实现，因为当前 worker 没有下载事件数据。

面板可见时约每 2 秒读取状态，隐藏或卸载立即停止定时轮询；工具完成可触发一次刷新。`disableFrameRelay=true` 只关闭 Web 侧画面回传，**TUI 仍读取浏览器进程状态与标签元数据**（面板本身不渲染任何画面）；无 `tuiPanels` 服务时不创建面板控制器或新增轮询。宿主 React 通过面板 props 提供，插件宿主包不引入 React 运行时。真实 DSH TUI 和 Chrome 的显示、窗口接管仍需在目标环境验证。

### TUI 侧栏（纯文字）

TUI 没有浏览器视窗渲染能力，面板**不请求也不渲染任何截图/实时画面**：不使用 `ui.Image`、`/api/snapshot` 或 SSE 帧。侧栏只显示：运行/无头状态、当前标签标题与 URL、人机验证提示、当前工具与最近错误、按任务空间分组的标签列表、最近动作，以及键盘提示。

面板可见时约每 2 秒刷新元数据，隐藏/卸载立即停止；工具完成可触发一次刷新。`disableFrameRelay=true` 仅影响 Web 侧画面回传，不影响 TUI 的标签/状态元数据（禁用回传时仍能看到标签列表）。选中项按 `targetId` 保持，标签增删/重排不会关错或打开错页面。快捷键：`↑/↓` 选择、`o` 打开真实窗口、`x` 关闭（两步确认/宿主对话框）、`f` 落盘登录态、`r` 刷新。

无 `tuiPanels` 服务时不创建面板控制器或新增轮询；宿主 React 通过面板 props 提供，插件宿主包不引入 React 运行时。

### In dsh-TUI (English)

Each integration is enabled only when its optional host service is available. `tuiSettingsSections` registers the bilingual Agent Browser page with the eight existing browser/capture settings and the default-off `tuiAutoOpenPanel` setting. `tuiStatus` shows the current tool or idle state in a 24-cell footer field, with action/error detail. `tuiToast` reports confirmed idle shutdown, final cold-start failure and newly detected human verification, with a shared limit of twenty notices per minute. Tool-card titles expose only short, sanitized locator summaries; input values, request headers/bodies and executable source are excluded.

`tuiPanels` adds the **◎ Agent Browser** panel, using the host's React and UI components. The browser is global across sessions. The panel shows running/headless state, the active page, real task-space groups joined by persisted target ids, verification warnings and recent action results. Missing membership metadata falls back to an explicitly labeled global group; unassigned tabs remain visible. With focus, use `↑/↓` to select a tab, `o` to open the existing browser takeover window, `x` to close the selected tab, `f` to flush cookies, and `r` to refresh. `tuiDialogs` provides close confirmation when present; otherwise press `x` twice consecutively. The first browser-tool call adds a badge without opening the panel unless auto-open is explicitly enabled.

Metadata polling runs about every two seconds only while the panel is visible; tool completion may request one refresh while hidden. The panel is **text-only**: it never requests or renders screenshots/frames (no `ui.Image`, `/api/snapshot` or SSE frames), so `disableFrameRelay=true` only stops the web preview relay and still leaves tab/status metadata available. Selection is tracked by `targetId`, so tab churn cannot make `x`/`o` act on the wrong page.

`disableFrameRelay` suppresses TUI browser/membership reads, worker startup and screenshot requests while retaining tool activity and an explanation. Missing services silently omit their contributions; if all TUI services are absent, this integration adds no I/O or polling. Hide/unmount and plugin teardown release the relevant timers and subscriptions. The existing web/desktop watch routes and worker policy are unchanged; shared safe tool-card titles apply to both surfaces. Real DSH/dsh-TUI, Chrome takeover and Kitty/Sixel rendering still require verification on the target installation.

When the existing metadata response includes `capture`, the panel displays its backend, state and optional code in one line. This uses the same metadata refresh and starts no additional request or live stream; disabled relay or a stopped browser clears the row.

## 工具清单（`full` 档 38 个，前缀 `ego_`，完整索引见 `ego_help`）

| 类别 | 工具 |
|---|---|
| 任务空间 | `ego_space_open` `ego_space_close` `ego_status` |
| 页面读取 | `ego_snapshot`（语义树） `ego_page_info` `ego_read_element` |
| 标签管理 | `ego_tabs`（list / switch / open / close，targetId 稳定） |
| 导航/等待 | `ego_navigate`（复用 tab） `ego_dsh_open`（打开本机 DSH Web 并自动登录） `ego_wait` `ego_wait_for_selector` `ego_wait_for_url` `ego_wait_for_response` |
| 交互 | `ego_click` `ego_fill` `ego_hover` `ego_drag` `ego_select` `ego_check` `ego_key` `ego_scroll` |
| 执行/调试 | `ego_js`（页面求值） `ego_cdp`（原始 CDP） `ego_cli`（任意 heredoc） `ego_script`（多步脚本） |
| 输出 | `ego_screenshot` `ego_download` `ego_upload` |
| 会话/安全 | `ego_auth_flush`（登录落盘） `ego_login_import`（登录态导入：`source=extension` 扩展桥接，或 `chrome/edge/brave` 安全复制） `ego_captcha` `ego_dialog` `ego_wait_for_human`（CAPTCHA/登录/2FA 阻塞等待） |
| 元工具 | `ego_help` `ego_doctor` `ego_http` |

> `ego_tabs` 为 0.9.4 新增，`ego_wait_for_human` 为 0.9.6 新增；当前共 38 个工具。

> `ego_tabs` 的 `open/close` 依赖运行时提供 `ego.createTab` / `browser.closeTab`（内置运行时完整支持；官方 ego lite 或精简桥缺失时会返回 `runtime capability missing`，不会让脚本崩溃）。

> 导航/等待语义（v0.9.7）：`ego_wait_for_url` 先比对当前 URL 再等未来导航，结果带 `matchedCurrent`；`ego_wait_for_response` 超时返回结构化 `reached:false`，不再抛错，并**默认回放当前文档已完成的请求**（`includeBuffered`，可传 `false` 回到严格只等未来事件）——所以 `page.goto()` 之后再去等那一次文档响应也能命中；跨 `ego_*` 调用仍然只能等到未来响应，触发动作与等待要放在同一个 `ego_script` 里。缓存命中的请求不产生网络事件，超时错误会点名具体 URL 并建议加 cache-busting 查询。`ego_script`/`ego_cli` 的脚本需以 `console.log('@@DSH_RESULT@@' + JSON.stringify({...}))` 结尾（忘记哨兵时会兜底解析最后一行 JSON，并标记 `fallback: true`）。

> **`ego_script` 的 `page` 不是 Playwright API**（#80）：可用方法为 `goto reload info url title locator getByRole getByText getByLabel getByPlaceholder getByAltText getByTitle getByTestId waitForTimeout waitForLoadState waitForSelector waitForFunction waitForURL waitForRequest waitForResponse waitForEvent evaluate screenshot snapshot snapshotRaw elementCenter drainEvents screencast keyboard mouse`；**没有** `fill / click / type / press`——交互请用 `ego_fill` / `ego_click`，或 `page.locator(...)` 配合 `ego_*`。`page.goto()` 返回的也不是 Playwright Response，需要状态码请用 `ego_wait_for_response` 或 `page.info()`。


### 打开本机 DSH Web（`ego_dsh_open`）

DSH 0.3 起 Web 入口需要浏览器登录（启动令牌或设备配对），桌面窗口用的是另一套内存凭据，ego 浏览器拿不到。`ego_dsh_open` 让宿主插件通过官方的 `webserver/entry-url` 事件取到同一个带 `token` 的登录入口（就是「设置 → 远程连接」里复制的那条登录链接），把它当作一次导航目标：浏览器走完 DSH 自己的 token 交换，拿到正常的登录 Cookie 后落在首页。它只对宿主公布的**回环地址**（127.0.0.1 / localhost / ::1）生效；token 不会出现在工具返回值、提示或轨迹里。普通网站仍用 `ego_navigate`。需要 DSH 0.3.0+ 的 Web/Desktop 宿主且 token 登录未被禁用。

### 设置页：分类抽屉（「设置 → Agent 浏览器」）

设置页不再把 20 多个选项平铺成一列，而是 **6 个分类卡片**；点卡片从右侧滑出抽屉，只显示这一组的选项。抽屉可用 **Esc**、点遮罩或右上角 × 关闭；编辑仍写进同一份草稿，卡片上会显示「N 项未保存」，点「保存」一次提交全部改动。

| 分组 | 管什么 |
|---|---|
| **浏览器** | 无头模式、浏览器路径、macOS Cookie 落盘修复、Chrome / ego-browser 附加参数 |
| **会话与工具** | 任务空间沙盒隔离、每会话独立任务空间、工具精简模式（含 `auto`）、操作规则注入、TUI 自动打开面板 |
| **性能与回收** | 常驻执行进程、常驻空闲停止、空闲自动回收 |
| **观察窗与画质** | 禁用画面回传、捕获后端、画质档位、CDP 采集参数、FFmpeg 采集参数与安装、GitHub 镜像源 |
| **页面视口** | 固定视口宽高、设备像素比 |
| **登录与数据** | 登录态导入、工具调用轨迹、是否记录输入原文 |

这一版顺带补齐了原来设置页没有露面的 8 个选项（每会话独立任务空间、操作规则注入、TUI 自动打开面板、轨迹、记录输入原文、视口宽高、设备像素比），并让 `toolProfile` 的 `auto` 选项可以选。

## 观察窗怎么用

从 DSH 右侧栏打开「Agent 浏览器」。

- **标签页列表**。当前页和同一会话的其他标签页排成一列，每个页面一个边框，顶部是它自己的工具栏：后退、前进、刷新、地址栏、纵向填充、关闭，下面是画面和页面名称。在哪个标签页的地址栏输入网址，就只跳转哪个标签页；点其他标签页的画面或名称，把它切成当前页。
- **全部页面**。顶栏右侧的「全部页面」按钮打开当前会话所有页面的紧凑缩略图卡片，点卡片回到该页面。「其他会话」默认折叠，展开后只读。
- **实况操作**。点击当前页画面后，可直接键入、粘贴或操作网页。Ctrl+滚轮缩放预览，Ctrl+拖动平移，双击复位。
- **更多菜单**。「⋯」提供访问历史、窗口尺寸同步和预设、弹出 Chrome 窗口及释放浏览器。需要在桌面接管无头浏览器时，点「弹出窗口」。
- **适配侧栏**（`POST /api/ego/viewport`）。适配使用 CDP 采集。点「纵向填充」后拖动侧栏，网页会随之重排；切到别的页面或回到全部页面时恢复。FFmpeg 采集依赖桌面窗口，可切换到 CDP 使用适配。设备指标仿真把页面视口直接设成侧栏大小（Chrome 窗口缩不到约 500px 以下，所以不能靠改窗口）。body `{ targetId?, width, height, deviceScaleFactor? }` 应用、`{ targetId?, clear: true }` 清除；宽高限制在 240×160–3840×2160，`deviceScaleFactor` 限制在 1–3（省略时为 1）。注意 `deviceScaleFactor` 只改变**页面看到的** `devicePixelRatio`（DPR 媒体查询、`srcset` 选图），**不会让预览更清晰**：CDP screencast、静止页面的补拍帧、快照与缩略图的像素宽度始终是 CSS 像素宽度（运行时以 `--force-device-scale-factor=1` 启动 Chrome；实测 dpr 1/2/3 下都是 400 宽），点击坐标请按帧里的 `vw`/`vh`（CSS 像素）换算。已适配的页面在 `/api/ego/spaces` 里带 `fit: { width, height, deviceScaleFactor }`；适配或清除后观察窗约 0.2 秒内即拿到新尺寸的画面（即使页面本身不重绘）。agent 自己的 `ego_screenshot` 会把已适配页面的 DPR 重置为 1（甚至丢掉适配）；只要用过适配，每次 ego_* 脚本结束后 host 会让 worker 检查并恢复，通常几十毫秒内完成。
- **在当前会话的空间打开**。`POST /api/ego/open-window` 可带 `sessionId`，开启会话级空间时新页面落在该会话自己的空间，默认格式为 `dsh-agent-<sid8>`。
- 操作时上方地址行就地显示提示，2 秒后恢复。
- 面板关闭、sidebar Tab 隐藏或组件卸载后，1.5 秒宽限结束即停止画面生产。仅把 DSH 窗口切到后台不会停止串流，避免回前台时反复重建 WGC/FFmpeg；异常关闭由 120 秒 worker lease 超时兜底。

### DS Bot 桌面端（0.4.x）

DS Bot 用自己的自绘前端，不再加载 DSH Web 的客户端模块（`dsh.client`），所以这个插件在它里面默认只出现「引擎插件」卡片、看不到观察窗。0.16.0 起提供 `dsBot.ui` 入口（`ui/dsbot.mjs`），把精简版观察窗挂到 `sidebar.right.pane.tab`：

- **打开方式**：右侧工作区面板的「+（新标签页）」菜单 → 「Agent 浏览器」。**每次重启 DS Bot 后需要重新点开一次**（宿主不持久化插件标签页，这是 DS Bot 自身行为，不是本插件状态丢失）。
- **能力**：页面列表（标题/网址/活跃页）、实时画面（SSE `/api/ego/stream`）、在地址栏输入网址新开页面、二次确认「释放浏览器」；空态（没有运行中的浏览器 / 还没有打开的页面）和错误态都会显式写出原因与 HTTP 状态，不会留白。
- **依赖**：宿主侧 `ego_*` 工具与 `/api/ego/*` 路由由同一个 bundle 提供，无需额外配置；插件卡片图标走 `package.json` 的内联 data URI。

### 画面后端

- `cdp`：`Page.startScreencast` JPEG，默认 20 FPS。每个源帧立即按 Chrome 提供的帧 ID ACK，只保留最新待发帧；仅捕获当前观看标签，静态页恢复截图默认 3 秒一次。
- `ffmpeg`：Windows 以 `gfxcapture(hwnd)` 直接采集目标 Chrome 窗口的 D3D11 surface；其他平台使用显示来源 crop。随后编码 H.264 fragmented MP4 → HTTP 二进制 chunk → MediaSource `<video>`，不经过 Base64/SSE。
- `auto`：默认选择 CDP，不检测成功也不会自动下载 FFmpeg。FFmpeg 安装并通过能力检查后才可选择；已保存的 FFmpeg 后端若后来失效，本次观察会回退 CDP 并展示原因。
- Windows FFmpeg 必须包含 `gfxcapture`。插件按 browser PID、target title 和 CDP window bounds 匹配 HWND；窗口移动或被遮挡时仍捕获目标页面，并且不允许回退到桌面录制。若 target 是同一 Chrome 窗口里的后台 tab，会明确报错而不是展示当前可见 tab 或抢用户焦点。macOS 首次使用需要“屏幕录制”权限；X11 需要 Chromium 与 FFmpeg 共享 `DISPLAY`；Wayland 缺少 Portal/PipeWire 输入时会提示切回 CDP。

托管 FFmpeg 安装到 `~/.dsh/cache/ego-browser/ffmpeg/`，不会写入插件目录。Windows/Linux 使用固定 BtbN release tag；macOS 使用固定的 `ffmpeg-static` GitHub release 资产（其 Intel/Apple Silicon 二进制分别来源于 Evermeet/OSXExperts）。所有下载均固定资源 SHA-256，只提取 FFmpeg 主程序，不安装 `ffprobe` 或 `ffplay`。Windows/Linux 解包使用系统 `tar`；缺少时会在下载前明确报错。

> 登录态说明：多任务空间 Cookie 相互隔离，请在对应空间内登录。Chrome 运行时 Cookie 平时只在内存里、优雅关闭时才落盘；登录后（或结束任务前）调用 `ego_auth_flush`（观察窗登录引导条的「已登录，保存」是同一个动作）会优雅关闭 agent 浏览器以提交 cookie jar，下一次 `ego_*` 调用会冷启动新浏览器并恢复登录态。强杀 DSH/浏览器进程仍可能丢失尚未落盘的登录。

## 工作原理

- **工具层**：每个工具把参数拼成 JS 脚本，经 `ctx.subprocess` 用 `ego-browser nodejs` 喂给 stdin 运行，宿主经 CDP 驱动共享 Chromium。结果以 `@@DSH_RESULT@@` 哨兵行解析（v0.8.7 起无哨兵时兜底解析最后一行 JSON 并标记 `fallback: true`）。所有 `ego_*` 经进程内互斥锁串行化，错误统一归一。
- **观察窗**：`lib/client.js` 管理 watcher lease、JPEG `<img>` 与 MSE `<video>`；`src/cast-server.ts`（构建进 `lib/index.js`）代理元数据 SSE、watch API 和带背压的二进制视频；worker 中 `CaptureManager` 保证同时只有一个活动后端和一个当前 target。CDP 控制面（标签、viewport、输入、验证码）独立于画面后端。

## 开发

源码在 `src/`（TypeScript），构建产物在 `lib/`（host + client bundle）与 `bin/ego-cast-worker.mjs`（worker bundle）。

```sh
pnpm typecheck   # tsc 类型门禁（tsconfig.json 主 + tsconfig.client.json 客户端）
pnpm test        # vitest 单元测试
pnpm run build   # tsdown 三 bundle：lib/index.js + lib/client.js + bin/ego-cast-worker.mjs
```

> 直接改 `src/`（`src/index.ts` 工具层、`src/client/index.ts` 前端、`src/worker/ego-cast-worker.ts` worker）。新工具在 `registerActionTools` 里按 `t({...})` 加，并在 `ego_help` 索引（`src/help.ts`）补一条，跑 `pnpm typecheck && pnpm test && pnpm run build`。`lib/` 与 `bin/ego-cast-worker.mjs` 是构建产物（预构建入库），不要手改。

`node_modules/` 仅含指向 DSH checkout 的符号链接（编译期类型解析）；运行时由 harness 解析 `@deepseek-ai/dsh-tools`。

## 已知限制（诚实说明）

- **Windows**：插件层已做 v0.4.0 适配；底层 ego-lite 宿主仍是非 Windows 官方支持的社区移植，复杂多步流程稳定性可能弱于 macOS。v0.8.7 修复了孤儿 Chrome 占锁（#70），v0.8.8 起崩溃/回收后遗留的孤儿标签会被自动清扫（#67），但强杀/崩溃后的 profile 恢复仍建议非必要不中断浏览器进程。
- **macOS**：开箱可用（#65/#68 已修，社区 PR [#72](https://github.com/omdsh-dev/dsh-ego-browser/pull/72) 已移植）。`darwinChromeCandidates()` 探测 `.app` bundle 内的二进制（Chrome / Chromium / Edge / Brave，含 `~/Applications`），`resolveEgoEnv()` 与 Windows 同构地把结果注入 `EGO_LINUX_CHROME`；headed 路径也不再要求 Xvfb。`isHeadlessDetected` 继续排除 darwin——macOS 的 GUI 是 Aqua/Quartz、永不导出 `$DISPLAY`，把它判成"无头"正是 #16 的回归。实测环境（0.9.2，社区真机）：macOS 27.0.1 arm64 + Chrome 156.0.8078.47（另有 macOS arm64 + Chrome 154 的早期验证），`chromePath` 留空、无 `--headless`，冷启动后 navigate / 截图 / `ego_doctor` 全通。
- **登录态导入**：`source=chrome/edge/brave` 的安全复制路径要求源浏览器已关闭，且 Chrome/Edge 127+ 因 ABE 会读到 0 条 cookie 并明确报错（真实 profile 从不被打开/写入）；**现代 Chrome 请使用 `source=extension` 扩展桥接**（浏览器保持打开，无需关闭）。
- **FFmpeg 平台捕获**：Windows 已使用 `gfxcapture(HWND)`，需要包含该 filter 的新构建；PATH 中的旧 FFmpeg 会被跳过并提示下载兼容版本。Linux 使用 `x11grab`、macOS 使用 `avfoundation` display crop；macOS ScreenCaptureKit、Wayland Portal helper 属后续增强。
- **安装环境**：本仓库的 DSH peer 包不全在公共 npm registry。普通 `pnpm install` 可能在解析 `@deepseek-ai/*` peer 时失败；DSH profile 安装应提供这些 peer。CDP 不依赖 FFmpeg，也不会在插件安装阶段下载二进制。
- **快照质量**：Linux 用 CDP `DOMSnapshot` 重建语义树，非 macOS 内核级，复杂 iframe/画布场景可能降级。
- **宿主可靠性（Linux）**：未合并的社区 PR，跨 CLI 调用间可能丢 tab/空间状态；插件已内置防御，简单流程稳定，复杂流程可能需重试。
- **登录态持久化**：Chrome 运行期 Cookie 仅优雅关闭时落盘；`ego_auth_flush` 会优雅关闭 agent 浏览器并等它退出后再报成功（下一次 `ego_*` 调用冷启动），强杀重启仍需重登。
- 输出 schema 为宽松 `additionalProperties: true`，客户端以实际返回值为准。

## 许可与署名

插件本体 GPL-3.0-only。内置 `runtime/` 为 ego-lite 的 MIT 代码。FFmpeg **不随本仓库或 npm 包分发**，仅在用户主动启用 FFmpeg 后端时由安装器下载到用户缓存；其 GPL-3.0-or-later 义务仅及于该独立下载的二进制，源码获取方式见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 供应链与权限说明

为目录收录与审查提供的确定性事实：

- **运行文件**：`lib/`（构建产物，由 `npm run build` 从 `src/` TypeScript 以 tsdown 确定性生成）、`bin/`（worker 与 ffmpeg-probe 的可执行入口脚本）、`cordis.patch.yml`（装配层）、`dsh-plugin.json`（manifest）。`*.map` 仅为调试用 sourcemap，不参与运行，已声明排除。
- **原生/可执行工件**：`runtime/` 内置 ego-lite 运行时（MIT，来源与逐文件清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）——它是本插件的核心功能（自带受管 Chrome/CDP 宿主），属有意携带的可执行工件，非构建副产物。`runtime/PATCHES.md` 记录对上游的全部本地补丁。
- **依赖**：运行时依赖仅 `@deepseek-ai/schemastery`（由 DSH 宿主提供对等实现）；peer 依赖全部为 `@deepseek-ai/dsh-*` 宿主服务。客户端 bundle 的外部模块由宿主模块表解析，不携带 npm 运行时依赖。
- **外部服务**：无遥测、无外部 API 调用。唯一的网络行为是**可选的** FFmpeg 安装器按用户指令从 GitHub（或用户配置的镜像）下载构建件，来源校验与许可义务见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- **失败边界**：宿主无 webServer（TUI/headless）时 watch 路由安全跳过；worker 启动失败时 watch 路由返回 `ok:false` 的 JSON 而非挂起；浏览器进程随宿主 teardown 一并终止（`--stop` fire-and-forget，不阻塞宿主退出）。
- **权限**：manifest `permissions` 为空——工具集的文件读写被限定在 ego 自管的空间目录与用户工作区，网络访问经由受管的 agent 浏览器而非宿主进程。

---

## 友链

同为 DeepSeek Harness 插件生态的作品，互相安利：

<p align="center">
  <a href="https://dshfind.com/zh/plugins/Nagi-ovo/dsh-ads?ref=badge"><img src="https://dshfind.com/api/badge/Nagi-ovo/dsh-ads?lang=zh" alt="dshfind - dsh-ads"></a>
  <a href="https://dshfind.com/zh/plugins/Nagi-ovo/dsh-ads"><img src="https://dshfind.com/api/card/Nagi-ovo/dsh-ads?lang=zh" alt="dsh-ads card"></a>
</p>
