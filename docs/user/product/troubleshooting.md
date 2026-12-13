# Troubleshooting

English | [中文](troubleshooting.zh.md)

Start with the failing operation and keep its diagnostic message.

| Symptom | Check next |
|---|---|
| Input is unavailable | Select a workspace before starting a session |
| Previous sessions are missing | Check the app version, macOS account and original project folder. See [session history](download.md) |
| Model request fails | Check the selected model, login or credentials, quota, and network status |
| A generated file is missing | Inspect the session directory and actual tool result, not only the assistant summary |
| Context Doctor is absent | Create an existing session; a new session without an identifier has no session-level audit control |
| A plugin installs but has no UI | Check the target profile (`profiles/desktop` for YourBuddy Desktop or `profiles/web` for Tauri), then restart through Application lifecycle |
| Side Chat reports `pluginManager/listBundles expected 1 argument(s), got 0` | [Update](download.md) to 0.5.2 or later. If **Side conversations** is off, choose **Install and enable** in the workbench. [Send a message in the main conversation first](plugins/better-sidebar.md). |
| The microphone or speaker is unavailable, or an agent cannot control apps | Check [plugin settings and permissions](plugins/index.md). Voice input needs microphone access. Read aloud needs DeepSeek credentials. Computer use needs separate macOS permissions. |
| Marketplace install is disabled | The npm package may lack unambiguous Bundle metadata; a GitHub topic alone is insufficient |
| A proxy test succeeds but requests still fail | Inspect both desktop and Host results; save, restart, and retest changed settings |
| Harbor has no history | Use the exact directory containing completed business sessions, or supply explicit tasks |
| An evaluation is unscored | Read evidence and coverage; insufficient evidence can cause legitimate abstention |
| A help page does not open | For the Tauri Help menu, copy the address and check network access in a browser. YourBuddy Desktop provides local Help |
| A development tutorial cannot find the plugin | Use the tutorial's absolute path and run the command from a prepared DSH source checkout |

To check the six official plugins, open [Components and local statistics](settings.md) and expand the component list to inspect versions and runtime status.

## Startup and system prompts

Preserve startup diagnostics when runtime preparation fails. Do not delete the application data directory as a first troubleshooting step. Follow the selected release's system-opening instructions if macOS prompts you. In YourBuddy Desktop, the startup recovery dialog offers a restart with third-party plugins disabled.

## Data directories

In Finder, choose **Go → Go to Folder** and enter `~/Library/Application Support/`. Back up both folders before switching versions. Keep their contents separate.

| Directory | Contents |
|---|---|
| `YourBuddy/dsh-home` | Starting with 0.5.1, YourBuddy Desktop and Tauri share `sessions` and `attachments`. Each app has its own plugin profile. |
| `YourBuddy Desktop/dsh-home` | YourBuddy Desktop 0.5.0 sessions and plugin settings. Open them with the original 0.5.0 app. |
| `YourBuddy Desktop/electron-user-data` | Native window preferences, browser data and update state. |

Project outputs remain in the selected workspace.

## Share useful evidence

Include application version, operating system and architecture, the failed operation, and the visible error. Remove credentials, private task text, and sensitive file paths.

Use [model setup](models.md), [settings](settings.md), or the relevant [plugin page](plugins/index.md) for detailed prerequisites. [Report an issue](https://github.com/istarwyh/yourbuddy/issues).
