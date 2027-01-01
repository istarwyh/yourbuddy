# YourBuddy Desktop 0.5.6

English | [中文](README.zh.md)

## User notes

Ask your local agent to format a blog post for a WeChat Official Account and show a phone-width preview. No WeChat credentials are needed for that step. When you want a draft, ask the agent to reuse the existing draft, save a backup and compare the saved copy against the local version. Check the report for missing links, reordered images and changes to text, tables, code or formulas.

A successful save can still fail verification. Reopen the draft before retrying a write and preview it on a phone before publication. The [WeChat workflow](../../user/product/plugins/oil-creator.md) uses your local `wechat-publisher` configuration for API calls. Use the signed-in editor for native videos, multi-article drafts or publication history when the account lacks API access. The `y8` commands cannot publish or send mass messages.

### Install or upgrade

On an Apple Silicon Mac, copy YourBuddy Desktop from the DMG to Applications. To update from 0.5.5, let the update and active tasks finish, quit with **⌘Q**, then reopen Desktop. Follow the [y8 setup guide](../../user/product/download.md), reload the Skill in your agent and keep Desktop running. In Terminal, check for `wechat.*` operations and inspect the local formatting options.

```sh
~/.local/bin/y8 capabilities --json
~/.local/bin/y8 describe wechat.article.prepare --json
```

**By default, every process under the same Mac account can read and edit drafts while Desktop is running.** This includes WeChat operations when credentials are configured. Choose **Read only** or **Off** in Settings → General → YourBuddy CLI to limit access.

The publisher reuses tokens, body images and covers only for the same Official Account. On first use after upgrading, it fetches a fresh token or uploads the asset again if an older cache entry lacks an account identifier. Existing drafts and history stay intact.

If an agent encounters a y8 problem, it should first collect a minimal reproduction, include the numeric `error.wechatCode` if available, remove private details and search [YourBuddy issues](https://github.com/istarwyh/yourbuddy/issues) for duplicates. With permission, it can add evidence to an existing report or open a new `[y8]` issue. Otherwise it should keep a local report for review.

## Verification

The `yourbuddy-electron-v0.5.6` [product source](https://github.com/istarwyh/yourbuddy/commit/6fc85745dae70ef3c52713dcb640489d5cf8840a) was prepared on macOS 27.3 arm64, Node.js 26.1.0 and [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json). [Commands, inputs and results](checks.txt)

| Scenario | Status | Evidence |
|---|---|---|
| DMG installation | Passed | All nine checks passed, including a simulated upgrade from 0.5.5, loopback sign-in, cold restart with a scheduled Media Desk draft and signature verification. |
| WeChat drafts | Passed | [Source tests](../../../apps/desktop-yourbuddy/product/cli/wechat/drafts.test.mjs) and an isolated Host with simulated WeChat responses covered missing links, image order, duplicate prevention, backups and stale edits. The regression for [issue #156](https://github.com/istarwyh/yourbuddy/issues/156) distinguished joined words from formatting whitespace. A failed read after a successful save returned `saved: true` and `verified: false`. |
| Packaged CLI | Passed | The [CLI smoke test](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs) checked offline article preparation, read-only verification and [access changes](screenshots/cli-access.png). The [Library editor](screenshots/library.png) refreshed after a CLI write and retained conflicting edits. |
| Browser source | Passed | All 272 checksums in the [Ego Browser source bundle](yourbuddy-0.5.6-ego-browser-0.18.0-source.tar.gz) passed. Offline packaging and a TypeScript rebuild produced identical plugin archives. [Third-party notices](../../../YOURBUDDY_NOTICES.md) |
| Website | Passed | The local production build passed 73 tests and verified links and assets across 63 product pages, including both languages of the download and Oil Creator guides. |

## Delivery status

**Product.** The [0.5.6 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.6) provides one Apple Silicon DMG. The app uses ad-hoc signing without Apple notarization. The public download passed verification.

**Archive.** The [tag source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.6.zip) includes this directory. The signed update offer selected the tested DMG for 0.5.4 and 0.5.5, and offered no update to 0.5.6 or 0.5.7.

**Website.** [Deployment 53123607180](https://github.com/istarwyh/yourbuddy/actions/runs/53123607180) published commit [72b96bd](https://github.com/istarwyh/yourbuddy/commit/72b96bd50915dbe26d30197735babc91f84b6c56). The live download guides in [Chinese](https://istarwyh.github.io/yourbuddy/download/) and [English](https://istarwyh.github.io/yourbuddy/en/download/) explain how to report issues. The [Chinese](https://istarwyh.github.io/yourbuddy/plugins/oil-creator/) and [English](https://istarwyh.github.io/yourbuddy/en/plugins/oil-creator/) Oil Creator guides cover draft checks and phone previews.

**Scope.** The simulated service did not exercise live uploads, draft writes, phone previews, publication or mass messaging. [Issue #154](https://github.com/istarwyh/yourbuddy/issues/154) tracks the structured permission error. The isolated CLI returned the numeric code 48001 without exposing the simulated server message. Intel Macs, Windows and Linux are outside this desktop release.

## Post-publication verification

GitHub marked 0.5.6 as Latest. The tag points to [the merge of PR #157](https://github.com/istarwyh/yourbuddy/commit/e724be8701987fdd06bbfaf411b3c6389e01eed7). The public DMG download matched the tested image byte for byte. All seven files in the verification folder of the tag ZIP matched the original archive. GitHub returned HTTP 403 to the anonymous request with zero requests remaining. The authenticated response from the same endpoint passed signature verification.

On an Apple Silicon Mac, we quit 0.5.5, removed the temporary plugin override, replaced the app manually and launched 0.5.6. The signature verified and existing sessions and WeChat files remained in place. The CLI and Skill resolved to the installed application. The running Host offered 11 WeChat commands. Offline verification detected lost links and joined words. Automatic download and replacement on a real device remain unverified.

[yourbuddy-desktop-0.5.6-mac-arm64.dmg](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.6/yourbuddy-desktop-0.5.6-mac-arm64.dmg) · 465,217,124 bytes · SHA-256 `725506df8238d54cee0b8825f4e9bb04144001f9369f0bb13ae84aee4996445a`
