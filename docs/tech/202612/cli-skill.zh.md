---
description: "让外部 agent 通过 YourBuddy CLI 和 Skill 调用桌面应用已有的 DSH 服务和工具。"
---

# YourBuddy CLI 与 Skill 技术方案

[English](cli-skill.md) | 中文

## 摘要

**每项产品能力从设计之初就同时面向用户和外部 agent（智能体）。** 例如，用户让 Codex 起稿，在 YourBuddy 桌面应用中修改，再把同一稿件 ID 交给另一个 agent 续写。两个入口共用 DeepSeek Harness（DSH）的业务实现、工作区和已保存状态。Host 按调用方的授权范围执行操作。

随包的 [`y8` 命令和通用 Skill](../../../apps/desktop-yourbuddy/README.zh.md#cli) 支持片库稿件读写和创作能力状态查询。桌面应用必须保持运行。同一 Mac 账户下的所有本地进程默认可以读取和编辑稿件。用户明确设置的「只读」或「关闭」优先。

## 目录

- [复用 DSH 注册机制](#dsh)
- [从两个入口保存同一份脚本](#script)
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

[Host](../../../apps/desktop-yourbuddy/product/cli/host.mjs) 为 CLI 创建独立的 `yourbuddy-cli` 身份。每次发现、查询和执行都按当前授权与插件注册项筛选操作。关闭访问时返回 `ACCESS_DENIED`。只读允许 `library.list`、`library.get` 和 `library.revision`。编辑权限另外允许 `library.create` 和 `library.set-script`。即使调用方知道操作名，也无法执行当前未开放的操作。

只读和编辑模式都可以查询 [`library.readiness`](../../../apps/desktop-yourbuddy/product/cli/tools.mjs)。只有运行中的顶层会话能访问 `oil_creator_guide` 时才显示该命令。调用方须用 `--session` 指定会话 ID。Host 在该会话的维护任务中执行工具，只返回各工作流的状态。会话忙时返回 `SESSION_BUSY`。

<a id="script"></a>
## 从两个入口保存同一份脚本

片库编辑器通过 [`oilCreator/setScript`](../../../apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L355-L390) 保存脚本。[服务方法](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4051-L4057)接收稿件 ID 和完整正文。工具 [`oil_update_content`](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4793-L4799) 修改的是元数据，单独枚举工具会漏掉保存正文的操作。

以 `y8 library set-script --id "$id" --stdin --json` 为例，`--id` 对应 `request.id`，标准输入对应 `request.text`。两个必填字段直接从现有请求定义中读取。片库使用手写的接口描述，适配时不能假设每个方法都有生成器提供的 `input()` 和 `invoke()`。

[片库编辑器](../../../apps/desktop-yourbuddy/product/creator-dsh-0.3.patch) 在有未保存的正文时保持一条 `holdScriptEdit` 流。同一稿件的 CLI 写入返回 `CONFLICT`。编辑器保存或断开后释放占用。CLI 写入成功后返回稿件 ID，桌面端根据片库修订号刷新。写入不调用模型。如果 CLI 抢先保存，编辑器无法保存旧稿时会保留未保存的文字并切换为只读。请先复制这些文字，再关闭并重新打开稿件，继续编辑最新版本。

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
