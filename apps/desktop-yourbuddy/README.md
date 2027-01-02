---
description: "Build and test the YourBuddy Electron application and its updater artifacts on Apple Silicon."
---

# YourBuddy Desktop packaging

English | [中文](README.zh.md)

## Summary

YourBuddy ships one Apple Silicon DMG for installation and background updates. It contains DeepSeek Harness Desktop, the Host, managed runtimes and the plugins selected by `product/pack.mjs`. The `--dmg` build uses ad-hoc code signing without Apple notarization. YourBuddy signs the update metadata separately with Ed25519. [Update behavior](../../docs/tech/202612/release-updates.md)

Starting with 0.5.1, the packaged Host and `dsh` command share `~/Library/Application Support/YourBuddy/dsh-home` with Tauri. The separate 0.5.0 directory stays on disk with its own sessions and settings. See [data directories](../../docs/tech/202612/README.md).

<a id="cli"></a>
## Install the YourBuddy CLI and Skill

Run `setup` once from the app's permanent location. It links the `y8` command in `~/.local/bin` and the `y8` Skill in `~/.agents/skills` to the app. It also creates a `yourbuddy` command alias if the name is free. Include `~/.local/bin` in your shell's `PATH` and reload skills in your agent. For other agents with local command access, load the whole `y8` Skill directory, including `references/`.

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
```

Keep Desktop open. By default, every process under the same Mac account can read and edit drafts, run creation jobs and upload platform drafts. To limit access, choose Read only or Off in Settings → General → YourBuddy CLI. Inspect [available operations](../../docs/tech/202612/cli-skill.md) and select a draft ID. The last command replaces the entire script with the file contents.

```sh
y8 capabilities --json
y8 describe library.set-script --json
y8 library list --json
y8 library get --id "$id" --json
y8 library set-script --id "$id" --stdin --json < script.txt
```

For WeChat Official Accounts, run `y8 describe wechat.article.prepare --json` to check that the running Host offers [the draft workflow](../../docs/tech/202612/cli-skill.md#wechat) with your current permissions. Edit access also lets local callers upload images and save drafts using the Host's configured WeChat account. The CLI cannot publish or send broadcasts. New editions keep WeChat article links inline and list other destinations in numbered endnotes. Use `--externalLinks inline` to keep external hyperlinks.

Both draft checks preserve word breaks and code indentation. Repeated whitespace in prose counts as a single space. Character counts exclude whitespace, so equal counts alone cannot establish that the text matches.

Run `node --test apps/desktop-yourbuddy/product/cli/*.test.mjs apps/desktop-yourbuddy/product/cli/wechat/*.test.mjs` at the repository root. After packaging, run `node apps/desktop-yourbuddy/product/cli/smoke.mjs "$app" "$playwright"` with the built `.app` and the Playwright package directory.

## Build the DMG with automatic updates

Use an Apple Silicon Mac with Xcode, Rust, pnpm and Node 24.24.0 or a supported newer version with Node-API headers. Clone the tag in [the assembly file](assembly.json) to a separate directory.

```sh
pnpm --filter . install --frozen-lockfile --ignore-scripts
git clone --branch dsh-v0.3.0-rc.5 --depth 1 https://github.com/deepseek-ai/deepseek-harness.git /tmp/yourbuddy-dsh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.5.2 --dmg
```

The build applies the ordered patches to the pinned checkout and stages the upstream packages. The product assembler uses tracked snapshots, pinned npm releases and the relocatable Harbor environment from YourBuddy 0.4.19. The build uses pip in that environment to install the matching Harbor adapter wheel from PyPI. It binds the bundle roots to the packaged CLI before DSH records its runtime file inventory. Keep the generated runtime intact. Use a full build after changing upstream code, or `--refresh-product` for product-only changes.

The build compiles [the swap helper](update/Swap.swift) into `Contents/Resources/yourbuddy-swap`. Use `--reuse-prepared` only when the upstream source, patches, plugins and runtime are unchanged. The separate `--manual` option disables updates. Use `--dmg` for public releases.

## Default plugins

Desktop and external agents use the same [y8 entry](product/cli/SKILL.md). Add a domain with a title, a one-paragraph summary and links in `product/cli/references/<domain>/index.md`. The [builder](product/skill.mjs) generates discovery text and navigation, then checks that every page is reachable. User-installed skills remain independent.

Define each public operation on its Typert descriptor or DSH tool. The [domain loader](product/domain.mjs) mounts each `product/cli/*/service.js` with its optional Host `TYPERT` contribution. For generated methods, export the generator's `packageModel` alongside it and use `@product <id> <effect>`. The [Creator adaptation](product/creator-product.patch) retains executable assets from the [snapshot](../desktop-tauri/product/oil-creator/skills/). Update its [refresh patch](../desktop-tauri/product/patches/oil-creator-yourbuddy.patch) and [source record](../desktop-tauri/product/oil-creator/YOURBUDDY_UPSTREAM.json) together when those assets change.

[The official bundle list](product/official-bundles.mjs) supplies both the desktop profile defaults and the component diagnostics. The [Better Sidebar adapter](product/sidebar.mjs) queries the pinned plugin manager with the side conversation package name. The [plugin list patch](patches/99d-sidechat-plugin-list.patch) adds a switch for side conversations on the Plugins page. The adapter reuses the bundled copy when available and retains the install target for missing packages. Check [plugin prerequisites](../../docs/user/product/plugins/index.md) and [profile upgrade behavior](../../docs/tech/202612/local-validation.md) when changing this list or the DSH version.

Computer use is on by default for new desktop profiles. [Profile reconciliation](patches/60-product-profile-reconciliation.patch) transfers the previous plugin selection to the built-in switch. A disabled plugin stays off. Use **Plugins → Built-in plugin settings** to change it.

[Ego Browser](../../docs/user/product/plugins/ego-browser.md) uses the upstream settings page. The [desktop adapter](product/ego-lite/runtime.mjs) selects a runtime on the first browser action. It prefers the official Ego Lite CLI and its task spaces. If Ego Lite is unavailable, the bundled runtime uses an installed Chromium-based browser with a separate profile. The adapter keeps that selection until restart and honors explicit `egoBin` and `chromePath` settings.

[The Electron configuration](electron-builder.mjs) keeps the Chrome extension, capture worker and browser CLI outside the ASAR archive. [The product adapter](product/extensions.mjs) supplies their on-disk paths to the Host. Raw scripts and structured tools share the browser execution lock. Changing the tool profile updates the available tools and removes agent-specific registrations from the previous profile.

For Computer use, [the build script](build.mjs) replaces the local package with the matching official `@deepseek-ai/dsh-cua-macos` npm release before DSH inventories its runtime. This preserves the signature of `DSH Computer Use.app` and its identity for macOS permissions. The DMG includes the helper, so users only need to grant permissions in macOS.

## Verify a clean install

Run the [installed-app smoke test](smoke-install.mjs) with the DMG and a Playwright module directory. It mounts the image, copies and verifies the app and launches it with a temporary home. It checks workbench resizing, collapse and restore, fullscreen, file saves, Git diffs and terminal commands. It also covers Help, both presets, Pomodoro, saved branding, native settings, Codex availability, the marketplace, both context plugins, browser settings and worker, Harbor, library scripts, Design drafts and previews.

```sh
node apps/desktop-yourbuddy/smoke-install.mjs \
  /tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-artifacts/0.5.2/yourbuddy-desktop-0.5.2-mac-arm64.dmg \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
```

The test retains the Chromium sandbox and routes external HTTP traffic to a rejecting proxy. Add `--media-desk` to verify that a scheduled draft with a local image can be reopened after restart. Add `--sign-in` to verify the browser authorization callback against a loopback Platform and reopen the signed-in workspace on restart. Add `--after-update 0.5.1` to seed the prior version in the disposable profile and verify the packaged workspace boot acknowledgement.

Check the menu bar and Codex separately on the extracted app. The menu test intercepts quit and restart requests. The Codex test uses local fixtures for authorization and model responses.

```sh
node apps/desktop-yourbuddy/product/tray-smoke.mjs "/Applications/YourBuddy Desktop.app" /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright
node apps/desktop-yourbuddy/product/codex-auth-smoke.mjs "/Applications/YourBuddy Desktop.app"
```

## Test a local update

After the first full build, use a disposable key pair and the loopback feed for both test versions. The [smoke test](smoke-auto-update.mjs) serves a signed release on port 4177, runs the older app in a temporary home, checks one download and replacement on quit, then reopens the same profile. Test images stay in `dmg-test-artifacts`. Both packages use the same checkout. Run the [session storage checks](../../docs/tech/202612/local-validation.md) separately with distinct data directories.

```sh
keys=$(mktemp -d)
node --input-type=module - "$keys" <<'JS'
import { generateKeyPairSync } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
writeFileSync(process.argv[2] + '/private.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
writeFileSync(process.argv[2] + '/public.pem', publicKey.export({ type: 'spki', format: 'pem' }))
JS
for version in 0.5.1 0.5.2
do
  node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version "$version" --dmg --reuse-prepared \
    --feed http://127.0.0.1:4177/latest --test-public-key "$keys/public.pem"
done
testdir=/tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-test-artifacts
node apps/desktop-yourbuddy/smoke-auto-update.mjs \
  "$testdir/0.5.1/mac-arm64/YourBuddy Desktop.app" \
  "$testdir/0.5.2/yourbuddy-desktop-0.5.2-mac-arm64-local.dmg" \
  /tmp/yourbuddy-dsh/node_modules/.pnpm/node_modules/playwright "$keys/private.pem"
node --test apps/desktop-yourbuddy/update/release.test.mjs apps/desktop-yourbuddy/update/swap.test.mjs
```

## Sign and publish the next DMG

Choose a stable version higher than GitHub Latest. Prepare the bilingual archive under `docs/releases/yourbuddy-electron-vX.Y.Z/` and user-facing notes in `notes.md`. The repository contains only [the public key](update/public.pem). Keep the matching Ed25519 private key outside the checkout and supply its path with `--key`. This example uses 0.5.2.

```sh
version=0.5.2
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version "$version" --dmg
dmg="/tmp/yourbuddy-dsh/apps/desktop/.desktop-build/targets/mac-arm64/dmg-artifacts/$version/yourbuddy-desktop-$version-mac-arm64.dmg"
node apps/desktop-yourbuddy/update/release.mjs "$version" "$dmg" notes.md --key /path/to/private.pem
```

By default, [the release script](update/release.mjs) prints the signed notes, replacing optional `@SIZE@` and `@HASH@` placeholders with the byte count and SHA-256. Review the output and test the DMG. To publish, authenticate `gh` with write access and push the tested commit to `istarwyh/yourbuddy`. The command uses `HEAD` unless you pass `--commit` with the full commit SHA.

```sh
node apps/desktop-yourbuddy/update/release.mjs "$version" "$dmg" notes.md --key /path/to/private.pem --publish
```

With `--publish`, the script mounts the image and checks the app, update settings, helper and key. It requires a new tag, uploads only the DMG to a draft, verifies the uploaded digest and release notes, then promotes the draft to Latest. If a draft check fails, inspect the draft before retrying. Verify the public download anonymously and record the result in the release archive.

## Separate Apple Developer ID and notarization build

Provide an Apple Developer ID Application p12 with `CSC_LINK` and `CSC_KEY_PASSWORD` and set `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` and `DSH_DESKTOP_MACOS_TEAM_ID`. Set one Apple notarization credential group from the [upstream configuration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.5/apps/desktop/scripts/desktop-release-environment.mjs). The build imports the certificate into a temporary keychain and uses the upstream macOS runtime signing and notarization steps.

```sh
node apps/desktop-yourbuddy/build.mjs --upstream /tmp/yourbuddy-dsh --version 0.1.0 --release --feed https://updates.example.com/yourbuddy/mac-arm64/
```

Set `--feed` to the YourBuddy HTTPS directory that will serve the ZIP and update metadata. The build writes the signed app, DMG and update artifacts to the versioned directory under `apps/desktop/.desktop-build/targets/mac-arm64/artifacts/` and leaves publication to the release workflow.

### GitHub Actions for the Apple build

Prepare the bilingual release archive under `docs/releases/yourbuddy-electron-vX.Y.Z/` before building. The [Electron release workflow](../../.github/workflows/yourbuddy-electron-release.yml) runs from `master`. Set repository Secrets `CSC_LINK` (Base64 Developer ID Application p12) and `CSC_KEY_PASSWORD`. Set repository Variables `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` (the certificate name after the `Developer ID Application:` prefix) and `DSH_DESKTOP_MACOS_TEAM_ID`. For notarization, set Secrets `APPLE_ID` and `APPLE_APP_SPECIFIC_PASSWORD`, or `APPLE_API_KEY` (the `.p8` contents), `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`.

Run mode `build-candidate` with the target version. Download and install the verified workflow DMG, qualify the signed app and the upgrade path, and record the run ID and source SHA. Run `publish-candidate` with that version, run ID, and accepted source SHA. This publishes the immutable release assets and advances the dedicated `yourbuddy-electron-updater` feed.

The Apple workflow can change GitHub Latest. It publishes ZIP metadata without the Ed25519 release note required by `--dmg` clients. Keep this workflow separate from the single-DMG release channel.
