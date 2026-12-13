# Better Sidebar

English | [中文](better-sidebar.zh.md)

YourBuddy Desktop bundles `0.34.0`. The [Tauri source manifest](../../../../apps/desktop-tauri/product/dsh-better-sidebar/YOURBUDDY_UPSTREAM.json) lists `0.32.1`. Both come from [omdsh-dev/DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar).

## Problem addressed

Users can inspect a file tree, editor, image and Markdown previews, real terminals, Git differences, background tasks, and other plugin pages in the primary workbench beside the conversation instead of relying entirely on the assistant's description.

## Usage

On wide screens YourBuddy Desktop opens the workbench in the center with the conversation on the right. Choose **Files** to edit a file, **Git** to review changes or **New terminal** to run commands. Open **Library** from the left navigation. Drag the divider to resize the panes.

Choose **Collapse workbench** in the upper right of the workbench to give the conversation all space beside navigation. Choose **Open workbench** to restore the width and tabs. Press **⌥⌘B** to toggle the workbench. The app remembers your wide-screen preference. On narrow screens the workbench can open fullscreen. Collapse it to return to chat.

## Start a side conversation

Send a message in the main conversation first. Choose **Side Chat → New thread** in the workbench or enter `/side` in the main conversation. A separate tab opens with the context available at that point. Side conversations and subagent sessions cannot start another branch this way.

Starting with 0.5.2, YourBuddy includes the official **Side conversations** plugin by default. If you disabled it, choose **Install and enable** in Side Chat and follow any reload or restart prompt. See [troubleshooting](../troubleshooting.md) for installation errors.

## Reason for default inclusion

It completes the path from requesting work to producing results and human inspection, while giving other plugins a stable primary region for pages and file viewers.

### Office previews without another plugin

Better Sidebar delegates PDF, Office and spreadsheet reading to DSH's existing document preview. YourBuddy reuses PDF.js, local LibreOffice conversion, and the FortuneSheet/ExcelJS/SheetJS workbook viewer rather than installing a second viewer. See the [file support matrix](../workspace.md#read-office-files), the [preview's dependencies](../../../../packages/client/ui-sidebar-documentpreview/package.json), and [third-party notices](../../../../THIRD_PARTY_NOTICES.md) for the maintained implementation and licensing details. PDF.js and SheetJS CE use Apache-2.0; FortuneSheet and ExcelJS use MIT; the LibreOffice kit retains MPL-2.0 and its corresponding-source obligations.

The [Office preview plugin's manifest](https://github.com/HuanLinOTO/dsh-plugin-better-sidebar-plugin-office/blob/master/package.json) declares version `0.1.2`, AGPL-3.0 and a Better Sidebar peer range of `^0.6.0`. The [Excel Panel manifest](https://github.com/Melody-max114/dsh-excel-panel/blob/main/package.json) declares version `0.6.1`, MIT and `^0.12.0`; its main additions are editing, recalculation and saving. Neither range includes the bundled version above, and neither plugin is preinstalled. Marketplace discovery does not establish compatibility. Adding either requires a separate compatibility and license review; editing is outside the read-only preview scope.

[docx-preview](https://github.com/VolodymyrBaydalka/docxjs) is an Apache-2.0 browser alternative for DOCX, but its HTML layout and pagination limits do not replace the existing Word/PPT conversion path. [ONLYOFFICE Docs](https://github.com/ONLYOFFICE/DocumentServer) is an AGPL-3.0 server suite with deployment and integration costs, not an extra desktop viewer. Neither is required or installed for this workflow.

## Limits

Real terminal operations affect the actual working directory; a panel is not an isolation guarantee. Model-facing `terminal_*` and `sidebar_open` tools default to off and require explicit activation. The default unrestricted Browser gives embedded cross-origin pages normal iframe capabilities, including top-level navigation. The restricted setting keeps the GUI origin and unapproved loopback addresses opaque. Every mode remains subject to site iframe policies and browser rules, so some websites cannot be embedded. Side conversations remain a Beta capability. YourBuddy maintains these behaviors as replayable product patches while Better Sidebar keeps its upstream Portal presentation by default outside YourBuddy.
