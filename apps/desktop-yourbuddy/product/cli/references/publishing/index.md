# 多平台视频草稿

准备视频发布、核验回执、换封面或恢复中断的原任务。

先确认用户选择且已启用的平台。检查成片、标题、标签、[各比例封面](checks/covers.md)和原创授权。小红书标题按 ASCII 半字、其余一字检查 20 字长度，未超限时保留原题。仅在用户授权时上传指定封面。用 publish.prepare 准备待审稿，用 publish.inspect 复核各平台状态、缺失项与证据位置。逐个平台汇报，明确区分本地生成、平台接收、可审与已发布。最终发布由用户确认，实际发布后再按需 publish.sync。

失败时先记录脱敏证据，再按[原任务恢复](recovery/resume.md)处理。

publish.mark 只在本地记录用户确认的平台状态，不会向平台发布。用 publish.inspect 区分已保存的回执和平台当前状态。需要重新检查页面时，沿用原参数调用 publish.prepare 并传 inspectOnly 为 true。
