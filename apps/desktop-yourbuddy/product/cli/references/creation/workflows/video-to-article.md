# 视频转公众号文章

复用[已校字幕](../../subtitles/tasks/review.md)，按论点分段，删除口头停顿，保留原判断、限定条件和例证。用 video.frame 按编辑后的时间码提取能说明关键操作的画面。Screen Studio 使用纯屏录轨道，普通视频核对原画面是否含头像、聊天或隐私信息。检查每张图与相邻段落的对应关系。

复核标题、段落、截图和来源链接后，按[公众号送审](../../wechat/index.md)继续。只要求本地文章时交付本地版本，不上传。图文任务不改变视频的上传状态。

将核实后的全文写成 Markdown，首行用一级标题，插图用 images/ 下的相对路径。用 article.compose 从标准输入为原稿创建本地文章，按返回路径检查文件。已有文章时停止创建，打开原稿核对。需要送审且已获上传授权时，单独传空平台数组和 includeWechatArticle 为 true 给 publish.prepare，避免再次准备视频稿。遇到 WECHAT_VERIFY_REQUIRED 时只核对刚保存的稿件。
