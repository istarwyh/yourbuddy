# Ego Browser

[English](ego-browser.md) | 中文

YourBuddy 内置 [Ego Browser 0.18.0](https://github.com/omdsh-dev/dsh-ego-browser)。

## 解决的问题

智能体可以通过 `ego_*` 工具操作需要登录或动态加载内容的网站。你可以查看页面，必要时接管操作。

## 使用方式

请智能体打开一个公开网页。在搭载 Apple 芯片的 Mac 上，YourBuddy Desktop 会先查找本机的官方 Ego Lite 应用。尚未安装时，可在 macOS 对话框中选择「安装 Ego Lite」（默认）或「使用 Chrome」。确认安装后，YourBuddy 会下载应用，将它安装到 `~/Applications` 并打开，供你完成首次设置。

**使用 Ego Lite 时**，网页会在任务空间中打开，沿用你在 Ego Lite 中的登录状态。你可以直接在 Ego Lite 窗口查看操作。YourBuddy 不会自动关闭 Ego Lite，也不会创建 Chrome 配置文件。

如果你跳过安装、提示超时、安装失败或 Ego Lite 尚未就绪，YourBuddy 会改用 **Chrome**，自动查找本机已安装的 Chrome、Chromium、Brave 或 Edge。你可以在「Agent 浏览器」侧栏查看页面。浏览器使用独立的配置文件，你可能需要重新登录。

选用 Chrome 后，YourBuddy 会沿用该选择直到重启，不会在任务中途切换浏览器或重复执行操作。要再次尝试 Ego Lite，请打开它并完成首次设置。等任务结束后，按 **⌘Q** 退出 YourBuddy 再重新打开。

你可以在「设置 → Agent 浏览器」中调整 Chrome 路径和空闲回收时间。重启后，YourBuddy 会优先使用你指定的运行时脚本（`egoBin`）或 Chrome 路径（`chromePath`）。

## 默认集成的理由

你可以沿用已登录的网站账号，也可以在独立的配置文件中执行浏览器任务。

## 交付方式与取舍

YourBuddy 内置的插件和备用运行时来自同一个上游提交，随 YourBuddy 一起更新。启动时无需访问 npm 或 GitHub。单独安装 Ego Lite 应用需要联网。

DMG 不含 Ego Lite 应用、Chromium 和可选的 FFmpeg。插件采用 GPL-3.0-only 许可证，内置的 Ego Lite 运行时保留 MIT 许可证。

## 限制

浏览器自动化可能遇到登录失效、人机验证、下载限制和站点专用控件。若 macOS 提示需要 `DISPLAY` 或 Xvfb，请更新 YourBuddy 或停用仅支持 Linux 的外部 Bundle。macOS 无需安装 Xvfb。

网站和浏览器配置文件可能包含敏感数据。继续前请检查当前页面和账号。接管浏览器不会授权智能体发布内容、购买商品或执行其他高影响操作，这些操作仍需你明确指示。
