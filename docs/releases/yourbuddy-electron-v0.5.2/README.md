# YourBuddy Desktop 0.5.2

English | [中文](README.zh.md)

## User release notes

In the workbench, choose **Side Chat** after the first reply. The new conversation inherits the earlier messages and has its own draft. If you disabled the plugin, **Install and enable** uses the copy in the DMG.

The desktop profile enables **Side conversations**, **Timeline**, **Voice input**, **Read aloud**, **Session search** and **Computer use**. Turn them off individually in **Plugins**. All agents can search earlier sessions in the same working directory. Results may reach the model. Timeline replaces Todo tools and may use additional tokens for timed reports. Cloud speech incurs charges. Local dictation needs a SenseVoice download. The bundled Computer Use helper needs macOS permissions. [Settings and opt-out instructions](../../user/product/plugins/index.md)

When tasks are finished and the update is ready, quit with **⌘Q** and reopen. For a new install, drag the app from the [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.2) to Applications. Apple Silicon only. The app is ad-hoc signed and has no Apple notarization. Direct upgrades from 0.5.0 retain its [separate files](../yourbuddy-electron-v0.5.1/README.md) without merging them.

## Verification summary

Local checks ran on 2026-12-13 from 23:29 Asia/Shanghai on macOS 15.6.1 arm64. The candidate uses [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/commit/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87) with [YourBuddy patches](../../../apps/desktop-yourbuddy/patches). The [tagged source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.2.zip) includes this record in `docs/releases/yourbuddy-electron-v0.5.2/`.

In the same isolated profile, [0.5.1 shows the argument error](screenshots/sidechat-051.png) and [0.5.2 opens the branch with an independent draft](screenshots/sidechat-052.png).

| Step | Status | Observation |
|---|---|---|
| 1. Reopen a 0.5.1 test conversation | passed | Reproduced the missing argument to `pluginManager/listBundles`. After switching builds, the saved tab opened a branch with a separate draft. Reload restored the branch. Its log contained the same user and assistant messages as the parent. |
| 2. Disable Side conversations, restart and enable it from the workbench | passed | The switch stayed off after restart. The button enabled the local copy with external HTTP requests blocked. The [adapter test](../../../apps/desktop-yourbuddy/product/sidebar.test.mjs) also covered missing packages and installation targets. |
| 3. Inspect the macOS Computer Use provider | passed | The first build lacked the helper. Staging the official release before DSH generated its inventory restored the provider. The packaged helper retained its upstream signature. |
| 4. Exercise the [installed DMG](../../../apps/desktop-yourbuddy/smoke-install.mjs) | passed | The desktop profile listed each default once. Runtime diagnostics showed all six active. Checked first mount, loopback sign-in, workbench layout, bundled extensions, Media Desk and cold restart. |
| 5. Check the signed offer | passed | The production reader accepted it from 0.5.1 and ignored it from 0.5.2 and 0.5.3. |

This pre-publication record excludes the public download, live model and speech services, recording, macOS permission grants and control of real apps. [Local checks](../../tech/202612/local-validation.md) · [Notices](../../../YOURBUDDY_NOTICES.md)

`yourbuddy-desktop-0.5.2-mac-arm64.dmg` · 464,944,769 bytes · SHA-256 `f0c4b1ca1aa332136ce95daf95167baf1bded26212bb43c5ab55cb47227c3d17`
