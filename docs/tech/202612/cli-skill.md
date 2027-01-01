---
description: "Design the YourBuddy CLI and Skill for external agents using the same DSH services and tools as the desktop app."
---

# YourBuddy CLI and Skill design

English | [中文](cli-skill.zh.md)

## Summary

**Design each product capability for people and external agents from the outset.** A user can ask Codex to draft a script, edit it in YourBuddy and let another agent continue from the same draft ID. Both entry points use the same DeepSeek Harness (DSH) implementation, workspace and saved state. Each caller keeps its own permissions.

The bundled [`y8` command and shared Skill](../../../apps/desktop-yourbuddy/README.md#cli) expose Library drafts, Creator workflow readiness and WeChat Official Account drafts. Keep Desktop open. All processes under the same Mac account can read and edit drafts by default. An explicit Read only or Off setting takes precedence.

## Table of Contents

- [Reuse DSH registrations](#dsh)
- [Save a script from either entry point](#script)
- [Prepare and verify a WeChat draft](#wechat)
- [Teach an agent to discover operations](#skill)
- [Acceptance criteria](#acceptance)
- [Dev Note](#dev-note)

<a id="dsh"></a>
## Reuse DSH registrations

The App and CLI are [consumers of DSH capabilities](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/docs/architecture.md#capability-seams). Each plugin owns its implementation and registers it once in DSH. The CLI derives its commands from the active registrations. YourBuddy maintains no parallel registry of handlers or schemas.

| Existing capability | Discovery and description | Execution |
|---|---|---|
| [Typert service](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/registry/README.md#querying-schemas-and-reflection) | The Host reads `ctx.typert.local.list()` and `get(endpoint)`. For generated direct methods, a mounted client can use `ctx.typert.remotes` and `method.input().jsonSchema` when available. | Use the mounted Remote or [DSH Gateway](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/api/gateway/src/index.ts#L770-L804) with the actual caller’s identity. |
| [Agent tool](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/index.ts#L363-L389) | Read `ctx.tools.getAll(agent)` or `get(name, agent)` for the selected agent. Derive help from the tool definition. | Use `ctx.tools.execute` with the initiating agent so approvals, cancellation and execution records apply. See [DSH Computer Use](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/computer-use/cua-mcp/src/server.ts#L216-L229). |

The plugin identifies public operations and supplies only missing presentation details, such as an alias, a standard input field or the result fields to return. If a tool wraps a service and adds approval, expose that action once through the tool. Keep internal methods and UI gestures private.

The [launcher](../../../apps/desktop-yourbuddy/product/cli/y8) runs a one-shot client through the bundled `dsh --profile yourbuddy`. The client loads its profile under a temporary `DSH_HOME` and connects to `cli/host.sock` in the Desktop data directory. The Host applies its update restrictions to these requests. The CLI reports `HOST_NOT_RUNNING` when Desktop is closed. Only the Desktop Host opens the Library data.

The [Host](../../../apps/desktop-yourbuddy/product/cli/host.mjs) creates a separate `yourbuddy-cli` principal. Discovery, help and execution each check current access and active plugin registrations. Disabled access returns `ACCESS_DENIED`. For the Library, read access allows `library.list`, `library.get` and `library.revision`. Edit access adds `library.create` and `library.set-script`. Knowing an unavailable operation's name gives no access to it.

Both modes offer [`library.readiness`](../../../apps/desktop-yourbuddy/product/cli/tools.mjs) when a live top-level session can access `oil_creator_guide`. The caller supplies the session ID with `--session`. The Host executes the tool as a maintenance task on that session and returns only workflow states. A busy session returns `SESSION_BUSY`.

<a id="script"></a>
## Save a script from either entry point

The Library editor saves through [`oilCreator/setScript`](../../../apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L355-L390). The [service](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4051-L4057) accepts a draft ID and the complete text. The tool [`oil_update_content`](../../../apps/desktop-tauri/product/oil-creator/lib/index.js#L4793-L4799) edits metadata. Enumerating tools alone misses the script operation.

For `y8 library set-script --id "$id" --stdin --json`, map `--id` to `request.id` and standard input to `request.text`. Read both required fields from the existing request codec. The Library uses hand-written descriptors, so the adapter cannot assume every method has the generated `input()` and `invoke()` helpers.

The [Library editor](../../../apps/desktop-yourbuddy/product/creator-dsh-0.3.patch) holds a `holdScriptEdit` stream while a script has unsaved edits. CLI writes to that draft return `CONFLICT`. Saving or disconnecting releases the editor's hold. A successful CLI write returns the draft ID and advances the catalog revision so Desktop refreshes the script. Saving requires no model call. If the CLI saves first and the editor cannot save a stale draft, the editor keeps the unsaved text read-only. Copy it before closing the draft. Reopen the draft to edit the latest version.

<a id="wechat"></a>
## Prepare and verify a WeChat draft

The [WeChat service](../../../apps/desktop-yourbuddy/product/cli/wechat/service.js) registers its request schemas and CLI effects with Typert on the Desktop Host. Any agent with CLI access can follow the [shared workflow](../../../apps/desktop-yourbuddy/product/cli/references/wechat.md) without a session ID. Read only access permits inspecting local editions, searching published articles, reading drafts and comparing content. Preparing an edition, saving a backup, uploading assets and writing drafts require Edit access.

`wechat.article.prepare` saves the body and a phone-width preview under the Host's `DSH_HOME/wechat` without WeChat credentials. Account operations reuse the Host's `wechat-publisher` configuration and cache. After uploading images, use the returned edition `id`. The Host checks for drafts with the same title or source URL before creation. An update checks the target `mediaId` and `revision` and backs up the single article before replacement. Handle multi-article drafts and native video in the WeChat editor. The CLI cannot publish or send broadcasts.

Check the publication history first. Use `--links` to map source URLs or phrases to verified WeChat articles. The CLI does not look up matches. The default `--externalLinks endnotes` keeps existing WeChat articles inline and numbers other HTTP(S) links in order of appearance. Repeated destinations share a reference. Read original still points to the source page. Choose `--externalLinks inline` to retain external hyperlinks. Existing editions keep their formatting. Check `stats.citations`, `stats.endnotes` and the read-back field `endnotesEqual` for the citation count, distinct destinations and whether the numbers and sources match.

After a write, the Host reads the draft back. Check `data.saved` and `data.verified` separately, even when the command returns `ok: true`. If the read fails, run `wechat.draft.verify` before attempting another write. For HTML exported from the editor, `wechat.article.verify` compares the body offline and returns `data.ok`. Both comparisons report missing links, changes to text and structure, and image order and CDN checks. A phone preview still requires human review.

The Host uses `HarnessError` for content errors, draft conflicts and publisher failures. The CLI exposes the stable error code and a safe next action. A WeChat API error includes a numeric `error.wechatCode`. For 48001, use the account dashboard to look up prior articles. The [Skill](../../../apps/desktop-yourbuddy/product/cli/SKILL.md) directs agents to collect a redacted reproduction first and report it to the [issue tracker](https://github.com/istarwyh/yourbuddy/issues) when authorized.

<a id="skill"></a>
## Teach an agent to discover operations

The [shared Skill](../../../apps/desktop-yourbuddy/product/cli/SKILL.md) lets agents run known commands directly without an extra authorization prompt.

1. To discover available operations, call `y8 capabilities --json` and read `data.commands`.
2. For usage, inputs, defaults and effects, call `y8 describe <operation> --json`.
3. Run the command and report the result and draft ID. After a lost connection, check the outcome before retrying a write.

Each operation writes one JSON reply to stdout. Read `ok` and `data` on success or `error.code` and `error.message` on failure. Exit status `0` means success, `2` means incorrect usage and `1` means another failure. Encoded requests are limited to 1 MiB.

<a id="acceptance"></a>
## Acceptance criteria

- Enable and disable a plugin. Its public operation appears and disappears from discovery, help and execution without changes to the generic CLI or Skill.
- Have an external agent create a draft, edit it in the App, then read the change from another authorized agent by ID. Both entry points use the same Host.
- Deny an approval or remove access between discovery and invocation. The write must not execute, even if the caller knows the command name.

<a id="dev-note"></a>
## Dev Note

The [packaged smoke test](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs) exercises permissions, two-way editing, conflict handling and the session tool with a disposable Mac home.
