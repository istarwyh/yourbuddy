# 恢复原任务

用 publish.inspect 核对原任务 ID、内容包和各平台回执。不要把「继续」当作重发。遇到用户接管时立即停止。登录或输入通道失效时，等恢复后再检查原任务。沿用原内容包和平台选择，由发布器只恢复未完成的平台。身份不符先停止，不能换标题或换源后沿用原任务。

若 B 站已 READY 而小红书被阻塞，只补小红书，不重传 B 站。用户已经自行发布的平台不再恢复。旧回执不能证明页面仍在，交付前重新验收。

仅换封面时先核对原 jobId、平台列表和草稿状态，已发表的稿件不可替换。保留原平台列表和其他素材，仅更换目标比例的图片。获得授权后对 publish.prepare 指定 replaceCoverFor 为单一目标平台，uploadCovers 为 true。核实仍是原任务，目标封面已变，其他平台回执保留。遇到冲突不要新建任务。

公众号草稿收到 WECHAT_VERIFY_REQUIRED 时，通过 publish.inspect 读取 wechatOfficialAccount 的 editionId 和 mediaId。将 editionId 作为 id，使用 wechat.draft.verify 只读复查。仍无法核实时保留两项 ID，交给用户检查，不重复创建。
