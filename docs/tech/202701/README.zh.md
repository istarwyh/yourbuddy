---
description: "设计 YourBuddy Desktop 与 y8 CLI 共用的产品操作，说明如何将现有创作 Skill 收敛为一个 y8 Meta-Skill，用领域经验组合 CLI 能力。"
---

# YourBuddy Super Harness 技术方案｜人和 agent 共用一个产品

[English](README.md) | 中文

## 摘要

**YourBuddy 是面向人和 agent（智能体）的同一个产品。人用 Desktop，agent 用 y8 CLI（命令行界面）。** 领域插件只定义一次业务操作。YourBuddy 的领域能力统一由一个 Meta-Skill（元技能）`y8` 引导。它通过多层领域经验页教数字员工组合 CLI 操作，完成「把一期录屏做成多个平台可审核的稿件」这样的完整任务。

本方案要求所有改动[一起验收](#acceptance)。[CLI 与 Skill 设计](../202612/cli-skill.zh.md#dsh)介绍了共用的运行时。除明确标注的 0.5.7 现状外，下文描述目标设计。

## 目录

- [人和数字员工如何接手同一份工作](#handoff)
- [业务操作只定义一次](#definition)
- [Host 如何发现和执行操作](#host)
- [将现有领域 Skill 收敛到一个 y8 Meta-Skill](#meta-skill)
- [Skill 如何组合 y8 CLI 能力完成创作任务](#skill)
- [让两端的经验改进同一个产品](#feedback)
- [验收标准](#acceptance)
- [开发备注](#dev-note)

-----

<a id="handoff"></a>
## 人和数字员工如何接手同一份工作

接手工作时，下一位用户或 Bot 要能找到同一份稿件、看清改动、知道还需检查什么。Desktop 提供编辑、预览和审核入口，CLI 返回可定位的标识、执行结果和待核实项。接手方无需读取之前的会话。

| 任务 | 从哪里开始 | 接手后能核对什么 |
| --- | --- | --- |
| 准备录制 | 用户在片库将稿件标为待录制。 | Bot 按稿件 ID 读到工作流状态并取消标记，Desktop 刷新同一条目。 |
| 多平台视频送审 | 创作者在 Desktop 确认最终剪辑版本。 | Bot 核对字幕、匹配封面，并逐个平台交付可审核的稿件。 |
| 审核公众号文章 | 「晓灰公众号主编」从博客生成本地排版版本。 | 用户在 Desktop 打开这个版本，检查链接并保存修改。主编回读并核对修改后的版本。 |

在 0.5.7 中，[片库界面](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/client.js#L7759-L7767)可以标记待录制，[CLI 映射](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/library.mjs#L7-L49)却没有这项操作。反过来，[片库发布流程](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L3198-L3216)直接调用 `publish-file`，与 [y8 公众号服务](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/wechat/service.js#L59-L130)分开处理。仅共用发布工具，无法保证脚注和回读校验一致。

-----

<a id="definition"></a>
## 业务操作只定义一次

沿用 [DeepSeek Harness（DSH）的服务模型](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/docs/architecture.md#capability-seams)。服务定义规定接口，领域插件实现业务并负责状态变更，Desktop 和 CLI 消费同一能力。插件沿用 Cordis 的注册与卸载机制。增加领域时，无需向 CLI 单独注册、维护命令表或改动 agent 循环。

```mermaid
flowchart TD
  Human["User"] --> UI["Desktop"]
  Bot["Agent"] --> Skill["y8 Meta-Skill"]
  Skill --> Ref["Domain references · workflows, tasks and checks"]
  Ref --> CLI["y8 CLI capabilities"]
  CLI --> Host["Host discovery + access policy"]
  UI --> Gateway["Typert Gateway"]
  UI --> Tools["Scoped Tools"]
  Host --> Gateway
  Host --> Tools
  Gateway --> Service["Domain service"]
  Tools --> Service
  Service --> Data["Workspace + revisions"]
```

**在业务操作的定义处说明它能做什么。** 在原方法或工具定义上给出稳定的产品操作 ID 和影响范围（`read`、`write` 或 `replace`）。每项产品操作默认同时面向两端。展开面板等界面动作、传输流和内部辅助方法留在实现内部。Desktop 通过业务定义生成的类型化引用调用产品操作。构建时，每个引用必须恰好对应一项公开定义。

| 定义一次的内容 | 两端如何使用 |
| --- | --- |
| 产品操作 ID 与影响范围 | Desktop 将交互绑定到该定义，CLI 按点号拆分 ID 得到命令路径，Host 按影响范围授权。 |
| 说明、输入和结果类型 | 复用说明、必填项、默认值与编解码器。从输入生成帮助和参数，只返回对外定义的结果字段。 |
| 可选的呈现信息 | 指定哪个字段接收标准输入，或从较大的结果中选出对外字段。业务规则和执行逻辑留在服务中。 |

例如，片库的[手写方法 `setContentStage`](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L373-L380) 已接收 `id` 和 `readyToRecord`。在原描述上补充 `product: { id: 'library.set-stage', effect: 'write' }`，CLI 就能推导出 `y8 library set-stage` 及两个参数。在稿件的公共结果中提供 `workflow`。领域服务依据标记、录制文件和发布状态计算工作流，两个入口都不能只凭标记推断状态。

<a id="host"></a>
## Host 如何发现和执行操作

工作区由一个 Desktop Host 管理。CLI 通过自己的 DSH 配置档运行，经本地套接字查询该 Host。复用 [Typert 注册表](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/registry/README.md#querying-schemas-and-reflection)和[按作用域可见的工具](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/index.ts#L363-L389)。通用解析逻辑按定义类型选择 DSH 调用机制，无需按领域、命名空间、方法名、工具名或产品操作 ID 写分支。

| 定义来源 | 产品信息如何到达 Host | Host 如何调用 |
| --- | --- | --- |
| Typert 生成的方法 | 产品构建从 [`InvocationModel.tags`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/generator/src/model.ts#L129-L142) 读取拟议的 `@product` 注解，按定义 ID 将信息附在 `TYPERT.invocations` 中对应的 Host 描述上，由原加载器一次注册。 | 查询 `ctx.typert.local.list()`。直接调用的方法使用 [`input({ strict: true })`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/generator/README.md#ordinary-remote-metadata) 和声明的传输参数，经 Gateway 执行。 |
| 手写 Typert 方法 | 在原调用描述上携带同样的信息。 | 沿用参数名与编解码器。只有一个请求对象时，将其字段展开为命令参数，调用 Gateway 前还原请求结构。 |
| DSH 工具 | 在原注册位置，将信息附在 [`defineTool`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/schema.ts#L585-L607) 返回的工具定义上。 | 使用 `ctx.tools.getAll(agent)` 和 `projectToolSchema`。执行前重新解析选定会话，保留发起操作的 agent、审批、取消与记录上下文，经 `ctx.tools.execute` 执行。 |

这些元数据由 YourBuddy 定义。上游生成器不保证将自定义标签复制到运行时描述，远程客户端和 Host 也不共享同一个对象。验收时要检查 Host 实际挂载的定义。保持上游生成器、注册表与 Gateway 不变。

**每次请求都重新解析。** `y8 capabilities --json`、`y8 describe wechat.article.prepare --json` 和实际调用共用一套筛选规则。只列出当前已启用且授权允许的产品操作，据此生成帮助和 Gateway 权限。执行时重新核对操作、参数、资源和调用者。卸载插件或修改权限时使旧授权失效，先前取得的帮助不能作为执行依据。

- 保留独立的 `yourbuddy-cli` 身份与 [Gateway 资源授权](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/api/gateway/src/index.ts#L774-L805)。关闭时拒绝访问，只读时只允许查询，可编辑时另允许写入与替换，仍须通过领域检查。CLI 不借用桌面所有者凭据。
- 只要有符合条件的顶层会话提供某项操作，就列出一次。执行必须指定 `--session` 并复查该会话的可见性。会话忙、工具已撤销或审批被拒时停止。若工具为操作增加审批，两个入口都只允许通过该工具执行这项操作。
- 操作 ID 有歧义、缺少影响范围或无法严格描述输入时，明确指出有问题的定义并拒绝开放。依赖上下文或流式传输的内部实现，由领域提供可独立完成的动作，例如启动任务、按 ID 查询进度。传输流留在内部。

### 一次移除现有特判

把以下职责放回领域插件，由同一份定义生成 CLI 命令和界面调用入口，在同一次改动中删除旧映射。原有操作名直接保留在定义处。

| 0.5.7 中的耦合 | 统一后的职责归属 |
| --- | --- |
| [片库映射与编辑检查](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/library.mjs#L7-L80) | 领域定义负责公共字段和输入默认值，服务对所有写入者执行编辑占用和冲突检查。保留未保存文字，让竞争写入方收到 `CONFLICT`，保存成功后刷新。 |
| [指定名称的指南工具](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/tools.mjs#L5-L23) | 在工具本身定义 `library.readiness`，公共结果只选择工作流状态。所有符合条件的工具共用会话调用机制。 |
| [工作台单独注册公众号](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/workbench.host.js#L22-L31)与 [CLI Host 中的领域错误](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/host.mjs#L39-L57) | 公众号按普通领域插件挂载。两端共用版本管理、备份、写入、校验和 `wechat-publisher` 适配。领域返回可公开的错误和恢复提示，传输层只处理通用错误字段。 |

-----

<a id="meta-skill"></a>
## 将现有领域 Skill 收敛到一个 y8 Meta-Skill

**meta-skill → domain-skill-references → CLI capabilities**

agent 只需选择一次 `y8`，按交付目标阅读相关经验页，再组合当前 Host 提供的操作。agent 负责阅读和判断，CLI 负责执行。

| 层次 | 负责的内容 | 如何扩展 |
| --- | --- | --- |
| Meta-Skill | 唯一的 `y8/SKILL.md` 提供自动生成的领域导航，以及能力发现、授权、验收和问题反馈的通用规则。 | 入口模板保持通用，领域导航从各领域首页生成。 |
| 领域经验页 | `references/` 下的普通 Markdown 说明操作组合、结果判断和恢复方法。多个工作流用相对链接复用同一份任务页。 | 只增改经验页，不设子 `SKILL.md`、独立调用名、注册项或命令分派表。 |
| CLI 能力 | 领域服务和工具负责执行，包括校验、持久化变更和公共结果。 | 引用稳定的操作 ID，从[运行中的 Host](#host)获取实际参数和可用性。 |

### 现有领域 Skill 的去向

0.5.7 的[创作插件独立注册四个 Skill](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L140-L149)，[随包的 y8 入口](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/SKILL.md#L20-L24)只引用一篇公众号工作流。下表说明如何一次迁移已有经验和执行依赖，仅用于核对迁移范围。

| 现有 Skill | 沉淀到 `references/` 的经验 | 由 y8 调用的执行能力 |
| --- | --- | --- |
| `creator-workbench` | `creation/index.md` 按缺失的交付物选择下一步。`library/` 记录片库配置、脚本规则和续做方法。 | 复用片库读写与就绪检查。配置预览、阶段变更和任务进度由原服务开放。 |
| `video-publisher` | `publishing/` 负责平台选择、标题与封面检查、回执和恢复，并链接字幕与封面任务。 | 发布程序由服务调用，支持准备和检查草稿、换封面及恢复原任务，避免重复上传。 |
| `oil-video-article` | `creation/workflows/video-to-article.md` 串联字幕校对、选帧配图和公众号排版。 | 由领域操作提供截帧与本地图文生成，把核实过的正文与图片交给公众号工作流。 |
| `wechat-publisher` | 合并原 `references/wechat.md` 和根入口中的公众号规则，按 `wechat/index.md`、任务页与核对页组织。内链、脚注和草稿验收各保留一份说明。 | 沿用 `wechat.*`、发布适配器、凭据配置和缓存。送审任务停在已核对的草稿。 |

移除产品内四项独立注册，将[创作指引](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L1532-L1571)中的调用入口改为 `y8`。经验页不再要求直接运行旧脚本。底层工具、脚本、素材和许可证随插件保留。例如，字幕服务可依赖外部安装的程序，任务页仍只引导 agent 调用 y8 操作。已迁移能力的[就绪检查](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L1349-L1359)改查实际执行依赖和配置，保留 `library.readiness` 的公共字段。

### 新增领域无需特殊注册或判断

用已有能力组合新工作流，只需增加 `references/<domain>/index.md` 和它引用的页面。首页标题与首段摘要写明适用意图和交付物。构建时按路径顺序扫描 `references/*/index.md`。用各领域标题更新 `y8` 的 `description`，让 agent 在选择 Skill 时就能发现新领域。入口正文按摘要生成导航链接，整棵目录递归打包。无需修改根模板、打包代码或 CLI。

如果任务缺少执行能力，只需在[原有 DSH 方法或工具](#definition)上定义一次产品操作，Host 据此提供命令。新增领域或操作都无需增加名称判断、关键词分支、白名单条目或独立 Skill 注册。读到经验页不会获得调用权限。

只交付一个 `y8` 目录。Desktop 将其父目录加入 [DSH 文件系统提供方](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/skill/skill-filesystem/README.md#roots-and-priority)的搜索路径，[`y8 setup`](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/y8#L13-L35) 链接同一目录。两个路径同时可见时沿用 DSH 的作用域与优先级规则。保留项目和用户自行安装的 Skill、覆盖配置及外部处理依赖。

将[逐文件打包](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/electron-builder.mjs#L94-L102)、[按名称检查插件刷新](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/creator.mjs#L14-L38)和[单篇冒烟检查](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/smoke.mjs#L76-L84)改成统一比对生成目录、插件刷新后的构建产物与安装文件。拆分页面时同步更新所有引用。

-----

<a id="skill"></a>
## Skill 如何组合 y8 CLI 能力完成创作任务

**从交付物出发。** 创作者说「把这期录屏做成 B 站和小红书的待发布稿，保留我校过的字幕，做好给我检查」。Skill 要教会数字员工认准哪一版成片、如何复用校对成果、两个平台分别用哪张封面，以及拿什么证明两份稿件都能审。CLI 描述单项操作，Skill 沉淀把这些操作组合起来的判断方法。

### 从一期录屏到两份可审核的稿件

下表给[创作插件的现有方法](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L377-L389)拟定了操作 ID。0.5.7 已开放 `library.get` 和 `library.readiness`，后者只查询就绪状态。表中的视频、字幕、封面和多平台操作为拟议能力。执行时用 `y8 capabilities --json` 发现实际操作，按需查询参数。缺少能力时保留已核实的成果，指出具体受阻步骤。

| 关键判断 | 组合使用的操作 | 进入下一步的依据 |
| --- | --- | --- |
| 哪一版是成片？ | `library.get` → `video.inspect` | 用稿件 ID 定位已确认的导出文件。只有工程时先等导出完成。记下成片版本、时长和已有字幕。 |
| 校过的字幕还能用吗？ | `subtitle.preview`，缺失时先 `subtitle.generate` | 抽查片头、剪切点前后与片尾。同步就沿用。剪辑有变时保留校对文字，重新对时。只补缺失字幕。需要烧录时，调用 `subtitle.burn`，从无字幕母版另存一份。 |
| 还缺哪些封面？ | 按需 `cover.generate` → `cover.preview` | 结合定稿标题、成片和校对字幕选图。依照[平台封面配置](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/video-publisher/references/cover-workflow.md#L31-L50)，分别预览 B 站 4:3 和小红书 3:4 的裁切，检查标题是否可读、主体是否完整。 |
| 两个平台都能检查了吗？ | `publish.prepare` → `publish.inspect` | 核对视频、标题、标签、封面和原创声明依据。只向用户指定且已启用的平台送稿。逐个平台交付可定位的审核入口和核验结果，停在最终发布前。 |

如果 B 站已 `READY`，小红书登录失效，保留 B 站原稿。登录恢复后先查原任务，沿用任务 ID 和原内容包，只恢复小红书。若用户只想换掉 B 站已就绪、未发布草稿的封面，就在原稿上换图并回读，不重传视频，也不改小红书草稿。参见[发布工具的恢复规则](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/video-publisher/references/intake-workflow.md#L5-L18)。

### 把已完成的工作复用于另一种交付物

创作者追加「再整理成一篇公众号文章」时，复用已校对的字幕梳理文章结构，按时间码从同一版成片定位配图。沿用[视频转图文的经验](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/oil-video-article/SKILL.md#L8-L22)准备正文和图片。只要求视频稿时跳过这条路径。

接下来可以组合 0.5.7 已有的 y8 操作。任务页要解释上一步的结果怎样决定下一步。

1. 用 `wechat.published.search` 查找候选文章。核对作者、标题和正文后，才把对应链接交给 `wechat.article.prepare`。无法核实的外链默认转为文末脚注。先审预览，再上传素材。
2. 用 `wechat.assets.upload` 返回的新版本 ID 继续。通过 `wechat.draft.list` 查重。已授权走接口更新时，用 `wechat.draft.get` 核对目标 `mediaId` 和 `revision`，再执行 `wechat.draft.update`。确认是新稿才用 `wechat.draft.create`。
3. 写入返回 `saved: true`、`verified: false` 时，对原版本和同一远端草稿执行 `wechat.draft.verify`，不重复建稿。分别报告链接与脚注差异、手机预览状态和草稿位置。送审到此停止，不发表、不群发。

### 按交付目标和当前进度路由 references

入口根据用户要的成果和已有产物选择工作流。工作流引用可独立复用的任务页。每个任务页写清输入、选择依据、y8 操作 ID、输出、验收和失败恢复。参数按需查 `y8 describe`。同一份任务经验既能单独使用，也能被多个工作流引用。

| 层次 | 拟议路径 | 负责的判断 |
| --- | --- | --- |
| 入口与领域 | `SKILL.md` → `references/creation/index.md` | 区分完整送审、只校字幕、只换封面和恢复原任务。 |
| 工作流 | `references/creation/workflows/video-to-drafts.md` | 从缺失的成果继续，传递已确认的成片版本、字幕、分平台封面和任务 ID。 |
| 可复用任务 | `references/subtitles/tasks/review.md` | 视频送审与图文转写共用对时和文字校对方法。 |
| 专项检查与恢复 | `references/publishing/checks/covers.md` 或 `references/publishing/recovery/resume.md` | 核对封面时查平台裁切规则。原任务中断时才查恢复方法。 |

<a id="feedback"></a>
## 让两端的经验改进同一个产品

例如，创作者在 Desktop 发现删掉一段视频后，后面的字幕开始错位。把「在剪切点前后抽查音画同步」写进字幕校对页，视频发布和视频转图文都引用这份经验。由领域插件记录字幕来自哪一版成片，两端都能识别旧字幕。个人偏好的字幕颜色留给 Bot。

Bot 遇到故障，第一步是保留脱敏的最小复现。记录版本、操作、退出码、错误码、预期与实际影响，先在 [YourBuddy Issues](https://github.com/istarwyh/yourbuddy/issues) 查重。获授权后向已有问题补充证据或新建 issue，否则保留本地草案。去掉账号、正文、凭据和私有链接，区分平台限制与产品缺陷。在隔离环境中用同一份样例对照修复前后的结果，从两端复验，并更新对应任务页或恢复说明。

-----

<a id="acceptance"></a>
## 验收标准

用同一份构建产物一起验收 Desktop、CLI 和安装后的 Skill。自动化写入使用合成稿件与测试发布器。

| 检查项 | 通过条件 |
| --- | --- |
| 唯一产品入口 | 在干净配置中，安装用户链接前后 Desktop 均只为这些领域显示一个入口 `y8`，四个旧入口不再出现。安装的 y8 目录只有一份 `SKILL.md`。刷新插件后结果不变，执行依赖可用。另用自装 Skill 验证用户文件保持原样。 |
| 只新增经验 | 加一个此前不存在的领域目录，用已有操作组成工作流。重新构建后在 Skill 描述中找到新领域，从生成的导航到达任务页，按流程核对交付物。CLI 操作集合和所有公共源码保持不变。 |
| 新增执行能力 | 挂载一个使用全新命名空间的测试插件，包含直接操作与会话工具。两端操作同一对象，输入变化后帮助同步变化。公共 Host、CLI、Skill 模板、路由和打包代码都无需改动。 |
| 完整性 | 在完整测试授权下，将 Desktop 的业务操作引用、源定义和运行中 Host 的可用操作三方对照。删去一项声明、重复一个 ID 或丢失工具元数据，检查都必须失败。 |
| 兼容性 | 在启用完整能力且有指南会话的测试环境中，覆盖 0.5.7 的 17 项操作。保留操作 ID、参数、标准输入、公共字段、错误码与退出状态。移除旧分派分支。 |
| 发现后撤权 | 取得帮助后切到只读或关闭、卸载插件、隐藏工具或拒绝审批。旧调用不得修改数据，内部方法与私有结果字段不可见。 |
| 片库往返 | Desktop 把新建空白稿件标为待录制，y8 读到 `record`。y8 取消后 Desktop 显示 `idle`。并发修改正文时保留未保存的编辑内容。 |
| 公众号往返 | 用一个已核实内链和两次出现的同一外链排版。Desktop 打开同一版本，只见一条脚注。保存修改后由 y8 核对新版本。分别模拟版本过期与回读失败，两种情况都不得重复建稿或发表。 |
| 完整创作工作流 | 输入已确认的成片与校对字幕，不应重新转写。核对两种封面和两份草稿回执。模拟一个平台登录失效，恢复时只继续该平台，不重复上传，不正式发布。 |
| 复用专项经验 | 先只要求核对字幕时间，再追加同一期公众号文章。两项任务沿用同一份校对文字。核对时不生成封面或草稿，写图文时不改视频稿。 |
| 安装后的 Skill | 从 `SKILL.md` 的生成链接进入任务，能继续到专项核对页和共用恢复页。子目录出现 `SKILL.md`、任务页不可达、断链或打包漏文件时构建失败。只核对的请求没有写入。 |

<a id="dev-note"></a>
## 开发备注

方案以 [YourBuddy 0.5.7 随包的 DSH 版本](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/assembly.json)为依据，继续由 Desktop 运行 Host。拟议命令与经验页路径用于描述验收场景，已交付的操作以当前运行的 Host 为准。
