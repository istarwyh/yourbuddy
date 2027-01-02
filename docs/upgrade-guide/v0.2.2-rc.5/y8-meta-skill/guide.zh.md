---
kind: upgrade-guide
description: YourBuddy Desktop 0.6.0 将内置的四项创作技能统一到 y8。
---

# 通过 y8 使用创作工作流

[English](guide.md) | 中文

## 变更

YourBuddy Desktop 0.6.0 只提供一个内置创作技能 `y8`。按名称指定 `creator-workbench`、`video-publisher`、`oil-video-article` 或 `wechat-publisher` 的提示词将无法再选中对应的内置技能。自行安装的技能仍然保留。现有 CLI 访问设置也适用于视频任务、取帧和平台草稿上传。

## 迁移

1. 保持桌面应用运行，选择 `y8`。整期制作从创作工作流开始，单项任务从自动生成的目录选择发布、视频或公众号。将 `references/wechat.md` 链接改为 `references/wechat/index.md`。
2. 运行 `y8 capabilities --json`，通过 `y8 describe <id> --json` 查询所需操作。原命令名和稿件 ID 仍可用。保留未保存的编辑，写入前重新读稿。
3. 核对「设置 → 通用 → YourBuddy CLI」。选择「只读」可保留检查能力并阻止写入和上传，选择「关闭」可禁用 CLI 访问。
