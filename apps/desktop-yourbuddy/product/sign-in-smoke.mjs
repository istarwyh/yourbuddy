/** Run a keyless browser authorization round trip against the installed Desktop Host. */

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'

/**
 * Point the installed test profile at a loopback Platform and capture its PKCE attempt.
 * @param {string} data - Isolated YourBuddy data directory.
 */
export async function startSignInFixture(data) {
  let origin
  let attempt
  const server = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = chunks.length === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString('utf8'))
    let value
    if (request.url?.endsWith('/auth_init')) {
      attempt = body
      value = { authorize_url: `${origin}/dsh/authorize?authorize_id=fixture`, authorize_id: 'fixture', expires_in: 120 }
    } else if (request.url?.endsWith('/auth_exchange')) {
      const challenge = createHash('sha256').update(body.code_verifier).digest('base64url')
      if (body.code !== 'fixture-code' || body.redirect_uri !== attempt?.redirect_uri || challenge !== attempt.code_challenge) {
        response.writeHead(400).end()
        return
      }
      value = { token: 'yourbuddy-local-fixture', user: null, authorized_url: `${origin}/dsh/authorized` }
    } else {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ code: 0, data: { biz_code: 0, biz_data: value } }))
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${server.address().port}`
  try {
    const profile = join(data, 'dsh-home', 'profiles', 'desktop')
    await mkdir(profile, { recursive: true })
    await writeFile(join(profile, 'cordis.patch.yml'), [
      '- id: deepseek-account',
      '  config:',
      '    desktopPlatform: darwin',
      '    desktopReturnProtocol: !!js process.env.YOURBUDDY_DESKTOP_PROTOCOL',
      `    platformOrigin: ${origin}`,
      `    harnessOrigin: ${origin}`,
      '    allowLoopbackHttp: true',
      '',
    ].join('\n'))
  } catch (error) {
    server.close()
    throw error
  }
  return {
    async authorize(electron) {
      await electron.evaluate(({ shell }) => { shell.openExternal = async () => {} })
      const deadline = Date.now() + 30_000
      let welcome
      while (welcome === undefined && Date.now() < deadline) {
        welcome = electron.windows().find(page => !page.isClosed() && page.url().endsWith('/welcome.html'))
        if (welcome === undefined) await new Promise(resolve => setTimeout(resolve, 100))
      }
      assert.ok(welcome, 'The installed welcome window did not open')
      await welcome.getByRole('button', { name: /^(Sign in|登录)$/ }).click()
      await welcome.getByRole('button', { name: /^(Copy sign-in link|复制登录链接)$/ }).waitFor()
      assert.equal(attempt.login_source, 'desktop')
      const callback = new URL(attempt.redirect_uri)
      callback.searchParams.set('code', 'fixture-code')
      callback.searchParams.set('state', attempt.state)
      const response = await fetch(callback, { redirect: 'manual' })
      assert.equal(response.status, 200)
      const completion = await response.text()
      assert.match(completion, /href="yourbuddy-desktop:\/\/open"/u)
      assert.doesNotMatch(completion, /href="dsh:\/\/open"/u)
    },
    close() { server.close() },
  }
}

/**
 * Complete the installed account flow without starting an external recharge.
 * @param {import('playwright').Page} page - Signed-in workbench.
 */
export async function skipSignInOnboarding(page) {
  const onboarding = page.locator('[data-desktop-onboarding]')
  await onboarding.getByRole('button', { name: /^(Get started|开始设置)$/ }).click()
  await onboarding.getByRole('button', { name: /^(Skip|跳过)$/ }).click()
  await page.getByRole('button', { name: /^(Got it|我知道了)$/ }).click()
  await onboarding.waitFor({ state: 'hidden' })
}
