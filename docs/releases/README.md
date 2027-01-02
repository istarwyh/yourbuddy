# Release notes and verification archives

English | [中文](README.zh.md)

This reference defines the repository record delivered with each release. It adds user-facing notes and reviewable evidence to the existing release procedures; it does not redefine versions, tags, build commands, registries, or approval settings.

## Version index

Add the newest release first after its archive exists in the tagged commit. Link the release identifier to its archived `README.md`, not to a moving branch.

| Release | Channel | User notes | Verification archive | Product status |
|---|---|---|---|---|
| [yourbuddy-electron-v0.6.0](yourbuddy-electron-v0.6.0/README.md) | YourBuddy Electron Desktop | Included | y8 creator workflows, shared edits and draft recovery | Apple Silicon DMG tested, publication pending |
| [yourbuddy-electron-v0.5.7](yourbuddy-electron-v0.5.7/README.md) | YourBuddy Electron Desktop | Included | WeChat article links and numbered references with y8 | Apple Silicon DMG published and verified |
| [yourbuddy-electron-v0.5.6](yourbuddy-electron-v0.5.6/README.md) | YourBuddy Electron Desktop | Included | WeChat draft preparation, backups and verification with y8 | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.5](yourbuddy-electron-v0.5.5/README.md) | YourBuddy Electron Desktop | Included | y8 command and Skill, two-way editing, installation and signed offer | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.4](yourbuddy-electron-v0.5.4/README.md) | YourBuddy Electron Desktop | Included | Native Ego Lite, installer, Chrome fallback, plugin source and signed offer | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.3](yourbuddy-electron-v0.5.3/README.md) | YourBuddy Electron Desktop | Included | Agent Browser settings, plugin source, installation and signed offer | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.2](yourbuddy-electron-v0.5.2/README.md) | YourBuddy Electron Desktop | Included | Side conversations, six defaults, native helper and update offer | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.1](yourbuddy-electron-v0.5.1/README.md) | YourBuddy Electron Desktop | Included | Shared session home, installed DMG and update offer | Single Apple Silicon DMG |
| [yourbuddy-electron-v0.5.0](yourbuddy-electron-v0.5.0/README.md) | YourBuddy Electron Desktop | Included | Refreshed DMG, plugin checks and cold restart | Single Apple Silicon DMG |
| [yourbuddy-v0.4.19](yourbuddy-v0.4.19/README.md) | YourBuddy desktop | Included | Source/GUI and public source ZIP checked; first native acceptance failed | Unpublished; native recovery pending |
| [yourbuddy-v0.4.18](yourbuddy-v0.4.18/README.md) | YourBuddy desktop | Included | Prepared and native acceptance, public assets and live website verified | Published |
| [yourbuddy-v0.4.17](yourbuddy-v0.4.17/README.md) | YourBuddy desktop | Included | Prepared/native acceptance, all public downloads/signatures, source ZIP and live website checked | Published; limits documented |
| [yourbuddy-v0.4.16](yourbuddy-v0.4.16/README.md) | YourBuddy desktop | Included | Complete-input preflight passed; release Settings lifecycle failure recorded | Failed before packaging/publication |
| [yourbuddy-v0.4.15](yourbuddy-v0.4.15/README.md) | YourBuddy desktop | Included | Source checks and the prepared peer-count failure are recorded; tag retained | Failed before artifact publication |
| [yourbuddy-v0.4.14](yourbuddy-v0.4.14/README.md) | YourBuddy desktop | Included | Failed required component fixture check; immutable tag retained | Failed before packaging/publication; follow-up 0.4.15 |
| [yourbuddy-v0.4.13](yourbuddy-v0.4.13/README.md) | YourBuddy desktop | Included | Native/browser acceptance and scoped public hashes/signatures recorded | Published; limits documented |
| [yourbuddy-v0.4.12](yourbuddy-v0.4.12/README.md) | YourBuddy desktop | Included | Native/browser acceptance and scoped public evidence recorded | Published; download limits documented |
| [yourbuddy-v0.4.11](yourbuddy-v0.4.11/README.md) | YourBuddy desktop | Included | Run 68 prepared/native acceptance, all 17 public downloads, hashes, signatures/feed, source ZIP and bilingual website checked | Published; remaining inventory/recovery scope recorded |
| [yourbuddy-v0.4.10](yourbuddy-v0.4.10/README.md) | YourBuddy desktop | Included | Run 67 prepared/native acceptance, all 17 public downloads, hashes, updater signatures/feed and bilingual website checked | Published; remaining native recovery scope recorded |
| [yourbuddy-v0.4.9](yourbuddy-v0.4.9/README.md) | YourBuddy desktop | Included | Run 66 prepared and native Offline results; remaining acceptance recorded | Published; verification archive partial |
| [yourbuddy-v0.4.8](yourbuddy-v0.4.8/README.md) | YourBuddy desktop | Included | Agent Browser styles, creator Library, public artifacts, signed Offline updater, and published-bundle replay recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.4.7](yourbuddy-v0.4.7/README.md) | YourBuddy desktop | Included | Offline automatic-update payload, source checks, workflow 37172836595, 16 public assets, selected hashes, stable updater metadata, and archive access recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.4.6](yourbuddy-v0.4.6/README.md) | YourBuddy desktop | Included | Official DSH record, release recovery, source checks, 14 public assets, hashes, updater metadata, latest channel, anonymous DMG access, and Bootstrap DMG integrity recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.4.5](yourbuddy-v0.4.5/README.md) | YourBuddy desktop | Included | Source checks and stale DSH release metadata failure recorded | Failed before artifact publication; superseded by 0.4.6 |
| [yourbuddy-v0.4.4](yourbuddy-v0.4.4/README.md) | YourBuddy desktop | Included | Issues #36-#38, Harbor 0.10.3, corrected product snapshot metadata, exact Bundle regression, 14 public assets, hashes, updater metadata, DMG integrity, and 30 MB gate recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.4.3](yourbuddy-v0.4.3/README.md) | YourBuddy desktop | Included | Pre-publication checks and the clean-checkout Harbor Python snapshot hash failure are recorded | Failed before artifact publication; superseded by 0.4.4 |
| [yourbuddy-v0.4.2](yourbuddy-v0.4.2/README.md) | YourBuddy desktop | Included | Better Sidebar startup hotfix and exact shipped-Bundle regression recorded | Release candidate; publication verification pending |
| [yourbuddy-v0.4.1](yourbuddy-v0.4.1/README.md) | YourBuddy desktop | Included | Issue #35 startup, optional-plugin activation, workbench layout, component signature, and 30 MB Bootstrap gate checks recorded | Published; Better Sidebar startup superseded by 0.4.2 |
| [yourbuddy-v0.4.0](yourbuddy-v0.4.0/README.md) | YourBuddy desktop | Included | Bootstrap and Offline channels, 30 MB gate, component checks, relocated Harbor smoke, 14 public assets, anonymous hashes, updater metadata, DMG integrity, and bilingual website recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.24](yourbuddy-v0.3.24/README.md) | YourBuddy desktop | Included | Cross-engine JSON containers, Session opening failure terminal state, retry action, published workflow, five public assets, independent downloads, hashes, and updater metadata recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.3.23](yourbuddy-v0.3.23/README.md) | YourBuddy desktop | Included | Source terminal lifecycle, retained Web replay, requested coverage removals, CI baseline failures, five public assets, checksums, updater metadata, and packaged-interaction limits recorded | Published and checked within stated limits |
| [yourbuddy-v0.3.22](yourbuddy-v0.3.22/README.md) | YourBuddy desktop | Included | Independently downloaded DMG, packaged headed browser, product-refresh regressions, Node.js 24 publication workflow, five assets, checksums, and updater metadata recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.3.21](yourbuddy-v0.3.21/README.md) | YourBuddy desktop | Included | Source, independently downloaded DMG, packaged headed macOS browser, five public assets, checksums, updater metadata, and website deployment recorded | Published and independently checked within stated limits |
| [yourbuddy-v0.3.20](yourbuddy-v0.3.20/README.md) | YourBuddy desktop | Included | Published workflow and five assets recorded; later first use found the macOS Agent Browser runtime defect | Published, Agent Browser superseded by 0.3.21 |
| [yourbuddy-v0.3.19](yourbuddy-v0.3.19/README.md) | YourBuddy desktop | Included | Source checks and clean-checkout snapshot-hash failure recorded | Failed before artifact publication; superseded by 0.3.20 |
| [yourbuddy-v0.3.18](yourbuddy-v0.3.18/README.md) | YourBuddy desktop | Included | Published workflow, five public attachments, stable updater metadata, duration, and retained native-install limits recorded | Published within the stated scope |
| [yourbuddy-v0.3.17](yourbuddy-v0.3.17/README.md) | YourBuddy desktop | Included | Complete within stated limits; source, CI, public files, updater signature, App identity, product sources, relocated runtime, website, and downloadable archive recorded; native startup remains unverified | Published and independently verified within stated limits |
| [yourbuddy-v0.3.16](yourbuddy-v0.3.16/README.md) | YourBuddy desktop | Included | Partial; source, assembled-browser, public files, updater signature, App identity, product source records, relocated runtime, website, and downloadable archive recorded; interaction recording pending | Published and independently verified within stated limits |
| [yourbuddy-v0.3.15](yourbuddy-v0.3.15/README.md) | YourBuddy desktop | Included | Complete within stated limits; source, public files, updater signature, App identity, generated publisher modules, product source records, relocated runtime, website, and downloadable archive recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.14](yourbuddy-v0.3.14/README.md) | YourBuddy desktop | Included | Pre-publication checks and clean-checkout failure evidence retained | Failed before artifact publication; superseded by 0.3.15 |
| [yourbuddy-v0.3.13](yourbuddy-v0.3.13/README.md) | YourBuddy desktop | Included | Pre-publication checks and failed workflow evidence retained | Failed before artifact publication; superseded by 0.3.15 |
| [yourbuddy-v0.3.12](yourbuddy-v0.3.12/README.md) | YourBuddy desktop | Included | Complete; records Harbor 0.9.8 root cause, source and public-package regressions, public files, updater signature, packaged Adapter, website, and downloadable archive; a fresh packaged Historical Job remains unverified | Published and independently verified within the stated scope |
| [yourbuddy-v0.3.11](yourbuddy-v0.3.11/README.md) | YourBuddy desktop | Included | Complete; records source, CI, public files, updater signature, App identity, Oil Creator source record, relocated runtime, website, downloadable archive, and retained native-startup, packaged-WebView, OAuth, optional-integration, and real-model limits | Published and independently verified within the stated scope |
| [yourbuddy-v0.3.10](yourbuddy-v0.3.10/README.md) | YourBuddy desktop | Included | Complete; source, CI, public files, updater signature, App identity, product source records, relocated runtime, website, downloadable archive, and retained native-startup, packaged-WebView, OAuth, and real-model limits recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.9](yourbuddy-v0.3.9/README.md) | YourBuddy desktop | Included | Complete; source, screenshot, CI, public files, updater signature, App identity, relocated runtime, website, downloadable archive, and retained native-startup, packaged-WebView, OAuth, and real-model limits recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.8](yourbuddy-v0.3.8/README.md) | YourBuddy desktop | Included | Complete; source, CI, public files, updater signature, App identity, relocated runtime, website, downloadable archive, and retained native-startup, packaged-WebView, OAuth, and real-model limits recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.7](yourbuddy-v0.3.7/README.md) | YourBuddy desktop | Included | Complete; source, CI, screenshot, public files, updater signature, App identity, source-record patches, relocated runtime, website, downloadable archive, and native-startup skip recorded | Published and independently verified within stated limits |
| [yourbuddy-v0.3.6](yourbuddy-v0.3.6/README.md) | YourBuddy desktop | Included | Complete; source, CI, public files, updater signature, App identity, relocated runtime, website, downloadable archive, and native-startup skip recorded; retained product limits remain explicit | Published and independently verified within stated limits |
| [yourbuddy-v0.3.5](yourbuddy-v0.3.5/README.md) | YourBuddy desktop | Included | Complete; source, CI, public files, updater signature, App identity, relocated runtime, website, downloadable archive, and native-startup skip recorded; installed WebView and real OAuth limits retained | Published and independently verified within stated limits |
| [yourbuddy-v0.3.4](yourbuddy-v0.3.4/README.md) | YourBuddy desktop | Included | Complete; seven historical source images, public artifacts, updater signature, relocated runtime, isolated startup, website, and downloadable archive recorded; visual-window limits retained | Published and independently verified within stated limits |
| [yourbuddy-v0.3.3](yourbuddy-v0.3.3/README.md) | YourBuddy desktop | Included | Public assets, checksums, updater metadata, and authenticated boot recorded; visual window and updater-install limits retained | Published and independently verified within stated limits |
| [yourbuddy-v0.3.2](yourbuddy-v0.3.2/README.md) | YourBuddy desktop | Included | Complete; immutable evidence and verified download available; live-browser limitation retained | Published and independently verified |
| [yourbuddy-v0.3.1](yourbuddy-v0.3.1/README.md) | YourBuddy desktop | Included | Complete; immutable evidence and verification download available | Published and independently verified |
| [yourbuddy-v0.3.0](yourbuddy-v0.3.0/README.md) | YourBuddy desktop | Included | Pre-publication and failure evidence retained | Failed before artifact publication; superseded by 0.3.1 |

Use the [copyable release directory](_template/README.md) for the first entry.

## Existing release channels

The channel owners remain authoritative for versions, commands, and publication. Name an archive directory after the exact release tag so independent version lines cannot collide: `docs/releases/<release-tag>/`.

| Channel | Release identifier | Existing procedure | Publication to verify |
|---|---|---|---|
| YourBuddy Electron desktop | `yourbuddy-electron-vX.Y.Z` | [Electron release guide](../../apps/desktop-yourbuddy/README.md) and [release workflow](../../.github/workflows/yourbuddy-electron-release.yml) | Standalone DMG, or notarized DMG plus signed artifacts and a verified Electron update feed |
| YourBuddy Tauri desktop | `yourbuddy-vX.Y.Z` | [Desktop release guide](../../apps/desktop-tauri/README.md) and [macOS workflow](../../.github/workflows/desktop-release.yml) | GitHub Release DMG, signed updater archive and signature, `SHA256SUMS.txt`, and the stable updater manifest |
| DSH packages and documentation | `dsh-vX.Y.Z` | [npm pack workflow](../../.github/workflows/release.yml), [manual npm publication](../../.github/workflows/release-publish.yml), and [documentation deployment](../../.github/workflows/docs-pages.yml) | Published npm versions and files, an installed-package smoke, and the reachable documentation site |
| Vendored Cordis packages | `vendor-<package>-vX.Y.Z` | [Vendor pack workflow](../../.github/workflows/release-vendor.yml) and [manual npm publication](../../.github/workflows/release-vendor-publish.yml) | Each intended npm package version and its registry integrity |
| Python SDK and runtime | `python-vX.Y.Z` | [Python contributor guide](../../python/development.md), [GitHub publication](../../.github/workflows/python-release.yml), and [GitLab publication](../../.gitlab-ci.yml) | The SDK and all intended runtime wheels in each selected PyPI registry, followed by an installed-wheel smoke |

A channel that is not part of a release is marked not applicable in that version page. Do not run unrelated release families to make the archive appear complete.

The YourBuddy product site points to GitHub's stable latest-release and release-history URLs, so an ordinary desktop release does not require a website commit or deployment. Update the site only when product guidance changes; the website and SDK documentation workflows remain separate from desktop artifact publication.

## Per-release archive

For YourBuddy Tauri, run `pnpm release:yourbuddy:prepare -- X.Y.Z` on a clean `master`; it updates the version sources and creates the bilingual archive, indexes, pairing records, and release-notes draft without network access. Replace every generated `TODO` before publication. Other channels copy `docs/releases/_template/` to `docs/releases/<release-tag>/`. Keep `README.md`, `README.zh.md`, and their pairing record together; create `screenshots/` and `evidence/` only when they contain useful material.

```text
docs/releases/<release-tag>/
  README.md
  README.zh.md
  README.i18n.yaml
  screenshots/
  evidence/
```

The version page is the source of truth for the complete verification report. A channel-specific release note may repeat the short user summary that its UI needs, then links to this archive at the immutable evidence commit.

## User-facing release notes

Lead with four answers: what changed, what user problem it solves, where the user finds it, and how to experience it. Use product language and observable behavior before implementation names or commit history.

When applicable, state installation or upgrade steps, supported platforms and versions, migration or data effects, compatibility constraints, and known limitations. Omitting a section means it is not applicable, not that it was silently verified.

## Evidence record

Each verification scenario records:

- date, local time, and time zone;
- exact release identifier, version, and commit;
- environment, including OS, architecture, relevant dependencies, and external services;
- build under test: source checkout, locally built package, release candidate, or formally published product;
- evidence origin: this release's run or clearly labelled historical material;
- data classification: synthetic or sanitized real data;
- model or service classification: mock, controlled service, or named real provider;
- numbered actions, expected result, actual result, and status;
- relative evidence links and any failure, recovery action, skip reason, or unverified scope.

Use `passed`, `failed`, `skipped`, or `not verified` as scenario status. A source test does not validate a formal installer, a mock does not validate a real provider, and a component test does not validate the complete product journey. State only the claim directly supported by the recorded observation.

For a desktop release that changes a `WebviewUrl::External` shell, runtime capability, permission, or application command, a JavaScript `invoke` stub is bridge evidence only. Record the real Tauri Runtime Authority result and exercise every affected control from the packaged WebView; missing packaged coverage stays in unverified scope and cannot support a claim that those controls passed.

## Screenshots, logs, and sensitive data

Capture useful states such as before the action, in progress, the result, and failure recovery when they help another person assess the journey. There is no screenshot quota: non-UI changes may rely on command output, logs, checksums, package metadata, or downloadable artifact evidence instead.

Use readable PNG or WebP files with short captions and relative links. Store bounded text logs with the command, exit status, and relevant output; link source and CI runs with commit- or run-specific URLs. Historical screenshots remain labelled historical and never count as a current run.

Inspect every file before commit or upload. Credentials, tokens, account identifiers, personal information, private business content, proxy credentials, and private paths must not enter Git history or release attachments. Create a sanitized derivative outside the repository and add only that derivative; never add a sensitive original and attempt to remove it later.

## Publication and immutable links

Before tagging, complete the version archive, update this index, check every relative link and rendered image, and confirm that an extracted download contains the documented files. The existing documentation checks may help with Markdown integrity, but they do not prove the release or the recorded product behavior.

Use the existing channel's attachment mechanism for a dedicated `<release-tag>-verification.zip` when one exists. Otherwise, link the automatically downloadable source archive for the immutable tag and state that the verification folder is inside it. The public release page links the gallery and archive at the commit that contains them; it does not link a moving branch.

After publication, verify the product at its actual destination: download and inspect or install desktop assets, query and install npm or PyPI packages, and open the deployed documentation as applicable. Record the public URLs, filenames, versions, hashes, updater metadata, and installed behavior that were actually checked. A green workflow or an uploaded workflow artifact alone is not publication proof.

Never move a public tag or replace a published installer to repair its archive. Publish a new version when released bytes or user-visible claims need correction.

## Delivery status

Every version page and handoff reports these independently:

- **Product publication status:** which channels and product files are actually downloadable or installable, failed, or not applicable.
- **Verification archive status:** complete, partial, or missing, with the evidence commit and download location when available; a partial or missing archive lists each outstanding item and its next step when known.
- **Website synchronization status:** for YourBuddy, pending, deployed but not verified, deployed and verified, or failed, with the site commit, workflow run, live URLs, and outstanding checks; mark unrelated channels not applicable.
- **Unverified scope:** every skipped, failed, historical-only, source-only, platform-specific, mock-only, or otherwise untested claim.

The checklist belongs to the copied version page. Keep the shared [_template](_template/README.md) unchecked so it never masquerades as evidence for a release.

## Process scope

This is a documentation and evidence convention. It adds no custom validation script, CI requirement, manual approval, credential flow, or duplicate release command.
