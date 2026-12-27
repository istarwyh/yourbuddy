---
description: "Keep YourBuddy compatible with upstream DeepSeek Harness Desktop and deliver tested application, runtime and plugin updates through one product channel."
---

# Maintaining YourBuddy as a DeepSeek Harness Desktop distribution

English | [中文](README.zh.md)

## Summary

**Download one DMG once.** Install the `--dmg` edition of YourBuddy Desktop on an Apple Silicon Mac. It checks for new releases and downloads the complete DMG in the background. When the Host is idle, normal quit installs the update and leaves the app closed. Users can also choose to restart immediately.

Starting with 0.5.1, the Electron app and bundled `dsh` command use the original Tauri session directory. An existing `--manual` installation has no updater. Install the `--dmg` edition over that copy once to enable updates. [Release and update design](release-updates.md) · [Launch extensions](extensions.md) · [Local verification](local-validation.md)

See [YourBuddy CLI and Skill design](cli-skill.md) for how external agents and the App share DSH capabilities.

## First-release build inputs

| Source | Use in the first release |
|---|---|
| YourBuddy product code | Select the workbench, personal presets and public plugins from the previous release. Identify the build inputs and licenses for each. Tauri and Electron use separate plugin profiles and update channels. [Existing plugin inventory](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json) |
| DSH desktop source | Pin the first candidate to `dsh-v0.3.0-rc.1` from `deepseek-ai/deepseek-harness`. Target macOS arm64. The `upstream` remote in this checkout points to Sakana’s Tauri repository. Fetch the official DSH tag specified in the assembly manifest. [Official release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1) · [Desktop source](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/apps/desktop) |

## What ships in the DMG

| Payload | Build and first-run behavior |
|---|---|
| Application and runtime | Build the pinned upstream Electron shell, private Desktop Host and Web client together. Include their matching Node, pnpm and platform runtimes. YourBuddy owns the signed application, brand and update channel. Preserve upstream package names, licenses and credits. [Desktop runtime](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md) · [Brand guidelines](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/BRAND_GUIDELINES.md) |
| Default workbench | Seed the product UI, the `codex` and `creator` presets and [bundled plugins](../../user/product/plugins/index.md). The [official bundle list](../../../apps/desktop-yourbuddy/product/official-bundles.mjs) selects the DSH features enabled by default. |
| Optional capabilities | Keep the remaining optional DSH bundles under user control. Include Harbor’s matching JavaScript package, Python adapter, wheels and command. Some jobs also require an external service account or a container engine. Document any component awaiting compatibility or licensing checks. [Existing offline components](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/README.md) |
| First use and additional plugins | Bundle local first-use instructions. Allow the user to skip account setup and enter the workbench for local tasks offline. The plugin manager is available for later additions. Opening the workbench requires no manual plugin installations or additional downloads. Local speech recognition downloads SenseVoice on demand. |

Publish one Apple Silicon DMG for installation, background updates and recovery. Each release contains the matching Desktop, Host, runtimes, presets and bundled plugins. The app downloads that same image even for a plugin-only fix. [Build and release commands](../../../apps/desktop-yourbuddy/README.md)

## Building from upstream

1. **Pin the inputs.** Keep an assembly manifest in `istarwyh/yourbuddy` with the upstream tag and resolved revision, YourBuddy version, platform, exact plugin and adapter revisions, native and Python artifacts, local patches, license records and default enablement. Start each build from a clean upstream tree at that revision. Keep product bundles, assets, installer configuration and a small patch series in YourBuddy. Compare the full upstream-to-product diff when moving the pin. [Current Harness pin](../../../apps/desktop-yourbuddy/assembly.json) · [Plugin inputs](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json)
2. **Include every runtime dependency.** Upstream computes the package set starting from `@deepseek-ai/dsh` and the private Desktop Host. Extend this build step with explicit roots for the product bundles. Supplying tarballs through `--from` alone does not select them. Run the upstream production install at build time with the frozen lock, materialize the target tree and regenerate its runtime descriptor. Include client builds, skills and package assets. Place native executables and relocatable Python environments in physical resources where the OS can execute them. Test each after moving the app. [Package selection](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-package-set.ts) · [Runtime preparation](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-dsh.ts)
3. **Separate built-in files from user choices.** Package product dependencies in immutable application resources. Extend Desktop profile initialization to seed the product defaults once under the profile lock. Enable optional components from the local payload. If the manager needs an explicit package source for an optional component, give it a local install with its complete frozen dependencies and test with empty caches. Updates reconcile supported changes by package ID and preserve user overrides, disabled entries and user-installed packages. Permanent unavailability of a required file fails the build. [Desktop profile manager](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)
4. **Keep native recovery usable.** Upstream initializes and sanitizes profiles using the same built-in bundle list. Give YourBuddy a separate minimal recovery list containing only the upstream Desktop essentials. If a preinstalled extension breaks startup, recovery must be able to disable it, reopen the profile and preserve user data. Test a deliberately failing preinstalled plugin across a restart. [Recovery implementation](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)

## Application identity, updates and user data

`YourBuddy Desktop.app` has its own application identifier, name and icon. The `--dmg` build uses ad-hoc code signing without Apple notarization. The app uses an embedded Ed25519 public key to authenticate release metadata. The separate `--release` build uses Apple Developer ID, notarization and the upstream ZIP updater.

Keep Desktop and `@deepseek-ai/dsh` versions matched. Increase the YourBuddy release version with every change, including plugin fixes. GitHub Latest in `istarwyh/yourbuddy` points to the qualified DMG and the release notes carry its signed version, size and SHA-256. [Update protocol](release-updates.md)

Starting with 0.5.1, YourBuddy Desktop on macOS sets `DSH_HOME` to `~/Library/Application Support/YourBuddy/dsh-home` for both the desktop Host and bundled `dsh` command. Tauri and Electron read compatible sessions and local attachments in place from `sessions` and `attachments`. Each edition uses its own plugin profile under that root, `profiles/web` for Tauri and `profiles/desktop` for Electron.

Under `~/Library/Application Support/YourBuddy Desktop/`, `electron-user-data` retains native settings, browser data and update state. `DSH_AGENTS_HOME` still points to `agents-home` there. The separate 0.5.0 `dsh-home` stays on disk. The desktop app leaves those sessions out of the list and keeps the two datasets separate. App rollback restores only the bundle and leaves both directories in their latest state.

## Implementation sequence and release criteria

| Stage | Deliverable | Acceptance |
|---|---|---|
| 1 · Packaging proof | Build an internal arm64 DMG from pinned sources with the YourBuddy identity, workbench, coding and content presets and one public plugin. | With empty caches and no system Node or pnpm, copy only the DMG, disconnect external networking, install and launch. Start a session in the empty workspace, use the preinstalled plugin, quit and cold start. |
| 2 · Full product assembly | Pin the default plugins and opt-in capabilities selected for this version, together with their licenses, full dependencies and enabled states. | Repeat the offline install with empty caches and no official Desktop. Exercise each included plugin’s local functionality, disable a plugin and confirm that it stays disabled after restart. Reconnect to qualify real sign-in and model tasks. |
| 3 · First DMG with automatic updates | Build the `--dmg` app with its public key and replacement helper. | Verify a clean install, offline workbench startup, profile reuse, the published DMG and its signed metadata. |
| 4 · Subsequent releases | Qualify a plugin-only fix and a DSH upgrade with increasing YourBuddy versions. | Exercise background download, task protection, replacement on quit, saved preferences, first launch and recovery. |

Qualify the capabilities promised for this edition. A missing runtime dependency, a required plugin without redistribution rights or a failed clean start blocks release. Evaluate the workbench layout and plugin choices against the tasks specified for this product. [Extension delivery and acceptance](extensions.md)

## Following upstream releases continuously

The [upstream workflow](../../../.github/workflows/yourbuddy-upstream.yml) checks DSH releases daily. Maintainers select inputs, resolve patch conflicts, review licenses and test the complete product before publishing. A new upstream release alone leaves installed users on their current YourBuddy version. [Release and recovery](release-updates.md) · [Upstream upgrade guides](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/docs/upgrade-guide)
