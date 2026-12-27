# The default plugin composition

English | [中文](index.zh.md)

YourBuddy Desktop and Tauri use separate plugin profiles. The [download page](../download.md) explains which sessions they share.

## YourBuddy Desktop

The DMG includes the plugins below, Coding and Content creation presets, Pomodoro, and the Codex subagent. Check Settings for GPT Auth and Plugin Marketplace. If you used 0.5.0, review your selections in the [current profile](../troubleshooting.md).

## Official DeepSeek Harness plugins

Starting with 0.5.2, YourBuddy enables these six plugins by default. Open **Plugins** and turn off any you do not need. Restart if prompted. Plugins you disable in this desktop profile stay off after updates.

| Plugin | How to use it | Data, permissions and costs |
|---|---|---|
| [Side conversations](better-sidebar.md) | Send a message in the main conversation, then choose **Side Chat → New thread** in the workbench. | The new tab inherits the main conversation’s context. Follow-up replies stay in the branch. |
| Timeline | Click the progress bar above the input to see the task tree. It replaces Todo by default. | During active tasks, timed reports can make extra calls to the selected model and consume tokens. |
| Voice input | Allow microphone access. Click the microphone to record and click again to insert the transcript as a draft. | In Auto mode, the app sends recordings to DeepSeek for paid recognition if you have a DeepSeek login or API key. To process audio on this Mac, select local recognition and download SenseVoice in the plugin settings. |
| Read aloud | Sign in to DeepSeek or configure its API key. Click the speaker under a completed reply. | DeepSeek receives the reply in segments and charges for characters submitted, including segments requested before you stop playback. |
| Session search | Ask what you decided in an earlier conversation. The sidebar search stays the same. | **All agents** can search and read earlier sessions with the exact same working directory. Results can reach the selected model. Disable this plugin before working with sensitive history. |
| Computer use | To control real apps, grant Accessibility and Screen Recording to `DSH Computer Use.app` in macOS Privacy & Security. | Enabling the plugin grants no system permissions. Window text and screenshots may reach the model. You can revoke both permissions in macOS. |

When the window is wider than 768 pixels, the first task tree in each conversation automatically opens the sidebar. To keep it collapsed, open **Plugins → Timeline → Task tracking** and turn off **Auto-open sidebar**. To stop new reports while keeping the task tree, turn off **Timed reports → Generate timed reports** on the same page.

## Community plugins

| Plugin | Why it is included |
|---|---|
| [Codex Auth](codex-auth.md) | Connect existing accounts to models, search, and images |
| [Better Sidebar](better-sidebar.md) | Use files, terminals, previews, differences, tasks, and plugin pages in the primary workbench |
| [Ego Browser](ego-browser.md) | Follow the agent in Ego Lite with your existing sign-ins or use a separate Chrome profile |
| [Claude Design](../../../../apps/desktop-tauri/product/claude-design-adapter/README.md) | Create an unsent Design draft and open artifacts in the managed in-app editor |
| [Context Doctor](context-doctor.md) | Understand context costs, duplicates, and shadowed skills |
| Context Insights (`dsh-context`) | See context composition and usage across sessions |
| Media Desk (`dsh-media-desk`) | Organize ideas, content, and a publishing calendar |
| [Oil Creator](oil-creator.md) | Organize local video and article production, including reviewed publishing drafts |
| [Plugin Marketplace](marketplace.md) | Discover and assess extensions before installing |
| [Harbor Evolution](harbor-evolution.md) | Ground diagnosis and controlled improvement in task evidence |

These are independent external projects selected by YourBuddy, not the official default DeepSeek Harness distribution. Harbor Self Evolving is an independent project developed extensively by the Y8 maintainer. Preinstallation does not establish login, service availability, or activation of every optional feature.

Claude Design uses YourBuddy’s configured default model. Its prepared Chromium path is verified; real-model generation, native export/saving and cold Session restoration still need acceptance. Managed LAN Share is unavailable. Read the adapter guide before use: the bundled packages retain mixed license terms and an unresolved upstream notice about Anthropic-origin material.

## Workbench and runtime

[Workbench settings](../settings.md) control branding, networking and restart. The Codex subagent handles [focused delegation](../workspace.md) independently of GPT Auth. The DMG includes the Harbor skill, Python runtime and adapter. A Docker engine or model account may still be needed for specific evaluations.

## Updates and authority

Bundled snapshots update with YourBuddy releases. User-added packages are maintained separately. A marketplace topic or star count is not security review; installed code has Host authority. Consult each plugin's prerequisites and [product notices](../../../../YOURBUDDY_NOTICES.md).

## Next step

An installed capability may still need an account, working directory, or evaluation environment. Read its prerequisites first. When the default combination is insufficient, use [Extend Y8](../develop.md) to choose an existing extension, a Skill, or plugin development.
