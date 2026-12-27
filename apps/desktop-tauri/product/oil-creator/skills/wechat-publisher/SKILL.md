---
name: wechat-publisher
description: "微信公众号图文发布：Markdown/HTML 一键转公众号排版、上传素材、创建/管理草稿、提交发布与状态查询。当用户提到微信公众号、公众号文章、写公众号、发推文、图文消息、微信草稿等操作时使用此 skill。"
homepage: https://github.com/peterpanstechland/wechat-publisher-skill
metadata: {"openclaw": {"emoji": "📰", "requires": {"bins": ["node"]}}}
---

# WeChat Publisher（微信公众号发布）

先区分草稿与发表。用户给出博客 URL、要求保留原文或修订已有草稿时，使用 Ego Browser 操作公众号编辑器，按下方「按原文排版」处理。用户只要求草稿时，保存并复核后停止。发表前须完成手机预览并取得用户明确确认，原创声明、群发和同步视频号各自需要授权。

用户要求记住项目偏好时，写入工作区的 `AGENTS.md`。需要自定义本技能时，在项目根目录的 `.agents/skills/wechat-publisher/` 中保留 `SKILL.md` 和可用的同目录 CLI。应用升级会替换安装包内的文件，禁止直接编辑安装目录。

## Quick Start

CLI 位于此 skill 目录下（`{baseDir}` 即本 SKILL.md 所在目录），零 npm 依赖，运行方式：
```bash
node {baseDir}/wechat-publisher.mjs <command>
```

首次使用需初始化数据库：
```bash
node {baseDir}/wechat-publisher.mjs init
```

## 凭证配置（首次使用必读）

CLI 按以下优先级读取公众号凭证：

1. **环境变量**：`WECHAT_APP_ID` / `WECHAT_APP_SECRET`（可选 `WECHAT_API_PROXY`）
2. **配置文件**：`<数据目录>/config.json`：
   ```json
   {"appId": "wx...", "appSecret": "...", "proxy": "http://<中转服务器IP>:<端口>"}
   ```

数据目录解析顺序：`$WECHAT_PUBLISHER_DATA_DIR` → `~/.openclaw/workspace/wechat-publisher`（OpenClaw 环境）→ `~/.wechat-publisher`。本地数据库、token 缓存、上传去重缓存都存放在此目录。

遇到 `40164` 时停止重试，说明当前出口 IP 未获授权。用户要求协助配置时，用 Ego Browser 打开微信开发者平台，请用户扫码登录并确认修改，保留已有白名单条目。也可使用已配置的 `WECHAT_API_PROXY`。

## 按原文排版

1. 只提取指定文章的标题、正文、链接和媒体，移除导航、广告、脚本、评论及推荐内容。备份正文 HTML，记录字符数、章节、表格、代码块、图片和视频数量。长文可分段处理，合并时保留全文和原有顺序，禁止擅自截断、摘要、补写或拆篇。标题或正文超出编辑器限制时，说明超限情况，等用户决定如何处理。
2. 在草稿箱按标题和来源查找，确认是同一篇后备份旧稿并复用现有草稿。多个候选无法区分时请用户选择。找不到匹配稿才新建，修订时不要反复调用 `draft add`。
3. 主动检查文中提到的过往文章、自然短语和站内链接。在公众号「发表记录」按标题或关键词逐一查找，确认匹配后把原文已有短语链接到已发表的 `mp.weixin.qq.com/s/...` 页面。无法确认时保留原文，不猜地址，不用后台或临时预览链接，不追加「相关文章」列表。
4. 在编辑器里处理手机排版。小标题加粗，段落留白，表格和长命令适应窄屏。仅突出少量核心观点，遵循项目配色，避免重复给高频词加色。保留原图，上传到微信 CDN 并核对加载结果。需要嵌入已发表视频时，通过编辑器插入对应的原生视频，核对版本和位置。
5. 保存前后核对正文与媒体。重新打开草稿，检查第 1 步的统计、视频位置和每条已发表文章链接。发现丢失、重复、空图或站外图片时先修正。仅报告已核实的数量和状态。需要发表时进入「预览与发表」。

## 从本地文件创建 API 草稿（publish-file）

当用户接受文件自动转换且需要新建草稿时，使用 `publish-file`。它会上传素材并创建草稿。只想离线预览 Markdown 时用 `convert`。

```bash
node wechat-publisher.mjs publish-file /path/to/article.md [options]
```

### 选项

| 选项 | 说明 |
|------|------|
| `--style minimal\|business\|lively` | 排版风格预设（默认 minimal） |
| `--author <name>` | 作者名 |
| `--title <override>` | 覆盖自动检测的标题 |
| `--digest <text>` | 覆盖自动检测的摘要 |
| `--thumb <cover.jpg>` | 指定封面图（默认用正文首图） |
| `--cta` | 文末追加「点赞/在看/转发」引导 |
| `--max-content-images <N>` | 正文配图上限（默认 5；图多的长文可上调，注意上传日配额） |
| `--dry-run` | 预览生成的 HTML，不创建草稿，仍可能上传素材 |

### 示例

```bash
# Markdown 一键发布
node wechat-publisher.mjs publish-file ~/article.md --author "运营" --style business --cta

# 预览转换效果
node wechat-publisher.mjs publish-file ~/article.md --dry-run

# HTML 一键发布
node wechat-publisher.mjs publish-file ~/newsletter.html --author "编辑部"

# 纯 Markdown → HTML 转换（不上传、不创建草稿）
node wechat-publisher.mjs convert ~/draft.md --style lively
```

### 支持的文件格式

- `.md` / `.markdown` — 自动转换为带内联样式的公众号 HTML
- `.html` / `.htm` — 保留原有 HTML 格式和样式

### 三种风格预设

| 风格 | --style 值 | 强调色 | 适用场景 |
|------|-----------|--------|----------|
| 简约 | `minimal` | 微信绿 `#07c160` | 通用、技术 |
| 商务 | `business` | 蓝 `#1890ff` | 正式、商业 |
| 活泼 | `lively` | 红 `#ff6b6b` | 轻松、活动 |

自定义配色在公众号编辑器中调整。

### 图片处理规则

- 首张本地图片自动作为封面（或用 `--thumb` 指定）
- 正文配图默认上传 **5 张**；图密集的长文可用 `--max-content-images N` 上调（如 `--max-content-images 20`）
- 已上传图片有缓存去重，重复使用不浪费配额
- 单张上传失败最多重试 1 次，脚本会跳过失败的图片。检查实际草稿并报告缺失，补齐前暂停发表
- 发布前把外链图片替换为微信 CDN 图片，逐张检查显示效果

### 自动检测规则

| 字段 | Markdown | HTML |
|------|----------|------|
| 标题 | 首个 `# H1` | `<title>` 或 `<h1>` |
| 摘要 | 首个正文段落前 120 字 | 首个 `<p>` 前 120 字 |
| 封面 | 首张本地图片 | 首张本地 `<img>` |

### Publish-file 流程

```
[1/5] 解析文件（提取标题、正文、图片、摘要）
[2/5] 上传图片（封面 + 默认最多 5 张正文配图，自动去重）
[3/5] 生成 HTML（Markdown 转内联样式 HTML，或保留原 HTML）
[4/5] 创建草稿（调用微信 API）
[5/5] 输出结果（media_id、本地记录、下一步操作）
```

## 从零创作并准备草稿

以下写作模板只用于新创作的文章。转发原文时遵循「按原文排版」，保留原标题、结构和语气。用户只要求处理公众号文章时，不创建其他平台的文档。

### Step 1: 撰写内容

帮用户撰写以下字段：

- **title**（必填）— 文章标题，不超过 32 个字
- **author**（可选）— 作者名，不超过 16 个字
- **digest**（可选）— 摘要，不超过 128 个字；留空则自动截取正文前 54 个字
- **content**（必填）— 正文，HTML 格式，不超过 20000 个字

#### 标题优化

用户要求优化标题时，可提供 2-3 个备选标题。

```
主标题：xxx
备选1：xxx
备选2：xxx
```

标题原则：
- 善用**数字**（"5 个方法"、"3 分钟学会"）和**悬念**（"你一定不知道…"）
- 触达**痛点**（"还在为 xxx 发愁？"）
- 长度不超过 32 个字，简短有力

#### 写作模板

根据用户描述判断文章类型，选用对应模板组织内容结构。用户未明确指定时，自动选择最匹配的模板：

| 模板 | 适用场景 | 结构 |
|------|----------|------|
| 产品测评 | 产品推荐、工具评测 | 开篇引入 → 产品介绍 → 优缺点 → 使用体验 → 总结推荐 |
| 教程/干货 | 操作指南、知识分享 | 背景/痛点 → 步骤 1/2/3（每步配图）→ 注意事项 → 总结 |
| 观点文 | 热点评论、深度分析 | 热点引入 → 观点陈述 → 论据 1/2/3 → 结论与建议 |
| 资讯快报 | 行业动态、新闻摘要 | 一句话概括 → 要点 1/2/3 → 延伸阅读/原文链接 |

撰写要点：
- 正文用 HTML 标签排版（具体样式见下方「排版规范」）
- 按内容需要安排配图，保留用户指定的图片
- 适当使用 emoji 增加亲和力，但不过度（标题 0-1 个，正文每段 0-2 个）
- 按用户要求添加文末引导语

#### 排版规范（必须遵守）

生成 content HTML 时，**必须**使用以下内联样式模板，保证统一 UI 风格。微信公众号仅支持内联 `style` 属性，不支持 `<style>` 标签和外部 CSS。

用户可指定「简约」「商务」「活泼」三种风格预设（未指定时默认「简约」）：

| 风格 | 主色 | 强调色 | 标题装饰 | 引用块 |
|------|------|--------|----------|--------|
| 简约（默认） | `#333` | `#07c160`（微信绿） | 绿色左边框 | 灰底绿边 |
| 商务 | `#1a1a1a` | `#1890ff`（蓝） | 蓝色左边框 | 灰底蓝边 |
| 活泼 | `#333` | `#ff6b6b`（红） | 红色左边框 | 浅红底红边 |

下方模板以「简约」风格为例，其他风格替换对应颜色即可。

**段落**：
```html
<p style="margin: 0 0 1em 0; line-height: 1.8; font-size: 16px; color: #333; letter-spacing: 0.5px;">正文内容</p>
```

**段落间距**（呼吸感）：
```html
<p style="margin: 0; line-height: 1;"><br/></p>
```

**小标题（h2）**：
```html
<h2 style="margin: 1.5em 0 0.8em 0; font-size: 18px; font-weight: bold; color: #1a1a1a; border-left: 4px solid #07c160; padding-left: 12px; line-height: 1.4;">小标题文字</h2>
```

**强调文字**（仅少量核心观点，项目指定蓝色时可用 `#0057B8`）：
```html
<strong style="color: #07c160;">重点文字</strong>
```

**引用块**：
```html
<blockquote style="margin: 1em 0; padding: 12px 16px; background: #f7f7f7; border-left: 4px solid #07c160; color: #555; font-size: 15px; line-height: 1.75;">引用内容</blockquote>
```

**图片**（居中 + 圆角）：
```html
<p style="text-align: center; margin: 1.2em 0;"><img src="微信CDN_URL" style="max-width: 100%; border-radius: 8px;" /></p>
```

**图注**（图片下方可选说明）：
```html
<p style="text-align: center; font-size: 13px; color: #999; margin: 0.3em 0 1em 0;">▲ 图片说明文字</p>
```

**无序列表**：
```html
<ul style="margin: 0.8em 0; padding-left: 2em; color: #333;">
  <li style="margin-bottom: 0.5em; line-height: 1.8; font-size: 16px;">列表项</li>
</ul>
```

**有序列表**：
```html
<ol style="margin: 0.8em 0; padding-left: 2em; color: #333;">
  <li style="margin-bottom: 0.5em; line-height: 1.8; font-size: 16px;">列表项</li>
</ol>
```

#### 样式片段库

根据内容类型，在正文中选用以下样式片段（直接复制 HTML 使用）：

**分隔线**（章节之间）：
```html
<p style="text-align: center; margin: 1.5em 0; color: #ddd; font-size: 14px; letter-spacing: 4px;">────── ✦ ──────</p>
```

**提示框**（重要提示、注意事项）：
```html
<div style="margin: 1em 0; padding: 12px 16px; background: #fff7e6; border-left: 4px solid #fa8c16; border-radius: 0 8px 8px 0; font-size: 15px; color: #664d03; line-height: 1.75;">💡 <strong>提示：</strong>这里写提示内容</div>
```

**总结框**（要点归纳、文末总结）：
```html
<div style="margin: 1em 0; padding: 12px 16px; background: #f0f9ff; border-left: 4px solid #1890ff; border-radius: 0 8px 8px 0; font-size: 15px; color: #333; line-height: 1.75;">📌 <strong>小结：</strong>这里写总结内容</div>
```

**文末引导**（关注、点赞、在看）：
```html
<p style="margin: 0; line-height: 1;"><br/></p>
<p style="text-align: center; margin: 1.5em 0; color: #ddd; font-size: 14px; letter-spacing: 4px;">────── ✦ ──────</p>
<p style="margin-top: 1em; padding: 16px; background: #f0f9ff; border-radius: 8px; text-align: center; color: #666; font-size: 14px; line-height: 1.8;">如果觉得有帮助，欢迎 <strong style="color: #07c160;">点赞</strong> | <strong style="color: #07c160;">在看</strong> | <strong style="color: #07c160;">转发</strong><br/>你的支持是我持续创作的动力 👆</p>
```

#### 完整排版示例

以下是一篇排版后的 content 结构示意（简约风格）：

```html
<h2 style="margin: 1.5em 0 0.8em 0; font-size: 18px; font-weight: bold; color: #1a1a1a; border-left: 4px solid #07c160; padding-left: 12px; line-height: 1.4;">一、开篇引入</h2>

<p style="margin: 0 0 1em 0; line-height: 1.8; font-size: 16px; color: #333; letter-spacing: 0.5px;">这里是第一段正文，介绍背景和痛点。使用 <strong style="color: #07c160;">强调色</strong> 突出关键词。</p>

<p style="margin: 0; line-height: 1;"><br/></p>

<p style="margin: 0 0 1em 0; line-height: 1.8; font-size: 16px; color: #333; letter-spacing: 0.5px;">这里是第二段正文，展开论述。</p>

<p style="text-align: center; margin: 1.2em 0;"><img src="微信CDN_URL" style="max-width: 100%; border-radius: 8px;" /></p>
<p style="text-align: center; font-size: 13px; color: #999; margin: 0.3em 0 1em 0;">▲ 图片说明</p>

<p style="text-align: center; margin: 1.5em 0; color: #ddd; font-size: 14px; letter-spacing: 4px;">────── ✦ ──────</p>

<h2 style="margin: 1.5em 0 0.8em 0; font-size: 18px; font-weight: bold; color: #1a1a1a; border-left: 4px solid #07c160; padding-left: 12px; line-height: 1.4;">二、核心内容</h2>

<p style="margin: 0 0 1em 0; line-height: 1.8; font-size: 16px; color: #333; letter-spacing: 0.5px;">详细内容段落…</p>

<blockquote style="margin: 1em 0; padding: 12px 16px; background: #f7f7f7; border-left: 4px solid #07c160; color: #555; font-size: 15px; line-height: 1.75;">这里引用一段数据或名言。</blockquote>

<div style="margin: 1em 0; padding: 12px 16px; background: #fff7e6; border-left: 4px solid #fa8c16; border-radius: 0 8px 8px 0; font-size: 15px; color: #664d03; line-height: 1.75;">💡 <strong>提示：</strong>这里写注意事项</div>

<p style="text-align: center; margin: 1.5em 0; color: #ddd; font-size: 14px; letter-spacing: 4px;">────── ✦ ──────</p>

<h2 style="margin: 1.5em 0 0.8em 0; font-size: 18px; font-weight: bold; color: #1a1a1a; border-left: 4px solid #07c160; padding-left: 12px; line-height: 1.4;">三、总结</h2>

<div style="margin: 1em 0; padding: 12px 16px; background: #f0f9ff; border-left: 4px solid #1890ff; border-radius: 0 8px 8px 0; font-size: 15px; color: #333; line-height: 1.75;">📌 <strong>小结：</strong>全文要点归纳。</div>

<p style="margin: 0; line-height: 1;"><br/></p>
<p style="text-align: center; margin: 1.5em 0; color: #ddd; font-size: 14px; letter-spacing: 4px;">────── ✦ ──────</p>
<p style="margin-top: 1em; padding: 16px; background: #f0f9ff; border-radius: 8px; text-align: center; color: #666; font-size: 14px; line-height: 1.8;">如果觉得有帮助，欢迎 <strong style="color: #07c160;">点赞</strong> | <strong style="color: #07c160;">在看</strong> | <strong style="color: #07c160;">转发</strong><br/>你的支持是我持续创作的动力 👆</p>
```

### Step 2: 上传正文配图

正文中所有图片**必须**使用微信 CDN URL，外部链接会被过滤。

对每张需要在文章正文中展示的图片执行以下命令。
```bash
node wechat-publisher.mjs upload-image /path/to/image.jpg
```

返回微信 CDN URL，将其嵌入 content HTML 的 `<img src="...">` 中。

限制：单张不超过 1MB，支持 JPG/PNG。

**去重**：CLI 会自动检测同一文件是否已上传过，重复调用直接返回缓存 URL，不会浪费 API 配额。

**失败处理**：单张图片上传重试一次仍失败时，记录缺失并告知用户，不能静默删图或保留占位图。

### Step 3: 上传封面图（仅 1 张）

封面图需要一个**永久素材** media_id：
```bash
node wechat-publisher.mjs upload-cover /path/to/cover.jpg
```

返回 `media_id`，用于 `thumb_media_id` 字段。

限制：单张不超过 10MB，支持 BMP/PNG/JPEG/GIF。

**去重**：同一文件再次上传会返回缓存的 `media_id`。

### Step 4: 创建草稿

仅在需要新建 API 草稿时执行。已有草稿按「按原文排版」中的修订流程处理。

将所有内容组合，调用 draft add：
```bash
node wechat-publisher.mjs draft add --json '{
  "title": "5个提升效率的AI工具推荐",
  "author": "运营团队",
  "digest": "这5个AI工具让你的工作效率翻倍...",
  "content": "<p>正文 HTML（图片使用 Step 2 返回的 URL）</p>",
  "thumb_media_id": "STEP3_RETURNED_MEDIA_ID",
  "content_source_url": "https://example.com/original",
  "need_open_comment": 1,
  "only_fans_can_comment": 0
}'
```

成功后返回 `media_id`（草稿ID），同时记录到本地数据库。

### Step 5: 预览与发表

重新打开保存的草稿，确认标题、正文、封面、配图、视频和引用链接无误。打开手机预览检查排版，请用户确认当前版本。只有预览完成且用户明确确认发表后，才可提交此版本。编辑器草稿在后台操作，API 草稿可用以下命令提交。

```bash
node wechat-publisher.mjs publish <media_id>
```

返回 `48001` 时说明当前账号没有相应接口权限，保留草稿并提示用户在后台操作，不重复提交。返回 `publish_id` 表示已提交，需查询结果才能报告发表成功。

### Step 6: 查询发布状态

```bash
node wechat-publisher.mjs publish-status <publish_id>
```

发布需要几秒到几分钟不等。状态为 0 表示成功。

### Step 7: 反馈用户

发布成功后，向用户汇报：
```
✅ 公众号文章已发布
标题: 5个提升效率的AI工具推荐
作者: 运营团队
状态: 已发布
```

## 管理草稿箱

```bash
# 列出草稿（从微信服务器获取）
node wechat-publisher.mjs draft list

# 查看草稿详情
node wechat-publisher.mjs draft get <media_id>

# 删除草稿
node wechat-publisher.mjs draft delete <media_id>
```

## 查看本地记录

所有通过此工具创建的草稿和发布记录都保存在本地数据库：

```bash
# 列出本地记录
node wechat-publisher.mjs history

# 按月筛选
node wechat-publisher.mjs history --month 2026-03

# 按状态筛选
node wechat-publisher.mjs history --status published

# 搜索
node wechat-publisher.mjs search 效率工具
```

## CLI Commands Reference

| Command | Description |
|---------|-------------|
| `init` | 初始化本地数据库（首次使用，幂等） |
| `auth` | 显示 access_token 状态 |
| `upload-image <file>` | 上传正文图片，返回微信 CDN URL（自动去重） |
| `upload-cover <file>` | 上传永久封面素材，返回 media_id（自动去重） |
| `draft add --json '{...}'` | 创建图文草稿 |
| `draft list [--offset N] [--count N]` | 列出微信草稿箱 |
| `draft get <media_id>` | 获取草稿详情 |
| `draft delete <media_id>` | 删除草稿 |
| `publish <media_id>` | 提交草稿发布 |
| `publish-status <publish_id>` | 查询发布状态 |
| `history [--month YYYY-MM] [--status S]` | 列出本地记录 |
| `search <keyword>` | 搜索本地记录 |
| `publish-file <file> [opts]` | 一键发布 Markdown/HTML 到草稿（解析→上传→创建草稿） |
| `convert <file.md> [--style S]` | Markdown → 微信 HTML 转换（预览，不创建草稿） |

### history 筛选参数

- `--month YYYY-MM` — 按月份
- `--status draft|published|failed` — 按状态
- `--limit N` — 最大条数（默认 50）
