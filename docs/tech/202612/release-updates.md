---
description: "How YourBuddy will track DeepSeek Harness Desktop releases and automatically update users to a qualified product build."
---

# Continuous compatibility and automatic updates for YourBuddy

English | [中文](release-updates.zh.md)

## Product behavior

Install the first YourBuddy Electron release on a clean machine from its complete DMG. It requires no previous YourBuddy installation or data. From that release onward, YourBuddy owns routine upgrades. The app checks its own release channel, downloads a complete qualified update in the background and applies it at the next safe quit or launch. The user can restart now or defer. On reopening, the same workbench, sessions and plugin choices are available. Each update carries a single YourBuddy product version covering the desktop, Host, runtimes, presets and bundled plugins. [Product packaging](README.md)

This design starts with the Apple Silicon channel. A newly published DSH version triggers work for the YourBuddy release system. Users see it only after the assembled product passes compatibility checks and is promoted. The release workflow and automatic installation policy below are proposed deliverables.

## From an upstream release to a YourBuddy update

| Step | Proposed automation | Failure handling |
|---|---|---|
| Discover | Run a scheduled job in YourBuddy CI, initially daily, with a manual catch-up trigger. Compare official releases, their resolved tags and target-platform Desktop publication with the last qualified inputs. Pick stable candidates for routine tracking and evaluate newer RCs on the pilot line. The 0.3.0-rc.1 baseline is an explicit RC choice. Track plugin-only fixes as independent candidate inputs. | Record the last successful poll and retry missed releases. Keep the last qualified Electron release available during a failed poll. |
| Assemble | Create or refresh one compatibility PR per distinct input set. Pin DSH and its Desktop Host together, refresh affected plugins, reapply the product patches and resolve platform assets on CI. Record the upstream revision, plugin lock, patch revisions, supported starting Electron releases and YourBuddy SemVer in the release record. | A duplicate trigger reuses the same candidate. A patch conflict, incompatible API or missing dependency stays with the responsible maintainer. The user channel continues to serve its current build. [Extension decisions](extensions.md) |
| Qualify | Build the arm64 DMG and updater artifact from the same app. Qualify the first release with an offline clean install, a new session and the bundled plugins. For each later release, update a supported installed Electron version, resume a session created there, exercise the bundled plugins and run recovery. Use an authorized test account for the separate provider smoke. Record the exact signed candidate and platform used. | Treat a failure to resume a required preset, preserve a user setting or start the Host as a failed candidate. Fix the input or provide a tested replacement and repeat the affected checks on the final signed build. |
| Publish | Upload immutable artifacts and check their availability before advertising the new version. Offer the signed build first to a fixed pilot cohort within the product channel. After real installation, session continuation and recovery checks pass with no blocking defect, the release policy automatically widens eligibility for the same artifact. Store each channel’s current target, previous good build and rollout progress. Serialize changes per channel and platform. | A stale parallel job cannot overwrite a newer promotion. Stop expansion if a signed update fails to install, reopen or recover data. Snapshot and publish separate records for artifact availability, feed state and installed-app health. [Upstream rollout workflow](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/.github/workflows/desktop-rollout.yml) |

Track the newest eligible upstream version, the candidate in testing, and the version actually offered to users. If they differ, the release record carries the blocking test or patch, its owner and the last successful installed upgrade. A later upstream fix can supersede a blocked candidate. If the updater offers an upgrade across several Electron releases, exercise that route with data from each supported Electron starting version.

## Electron client update behavior

Upstream rc.1 already checks for updates in the background and coordinates Host shutdown. Its ordinary automatic check only reports availability. A click starts the transfer, a second action confirms restart, and ordinary quit leaves the update uninstalled. YourBuddy needs a small product-specific change to download and apply ordinary updates automatically through the existing coordinator. [Upstream update behavior](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/README.md#updates) · [Update coordinator](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/apps/desktop/src/update-coordinator.ts)

1. **Discover and prepare.** Check the YourBuddy channel after startup and when connectivity returns, with bounded backoff and one in-flight transfer per product version. Download the qualified signed app update while the current app keeps running. Reuse a complete verified download after restart. On a broken transfer, insufficient space or signature failure, keep the installed app available, release temporary resources and retry when appropriate.
2. **Wait for a safe moment.** Show the prepared update with “Restart now” and “Later”. By default, install on the next normal quit or before opening the workspace on the next launch. Reuse Host admission locking, request draining and a final task check. Active agents, queued input, approval waits, running or stopping jobs, unflushed writes or unknown activity defer the switch. Do not wake a closed app just to apply an ordinary update.
3. **Commit and reopen.** Recheck that the prepared target is still eligible for this platform and rollout before replacement. Apply the matched application and plugin set as one release. Journal the old version, target version, update stage and data snapshot if a migration is necessary. Mark success only when the new Host is ready, the workbench opens, required presets and plugin rows load, and existing sessions can be read.
4. **Recover without losing work.** Incomplete downloads leave the current app in service. On failed installation or first boot, suppress another immediate attempt at the same broken target and recover the previous runnable build with its compatible data or enter native recovery. Preserve work created on the new version before any rollback. After an incident, ship a corrected build with a higher YourBuddy version to clients that already upgraded.

Channel withdrawal needs a client-side check too. Freezing a rollout stops new cohorts. For a target that must no longer install, the release service withdraws that target and the client discards its staged update when it learns of withdrawal. When eligibility cannot be confirmed, defer replacing the installed app. An already installed version needs a corrective release or its tested recovery route.

## Release acceptance

| Scenario | Passing result |
|---|---|
| An upstream candidate breaks a default plugin | CI identifies the affected workflow. The published stable feed and already installed apps stay on the qualified version. A fixed candidate can resume rollout without duplicating a release. |
| Two successive releases after the first Electron install | Install release N on a clean Mac, create a session with an attachment, change a setting and disable a bundled plugin. Update in the app from N to N+1 with a plugin-only change, then from N+1 to N+2 with a new DSH version. Confirm the session resumes, the attachment opens, the setting and disabled state persist, and the workbench reopens after both updates. After the first install, count zero visits to the download page and zero manual plugin installations. |
| A running task, an offline machine and an interrupted update | On Electron the task finishes under the old version. Offline operation remains available. After reconnecting, a repeated check joins the existing transfer. An interrupted install can recover from its journal and keeps the session and attachment created on the prior Electron release readable. |
| Rollout withdrawn or unhealthy first boot | An uninstalled withdrawn target is no longer applied. A failed first boot offers recovery without a restart loop. Users who already wrote data on the new version can recover that work. Record this separately from download and updater exit status. |
