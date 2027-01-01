# YourBuddy Desktop 0.5.7

English | [中文](README.zh.md)

## User notes

WeChat can strip external links when saving a draft. When you prepare an article with `y8`, readers can now find the full addresses in a numbered **参考资料** (References) section and copy them into a browser. A number such as `[1]` follows the original link text. Two links to the same URL share a number and a single entry.

Check WeChat article links against the account’s publication history. If a source has a published WeChat edition, use `--links` to map the source URL or a phrase to that verified article. It remains clickable. The **阅读原文** (Read original) link still opens your original post.

Existing editions retain their original links. To [keep external hyperlinks](../../upgrade-guide/v0.2.2-rc.5/y8-wechat-endnotes/guide.md) in a new edition, add `--externalLinks inline`. WeChat may strip those links when saving.

### Install or upgrade

On an Apple Silicon Mac, copy the app from the DMG to Applications. To update from 0.5.6, wait for the update and active tasks to finish, quit with **⌘Q** and reopen Desktop. Follow the [y8 setup guide](../../user/product/download.md), reload the Skill in your agent and keep Desktop running.

### Try a local preview

Ask your agent to [prepare a WeChat article](../../user/product/plugins/oil-creator.md) using a post that links to the same page twice. Request a local preview only. Check both numbers and copy the full address from the single entry at the end. No WeChat credentials are needed for this preview.

Before sharing any draft, check that the URLs are safe to display in full. Review the saved text, the references and the WeChat links after reopening the draft. Preview the result on a phone before publishing. The `y8` commands cannot publish or send mass messages.

## Verification

The `yourbuddy-electron-v0.5.7` [product source](https://github.com/istarwyh/yourbuddy/commit/4aa81326c0500fe3239323c75f34ece85cc7168a) was tested on macOS 27.3 arm64 with [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json). [Commands, inputs and results](checks.txt)

| Scenario | Status | Evidence |
|---|---|---|
| Article formatting | Passed | [Source tests](../../../apps/desktop-yourbuddy/product/cli/wechat/article.test.mjs) covered repeated URLs and WeChat links. In two offline replays, one article kept 6 WeChat links and gained 1 reference. The other kept six images, two tables and two formulas, with 15 citations pointing to 13 references. |
| Draft verification | Passed | An isolated Host handled 44 CLI calls with simulated WeChat responses. A missing reference, a stripped WeChat link and a failed read each returned `saved: true` and `verified: false`. A separate check kept the inline link and original file of a 0.5.6 edition intact. |
| Packaged CLI | Passed | The [CLI smoke test](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs) confirmed that two citations shared one reference. A changed URL failed the read-only check. The test also covered [access settings](screenshots/cli-access.png) and [Library edits](screenshots/library.png). |
| DMG installation | Passed | All nine checks passed, including a simulated upgrade from 0.5.6, loopback sign-in, a scheduled Media Desk draft after a cold restart and app signature checks. |
| Browser source | Passed | All 272 checksums in the [Ego Browser source bundle](yourbuddy-0.5.7-ego-browser-0.18.0-source.tar.gz) passed. The rebuilt plugin matched the packaged copy. [Third-party notices](../../../YOURBUDDY_NOTICES.md) |
| Local website | Passed | The local production build passed 73 tests and checked 63 product pages. Both Oil Creator guides explain the reference numbers, `--links` and the link to the original article. |

## Delivery status

**Product.** The [0.5.7 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.7) provides one Apple Silicon DMG. The app uses ad-hoc signing without Apple notarization. The public download and signed update feed passed verification.

**Archive.** Local evidence is ready. The [tag source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.7.zip) passed public verification. The signed update offer selected the tested DMG for 0.5.5 and 0.5.6, with no update for 0.5.7 or 0.5.8.

**Website.** [Deployment](https://github.com/istarwyh/yourbuddy/actions/runs/53142699455) succeeded. The live [Chinese](https://istarwyh.github.io/yourbuddy/plugins/oil-creator/) and [English guides](https://istarwyh.github.io/yourbuddy/en/plugins/oil-creator/) describe numbered references. Both download pages linked to the latest release.

**Scope.** The replays and simulated service did not exercise live WeChat uploads, draft writes, phone previews, publication or mass messaging. Automatic replacement on a real device remains unverified. Intel Macs, Windows and Linux are outside this desktop release.

yourbuddy-desktop-0.5.7-mac-arm64.dmg · 465,226,060 bytes · SHA-256 `487e275864254ed93724b17f8b8fb22be261bac0c90b31f0ce3f38280a25bc56`

## Post-publication verification

GitHub marked 0.5.7 as Latest. The tag points to [the merge of PR #162](https://github.com/istarwyh/yourbuddy/commit/d6930239719652f275444938c75b32e39d1ff721). The public DMG download matched the tested image byte for byte. All seven release files in the tag ZIP matched the pre-publication archive. The anonymous and authenticated update responses both passed signature verification.

On an Apple Silicon Mac, the tester quit 0.5.6 and manually upgraded to 0.5.7 from the DMG matched to the public download. The signature remained valid. Existing sessions and WeChat files were retained. The running app offered 11 WeChat commands through the bundled CLI and Skill. Two offline replays reproduced the results above. Removing a superscript failed verification.

[yourbuddy-desktop-0.5.7-mac-arm64.dmg](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.7/yourbuddy-desktop-0.5.7-mac-arm64.dmg) · 465,226,060 bytes · SHA-256 `487e275864254ed93724b17f8b8fb22be261bac0c90b31f0ce3f38280a25bc56`
