---
description: "让外部 agent 通过 YourBuddy CLI 和 Skill 调用桌面应用已有的 DSH 服务和工具。"
---

# YourBuddy CLI 与 Skill 技术方案

[English](cli-skill.md) | 中文

## 摘要

**每项产品能力从设计之初就同时面向用户和外部 agent（智能体）。** 例如，用户让 Codex 起稿，在 YourBuddy 桌面应用中修改，再把同一稿件 ID 交给另一个 agent 续写。两个入口共用 DeepSeek Harness（DSH）的业务实现、工作区和已保存状态。Host 按调用方的授权范围执行操作。

内置的 [y8 命令和 Skill](../../../apps/desktop-yourbuddy/README.zh.md#cli) 通过[创作工作流](../202701/README.zh.md)串联片库、视频、字幕、封面、多平台草稿和公众号。保持桌面应用运行。同一 Mac 账户下的全部本地进程默认可以编辑稿件、运行任务和上传草稿。已选择「只读」或「关闭」时沿用该设置。

## 目录

- [复用 DSH 注册机制](#dsh)
- [从两个入口保存同一份脚本](#script)
- [排版与核对微信公众号草稿](#wechat)
- [让 agent 自己发现操作](#skill)
- [验收标准](#acceptance)
- [开发备注](#dev-note)

<a id="dsh"></a>
## 复用 DSH 注册机制

App 和 CLI 都是 [DSH 能力的消费者](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/docs/architecture.md#capability-seams)。业务插件在 DSH 中注册一次，CLI 从当前生效的注册项生成命令。YourBuddy 不另建注册表来维护执行函数或参数定义。

| 能力来源 | 发现与说明 | 执行方式 |
|---|---|---|
| [Typert 服务](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/registry/README.md#querying-schemas-and-reflection) | Host 通过 `ctx.typert.local.list()` 和 `get(endpoint)` 查询接口。对生成的直接调用方法，已挂载接口的客户端可查 `ctx.typert.remotes`，并在有定义时读取 `method.input().jsonSchema`。 | 使用已挂载的 Remote 或 [DSH Gateway](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/api/gateway/src/index.ts#L770-L804)，保留真实调用方身份。 |
| [Agent 工具](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/index.ts#L363-L389) | 按所选 agent 的作用域查询 `ctx.tools.getAll(agent)` 或 `get(name, agent)`，从工具定义生成帮助。 | 保留发起操作的 agent，通过 `ctx.tools.execute` 执行，沿用审批、取消和执行记录机制。参见 [DSH Computer Use](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/computer-use/cua-mcp/src/server.ts#L216-L229)。 |

插件明确哪些操作对外开放，只补充命令别名、标准输入对应的字段、返回字段等缺失信息。若工具在服务方法上增加了审批，同一操作只通过该工具开放。内部方法和纯界面交互留在应用内。

[启动脚本](../../../apps/desktop-yourbuddy/product/cli/y8) 通过随包 `dsh --profile yourbuddy` 启动一次性客户端。客户端在临时 `DSH_HOME` 中加载配置档，通过桌面数据目录下的 `cli/host.sock` 连接当前 Host，沿用桌面更新期间的请求限制。桌面应用未启动时返回 `HOST_NOT_RUNNING`。只有桌面 Host 打开片库数据。

[Host](../../../apps/desktop-yourbuddy/product/cli/host.mjs) 为 CLI 创建独立的 `yourbuddy-cli` 身份。发现、查询和执行均检查当前注册和授权。关闭时返回 `ACCESS_DENIED`。只读可用 `library.settings` 和 `video.inspect` 等查询，编辑权限还允许 `library.set-stage` 和 `publish.prepare` 等写入。已取得的说明不授予调用权限。

只读和编辑模式都可以查询 [`library.readiness`](../../../apps/desktop-yourbuddy/product/cli/tools.mjs)。只有运行中的顶层会话能访问 `oil_creator_guide` 时才显示该命令。调用方须用 `--session` 指定会话 ID。Host 在该会话的维护任务中执行工具，只返回各工作流的状态。会话忙时返回 `SESSION_BUSY`。

<a id="script"></a>
## 从两个入口保存同一份脚本

片库编辑器通过 [`oilCreator/setScript`](../../../apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L355-L390) 保存脚本。[服务方法](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4051-L4057)接收稿件 ID 和完整正文。工具 [`oil_update_content`](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4793-L4799) 修改的是元数据，单独枚举工具会漏掉保存正文的操作。

以 `y8 library set-script --id "$id" --stdin --json` 为例，`--id` 对应 `request.id`，标准输入对应 `request.text`。两个必填字段直接从现有请求定义中读取。片库使用手写的接口描述，适配时不能假设每个方法都有生成器提供的 `input()` 和 `invoke()`。

[片库编辑器](../../../apps/desktop-yourbuddy/product/creator-dsh-0.3.patch) 在有未保存的正文时保持一条 `holdScriptEdit` 流。同一稿件的 CLI 写入返回 `CONFLICT`。编辑器保存或断开后释放占用。CLI 写入成功后返回稿件 ID，桌面端根据片库修订号刷新。写入不调用模型。如果 CLI 抢先保存，编辑器无法保存旧稿时会保留未保存的文字并切换为只读。请先复制这些文字，再关闭并重新打开稿件，继续编辑最新版本。

<a id="wechat"></a>
## 排版与核对微信公众号草稿

[公众号服务](../../../apps/desktop-yourbuddy/product/cli/wechat/service.js)在桌面 Host 上向 Typert 注册请求参数和 CLI 操作类型。有 CLI 访问权限的 agent 可以按[通用工作流](../../../apps/desktop-yourbuddy/product/cli/references/wechat/index.md)操作，无需指定会话 ID。只读权限允许查看本地版本、检索已发表文章、读取草稿和核对内容。生成本地版本、保存备份、上传素材和写入草稿都需要编辑权限。

`wechat.article.prepare` 将正文和手机宽度的预览保存到 Host 的 `DSH_HOME/wechat` 目录，无需微信凭据。涉及公众号的操作复用 Host 的 `wechat-publisher` 配置和缓存。上传图片后请使用返回的版本 `id`。通过接口新建草稿前，Host 会按标题和原文地址查重。更新前先核对目标草稿的 `mediaId` 和 `revision`，备份原稿后再替换单篇图文。多图文和原生视频请在微信编辑器中处理。CLI 不支持发表或群发。

先查发表记录，用 `--links` 将原网址或短语映射到核实过的微信文章。CLI 不会自动搜索或猜测对应文章。默认 `--externalLinks endnotes` 保留已有的微信文章链接，将其余 HTTP(S) 链接按首次出现顺序标号，重复地址共用文末的一条参考资料。「阅读原文」仍指向源页面。用 `--externalLinks inline` 可保留外部超链接。旧稿保留原排版。用 `stats.citations`、`stats.endnotes` 和回读的 `endnotesEqual` 核对引用次数、网址数和编号与出处是否一致。

写入后，Host 会重新读取微信草稿。即使命令返回 `ok: true`，也要分别核对保存状态 `data.saved` 和回读结果 `data.verified`。回读失败时先执行 `wechat.draft.verify`，避免重复写入。若从编辑器导出 HTML，可用 `wechat.article.verify` 离线比对正文，查看 `data.ok`。两种比对都会报告缺失的链接、文字和结构变化，以及图片顺序和 CDN 地址的检查结果。手机预览仍需人工核实。

Host 使用 `HarnessError` 表示正文错误、草稿冲突和公众号接口失败。CLI 返回稳定的错误码和可行的处理建议。微信接口返回错误时，`error.wechatCode` 提供数字错误码。遇到 48001 时到公众号后台查询发表记录。[Skill](../../../apps/desktop-yourbuddy/product/cli/SKILL.md) 要求智能体先收集脱敏复现信息，获授权后向 [YourBuddy 提交问题](https://github.com/istarwyh/yourbuddy/issues)。

<a id="skill"></a>
## 让 agent 自己发现操作

[通用 Skill](../../../apps/desktop-yourbuddy/product/cli/SKILL.md) 允许 agent 直接执行已知命令，无需额外授权。

1. 需要发现操作时，调用 `y8 capabilities --json`，从 `data.commands` 选择当前可用的操作。
2. 需要参数说明时，调用 `y8 describe <操作ID> --json`，获取用法、输入、默认值和影响。
3. 执行命令并报告结果和稿件 ID。连接中断时先检查结果，避免重复写入。

业务命令向标准输出写一条 JSON。成功时读取 `ok` 和 `data`，失败时读取 `error.code` 和 `error.message`。退出码 `0` 表示成功，`2` 表示用法错误，`1` 表示其他失败。编码后的请求上限为 1 MiB。

<a id="acceptance"></a>
## 验收标准

- 启用和停用插件时，公开操作在能力列表、帮助和实际调用中同步生效或失效，无需修改通用 CLI 或 Skill。
- 外部 agent 建稿，用户在 App 修改，另一个获授权的 agent 按 ID 读到最新内容。两个入口使用同一 Host。
- 在发现操作后、执行前拒绝审批或撤回权限。即使调用方知道命令名，写入也不能执行。

<a id="dev-note"></a>
## 开发备注

用[打包测试](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs)在临时 Mac 主目录中验证授权、片库双向编辑、冲突处理和会话工具。
