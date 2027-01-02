/** Expected failures while resolving and invoking a YourBuddy CLI operation. */
import { HarnessError } from '@deepseek-ai/dsh-error'

/** Keep the CLI failure name stable across Desktop builds. */
export class YourBuddyCliError extends HarnessError {
  name = 'YourBuddyCliError'
}

/** Expected WeChat failures retain the underlying cause locally and expose a safe recovery message. */
export class WeChatError extends HarnessError {
  /** Public fields never include the provider request or its nested cause. */
  publicFailure() {
    const { name, code, message, wechatCode } = this
    return { name, code, message, ...(wechatCode !== undefined && { wechatCode }) }
  }

  /** @type {number | undefined} WeChat API code, when returned by the account service. */
  wechatCode

  /**
   * @param {string} message Public recovery instructions without credentials.
   * @param {'WECHAT_ERROR' | 'WECHAT_CONTENT' | 'WECHAT_CONFLICT'} code Stable failure class.
   * @param {{ cause?: unknown, wechatCode?: number }} [options] Local cause and optional API code.
   */
  constructor(message, code, options) {
    super(message, code, options)
    this.name = 'WeChatError'
    this.wechatCode = options?.wechatCode
  }
}

/**
 * Stop preparation before a draft can be saved with missing or ambiguous content.
 * @param {string} message Public instructions for correcting the article.
 * @param {unknown} [cause] Underlying local failure.
 * @returns {never} Always throws a content error.
 */
export function rejectContent(message, cause) {
  throw new WeChatError(message, 'WECHAT_CONTENT', { cause })
}
