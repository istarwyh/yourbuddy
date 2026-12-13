---
description: "Build and test the YourBuddy Electron application and its updater artifacts on Apple Silicon."
---

# YourBuddy Desktop packaging

English | [中文](README.zh.md)

## Summary

YourBuddy builds an Apple Silicon DMG from the pinned DeepSeek Harness Desktop source. Builds with an update feed also produce the matching updater ZIP. The installer includes the Desktop Host, managed runtimes and the product plugins selected by `product/pack.mjs`. YourBuddy uses its own application identifier, update feed and release version.

## Build a local installer

Use an Apple Silicon Mac with Xcode, Rust, pnpm and Node 24.22.3 or a supported newer version with Node-API headers. Clone the tag in [the assembly file](assembly.json) to a separate directory.

```sh
git clone --branch dsh-v0.3.0-rc.1 --depth 1 https://github.com/deepseek-ai/deepseek-harness.git /tmp/yourbuddy-dsh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0
```

The build applies the ordered patches to the pinned checkout and stages the upstream packages. The product assembler uses tracked snapshots, pinned npm releases and the relocatable Harbor environment from YourBuddy 0.4.19. It binds the bundle roots to the packaged CLI before DSH records its runtime file inventory. Keep the generated runtime intact. Use a full build after changing upstream code, or `--refresh-product` for product-only changes.

## Verify a clean install

Run the [installed-app smoke test](smoke-install.mjs) with the DMG and a Playwright module directory. It mounts the image, copies and verifies the app and launches it with a temporary home. It checks workbench resizing, collapse and restore, fullscreen, file saves, Git diffs and terminal commands. It also covers Help, both presets, Pomodoro, saved branding, native settings, Codex availability, the marketplace, both context plugins, browser settings and worker, Harbor, library scripts, Design drafts and previews.

```sh
node apps/desktop-yourbuddy/smoke-install.mjs \
  /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/unsigned-artifacts/0.1.0/yourbuddy-desktop-0.1.0-mac-arm64-local.dmg \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
```

The test retains the Chromium sandbox and routes external HTTP traffic to a rejecting proxy. Add `--media-desk` to verify that a scheduled draft with a local image can be reopened after restart. Add `--sign-in` to verify the browser authorization callback against a loopback Platform and reopen the signed-in workspace on restart. Add `--after-update 0.1.3` to seed the prior version in the disposable profile and verify the packaged workspace boot acknowledgement.

Check the menu bar and Codex separately on the extracted app. The menu test intercepts quit and restart requests. The Codex test uses local fixtures for authorization and model responses.

```sh
node apps/desktop-yourbuddy/product/tray-smoke.mjs "/Applications/YourBuddy Desktop.app" /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
node apps/desktop-yourbuddy/product/codex-auth-smoke.mjs "/Applications/YourBuddy Desktop.app"
```

## Test a local update

Mount the DMG and install `YourBuddy Desktop.app`. The local build uses ad-hoc signing and a loopback feed. Create a higher application version from the same prepared runtime to exercise the update lifecycle.

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.1 --reuse-prepared
python3 -m http.server 4177 --bind 127.0.0.1 --directory /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/unsigned-artifacts/0.1.1
```

The server exposes the second build's `stable-mac.yml`, ZIP and blockmap. The app checks `http://127.0.0.1:4177/` by default. To use a different loopback feed, pass the same `--feed` value to both builds. An ad-hoc build exercises packaging and update download. Qualify replacement with a shared signing identity before release.

Keep the app data in a disposable directory during testing by setting an absolute `YOURBUDDY_DATA_DIR` when launching a local build. The scope of `--reuse-prepared` is a higher product version of the same built application and runtime. Use `--refresh-product` after editing only the product plugin sources to rebuild the package set and runtime from the existing upstream build. Build from source after changing an upstream patch or revision.

## Build a standalone release DMG

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.5.0 --manual
```

The build writes the DMG to the versioned directory under `apps/desktop/.desktop-build/targets/mac-arm64/manual-artifacts/`. It uses ad-hoc signing, skips notarization and configures the standard YourBuddy profile with in-app updates disabled. Publish the DMG as the only installer asset, with installation and manual upgrade guidance in the release notes.

## Build signed release artifacts

Provide an Apple Developer ID Application p12 with `CSC_LINK` and `CSC_KEY_PASSWORD` and set `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` and `DSH_DESKTOP_MACOS_TEAM_ID`. Set one Apple notarization credential group from the [upstream configuration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/scripts/desktop-release-environment.mjs). The build imports the certificate into a temporary keychain and uses the upstream macOS runtime signing and notarization steps.

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0 --release --feed https://updates.example.com/yourbuddy/mac-arm64/
```

Set `--feed` to the YourBuddy HTTPS directory that will serve the ZIP and update metadata. The build writes the signed app, DMG and update artifacts to the versioned directory under `apps/desktop/.desktop-build/targets/mac-arm64/artifacts/` and leaves publication to the release workflow.

## Publish from GitHub Actions

Prepare the bilingual release archive under `docs/releases/yourbuddy-electron-vX.Y.Z/` before building. The [Electron release workflow](../../.github/workflows/yourbuddy-electron-release.yml) runs from `master`. Set repository Secrets `CSC_LINK` (Base64 Developer ID Application p12) and `CSC_KEY_PASSWORD`. Set repository Variables `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` (the certificate name after the `Developer ID Application:` prefix) and `DSH_DESKTOP_MACOS_TEAM_ID`. For notarization, set Secrets `APPLE_ID` and `APPLE_APP_SPECIFIC_PASSWORD`, or `APPLE_API_KEY` (the `.p8` contents), `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`.

Run mode `build-candidate` with the target version. Download and install the verified workflow DMG, qualify the signed app and the upgrade path, and record the run ID and source SHA. Run `publish-candidate` with that version, run ID, and accepted source SHA. This publishes the immutable release assets and advances the dedicated `yourbuddy-electron-updater` feed.

Test downloads anonymously after publication. Synchronize [the public setup guidance](../../docs/product-website.md#release-synchronization), then mark the checked Electron release as the latest YourBuddy release. The candidate job does not publish artifacts to GitHub Releases, and the publication job does not change the latest-release link.
