# The default plugin composition

English | [中文](index.zh.md)

Each desktop edition has its own bundled plugins. Check which app you installed on the [download page](../download.md).

## YourBuddy Desktop

The Electron edition bundles a workbench with Coding and Content creation presets, Pomodoro, Media Desk, and the upstream Codex subagent. Check the selected release notes for the exact contents of its installer.

## Tauri edition

| Plugin | Why it is included |
|---|---|
| [Codex Auth](codex-auth.md) | Connect existing accounts to models, search, and images |
| [Better Sidebar](better-sidebar.md) | Use files, terminals, previews, differences, tasks, and plugin pages in the primary workbench |
| [Ego Browser](ego-browser.md) | Operate a real browser with a live view and human takeover |
| [Claude Design](../../../../apps/desktop-tauri/product/claude-design-adapter/README.md) | Create an unsent Design draft and open artifacts in the managed in-app editor |
| [Context Doctor](context-doctor.md) | Understand context costs, duplicates, and shadowed skills |
| Context Insights (`dsh-context`) | See context composition and usage across sessions |
| Media Desk (`dsh-media-desk`) | Organize ideas, content, and a publishing calendar |
| [Oil Creator](oil-creator.md) | Organize local video and article production, including reviewed publishing drafts |
| [Plugin Marketplace](marketplace.md) | Discover and assess extensions before installing |
| [Harbor Evolution](harbor-evolution.md) | Ground diagnosis and controlled improvement in task evidence |

These are independent external projects selected by YourBuddy, not the official default DeepSeek Harness distribution. Harbor Self Evolving is an independent project developed extensively by the Y8 maintainer. Preinstallation does not establish login, service availability, or activation of every optional feature.

Claude Design uses YourBuddy’s configured default model. Its prepared Chromium path is verified; real-model generation, native export/saving and cold Session restoration still need acceptance. Managed LAN Share is unavailable. Read the adapter guide before use: the bundled packages retain mixed license terms and an unresolved upstream notice about Anthropic-origin material.

## Other Tauri contributions

YourBuddy's Personal Workbench supplies [branding, networking, updates, and restart settings](../settings.md). The in-repository Codex Subagent provider supplies [focused delegation](../workspace.md), distinct from Codex Auth's main-model connection. Harbor's Skill and Python Adapter are companion components, not additional products to install.

## Updates and authority

Bundled snapshots update with YourBuddy releases. User-added packages are maintained separately. A marketplace topic or star count is not security review; installed code has Host authority. Consult each plugin's prerequisites and [product notices](../../../../YOURBUDDY_NOTICES.md).

## Next step

An installed capability may still need an account, working directory, or evaluation environment. Read its prerequisites first. When the default combination is insufficient, use [Extend Y8](../develop.md) to choose an existing extension, a Skill, or plugin development.
