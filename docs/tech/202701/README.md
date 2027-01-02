---
description: "Design YourBuddy for shared work across Desktop and the y8 CLI. Consolidate Creator skills into one y8 Meta-Skill with domain references that combine CLI capabilities."
---

# YourBuddy Super Harness design for people and agents

English | [中文](README.zh.md)

## Summary

**People use YourBuddy Desktop. Agents use the y8 CLI. Both work on the same product.** Each domain plugin defines its operations once. YourBuddy exposes one Meta-Skill, `y8`. Its domain references teach agents to combine CLI operations into complete workflows, such as preparing a recording for review on multiple platforms.

This proposal defines one change with [joint acceptance criteria](#acceptance). The [CLI and Skill design](../202612/cli-skill.md#dsh) describes the shared runtime. The examples below specify the target behavior unless they explicitly mention version 0.5.7.

## Table of Contents

- [How people and bots share work](#handoff)
- [Define a product operation once](#definition)
- [Resolve and execute operations in the Host](#host)
- [Consolidate Creator skills into one y8 Meta-Skill](#meta-skill)
- [Combine y8 CLI operations into creative workflows](#skill)
- [Turn feedback into shared improvements](#feedback)
- [Acceptance criteria](#acceptance)
- [Dev Note](#dev-note)

-----

<a id="handoff"></a>
## How people and bots share work

A handoff succeeds when the next person or bot can locate the same object, see what changed and determine what remains to check. Desktop can show an editor, a preview or a review action. The CLI returns stable identifiers, results and any unresolved checks. Neither caller needs access to the other caller’s conversation.

| Task | Where the work starts | What the next caller can verify |
| --- | --- | --- |
| Prepare a recording | A person marks a Library draft ready to record. | A bot reads the workflow by draft ID and clears the flag. Desktop refreshes the same item. |
| Prepare a video for two platforms | A creator confirms the final cut in Desktop. | The bot checks subtitles, selects covers and leaves a reviewable draft on each requested platform. |
| Review a WeChat article | The XiaoHui editor bot prepares a local edition from a blog post. | A person opens that edition in Desktop, checks its links and saves a revision. The editor bot verifies the saved revision. |

In 0.5.7, [the Library UI](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/client.js#L7759-L7767) can set the recording flag. The [CLI mapping](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/library.mjs#L7-L49) omits that operation. In the other direction, the [Library publishing path](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L3198-L3216) invokes `publish-file` separately from the [y8 WeChat service](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/wechat/service.js#L59-L130). Sharing the publisher alone cannot guarantee the same endnotes or verification.

-----

<a id="definition"></a>
## Define a product operation once

Follow the [DeepSeek Harness (DSH) service model](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/docs/architecture.md#capability-seams). The service definition owns the interface. The domain plugin provides the implementation and owns state changes. Desktop and the CLI consume it. The plugin registers through the existing Cordis lifecycle. Adding a domain requires no new CLI registration, command table or change to the agent loop.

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

**Declare the business action at its source.** Each public operation has a stable product ID and an effect (`read`, `write` or `replace`) on its existing method or tool definition. Every product operation serves both clients by default. A UI gesture such as opening a panel, a transport stream and a private helper remain implementation details. Desktop binds business actions to typed references generated from these definitions. A reference must resolve to exactly one public definition at build time.

| Define once | Derive for both clients |
| --- | --- |
| Product ID and effect | Desktop binds an action to this definition. The CLI splits the ID at dots to form a command. The Host uses the effect for authorization. |
| Documentation, input and result types | Reuse the description, required fields, defaults and codecs. Generate help and flags from the input. Expose only the public result fields. |
| Optional presentation hints | Mark the field that accepts standard input or select a public subset of a larger result. Keep business rules and execution in the service. |

For example, the [handwritten definition of `setContentStage`](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L373-L380) already accepts `id` and `readyToRecord`. Add `product: { id: 'library.set-stage', effect: 'write' }` to that descriptor. The CLI derives `y8 library set-stage` and its two arguments. Include `workflow` in the shared public draft result. The domain still computes the workflow from the flag, recording files and publishing state. Neither client infers it from the flag alone.

<a id="host"></a>
## Resolve and execute operations in the Host

Keep one Desktop Host as the owner of the workspace. The CLI runs through its DSH profile and queries that Host over the local socket. Reuse the [Typert registry](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/registry/README.md#querying-schemas-and-reflection) and [scoped tools](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/index.ts#L363-L389). A common resolver selects the appropriate DSH mechanism by definition type. It never branches on a domain, namespace, method, tool name or product ID.

| Definition | How product information reaches the Host | How the Host calls it |
| --- | --- | --- |
| Generated Typert method | Read the proposed `@product` annotation from [`InvocationModel.tags`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/generator/src/model.ts#L129-L142) during the product build. Attach the information to the corresponding Host descriptor in `TYPERT.invocations` before the normal loader registers it. | Read `ctx.typert.local.list()`. For direct methods use [`input({ strict: true })`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/typert/generator/README.md#ordinary-remote-metadata) and the declared wire arguments. Invoke through the Gateway. |
| Handwritten Typert method | Include the same information on the existing invocation descriptor. | Use the declared parameter names and codecs. Flatten a single request object for flags and restore its envelope for the Gateway. |
| DSH tool | Attach the information to the definition returned by [`defineTool`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/core/tools/src/schema.ts#L585-L607) before normal registration. | Use `ctx.tools.getAll(agent)` and `projectToolSchema`. Resolve the selected session again and call `ctx.tools.execute` with the initiating agent, approval, cancellation and logging context. |

Product metadata belongs to YourBuddy. The upstream generator does not promise to copy custom tags to runtime descriptors. A remote client and the Host have distinct objects. Verify the actual mounted definition. Leave the upstream generator, registry and Gateway unchanged.

**Resolve at each request.** `y8 capabilities --json`, `y8 describe wechat.article.prepare --json` and invocation use the same selection rules. List active public definitions allowed by the current grant. Derive CLI help and Gateway permissions from that selection. Recheck the operation, arguments, resource and caller at execution. Disposing a plugin or changing access invalidates prior grants. Saved help can never authorize a call.

- Keep the independent `yourbuddy-cli` identity and the [Gateway resource decision](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/api/gateway/src/index.ts#L774-L805). Off denies access. Read permits only reads. Write also permits writes and replacements subject to domain checks. The CLI never reuses Desktop owner credentials.
- List a session operation once if any eligible top-level session offers it. Require `--session` and recheck visibility in that session for execution. A busy session, revoked tool or declined approval ends the attempt. When a tool adds approval, that tool is the only public execution path for the operation.
- Reject ambiguous IDs, missing effects and inputs that cannot be described strictly. Identify the offending definition. For context-bound or streaming internals, the domain exposes a bounded action such as starting a job and reading its progress by ID. Keep the stream private.

### Retire the special cases together

Replace all domain-specific branches in the shared code. Generate the CLI and UI bindings from the same definitions, then remove the old mappings in the same change. Preserve existing public names at their definitions.

| Current coupling in 0.5.7 | Single owner in the design |
| --- | --- |
| [Library views and edit checks](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/library.mjs#L7-L80) | The domain definition owns public fields and input defaults. The service enforces draft edit ownership and conflicts for every writer. Retain pending text, return `CONFLICT` to a competing writer and refresh after a successful save. |
| [A named guide tool](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/tools.mjs#L5-L23) | Define `library.readiness` on the tool itself. Select only workflow states for public output. The common session path handles every eligible tool. |
| [Workbench registration](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/workbench.host.js#L22-L31) and [domain errors in the CLI Host](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/host.mjs#L39-L57) | Mount WeChat as a normal domain plugin. Both clients reuse its edition, backup, write and verification logic and the `wechat-publisher` adapter. Domains return public errors and recovery details. The transport handles common error fields only. |

-----

<a id="meta-skill"></a>
## Consolidate Creator skills into one y8 Meta-Skill

**meta-skill → domain-skill-references → CLI capabilities**

An agent selects `y8` once, follows the references that match the desired result and calls the operations that the Host offers. The agent reads the Markdown and makes the decisions. The CLI executes the selected operations.

| Layer | Authoritative content | Extension rule |
| --- | --- | --- |
| Meta-Skill | The sole `y8/SKILL.md` contains the generated domain links and common instructions for discovery, authorization, verification and reporting issues. | Keep the entry independent of domain names. Generate the routing summary from domain pages. |
| Domain skill references | Ordinary Markdown under `references/` describes how to combine operations, compare results and recover. Pages link to shared tasks by relative path. | Add or revise a page. No nested `SKILL.md`, invocation name, registration or executable dispatch table. |
| CLI capabilities | Domain services and tools own execution, including validation, persistent effects and public results. | Reuse stable operation IDs. Discover current arguments and availability from the [live Host](#host). |

### Where the existing skills go

In 0.5.7, [Creator registers four skills](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L140-L149), while [the installed y8 entry](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/SKILL.md#L20-L24) links to a single WeChat page. Move the reusable instructions and the execution dependencies together. The following table assigns ownership for the migration only.

| Existing Skill | Experience under `references/` | Execution through y8 |
| --- | --- | --- |
| `creator-workbench` | `creation/index.md` selects the next missing deliverable. `library/` covers setup, script rules and resumable work. | Reuse Library reads, edits and readiness. Expose configuration previews, stage changes and task progress through the owning service. |
| `video-publisher` | `publishing/` owns platform selection, title and cover checks, receipts and recovery. Link to subtitle and cover tasks. | Keep the publisher behind the service. Prepare and inspect drafts, replace a cover or resume a job without repeating successful uploads. |
| `oil-video-article` | `creation/workflows/video-to-article.md` links subtitle review, frame selection and WeChat preparation. | Expose frame extraction and local article preparation through domain operations. Pass the verified text and images to the WeChat workflow. |
| `wechat-publisher` | Merge the existing `references/wechat.md` and WeChat rules in the root Skill into `wechat/index.md`, task and check pages. Keep one copy of link and draft review guidance. | Retain `wechat.*` operations, the publisher adapter, credential configuration and caches. Preserve the draft review stop. |

Remove the four product registrations and update [the Creator guidance](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L1532-L1571) to use `y8`. Retire direct script calls from instructions. Keep the underlying tools, scripts, assets and licenses with their plugins. For example, a subtitle task uses the y8 operation even if its provider relies on a separately installed program. Replace [file-based readiness checks](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/index.js#L1349-L1359) for migrated skills with checks of actual dependencies and configuration. Preserve the public `library.readiness` fields.

### Add a domain without special registration

For a new workflow over existing capabilities, add `references/<domain>/index.md` and its linked pages. Use the page title and opening summary to describe the user’s intent and expected output. The build scans `references/*/index.md` in path order. It uses the titles to update the discovery description of `y8`, generates links with summaries in the body and packages the complete tree. The agent reads those summaries to choose a route. The root template, packaging code and CLI stay unchanged.

If a task needs a new operation, define it once on the [existing DSH method or tool](#definition). The Host derives the command from that definition. Neither a new domain nor a new operation requires a name check, keyword switch, allowlist entry or separate Skill registration. Reading a page never grants access to an operation.

Ship one directory. Desktop includes the parent directory in the search roots of the [DSH filesystem provider](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/packages/skill/skill-filesystem/README.md#roots-and-priority). [`y8 setup`](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/y8#L13-L35) links to that same directory. Follow normal DSH precedence when both paths are visible. Leave project and user skills, overrides and external processing dependencies intact.

Replace the [fixed packaging list](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/electron-builder.mjs#L94-L102), [named refresh checks](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/creator.mjs#L14-L38) and [single-page smoke test](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/product/cli/smoke.mjs#L76-L84) with one comparison of the generated directory, the refreshed build and the installed files. Update all incoming links when splitting a page.

-----

<a id="skill"></a>
## Combine y8 CLI operations into creative workflows

**Start with the deliverable.** A creator asks, “Prepare this screencast for Bilibili and Xiaohongshu. Keep the subtitles I corrected and let me review both drafts.” The Skill needs to explain how to recognize the right cut, reuse the corrections, select the right cover for each platform and prove that both drafts are ready for review. The CLI describes each operation. The Skill supplies the judgment needed to combine them.

### From a recording to two reviewable drafts

The proposed workflow builds on the [Creator methods](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/lib/typert.host.js#L377-L389). Version 0.5.7 exposes `library.get` and `library.readiness`. The latter reports availability only. Video, subtitle, cover and publishing IDs in this table are proposals. Discover the actual operations with `y8 capabilities --json` and inspect the ones needed. If an operation is unavailable, keep verified outputs and report the missing step.

| Decision | Operations to combine | What permits the next step |
| --- | --- | --- |
| Which cut is final? | `library.get` → `video.inspect` | Match the draft ID to the confirmed export. If only the project exists, wait for the export. Record the video revision, duration and available subtitles. |
| Can we keep the corrected subtitles? | `subtitle.preview` or `subtitle.generate` → `subtitle.preview` | Check timing at the beginning, after cuts and near the end. Reuse aligned subtitles. If the edit changed, preserve corrections and adjust timing. Generate only missing subtitles. Use `subtitle.burn` on a copy of the clean master only when needed. |
| Which covers are missing? | `cover.generate` for missing variants → `cover.preview` | Use the confirmed title, cut and corrected subtitles. Check the [cover mapping](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/video-publisher/references/cover-workflow.md#L31-L50). Preview Bilibili at 4:3 and Xiaohongshu at 3:4. Check title legibility and cropping separately. |
| Are both drafts ready? | `publish.prepare` → `publish.inspect` | Check the video, title, tags, cover and basis for any originality claim. Prepare drafts only on requested, enabled platforms. Return a review location and verification result per platform. Stop before final publication. |

If Bilibili is `READY` and Xiaohongshu loses its login, keep the Bilibili draft. Once login returns, inspect the original job and resume only the incomplete platform with its original content package. If the user asks only for a new Bilibili cover on a ready, unpublished draft, update that cover and verify it in place. Preserve the video and the Xiaohongshu draft. See the [publisher’s recovery rules](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/video-publisher/references/intake-workflow.md#L5-L18).

### Reuse the same work in another deliverable

If the creator also wants a WeChat article, reuse the corrected subtitles to outline the article and locate frames in the same cut. Follow the [video-to-article workflow](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-tauri/product/oil-creator/skills/oil-video-article/SKILL.md#L8-L22) to prepare text and illustrations. Skip this branch when the request covers video only.

The following composition uses y8 operations available in 0.5.7. The task page explains why the next operation depends on the previous result.

1. Use `wechat.published.search` to find candidate articles. Confirm the author, title and body before mapping a link in `wechat.article.prepare`. Unmatched external URLs become numbered endnotes. Inspect the preview before uploading assets.
2. Continue with the edition ID returned by `wechat.assets.upload`. Check `wechat.draft.list` for an existing draft. For an authorized API update, read its `mediaId` and `revision` with `wechat.draft.get` before `wechat.draft.update`. Use `wechat.draft.create` only for a confirmed new draft.
3. If the write reports `saved: true` and `verified: false`, run `wechat.draft.verify` against the same edition and remote draft. Do not create another draft. Report link and endnote differences, phone preview status and the draft location separately. Stop before publication or mass sending.

### Route references by outcome and current progress

The entry page selects a workflow using the requested result and existing artifacts. Each workflow links to reusable tasks. Each task records its inputs, selection criteria, y8 operation IDs, outputs, checks and recovery steps. Look up current arguments with `y8 describe`. Keep the same task page usable on its own and within several workflows.

| Layer | Proposed reference | What it decides |
| --- | --- | --- |
| Entry | `SKILL.md` → `references/creation/index.md` | Distinguish a full delivery from a subtitle check, a cover replacement or recovery of an existing job. |
| Workflow | `references/creation/workflows/video-to-drafts.md` | Select the next missing result and carry forward the confirmed cut, subtitles, cover variants and job ID. |
| Reusable task | `references/subtitles/tasks/review.md` | The video and article workflows share timing checks and corrections. |
| Check or recovery | `references/publishing/checks/covers.md` or `references/publishing/recovery/resume.md` | Read platform crop rules when checking a cover. Read recovery instructions only when resuming a job. |

<a id="feedback"></a>
## Turn feedback into shared improvements

A creator notices that subtitles drift after a section is cut. Add the practice of checking timing on both sides of each cut to the subtitle reference. The video and article workflows both link to that page. The domain plugin records which cut produced each subtitle file so that both clients can flag stale files. A personal preference for subtitle color stays with the bot.

When a bot encounters a failure, first capture a minimal, redacted reproduction. Include the version, operation, exit and error codes, expected result and observed impact. Check [YourBuddy issues](https://github.com/istarwyh/yourbuddy/issues) for duplicates. With authorization, add evidence to an existing issue or file a new one. Otherwise keep a local draft. Remove account data, content, credentials and private links. Distinguish platform limits from product defects. Replay the same example on the original and fixed builds in isolation. Check both clients and update the relevant task or recovery page.

-----

<a id="acceptance"></a>
## Acceptance criteria

Accept the product, CLI and packaged Skill together. Run the following checks against the same build. Use synthetic drafts and a test publisher for automated writes.

| Check | Required evidence |
| --- | --- |
| Single product Skill | In a clean profile before and after setup, Desktop shows exactly one entry for these domains, `y8`. The four retired skills are absent. The installed tree has a single `SKILL.md`. Refreshing the plugin preserves this result and its executable dependencies. Repeat with a user-owned skill and verify it remains intact. |
| Add experience only | Add a previously unknown domain directory with a workflow combining existing operations. Rebuild. Find the domain in the Skill description, follow the generated link to its task and verify the result. The CLI operation set and all shared source files stay unchanged. |
| Add an operation | Mount a test plugin with a new namespace, a direct action and a scoped tool. Both clients operate on one object. Help reflects a changed input. No edits to the common Host, CLI, Skill template, router or packaging code. |
| Check completeness | Compare typed Desktop action references and source definitions with a fully enabled Host. Removing one declaration, duplicating an ID or losing tool metadata must fail the check. |
| Preserve compatibility | Exercise the 17 operations available in a fully enabled 0.5.7 fixture, including the guide session. Preserve IDs, flags, standard input, public fields, error codes and exit status. No legacy dispatcher remains. |
| Revoke access after discovery | Switch to read-only or off, unload a plugin, hide a tool or deny approval after reading help. A stale invocation cannot change data. Internal methods and private result fields remain inaccessible. |
| Library round trip | Mark a new empty draft ready in Desktop. Read `record` through y8. Clear the flag through y8 and observe `idle` in Desktop. A competing script update leaves unsaved edits intact. |
| WeChat round trip | Prepare a verified internal link and two occurrences of one external URL. Open the same edition in Desktop and check one endnote. Save an edit and verify the new revision from y8. Simulate a stale revision and a failed read-back. Neither case creates a duplicate draft or publishes it. |
| Complete creative workflow | Provide a confirmed cut and corrected subtitles. Expect no new transcription. Inspect both cover variants and two draft receipts. Simulate one platform losing its login. Resume that platform only, with no duplicate upload or final publication. |
| Reuse a task | Ask only to check subtitle timing, then request a WeChat article for that video. Both tasks use the same checked text. The timing check creates no covers or drafts. The article leaves the video drafts intact. |
| Installed Skill | Follow the generated links from `SKILL.md` through a task to a check and a shared recovery page. A nested `SKILL.md`, unreachable task, broken link or missing packaged file fails the build. A verification-only request performs no writes. |

<a id="dev-note"></a>
## Dev Note

The design targets the [DSH version bundled with YourBuddy 0.5.7](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-electron-v0.5.7/apps/desktop-yourbuddy/assembly.json). Desktop remains the running Host. The proposed operation names and reference paths describe acceptance cases. Consult the running Host for shipped operations.
