/** Exercise the bundled extensions through the installed renderer and its private Host. */
import assert from 'node:assert/strict'

/**
 * Verify the packaged entry points using a disposable, signed-out workspace.
 * @param {import('playwright').Page} page - Ready Desktop renderer.
 */
export async function verifyExtensions(page) {
  const button = name => page.getByRole('button', { name }).first()
  await button(/^(New session|新建会话)$/i).click()
  await button(/Context Doctor|上下文诊断/).waitFor()
  await button(/^(Context Insights|上下文洞察)$/).click()
  await page.getByText(/^(Tokens Used|Token 用量|消耗 Token|已用 Token)$/).first().waitFor()
  await button(/^(New session|新建会话)$/i).click()
  await button(/^(Open right sidebar|打开右侧栏|展开右侧栏)$/).click()
  await page.getByText(/^(Agent Browser|智能体浏览器|Agent 浏览器)$/).first().waitFor()
  await button(/^(Account menu|账号菜单)$/).click()
  await page.getByText(/^(Settings|设置)$/).first().click()
  await page.locator('#dpw-environment-title').waitFor()
  await page.locator('#dpw-network-proxy-title').waitFor()
  await page.getByText('GPT Auth', { exact: true }).first().click()
  await button(/Device-code login|设备码登录/).waitFor()
  await page.getByText(/^(Plugin Marketplace|插件市场)$/).first().click()
  await button(/Refresh list|刷新列表/).click()
  await page.getByText(/dsh-oil-creator/).first().waitFor()
  await page.keyboard.press('Escape')

  const checks = await page.evaluate(async () => {
    const request = async (path, payload) => {
      const response = await fetch(path, {
        signal: AbortSignal.timeout(20000),
        ...(payload === undefined ? {} : {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
        }),
      })
      if (!response.ok) throw new Error(`${path} returned ${response.status}`)
      return response.json()
    }
    const rpc = async (method, payload) => {
      const { result } = await request('/api/' + method, { type: 'client-request', rpcId: 'installed-' + method, method, payload })
      if (!result.ok) throw new Error(`${method} returned ${result.error.code}`)
      return result.value
    }
    const catalog = await rpc('models/catalog', { args: {} })
    const auth = await rpc('codex-auth/status', {})
    const doctor = await request('/api/context-doctor/audit?detail=developer')
    const browser = await request('/api/ego/health')
    const harbor = await request('/_dsh/harbor-evolution/dashboard')
    return {
      codex: auth.status.available && catalog.groups.some(group => group.id === 'openai-codex' && group.models.length > 0),
      doctor: doctor.ok && !!doctor.report,
      browser: browser.workerOk,
      harbor: harbor.ok && !!harbor.value,
    }
  })
  assert.deepEqual(checks, { codex: true, doctor: true, browser: true, harbor: true })
}
