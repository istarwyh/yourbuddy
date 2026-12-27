# Ego Browser

English | [中文](ego-browser.zh.md)

YourBuddy includes [Ego Browser 0.18.0](https://github.com/omdsh-dev/dsh-ego-browser).

## Problem addressed

The agent can use the `ego_*` tools to work on sites that require a login or load content dynamically. You can watch the page and take over when needed.

## Usage

Ask the agent to open a public page. On an Apple Silicon Mac, YourBuddy Desktop first looks for the official Ego Lite app. If it is missing, choose **Install Ego Lite** (the default) or **Use Chrome** in the macOS dialog. If you confirm installation, YourBuddy downloads the app, installs it in `~/Applications` and opens it for setup.

**Ego Lite** opens the page in a task space with your existing Ego Lite sign-ins. Follow the agent in the Ego Lite window. YourBuddy leaves the app open and creates no Chrome profile.

**Chrome** is the fallback if you decline installation, the prompt times out, installation fails or Ego Lite is not ready. YourBuddy automatically detects an installed copy of Chrome, Chromium, Brave or Edge. Follow the page in the **Agent Browser** sidebar. The browser uses a separate profile, so you may need to sign in again.

Once YourBuddy selects Chrome, it keeps using it until restart. It does not switch browsers or replay actions mid-task. To try Ego Lite again, open it and finish setup. When your task ends, quit YourBuddy with **⌘Q** and reopen it.

In **Settings → Agent Browser**, you can set the Chrome path and idle timeout. A custom runtime script (`egoBin`) or explicit Chrome path (`chromePath`) takes precedence over automatic selection after restart.

## Reason for default inclusion

You can work with sites where you are already signed in or keep browser tasks in a separate profile.

## Delivery choice and trade-offs

YourBuddy ships the plugin and the fallback runtime from the same upstream commit. Both update with YourBuddy. Startup requires no npm or GitHub access. Installing the separate Ego Lite app requires a network connection.

The DMG excludes the Ego Lite app, Chromium and the optional FFmpeg download. The plugin uses GPL-3.0-only. The embedded Ego Lite runtime retains its MIT license.

## Limits

Browser automation can encounter expired logins, human-verification challenges, download restrictions and site-specific controls. If macOS asks for `DISPLAY` or Xvfb, update YourBuddy or disable the external Linux-only bundle. You do not need Xvfb on macOS.

Websites and browser profiles may contain sensitive data. Check the active page and account before continuing. Taking over the browser does not authorize the agent to publish, purchase or perform another consequential action without your instruction.
