# YourBuddy product notices

YourBuddy is a product fork of DeepSeek Harness and the Sakana desktop distribution. Their source remains covered by the repository's MIT license and original DeepSeek copyright notice.

YourBuddy Desktop includes the signed Apple Silicon helper from the matching [DeepSeek Computer Use package](https://www.npmjs.com/package/@deepseek-ai/dsh-cua-macos). Its icon, driver and frame forwarding licenses are in `DSH Computer Use.app/Contents/Resources`.

The bundled `dsh-harbor-evolution` plugin and `harbor-dsh-evolution` adapter are distributed under the MIT license by istarwyh. Their licenses are included in `apps/desktop-tauri/product/harbor-evolution` and `apps/desktop-tauri/product/harbor-python`; Python package metadata and licenses are also preserved inside the bundled environment.

The bundled Codex Auth, Better Sidebar, Ego Browser, Plugin Marketplace, Pomodoro, and Oil Creator snapshots are distributed under the MIT license by their upstream contributors at [suntianc/dsh-codex-auth](https://github.com/suntianc/dsh-codex-auth), [omdsh-dev/DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar), [Fisfzy/dsh-ego-browser](https://github.com/Fisfzy/dsh-ego-browser), [Scorp1o117/dsh-plugin-marketplace](https://github.com/Scorp1o117/dsh-plugin-marketplace), [istarwyh/dsh-pomodoro](https://github.com/istarwyh/dsh-pomodoro), and [oil-oil/dsh-oil-creator](https://github.com/oil-oil/dsh-oil-creator). The Context Doctor snapshot is distributed under its upstream BSD-3-Clause license at [Zhenyu98/dsh-context-doctor](https://github.com/Zhenyu98/dsh-context-doctor). Each committed external snapshot retains its published license and records its exact archive, integrity value, upstream tree hash, local metadata changes, and committed tree hash in `YOURBUDDY_UPSTREAM.json`.

The bundled Media Desk and Context Insights snapshots retain their upstream MIT and Apache-2.0 licenses, respectively. [dsh-media-desk](https://github.com/woniuniuniu/dsh-media-desk), [dsh-context](https://github.com/bowenliang123/dsh-context).

Context Doctor carries its BSD-3-Clause license in `dsh-context-doctor/LICENSE`. The YourBuddy Design adapter includes [baoyu-design](https://github.com/JimLiu/baoyu-design) 2.11.1. See the bundled `dsh-claude-design` and `dsh-claude-artifacts` packages for their licenses and notices. The upstream notice distinguishes the maintainer's MIT code from Anthropic-origin material without a published license and separately credited third-party components. The editor includes its third-party license inventory.

Tauri, Rust crates, Node packages, Python packages, and their transitive dependencies retain their respective licenses. [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) remains the generated notice inventory for the Harness package closure.
