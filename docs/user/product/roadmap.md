# Where we go next

English | [中文](roadmap.zh.md)

Improve the work people can complete and verify. These are candidate directions, not delivery-date promises.

| Direction | Status | What completion looks like |
|---|---|---|
| First-use journey | In progress | A supported Mac can install an actual release, connect a model, create a file, and follow matching troubleshooting |
| Explain the default composition | In progress | Users can identify plugin sources, optional capabilities, installation failures, and update relationships |
| Repeatable improvement | Candidate | A sanitized real case links historical diagnosis to reviewed failures, a fixed baseline, and a comparable regression report |
| Wider platform support | Exploring | Real installation, runtime, plugin, update, and uninstall journeys pass on each advertised platform |
| Richer personalization and team use | Exploring | Concrete users and repeatable tasks justify each feature and its maintenance cost |
| Plugin development guidance | In progress | Professionals complete a small plugin with explicit environment prerequisites and find the tutorial through Help |
| Team reuse examples | Candidate | A non-author uses the same plugin version and acceptance example without the author's account or directory |

## Existing foundations

YourBuddy Desktop for Apple Silicon includes the runtime and default plugins in [one DMG](download.md). The app downloads updates in the background and installs them on normal quit when tasks are idle. On wide screens, the [workbench](plugins/better-sidebar.md) opens in the center with chat on the right. Collapse the workbench for full-width chat.

Starting with 0.5.1, opening the original project restores access to compatible Tauri sessions and local attachments. The separate 0.5.0 files stay on disk and do not appear in the session list. See [data folders and recovery](troubleshooting.md) and [release verification](releases.md).

## What is not promised

No delivery dates are committed for Windows, Linux, mobile clients, cloud synchronization, team permissions, full themes, or unattended self-deployment. Apple signing and notarization need separate distribution work. Image workspace export also depends on policy-aware binary file support.

[Share a concrete task or obstacle](https://github.com/istarwyh/yourbuddy/issues) to help prioritize. Completed directions will link to a release and verifiable user outcome.

Further development tools depend on observed blockers: improve guidance and examples first, then decide whether a tool is needed. Separate development instances, project managers, and automatic packaging are not default commitments. See [Extend Y8](develop.md) for the current path.
