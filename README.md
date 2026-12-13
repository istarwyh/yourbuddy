# YourBuddy Desktop

English | [中文](README.zh.md)

<img src="apps/desktop-tauri/app-icon.png" width="96" height="96" alt="YourBuddy" />

YourBuddy packages [DeepSeek Harness Desktop](https://github.com/deepseek-ai/deepseek-harness), its runtime and [bundled plugins](docs/user/product/plugins/index.md) in one DMG for Apple Silicon Macs. On wide screens, files, previews and tools open in the center with chat on the right. Press **⌥⌘B** to collapse the workbench or bring it back.

[Download the latest release](https://github.com/istarwyh/yourbuddy/releases/latest) · [Website](https://istarwyh.github.io/yourbuddy/en/) · [中文官网](https://istarwyh.github.io/yourbuddy/) · [Report an issue](https://github.com/istarwyh/yourbuddy/issues)

## Quick start

1. Open the DMG and drag **YourBuddy Desktop.app** into **Applications**. The current release uses ad-hoc signing and has no Apple notarization. Read the [installation guide](docs/user/product/download.md) and release notes before opening it.
2. Launch the app from **Applications**. You can open a local workspace offline. Connect a model account before making online requests.
3. YourBuddy checks for newer stable releases and downloads the full update in the background. Once it is ready, let tasks finish and quit with **⌘Q** to install. You can also choose **YourBuddy Desktop → Check for Updates**.

If your 0.5.0 build has no update command, replace it from the current DMG once. Starting with 0.5.1, YourBuddy Desktop opens compatible Tauri sessions in place. Sessions from the separate 0.5.0 directory stay on disk and do not appear in the new app. See [session storage](docs/user/product/troubleshooting.md).

## Repository guide

| Path | Purpose |
| --- | --- |
| [Desktop packaging](apps/desktop-yourbuddy/README.md) | Build the Electron app, test upgrades and sign a release. |
| [Desktop integration](docs/tech/202612/README.md) | Track the pinned upstream desktop and the YourBuddy extensions. |
| [Release archive](docs/releases/README.md) | Find tested versions, checksums and known limitations. |
| [Applications](apps/) and [packages](packages/README.md) | Explore the CLI, Web UI and framework packages. |
| [Configuration](config/README.md), [scripts](scripts/) and [workflows](.github/) | Find build, testing and automation tools. |
| [Legacy Tauri app](apps/desktop-tauri/README.md) | See the earlier desktop implementation based on [Sakana-yuyu’s distribution](https://github.com/Sakana-yuyu/deepseek-harness-desktop). |

<a id="run"></a>

## Run the DSH Web UI

With Node.js installed, start the upstream Web UI in a terminal.

```sh
npx @deepseek-ai/dsh web
```

<a id="run-from-source"></a>

### Run from source

For Web development, follow the [development prerequisites](docs/development.md) and run the following commands. To build the desktop DMG, use the [desktop packaging guide](apps/desktop-yourbuddy/README.md).

```sh
git clone https://github.com/istarwyh/yourbuddy.git
cd yourbuddy
pnpm install
pnpm run build
pnpm run start:web
```

## Contributing and licensing

See the [contribution guide](.github/CONTRIBUTING.md), [architecture](docs/architecture.md), [safety guidance](docs/project/SAFETY.md) and [brand guidelines](docs/brand/BRAND_GUIDELINES.md).

The project uses the [MIT license](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) and [YourBuddy notices](YOURBUDDY_NOTICES.md) for the licenses and attribution of bundled components.
