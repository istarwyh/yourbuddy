# Workbench settings

English | [中文](settings.zh.md)

Personalize the interface and manage the desktop from one place.

Open the sidebar's **Account menu**, then choose **Settings**.

**YourBuddy Help** in the YourBuddy Desktop sidebar opens local guidance. See [download and update instructions](download.md) for the upgrade steps.

Under General, use Environment and permissions to inspect command availability, preview the shell environment and open macOS permission settings.

## Workbench identity

Open Settings → General → My workbench. Preview and save a sidebar name, image, new-session headline, and optional headline badge, or restore YourBuddy defaults. Empty text fields keep the localized headline and badge defaults. Identity is stored per Profile and survives reloads. It does not change the desktop icon, application name, or complete theme.

Open **Components and local statistics** to see workbench client startup time and the number of Pomodoro starts and resumes. Expand the list to inspect versions, runtime status and copy diagnostics. The Harbor plugin page also shows the bundled command, skill and dashboard status.

## Networking

Open Settings → General → Network proxy. Choose direct, system, or a custom fixed proxy. Custom mode requires HTTP and HTTPS addresses without embedded credentials. PAC and automatic proxy discovery are unsupported. A readable PEM certificate bundle can supplement system trust for enterprise networks; certificate verification remains enabled.

Test the desktop draft route and running Host route separately. Save and restart to activate a changed policy, then test again. Existing processes keep the previous policy until restart.

## Application lifecycle

In YourBuddy Desktop, open Settings → General → Application lifecycle to manage the bundled `dsh` command or restart after a plugin change. Harbor is included. YourBuddy prepares updates in the background. Check manually from the macOS YourBuddy Desktop menu.

Use the YourBuddy icon in the macOS menu bar to see the version, show the window, restart or quit. Under **When closing the window**, select **Ask every time**, **Hide window** or **Quit YourBuddy**. Tasks continue while the window is hidden.

In the Tauri edition, the lifecycle card also provides update checks, optional Harbor installation and **Enable terminal commands**. This last action adds the managed directory to future terminal sessions and preserves existing commands on your `PATH`.

These controls come from the first-party Personal Workbench plugin. Native runtime installation, terminal setup, restart, proxy, and updater operations require the desktop shell and are unavailable in standalone DSH Web.

See [downloads](download.md) for release availability and [troubleshooting](troubleshooting.md) for failures.

## Help and guides

The bottom of the sidebar offers getting started, default plugins, Extend Y8, troubleshooting, and feedback. A question-mark icon remains when the sidebar is collapsed. Guides open in an external browser while the session stays in place. If opening fails, copy the displayed address; guide content requires network access.
