---
description: "Proposed first-release workbench, presets, bundled plugins and offline acceptance for the YourBuddy Electron distribution."
---

# Workbench and plugins for the YourBuddy Electron release

English | [中文](extensions.zh.md)

## Summary

One YourBuddy DMG should deliver a ready-to-use coding and content workbench on Apple Silicon. The proposed release includes a pinned DeepSeek Harness Desktop, its Host, two product presets and a curated plugin set. Local work begins on the first offline launch. Users who select an online service can connect an account when they need it. The product updater delivers subsequent tested combinations together. [Release plan](README.md).

## Table of Contents

- [First-release workflows](#presets)
- [Workbench integration](#workbench)
- [Bundled plugin choices](#plugins)
- [Packaging and verification](#distribution)
- [Dev Note](#dev-note)

<a id="presets"></a>
## First-release workflows

| Task | Product design | Acceptance on the packaged app |
|---|---|---|
| Code in a local workspace | Default to the `codex` preset. Use the upstream coding tools and Codex subagent. Make model authentication and delegation independently configurable. Start with the upstream permission settings. | Select a folder, create a Session, open a source file and use a terminal offline. With an authorized provider online, delegate a task and verify its working directory. [Codex subagent](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/subagent/subagent-codex/README.md). |
| Produce content | Ship a `creator` preset for local scripts, assets and draft preparation with human editorial review. Declare both presets through `@deepseek-ai/dsh-agent-preset`. Give this preset a clear content-production label alongside upstream `cordis`, whose Creator interface is for plugin development. | Create a Session under each preset and check its persona and tools. Under the content preset, select a library, write a script and reopen it offline. The user reviews a prepared draft before publication. [Preset declaration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/bundle/web-app/presets/cordis.patch.yml). |
| Personalize the workspace | A YourBuddy bundle owns the displayed name, logo and help entry. Use `sidebar.brand.name`, `sidebar.brand.mark` and `sidebar.footer.action`. Provide local first-use instructions and mark online links. | Change the name and logo, restart, restore defaults and open help with the network disconnected. [Sidebar slots](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar/src/client/contract/slots.ts). |

<a id="workbench"></a>
## Workbench integration

Use the public interfaces supplied by the first candidate, `dsh-v0.3.0-rc.1`. Earlier YourBuddy bundles and patches are design references. Pick an implementation by the tasks above and the cost of maintaining it on the next upstream tag. [YourBuddy product assembly](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/scripts/bundle-harness-source.mjs), [patch inventory](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/DSH_UPSTREAM.json).

| Component | Implementation choice |
|---|---|
| Conversation, files and editing | Desktop places the upstream `rightbar` in the center and `main` conversation on the right. Files, terminals, previews and Library share workbench tabs. At 1024 pixels or wider the workbench opens by default unless the user collapsed it. Drag the divider, collapse to zero width, then reopen to check the editor contents, tabs and width. [Frame slots](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-layout/src/client/index.ts), [frame rendering](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-layout/src/client/AppFrame.tsx). |
| Open a resource | Use the active tab’s bound actions or the public `ISidebarRight` methods for the selected Session. When a background task creates a file, offer an explicit open action in its Session. Opening A's result while B is on screen must not attach it to B. [Right panel controller](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar-right/src/client/service.ts), [tab actions](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-sidebar-right/src/client/contract/slots.ts). |
| Native controls and settings | Reuse Electron window controls, external links, login-shell handling, restart and the upstream updater implementation. Point the updater at the signed YourBuddy channel. Use the plugin manager's configuration slots. Verify Finder-launched tools, the settings panel, window controls, a local preview and an external link on the packaged app. [Desktop runtime](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md), [plugin settings](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/ui-plugin-manager/README.md). |

<a id="plugins"></a>
## Bundled plugin choices

The refreshed 0.5.0 DMG includes every plugin in the [workbench inventory](../../user/product/plugins/index.md). Default activation means DSH loads the bundle in a new profile. Login, external tools and permissions remain separate. The following acceptance tasks include scenarios beyond the [verified release scope](../../releases/yourbuddy-electron-v0.5.0/README.md). [Original inventory](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json) and [product notices](../../../YOURBUDDY_NOTICES.md).

| Capability and implementation | 0.5.0 delivery | Task to verify |
|---|---|---|
| Personal Workbench | Default | Render product branding and local help. Persist and reset a preference set in this installation. |
| Coding model and delegation · Codex Auth and upstream Codex subagent | Default | Bundle the provider and subagent entries. Offline, open account settings and see the connection state. Online, use an authorized account for a real turn and delegate a task. Check search and image operations separately if advertised. |
| Files, terminals and document preview · upstream panels or Better Sidebar | Default | Open source and document files, use a terminal in a selected directory, switch Sessions and reopen the preview. Bundle Better Sidebar for the workbench features it owns, or qualify the upstream panels against the same product tasks. |
| Local creation · Oil Creator and Media Desk | Default | Package the local library, script and calendar interfaces with their assets. Create an episode, edit its script, add a calendar entry, restart and open all three offline. Online publishing drafts can be offered for platforms individually tested with a configured account. |
| Timer · `@xiaohui-wang/dsh-pomodoro` | Default | Start, pause and resume a timer offline. |
| Context Doctor and Context Insights (`dsh-context`) | Default | Inspect the instruction chain, usage and duplicate entries in a new session, then reopen the diagnostic. |
| Ego Browser | Default | Use a compatible Chromium installation on the Mac. Open a local page, verify the live view and take over manually. Test authenticated sites separately. |
| Harbor Evolution | Default | Check the packaged skill, Python runtime, CLI and adapter. Run Doctor and inspect a local sample. Test evaluations requiring Docker or model access separately. |
| Plugin management and discovery · upstream manager and Plugin Marketplace | Default local management, included online discovery | Configure or toggle an installed plugin offline. Include the compatible community marketplace for GitHub topic search and model explanations, or select an equivalent for those features. Test its connected workflows separately. The upstream index also supports discovery after launch. |
| YourBuddy Design | Default | Open a Design draft and an existing artifact. Check export and comment delivery to the owning session separately. Retain both packages’ mixed license notices, including the unresolved upstream notice for Anthropic-origin material. |

**Client build.** Target the React 19 runtime shared by the first candidate. Externalize `react`, `react/jsx-runtime`, `react-dom` and `react-dom/client`, compile against matching types, and exercise the published bundle in Desktop. Use `/client` to import UI Slots, Primitives and Dockkit through the upstream composition. Set DSH peer ranges from the versions actually built and tested. [React guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/guide.md), [client package guide](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/client-packages-dynamic-plugins/guide.md).

**Package resolution.** A row owned by a bundle loads that bundle's declared `dependencies` or `optionalDependencies`. When several bundles declare the same row package, order in `dsh.profile.bundles` decides. Use `peerDependencies` and `devDependencies` for shared DSH APIs. Check actual Host/Client activation and verify, for example, that enabling Codex search registers one provider in the profile. [Resolution rules](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/upgrade-guide/v0.2.3-alpha.2/bundle-row-package-selection/guide.md).

<a id="distribution"></a>
## Packaging and verification

1. Freeze the first-release manifest by target platform. Record the pinned runtime, chosen package/version and source, transitive dependencies, native helpers, licenses, default activation and declared online services. All components advertised as included must have a working, redistributable implementation. Keep unselected candidates out of public feature claims.
2. Add the frozen bundles to the upstream production runtime inputs at build time. Materialize Host packages, compiled client modules, assets and helpers. Place native executables and libraries at their unpacked runtime paths. Include opt-in payloads locally. Inventory the final files, sign the app and produce one YourBuddy DMG. [Runtime packaging](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/packaging/README.md).
3. Use an empty machine account with empty package caches and no system developer tools. Block external networking and install from that DMG. Open the workbench, create local Sessions under both presets, run the selected offline tasks and activate included opt-in components. Restart twice. A required download, missing asset, wrong default or unusable selected component fails the build. Verify account and live service functions separately online.
4. Keep application resources read-only. Store the user's branding, selected preset and plugin choices in the product profile. For subsequent updates in the Electron line, use two product builds `N` and `N+1`: set a custom logo, disable a default and enable an opt-in bundle in `N`, update through the YourBuddy channel, then verify the settings and new bundled versions in `N+1`. [Update acceptance](release-updates.md).
5. Publish an optional curated `index.json` for discovery after installation. Users can enable **Plugins → Experimental plugins → Custom plugin indexes** and add its HTTPS source in **Discover**. Keep the index out of first-launch preparation. Deliver bundled component fixes through a signed YourBuddy product update. [Index generator](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/plugin-market-generator/README.md), [discovery workflow](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/docs/user/guide/plugin-market.md).

<a id="dev-note"></a>
## Dev Note

These are proposed release commitments and qualification tasks. Record actual component versions, results and supported online services against the final signed build.
