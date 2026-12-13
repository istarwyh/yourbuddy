---
kind: upgrade-guide
description: "YourBuddy Desktop 改用 Tauri 版的数据目录，0.5.0 独立目录中的会话不再显示。"
---

# macOS 上的 YourBuddy Desktop 会话目录

[English](guide.md) | 中文

## 变更

YourBuddy Desktop 和随包的 macOS `dsh` 命令改用 `~/Library/Application Support/YourBuddy/dsh-home`。Tauri 版也使用这个目录，其中包含会话、附件及其他 Harness 数据。桌面配置档和 Web 配置档仍然分开。原生窗口偏好和更新状态仍保存在 `YourBuddy Desktop/electron-user-data`。

## 迁移

1. 退出两个应用。打开新构建前，备份 `~/Library/Application Support/` 下的 `YourBuddy` 和 `YourBuddy Desktop` 两个目录。
2. 如需使用 0.5.0 新建的会话或设置，请保留 `YourBuddy Desktop/dsh-home`。切换时原文件保留在原处，不会自动合并。可用原来的 0.5.0 构建访问这些文件。
3. 启动 YourBuddy Desktop，打开原项目文件夹，检查以前的会话及附件能否打开。避免在两个应用中同时编辑同一个会话。
