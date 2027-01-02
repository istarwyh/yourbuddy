# YourBuddy Desktop 0.6.0

English | [中文](README.zh.md)

## User notes

Select `y8` and tell your agent what you want to review. The [single built-in creator Skill](screenshots/skill.png) covers the Library, video, subtitles, covers, multi-platform drafts and WeChat. If a prompt names one of the four former built-ins, [update the prompt](../../upgrade-guide/v0.2.2-rc.5/y8-meta-skill/guide.md). Your own installed skills and the 17 earlier command IDs remain available.

### Install or upgrade

On an Apple Silicon Mac, copy the app from the DMG to Applications. For an in-app update from 0.5.7, wait for tasks and the download to finish, quit with **⌘Q** and reopen Desktop. Follow the [y8 setup guide](../../user/product/download.md), reload the Skill in your agent and keep Desktop running.

**Check [YourBuddy CLI access](screenshots/cli-access.png) under Settings → General.** By default other processes under the same Mac account can edit content, run creation jobs and upload drafts through the running app. Choose read-only for inspection or turn off access. Uploads require platform configuration.

### Hand an edit to your agent

Ask for a local WeChat preview based on corrected subtitles without uploading anything. Open the edition ID in [Library → WeChat edition](screenshots/wechat-edition.png), edit the title and save a new edition. Ask your agent to check the new ID and the references. The original stays available. When a video platform requires sign-in, check the saved receipts and resume the same job after signing in. Review each draft yourself before publishing. See [Oil Creator](../../user/product/plugins/oil-creator.md).

## Verification

The [product source](https://github.com/istarwyh/yourbuddy/commit/cfa52b42cd168b31338740f48b6853033158bf7a) was tested on macOS 27.3 arm64 with [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json). See [commands, test inputs and results](checks.txt).

| Scenario | Status | Evidence |
|---|---|---|
| Operations and Skill | Passed | 40 product and update tests, two keyless session replays and discovery with and without the user link. The [packaged smoke test](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs) compared 38 live operations with the product definitions. |
| Shared editing | Passed | [Library](screenshots/library.png) and the CLI shared recording status and draft revisions. Unsaved edits survived a conflict. Two links to one URL produced one reference. A failed WeChat read-back retained both the edition and draft IDs. |
| Video drafts | Passed | The packaged app used corrected subtitles, two cover ratios and local frames. Seven publisher tests and a separate simulated sign-in failure checked recovery without repeating a successful upload. A Bilibili cover change preserved the Douyin draft. |
| Installer | Passed | Nine DMG checks covered a simulated replacement from 0.5.7, cold restart, bundled commands and the app signature. |
| Browser source | Passed | All 272 checksums in the [Ego Browser source](yourbuddy-0.6.0-ego-browser-0.18.0-source.tar.gz) passed. The offline rebuild matched the packaged plugin. See [third-party notices](../../../YOURBUDDY_NOTICES.md). |
| Local website | Passed | 73 tests and 63 local product pages passed. |

## Delivery status

**Product.** The [0.6.0 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.6.0) is pending publication. The Apple Silicon app uses ad-hoc signing without Apple notarization.

**Archive.** Local checks passed. The signed update offer selected the DMG for 0.5.6 and 0.5.7 and returned no update for 0.6.0 or 0.6.1. Public verification of the [tag source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.6.0.zip) is pending.

**Website.** The bilingual guides passed local checks. Public deployment is pending.

**Scope.** Tests used synthetic drafts and simulated platform responses. They did not upload to live accounts, publish, send mass messages or test automatic replacement on a user device. Intel Macs, Windows and Linux are outside this desktop release.

yourbuddy-desktop-0.6.0-mac-arm64.dmg · 465,366,028 bytes · SHA-256 `75a771fdb26ddf2c07ca0eecca7679cf43f882819c8037aa9b55cfb83533fa55`
