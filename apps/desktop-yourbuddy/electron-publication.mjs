/** Stage signed YourBuddy releases and promote their stable updater metadata. */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const repo = 'istarwyh/yourbuddy'
const releaseBase = `https://github.com/${repo}/releases/download`
const feedTag = 'yourbuddy-electron-updater'
const feedFile = 'stable-mac.yml'
const workflowFile = '.github/workflows/yourbuddy-electron-release.yml'
const format = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u

const [action, version, source, input, output] = process.argv.slice(2)
if (!format.test(version ?? '') || !/^[\da-f]{40}$/u.test(source ?? '') || !input) {
  throw new Error('Expected a release version, source commit, and candidate or packaging directory')
}
const tag = `yourbuddy-electron-v${version}`
const dmg = `yourbuddy-desktop-${version}-mac-arm64.dmg`
const zip = `yourbuddy-desktop-${version}-mac-arm64.zip`
const blockmap = `${zip}.blockmap`
const receiptFile = 'release-receipt.json'
const checksumFile = 'SHA256SUMS.txt'
const artifacts = [dmg, zip, blockmap, checksumFile, receiptFile]

/**
 * Compute both checksums in one read for a large release file.
 * @param {string} path - Candidate or promoted artifact.
 */
async function measure(path) {
  const sha256 = createHash('sha256')
  const sha512 = createHash('sha512')
  let size = 0
  for await (const chunk of createReadStream(path)) {
    sha256.update(chunk)
    sha512.update(chunk)
    size += chunk.length
  }
  return { size, sha256: sha256.digest('hex'), sha512: sha512.digest('base64') }
}

/**
 * Rewrite the packager's version-local file paths for the stable feed location.
 * @param {object} yaml - YAML codec from the pinned dependency tree.
 * @param {string} directory - Signed packaging output.
 * @param {string} candidate - Private workflow artifact directory.
 */
async function stage(yaml, directory, candidate) {
  const metadata = yaml.load(await readFile(join(directory, feedFile), 'utf8'))
  if (metadata.version !== version || metadata.path !== zip || metadata.files?.length !== 1
    || metadata.files[0].url !== zip) throw new Error('Unexpected macOS updater metadata')
  await mkdir(candidate, { recursive: true })
  for (const name of [dmg, zip, blockmap]) await copyFile(join(directory, name), join(candidate, name))
  const records = Object.fromEntries(await Promise.all([dmg, zip, blockmap].map(async name => [name, await measure(join(candidate, name))])))
  const record = records[zip]
  if (metadata.sha512 !== record.sha512 || metadata.files[0].sha512 !== record.sha512
    || metadata.files[0].size !== record.size) throw new Error('Updater metadata does not match the candidate ZIP')
  const url = `${releaseBase}/${tag}/${zip}`
  const feed = yaml.dump({ ...metadata, path: url, files: [{ ...metadata.files[0], url }] }, { lineWidth: -1 })
  await writeFile(join(candidate, feedFile), feed)
  await writeFile(join(candidate, checksumFile), Object.entries(records).map(([name, file]) => `${file.sha256}  ${name}\n`).join(''))
  await writeFile(join(candidate, receiptFile), JSON.stringify({ version, tag, source, records, feed: await measure(join(candidate, feedFile)) }, null, 2) + '\n')
}

/** Validate that publication reuses the exact candidate bytes and source. */
async function verifyCandidate(candidate) {
  const receipt = JSON.parse(await readFile(join(candidate, receiptFile), 'utf8'))
  if (receipt.version !== version || receipt.tag !== tag || receipt.source !== source) throw new Error('Candidate identifies a different release')
  const checksums = []
  for (const name of [dmg, zip, blockmap]) {
    const actual = await measure(join(candidate, name))
    const expected = receipt.records[name]
    if (actual.size !== expected?.size || actual.sha256 !== expected.sha256 || actual.sha512 !== expected.sha512) {
      throw new Error(`Candidate file differs from its build receipt: ${name}`)
    }
    checksums.push(`${actual.sha256}  ${name}\n`)
  }
  const feed = await measure(join(candidate, feedFile))
  if (feed.sha256 !== receipt.feed.sha256) throw new Error('Candidate update metadata differs from its build receipt')
  if ((await readFile(join(candidate, checksumFile), 'utf8')) !== checksums.join('')) throw new Error('Candidate checksum file differs from its build receipt')
  return feed
}

function gh(args) {
  execFileSync('gh', [...args, '-R', repo], { stdio: 'inherit' })
}

async function api(path, { missing = false } = {}) {
  const token = process.env.GH_TOKEN
  if (!token) throw new Error('GitHub Actions token is required')
  const result = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  })
  if (missing && result.status === 404) return undefined
  if (!result.ok) throw new Error(`GitHub API request failed for ${path}: HTTP ${result.status}`)
  return result.json()
}

function release(name) {
  return api(`releases/tags/${name}`, { missing: true })
}

/** Trust only a successful run of this manual workflow from the selected master revision. */
async function verifyRun(runId) {
  if (!/^\d+$/u.test(runId ?? '') || process.env.GITHUB_REPOSITORY !== repo
    || process.env.GITHUB_REF !== 'refs/heads/master' || process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch') {
    throw new Error('Publication requires a trusted master workflow and candidate run ID')
  }
  const run = await api(`actions/runs/${runId}`)
  if (run.path !== workflowFile || run.head_branch !== 'master' || run.event !== 'workflow_dispatch'
    || run.head_sha !== source || run.conclusion !== 'success') throw new Error('The run is not a successful candidate from the specified master revision')
}

function newerThan(left, right) {
  const first = left.split('.').map(Number)
  const second = right.split('.').map(Number)
  for (let index = 0; index < first.length; index++) {
    if (first[index] !== second[index]) return first[index] > second[index]
  }
  return false
}

async function publicResponse(url, method = 'GET') {
  return fetch(url, { method, signal: AbortSignal.timeout(60_000) })
}

async function publishRelease(candidate) {
  const current = await release(tag)
  // An existing verified version can resume feed publication after a transient failure.
  if (current === undefined) {
    const existingTag = await api(`git/ref/tags/${tag}`, { missing: true })
    if (existingTag !== undefined && existingTag.object.sha !== source) throw new Error('Release tag belongs to a different source commit')
    const notes = [
      'YourBuddy Desktop for Apple Silicon. Download the complete DMG to install.',
      'Apple Silicon 版 YourBuddy Desktop。下载完整 DMG 即可安装。',
      '',
      `[发行说明与验收记录](https://github.com/${repo}/blob/${source}/docs/releases/${tag}/README.zh.md)`,
      `[English release notes](https://github.com/${repo}/blob/${source}/docs/releases/${tag}/README.md)`,
    ].join('\n')
    gh(['release', 'create', tag, '--target', source, '--title', `YourBuddy Desktop ${version}`, '--latest=false',
      '--notes', notes, ...artifacts.map(name => join(candidate, name))])
  }
  const published = await release(tag)
  const ref = await api(`git/ref/tags/${tag}`)
  if (published === undefined || published.draft || published.prerelease || ref.object.sha !== source) throw new Error('Release does not publish the accepted source commit')
  for (const name of artifacts) {
    const local = await measure(join(candidate, name))
    const asset = published.assets.find(entry => entry.name === name)
    if (asset?.state !== 'uploaded' || asset.size !== local.size || asset.digest !== `sha256:${local.sha256}`) {
      throw new Error(`Published release asset does not match the signed candidate: ${name}`)
    }
    if (!(await publicResponse(`${releaseBase}/${tag}/${name}`, 'HEAD')).ok) throw new Error(`Release asset is not publicly downloadable: ${name}`)
  }
}

/** Point the human download at this release only after assets and the feed are verified. */
async function promoteLatest() {
  const latest = await api('releases/latest', { missing: true })
  if (latest?.tag_name !== tag) {
    if (latest !== undefined) {
      const prior = /^yourbuddy-(?:electron-)?v(.+)$/u.exec(latest.tag_name ?? '')?.[1]
      if (!format.test(prior ?? '') || !newerThan(version, prior)) {
        throw new Error('Refusing to replace the latest download with an older or ambiguous release')
      }
    }
    gh(['release', 'edit', tag, '--latest'])
  }
  if ((await api('releases/latest')).tag_name !== tag
    || !(await publicResponse(`${releaseBase.replace(/\/download$/u, '')}/latest/download/${dmg}`, 'HEAD')).ok) {
    throw new Error('Latest download does not serve the accepted Electron DMG yet')
  }
}

async function promote(yaml, candidate, runId) {
  await verifyRun(runId)
  const feed = await verifyCandidate(candidate)
  const pointer = await release(feedTag)
  if (pointer !== undefined && (pointer.draft || !pointer.prerelease)) throw new Error('Stable updater pointer must be a public prerelease')
  const url = `${releaseBase}/${feedTag}/${feedFile}`
  let previous
  if (pointer?.assets.some(asset => asset.name === feedFile)) {
    const response = await publicResponse(url)
    if (!response.ok) throw new Error('Unable to read the current stable updater feed')
    previous = await response.text()
    const current = yaml.load(previous)
    if (!format.test(current.version ?? '') || (current.version !== version && !newerThan(version, current.version))) {
      throw new Error('Would replace the stable updater feed with an older version')
    }
    if (current.version === version && createHash('sha256').update(previous).digest('hex') !== feed.sha256) {
      throw new Error('Would change published metadata for the existing stable version')
    }
  }
  await publishRelease(candidate)
  const file = join(candidate, feedFile)
  if (pointer === undefined) {
    gh(['release', 'create', feedTag, '--target', source, '--prerelease', '--latest=false', '--title', 'YourBuddy Desktop stable update feed',
      '--notes', 'Machine-readable updates for the installed YourBuddy Electron application.', file])
  } else if (previous === undefined || createHash('sha256').update(previous).digest('hex') !== feed.sha256) {
    try {
      gh(['release', 'upload', feedTag, file, ...(previous === undefined ? [] : ['--clobber'])])
    } catch (error) {
      // GitHub replaces named assets by deletion and upload. Restore the previous feed if the upload left no asset.
      if (previous !== undefined && !(await release(feedTag))?.assets.some(asset => asset.name === feedFile)) {
        const backup = join(candidate, 'previous-feed')
        await mkdir(backup, { recursive: true })
        const backupFile = join(backup, feedFile)
        await writeFile(backupFile, previous)
        gh(['release', 'upload', feedTag, backupFile])
      }
      throw error
    }
  }
  const served = await publicResponse(url)
  if (!served.ok || createHash('sha256').update(await served.text()).digest('hex') !== feed.sha256) throw new Error('Public update metadata does not match this release yet')
  await promoteLatest()
  console.log(`Published ${tag}, verified its stable updater feed and switched the latest download`)
}

if (action === 'stage' && output) {
  const upstream = process.env.YOURBUDDY_DSH_CHECKOUT
  if (!upstream) throw new Error('YOURBUDDY_DSH_CHECKOUT must point at the pinned DSH checkout')
  const yaml = createRequire(join(resolve(upstream), 'apps/desktop/package.json'))('js-yaml')
  await stage(yaml, input, output)
} else if (action === 'verify') {
  await verifyCandidate(input)
} else if (action === 'publish') {
  const yaml = createRequire(import.meta.url)('js-yaml')
  await promote(yaml, input, output)
} else {
  throw new Error('Expected stage, verify, or publish')
}
