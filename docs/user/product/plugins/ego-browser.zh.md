# Ego Browser

[English](ego-browser.md) | 中文

YourBuddy 内置 [Ego Browser 0.18.0](https://github.com/omdsh-dev/dsh-ego-browser)。

## 解决的问题

Agent 可以通过职责明确的 `ego_*` 工具操作真实 Chromium 浏览器，用户能查看当前页面，并在需要时接管操作。

## 使用方式

让 Agent 打开网页，在侧栏的「Agent 浏览器」中查看操作。你可以在设置的「Agent 浏览器」页面调整浏览器路径和空闲回收时间。macOS 版使用本机安装的 Chrome、Chromium、Brave 或 Edge，无需单独安装 Ego Lite 或 Xvfb。

## 默认集成的理由

它让工作台可以处理依赖登录态和动态渲染的网站，同时保持浏览器活动可见，便于人工检查与介入。

## 交付方式与取舍

YourBuddy 将插件和同一上游提交中的 Ego Lite 运行时一起打包。插件更新随应用发布，启动时无需访问 npm 或 GitHub。桌面版将浏览器启动脚本、预览进程和 Chrome 扩展放在应用归档之外，供本机进程读取。

应用不包含 Chromium 和可选的 FFmpeg。插件采用 GPL-3.0-only 许可证，内置的 Ego Lite 运行时保留 MIT 许可证。

## 限制

浏览器自动化可能遇到登录失效、人机验证、下载限制和站点专用控件。macOS 上要求配置 `DISPLAY` 或 Xvfb 的错误表示正在使用过时或外部提供的 Linux-only Host；应更新 YourBuddy 或停用外部 Bundle，而不是安装 Xvfb。用户接管浏览器不代表 Agent 获得发布、购买或执行其他高影响操作的权限；这些动作仍需用户明确指示。网站与浏览器 Profile 可能包含敏感账号数据，继续前请检查当前页面和账号。
