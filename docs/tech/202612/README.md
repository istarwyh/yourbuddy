---
description: "Keep YourBuddy compatible with upstream DeepSeek Harness Desktop and deliver tested application, runtime and plugin updates through one product channel."
---

# Maintaining YourBuddy as a DeepSeek Harness Desktop distribution

English | [中文](README.zh.md)

## Summary

**Install YourBuddy once.** A new user downloads one full DMG. YourBuddy then checks its own release channel, downloads a qualified update in the background and applies it on normal exit or at a subsequent launch when no work is active. The user can defer it or choose Restart now when ready. Each product update delivers the matching Desktop, Host, runtimes, workbench, presets and bundled plugins together.

This plan starts a **new release line**. Every Apple Silicon user installs the same full DMG. The first launch creates a fresh workspace and a dedicated profile, including on machines that have the Tauri edition. Automatic updates start with the first Electron release. [Release and update design](release-updates.md) · [Launch extensions](extensions.md) · [Implementation and local verification](local-validation.md)

## First-release build inputs

| Source | Use in the first release |
|---|---|
| YourBuddy product code | Select the workbench, personal presets and public plugins needed for this edition. Identify the build inputs and licenses for each. The previous release provides source and feature references. The first release omits a legacy update bridge and imports of old sessions, plugin settings or credentials. [Existing plugin inventory](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json) |
| DSH desktop source | Pin the first candidate to `dsh-v0.3.0-rc.1` from `deepseek-ai/deepseek-harness`. Target macOS arm64. The `upstream` remote in this checkout points to Sakana’s Tauri repository. Fetch the official DSH tag specified in the assembly manifest. [Official release](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1) · [Desktop source](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/apps/desktop) |

## What ships in the DMG

| Payload | Build and first-run behavior |
|---|---|
| Application and runtime | Build the pinned upstream Electron shell, private Desktop Host and Web client together. Include their matching Node, pnpm and platform runtimes. YourBuddy owns the signed application, brand and update channel. Preserve upstream package names, licenses and credits. [Desktop runtime](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md) · [Brand guidelines](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/BRAND_GUIDELINES.md) |
| Default workbench | Include the product UI, the `codex` coding preset, the `creator` content preset and the default plugins selected for this release. Seed them once in a fresh profile so the user can select a preset and start a session on first open. [Launch extensions](extensions.md) |
| Optional capabilities | Ship the distributable payloads and their target-specific assets as well. For example, keep Harbor opt-in and include its matching JavaScript package, Python adapter, wheels and command so enabling it uses local files. Identify prerequisites for a particular job such as an external service account or container engine. An unqualified or uncleared component stays a documented release gap. [Existing offline components](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/README.md) |
| First use and additional plugins | Bundle local first-use instructions. Allow the user to skip account setup and enter the workbench for local tasks offline. The plugin manager is available for later additions. Standard setup requires zero manual plugin installs and zero dependency downloads. |

Offer a single full DMG on the product download page for fresh installs, offline installs and recovery. Write the YourBuddy feed to `Contents/Resources/app-update.yml` before signing, then generate the DMG and the updater ZIP from that same application. The updater retrieves the ZIP in the background. The DMG is the user's only manual download. Record installer and update download sizes, installed size and cold-start time per release. [Upstream macOS packaging](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/packaging/README.md)

## Building from upstream

1. **Pin the inputs.** Keep an assembly manifest in `istarwyh/yourbuddy` with the upstream tag and resolved revision, YourBuddy version, platform, exact plugin and adapter revisions, native and Python artifacts, local patches, license records and default enablement. Start each build from a clean upstream tree at that revision. Keep product bundles, assets, installer configuration and a small patch series in YourBuddy. Compare the full upstream-to-product diff when moving the pin. [Current Harness pin](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/DSH_UPSTREAM.json) · [Plugin inputs](https://github.com/istarwyh/yourbuddy/blob/yourbuddy-v0.4.19/apps/desktop-tauri/product/plugin-update-policy.json)
2. **Include every runtime dependency.** Upstream computes the package set starting from `@deepseek-ai/dsh` and the private Desktop Host. Extend this build step with explicit roots for the product bundles. Supplying tarballs through `--from` alone does not select them. Run the upstream production install at build time with the frozen lock, materialize the target tree and regenerate its runtime descriptor. Include client builds, skills and package assets. Place native executables and relocatable Python environments in physical resources where the OS can execute them. Test each after moving the app. [Package selection](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-package-set.ts) · [Runtime preparation](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/prepare-dsh.ts)
3. **Separate built-in files from user choices.** Package product dependencies in immutable application resources. Extend Desktop profile initialization to seed the product defaults once under the profile lock. Enable optional components from the local payload. If the manager needs an explicit package source for an optional component, give it a local install with its complete frozen dependencies and test with empty caches. Updates reconcile supported changes by package ID and preserve user overrides, disabled entries and user-installed packages. Permanent unavailability of a required file fails the build. [Desktop profile manager](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)
4. **Keep native recovery usable.** Upstream initializes and sanitizes profiles using the same built-in bundle list. Give YourBuddy a separate minimal recovery list containing only the upstream Desktop essentials. If a preinstalled extension breaks startup, recovery must be able to disable it, reopen the profile and preserve user data. Test a deliberately failing preinstalled plugin across a restart. [Recovery implementation](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/project-manager.ts)

## Application identity, updates and user data

Build and sign `YourBuddy Desktop.app` before creating the DMG. Give the Electron edition its own application identifier, icon, display name and link handling. Register only YourBuddy-owned command entry points. Test complete return-to-app flows, including sign-in. Use YourBuddy signing and notarization for public distribution. [Upstream app builder](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/electron-builder-config.mjs)

Keep the upstream Desktop source and `@deepseek-ai/dsh` versions matched during runtime preparation. Use a monotonically increasing **YourBuddy release version** for the installer and Electron updater, including for plugin-only fixes. The new line has its own update feed and policy. Publish the first version on the product download page. Subsequent versions reach installed clients automatically. [Upstream version mapping](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-build-version.mjs) · [Update policy configuration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-policy-environment.mjs)

Choose the product data directories before taking the single-instance lock or starting the Host. Under the proposed `~/Library/Application Support/YourBuddy Desktop/` root, use `dsh-home` for sessions and `profiles/desktop`, and `electron-user-data` for native settings and browser data. Initialize a fresh profile there. Later updates in this line reuse these directories and preserve the sessions and settings created by this edition.

## Implementation sequence and release criteria

| Stage | Deliverable | Acceptance |
|---|---|---|
| 1 · Packaging proof | Build an internal arm64 DMG from pinned sources with the YourBuddy identity, workbench, coding and content presets and one public plugin. | With empty caches and no system Node or pnpm, copy only the DMG, disconnect external networking, install and launch. Start a session in the empty workspace, use the preinstalled plugin, quit and cold start. |
| 2 · Full product assembly | Pin the default plugins and opt-in capabilities selected for this version, together with their licenses, full dependencies and enabled states. | Repeat the offline install with empty caches and no official Desktop. Exercise each included plugin’s local functionality, disable a plugin and confirm that it stays disabled after restart. Reconnect to qualify real sign-in and model tasks. |
| 3 · First release | Produce the signed DMG, matching updater assets and archive from one candidate. Set up the download page and the new product feed. | Use two consecutively versioned signed pilot builds to verify background download, deferral, safe installation and continuation of a session created in this line. Check the public first-release DMG, signature and update metadata. |
| 4 · Subsequent releases | Qualify a plugin-only change and a DSH upgrade as separate candidates in the new line. | Start on the currently released Electron version, exercise the complete update, saved preferences and recovery, and then expand rollout. Keep the last qualified build available while a candidate is blocked. |

Qualify the capabilities promised for this edition. A missing runtime dependency, a required plugin without redistribution rights or a failed clean start blocks release. Evaluate the workbench layout and plugin choices against the tasks specified for this product. [Extension delivery and acceptance](extensions.md)

## Following upstream releases continuously

The proposed release service watches supported upstream tags and plugin sources, records new revisions and opens a candidate for each eligible change. CI reapplies the bounded product patch set, rebuilds the complete package and tests upgrades as well as a clean install. Maintainers own compatibility fixes, license decisions and failures requiring judgment. Only the qualified signed combination reaches the YourBuddy channel. While a candidate is blocked, installed users remain on their working release. [Release automation and rollback](release-updates.md) · [Upstream upgrade guides](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1/docs/upgrade-guide)
