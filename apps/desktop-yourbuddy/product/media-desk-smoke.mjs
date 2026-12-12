/** Exercise the bundled Media Desk through the installed Desktop renderer. */

import assert from 'node:assert/strict'

const title = 'YourBuddy offline draft'
const desk = /^(Media Desk|自媒体工作台)$/

/**
 * Create a scheduled draft with local media through the workbench's installed
 * Fetch routes. Open it in the Media Desk schedule and check it on cold restart.
 * @param {import('playwright').Page} page - Authenticated Desktop workbench.
 * @param {boolean} reopening - Expect the draft created in the previous launch.
 */
export async function verifyMediaDesk(page, reopening = false) {
  const result = await page.evaluate(async ({ title, reopening }) => {
    const endpoint = resource => `/api/media-desk?resource=${resource}`
    const json = async (resource, options) => {
      const response = await fetch(endpoint(resource), options)
      if (!response.ok) throw new Error(`${resource}: ${response.status}`)
      return response.json()
    }
    if (!reopening) {
      const bundled = await fetch(endpoint('assets/aurora.jpg'))
      if (!bundled.ok) throw new Error(`Bundled image: ${bundled.status}`)
      const uploaded = await json('upload', {
        method: 'POST',
        headers: { 'content-type': 'image/jpeg' },
        body: await bundled.blob(),
      })
      await json('ops', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ops: [{
            op: 'add_item',
            kind: 'image',
            title,
            body: 'Draft script for the installed workbench test',
            scheduledAt: new Date().toISOString(),
            media: { src: uploaded.src },
          }],
        }),
      })
    }
    const { state } = await json('state')
    const entry = state.items.find(item => item.title === title)
    if (!entry) throw new Error('The installed Media Desk did not reopen its draft')
    const image = await fetch(entry.media.src)
    const posterBytes = (await image.arrayBuffer()).byteLength
    return { scheduled: !!entry.scheduledAt, mediaType: image.headers.get('content-type'), posterBytes }
  }, { title, reopening })
  assert.equal(result.scheduled, true)
  assert.equal(result.mediaType, 'image/jpeg')
  assert.ok(result.posterBytes > 0)

  const panel = page.getByRole('button', { name: desk }).first()
  if (!await panel.isVisible()) {
    await page.getByRole('navigation', { name: /Global panels|全局面板/ })
      .getByRole('button', { name: /^(More|更多)$/ }).first().click()
  }
  await panel.click()
  const navigation = page.getByRole('navigation', { name: /Desk navigation|工作台导航/ })
  await navigation.getByRole('button', { name: /^(Schedule|排期)$/ }).click()
  await page.getByText(title, { exact: true }).first().waitFor()
}
