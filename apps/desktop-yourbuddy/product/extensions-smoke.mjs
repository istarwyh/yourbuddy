/** Exercise the bundled extensions through the installed renderer and its private Host. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const instructions = '# Workspace rules\nPreserve unrelated files.\n'

async function verifyHarborRuntime(home, app) {
  const project = await mkdtemp(join(home, 'extension-project-'))
  const manifest = { name: 'yourbuddy-smoke', version: '1.0.0' }
  await writeFile(join(project, 'AGENTS.md'), instructions)
  await writeFile(join(project, 'cordis.yml'), '[]\n')
  await writeFile(join(project, 'package.json'), JSON.stringify(manifest))
  await writeFile(join(project, 'package-lock.json'), JSON.stringify({ ...manifest, lockfileVersion: 3, packages: { '': manifest } }))
  const cli = join(app, 'Contents/Resources/yourbuddy-harbor/venv/bin/harbor-dsh')
  const run = (...args) => JSON.parse(execFileSync(cli, args, {
    cwd: project, encoding: 'utf8', timeout: 20000,
    env: { HOME: home, CFFIXED_USER_HOME: home, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
  }))
  const snapshot = run('snapshot', project)
  assert.equal(snapshot.candidate_id, manifest.name)
  assert.match(snapshot.digest, /^sha256:[a-f0-9]{64}$/)
  assert.equal(run('verify', project, '--digest', snapshot.digest).digest, snapshot.digest)
  return project
}

/**
 * Verify installed plugin behavior in a disposable workspace without model credentials.
 * @param {import('playwright').Page} page - Ready Desktop renderer.
 * @param {string} home - Temporary installation home.
 * @param {string} app - Copy of the application under test.
 */
export async function verifyExtensions(page, home, app = join(home, 'YourBuddy Desktop.app')) {
  const project = await verifyHarborRuntime(home, app)
  const button = name => page.getByRole('button', { name }).first()
  await button(/^(New session|新建会话)$/i).click()
  await button(/Context Doctor|上下文诊断/).click()
  await button(/^(Refresh|刷新)$/).waitFor()
  await page.keyboard.press('Escape')
  await button(/^(Context Insights|上下文洞察)$/).click()
  await page.getByText(/^(Tokens Used|Token 用量|消耗 Token|已用 Token)$/).first().waitFor()
  await button(/^(New session|新建会话)$/i).click()
  const expand = page.locator('[data-sidebar-right-expand]:visible').first()
  const browser = page.getByText(/^(Agent Browser|智能体浏览器|Agent 浏览器)$/).filter({ visible: true }).first()
  await expand.or(browser).first().waitFor()
  if (await expand.isVisible()) await expand.click()
  await browser.waitFor()
  await button(/^(Account menu|账号菜单)$/).click()
  await page.getByText(/^(Settings|设置)$/).first().click()
  await button(/^(General|通用设置)$/).click()
  await page.locator('#dpw-environment-title').waitFor()
  await page.locator('#dpw-network-proxy-title').waitFor()
  await page.getByText('GPT Auth', { exact: true }).first().click()
  await button(/Device-code login|设备码登录/).waitFor()
  await page.getByText(/^(Plugin Marketplace|插件市场)$/).first().click()
  await button(/Refresh list|刷新列表/).click()
  await page.getByText(/~refresh/).first().waitFor()
  await page.locator('li').filter({ hasText: /dsh-oil-creator\s+\d+\.\d+/ }).first().waitFor()
  await page.getByText(/^(Agent Browser|Agent 浏览器)$/).filter({ visible: true }).last().click()
  await page.locator('.dsh-ego-cat').filter({ hasText: /Performance & recycling|性能与回收/ }).click()
  await page.locator('#plugin-config-ego-browser-idletimeoutmin').fill('7')
  const saved = page.waitForResponse(response => new URL(response.url()).pathname === '/ego/api/set')
  await page.locator('.dsh-ego-drawer__foot .dsh-ego-card__btn--primary').click()
  assert.equal((await (await saved).json()).value.config.idleTimeoutMin, 7)
  await page.keyboard.press('Escape')

  const checks = await page.evaluate(async ({ project, bytes }) => {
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
    const doctor = await request('/api/context-doctor/audit?detail=developer&cwd=' + encodeURIComponent(project))
    const overview = await request('/api/dsh-context/overview', {
      part: 'summary', scope: { range: '30d', coverage: 'all' }, revision: null,
    })
    const skills = await request('/api/dsh-context/skills', { cwd: project })
    const browser = await request('/api/ego/health')
    const spaces = await request('/api/ego/spaces')
    const preferences = await request('/ego/api/get', {})
    const switched = await request('/_dsh/harbor-evolution/project-root', { projectRoot: project })
    const harbor = await request('/_dsh/harbor-evolution/dashboard')
    const settings = await rpc('settings/describe', { args: {} })
    const market = settings.namespaces.find(item => item.ns === 'plugin-marketplace').value
    return {
      codex: auth.status.available && catalog.groups.some(group => group.id === 'openai-codex' && group.models.length > 0),
      doctor: doctor.ok && doctor.report.receipt.agentsFiles.some(file => file.path.endsWith('/AGENTS.md') && file.bytes === bytes && file.tokens > 0),
      insights: overview.ok && Number.isInteger(overview.value.summary.sessions) && skills.value.skills.length > 0,
      browser: browser.frameRelay === false && spaces.frameRelay === false && spaces.browserPending === true &&
        spaces.spaces.length === 0 && preferences.value.config.idleTimeoutMin === 7,
      harbor: switched.value.reloaded && harbor.value.config.projectRoot === project && harbor.value.checks.harborDsh.status === 'ok',
      marketplace: market.installState.message === 'refreshed' && market.inventory.packages.some(row =>
        row.name === 'dsh-ego-browser' && row.version && row.bundle && !row.managed),
    }
  }, { project, bytes: Buffer.byteLength(instructions) })
  assert.deepEqual(checks, { codex: true, doctor: true, insights: true, browser: true, harbor: true, marketplace: true })
}
