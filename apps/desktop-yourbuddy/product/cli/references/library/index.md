# 片库、脚本和录制进度

查找和新建稿件、修改口播稿、确认录制状态或排查环境。

先用 library.list 查重并用 library.get 回读。新建时用 library.create，按项目口吻编辑完整脚本并用 library.set-script 从标准输入保存。遇到 CONFLICT 等编辑者保存后重新读稿，按最新正文合并。目录刷新计数 library.revision 只用于感知变化。

需要录制时用 library.set-stage 设置 readyToRecord，再读 workflow。已有成片或工程的条目保留真实进度。环境不明时用 library.readiness 检查所选顶层会话的状态，缺少哪个依赖就报告哪一步受阻。目录和平台配置先预览再确认，不能因为未启用平台就自动全选。

先用 library.settings 核对启用平台和项目脚本规则。用户要求标记待录制时调用 `y8 library set-stage --id "$id" --readyToRecord true --json`。取消标记传 false。空白稿件依次显示 record 和 idle，已经有成片的稿件以实际进度为准。

用户要求更改设置时再调用 library.set-folder、library.set-platforms 或 library.set-rules。切换目录前先确认目标，替换平台列表或脚本规则前先核对 library.settings。需要重新扫描时使用 library.refresh。用户明确要求绑定工程时用 video.bind，打开时用 video.open。只核对进度时不改设置、不打开外部应用。

已有顶层会话时用以下命令确认哪些环节能执行。会话正忙时等本轮结束，不切换到别人的会话。

```sh
y8 library readiness --session "$session" --json
```
