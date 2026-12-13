---
description: "How YourBuddy follows DeepSeek Harness Desktop releases and updates installed Apple Silicon applications from a single DMG."
---

# Continuous compatibility and automatic updates for YourBuddy

English | [中文](release-updates.zh.md)

## Product behavior

Copy `YourBuddy Desktop.app` from the `--dmg` installer into a writable Applications directory. The app downloads each newer full image in the background. Normal quit installs a prepared version when the Host is idle and leaves the app closed. Hiding the window keeps the Host running. Users can also choose to restart immediately. [Installation and data](README.md)

The Apple Silicon build ships the app, Host, runtimes, presets and bundled plugins together. Reserve space alongside the installed app for both the DMG and the expanded replacement. If the installation directory is read-only, the update cannot be prepared. Existing `--manual` installations need one replacement with the automatic update edition.

## From an upstream release to a YourBuddy update

| Step | Owner and action | Condition for proceeding |
|---|---|---|
| Discover | The [daily workflow](../../../.github/workflows/yourbuddy-upstream.yml) reports official DSH releases and commits. Maintainers also evaluate plugin fixes. | Select a revision and review the upstream upgrade guide. |
| Assemble | Maintainers pin Desktop and Host together, apply the YourBuddy patches and build with `--dmg`. | Use a higher stable product version for every release. Resolve missing files, license issues and patch conflicts before publication. [Extension selection](extensions.md) |
| Qualify | Test a clean installation and a real replacement using the [local validation procedure](local-validation.md). | Record the tested commit, platform, artifact digest, results and limits in the release archive. |
| Publish | Run the [signing and publication commands](../../../apps/desktop-yourbuddy/README.md). The script uploads one DMG to a new GitHub draft and verifies the release metadata and uploaded bytes by digest. | Promote the checked draft to Latest. Confirm anonymous download. All eligible installations use that same release. |

## Release metadata

The production build embeds `https://api.github.com/repos/istarwyh/yourbuddy/releases/latest` and [the Ed25519 public key](../../../apps/desktop-yourbuddy/update/public.pem). A release uses tag `yourbuddy-electron-vX.Y.Z` and asset `yourbuddy-desktop-X.Y.Z-mac-arm64.dmg`. The client accepts only a higher stable version. Changing GitHub Latest to another release series interrupts delivery to these clients.

[The signer](../../../apps/desktop-yourbuddy/update/release.mjs) signs the UTF-8 bytes of `JSON.stringify({version,size,sha256})`. The size counts bytes and the SHA-256 uses lowercase hexadecimal. The last line of the release notes is `<!-- yourbuddy-desktop-v1 BASE64PAYLOAD.BASE64SIG -->`. Keep exactly one such line when editing notes. The app authenticates this payload and compares it with the tag, asset name, size and downloaded digest. The application uses ad-hoc code signing without Apple notarization.

## Preparing and installing an update

1. **Check.** The [Desktop updater](../../../apps/desktop-yourbuddy/patches/99b-dmg-updater.patch) checks at startup and about every ten minutes by default. Failures extend the interval up to one hour. Focus and resume trigger a check when due. A manual check can run sooner and shares work already in flight.
2. **Prepare.** The app downloads one DMG into a private directory beside the installed application, mounts it read-only and copies the new app with `ditto`. It checks the bundle identifier, version and code signature. A complete staged copy can be reused after revalidation. A failed transfer or validation leaves the installed copy in place.
3. **Recheck.** On normal quit, the app allows four seconds to reconfirm the offered version and digest. If the feed is unavailable, installation waits. If the offer has changed, the app discards the obsolete copy. A subsequent launch also allows four seconds to recheck a prepared update before opening the workbench. On timeout, startup continues with the installed version.
4. **Stop the Host.** Normal quit checks for activity, locks out new work, checks again and requires a clean Host shutdown. Active or unknown tasks defer automatic replacement. An explicit restart can stop active work only after confirmation.
5. **Exchange applications.** [The macOS helper](../../../apps/desktop-yourbuddy/update/Swap.swift) waits for the parent process to exit. It checks for a competing launch and verifies both bundle identities and versions before atomically swapping the two directories on the same volume. For a requested restart or startup installation, the helper reopens the app.

## Recovery limits

The previous bundle stays available until the new Host runs and the workbench acknowledges startup. During a restart, the helper attempts to restore the previous bundle if launch fails or the new process exits before acknowledgement. A live process still starting after 180 seconds keeps running. On a later launch, a recorded `booting` state without acknowledgement triggers a restore attempt. A crash before that state is recorded can require manual reinstallation.

Recovery exchanges only application bundles. It neither snapshots nor reverts sessions, settings or plugin data. Verify data compatibility separately. The updater records a failed attempt to avoid repeated automatic installation of that target. Withdrawing an offer does not revert installed copies. Publish fixes under a higher YourBuddy version.

## Release acceptance

| Scenario | Passing result |
|---|---|
| Two consecutive updates | Update a plugin and then DSH. Reopen a session and its attachment, check a saved setting and a disabled plugin, and confirm that both updates required no manual downloads. |
| Active work, offline operation or a changed offer | Check that automatic replacement waits for idle time, offline launch works and a withdrawn version stays uninstalled. |
| Failed first launch | Check the restored bundle and existing profile separately. Record whether the new Host and workbench started, alongside the download and swap results. |
