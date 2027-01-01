/** WeChat account reads, image uploads and single-article draft writes for y8. */
import { WeChatError } from '../errors.mjs'
import {
  apiPost, apiUpload, fileHash, getCachedUpload, setCachedUpload,
} from '../../../../desktop-tauri/product/oil-creator/skills/wechat-publisher/wechat-publisher.mjs'

const apiHints = {
  40001: '请检查公众号凭据和令牌状态。',
  40007: '素材 ID 无效，请重新核对草稿或封面。',
  40014: '公众号令牌无效，请检查凭据和令牌缓存。',
  40125: '请检查公众号凭据配置。',
  40164: '当前出口 IP 未获授权，请确认微信开发者平台的 IP 白名单或 WECHAT_API_PROXY。请勿自动重试。',
  42001: '公众号令牌已过期，请检查令牌缓存。',
  45009: '公众号接口调用已达限额。',
  48001: '此公众号没有该接口权限，请使用公众号后台。',
}

class InvalidResponse extends Error {}

// The original network error can include a token, app secret or proxy credentials.
function failure(error, signal, maySave) {
  let message = '微信接口请求失败，请检查网络、代理和公众号配置。'
  if (signal.aborted) {
    message = signal.reason?.name === 'TimeoutError' ? '微信接口请求超时。' : '微信接口请求已取消。'
  } else if (Number.isInteger(error?.wechatCode)) {
    message = '微信接口错误 ' + error.wechatCode + '。' + (apiHints[error.wechatCode] ?? '请检查接口参数或权限。')
  } else if (/^(No credentials found|Config must contain)/.test(error?.message)) {
    message = '请配置 wechat-publisher 的 config.json 或环境变量 WECHAT_APP_ID 和 WECHAT_APP_SECRET。'
  } else if (error instanceof InvalidResponse) {
    message = '微信接口返回的数据不完整，无法确认结果。'
  } else if (error?.code === 'ENOENT') {
    message = '找不到公众号所需的本地文件。'
  } else if (error?.code === 'EACCES' || error?.code === 'EPERM') {
    message = '无法读写公众号所需的本地文件，请检查权限。'
  }
  if (maySave && !Number.isInteger(error?.wechatCode)) message += '请先核对草稿箱，避免重复提交。'
  return new WeChatError(message, 'WECHAT_ERROR', {
    cause: error,
    wechatCode: !signal.aborted && Number.isInteger(error?.wechatCode) ? error.wechatCode : undefined,
  })
}

function mediaId(data) {
  if (typeof data.media_id !== 'string' || !data.media_id) throw new InvalidResponse('Missing media_id')
  return data.media_id
}

async function upload(file, type, signal) {
  const hash = fileHash(file)
  const cached = getCachedUpload(hash, type)
  const endpoint = type === 'cover' ? '/cgi-bin/material/add_material?type=image' : '/cgi-bin/media/uploadimg'
  const data = cached ?? await apiUpload(endpoint, file, 'media', signal)
  const url = URL.parse(data.url)
  if (!url) throw new InvalidResponse('Missing image URL')
  if (url.protocol === 'http:') url.protocol = 'https:'
  if (url.protocol !== 'https:') throw new InvalidResponse('Invalid image URL')
  const result = { url: url.href }
  if (type === 'cover') result.media_id = mediaId(data)
  if (!cached) setCachedUpload(hash, type, result)
  return result
}

/**
 * Share wechat-publisher's configuration, token and image caches. Never retry a write.
 * @param {object} [options] - Optional parent signal and per-request timeoutMs including authentication.
 * @returns {object} Read and draft methods. No publish, delete or arbitrary endpoint operations.
 */
export function createPublisher({ signal, timeoutMs = 30_000 } = {}) {
  async function request(run, { maySave = false } = {}) {
    const timeout = AbortSignal.timeout(timeoutMs)
    const current = signal ? AbortSignal.any([signal, timeout]) : timeout
    try {
      current.throwIfAborted()
      return await run(current)
    } catch (error) {
      throw failure(error, current, maySave)
    }
  }

  function page(path, { offset = 0, count = 20 } = {}) {
    return request(async current => {
      const data = await apiPost(path, { offset, count, no_content: 1 }, current)
      if (!Array.isArray(data.item) && data.item_count !== 0) throw new InvalidResponse('Missing item list')
      return data
    })
  }

  return {
    list: options => page('/cgi-bin/draft/batchget', options),
    published: options => page('/cgi-bin/freepublish/batchget', options),
    get: id => request(async current => {
      const data = await apiPost('/cgi-bin/draft/get', { media_id: id }, current)
      if (!Array.isArray(data.news_item)) throw new InvalidResponse('Missing news_item')
      return data
    }),
    uploadImage: file => request(async current => (await upload(file, 'image', current)).url),
    uploadCover: file => request(current => upload(file, 'cover', current)),
    create: article => request(async current => {
      const data = await apiPost('/cgi-bin/draft/add', { articles: [article] }, current)
      return mediaId(data)
    }, { maySave: true }),
    update: (id, article) => request(async current => {
      const data = await apiPost('/cgi-bin/draft/update', { media_id: id, index: 0, articles: article }, current)
      if (data.errcode !== 0) throw new InvalidResponse('Missing update acknowledgement')
    }, { maySave: true }),
  }
}
