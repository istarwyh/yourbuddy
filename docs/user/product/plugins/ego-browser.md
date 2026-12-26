# Ego Browser

English | [中文](ego-browser.zh.md)

YourBuddy includes [Ego Browser 0.18.0](https://github.com/omdsh-dev/dsh-ego-browser).

## Problem addressed

Agents can operate a real Chromium browser through focused `ego_*` tools while the user watches the active page and takes over interaction when needed.

## Usage

Ask the agent to open a page and follow its actions in the Agent Browser sidebar. In Settings, open Agent Browser to adjust the browser path and idle timeout. On macOS the plugin uses a local installation of Chrome, Chromium, Brave or Edge. It needs no separate Ego Lite or Xvfb installation.

## Reason for default inclusion

It makes login-dependent and dynamically rendered websites usable from the workbench while keeping browser activity visible for human review and intervention.

## Delivery choice and trade-offs

YourBuddy packages the plugin and its Ego Lite runtime from the same upstream commit. Plugin updates ship with the application. Startup requires no npm or GitHub access. Desktop keeps the browser launcher, preview worker and Chrome extension outside the application archive so native processes can read them.

The application excludes Chromium and the optional FFmpeg download. The plugin uses GPL-3.0-only. The embedded Ego Lite runtime retains its MIT license.

## Limits

Browser automation can encounter login expiry, human-verification challenges, download restrictions, and site-specific controls. A macOS error that asks for `DISPLAY` or Xvfb identifies an outdated or externally supplied Linux-only host; update YourBuddy or disable the external bundle instead of installing Xvfb. Taking over the browser does not grant the agent permission to publish, purchase, or perform another consequential action without the user's instruction. Websites and browser profiles may contain sensitive account data, so review the active page and account before continuing.
