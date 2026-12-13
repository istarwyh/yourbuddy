/** Report whether the official DSH source tag has a newer candidate to qualify. */

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const { upstream } = JSON.parse(readFileSync(new URL('./assembly.json', import.meta.url)))
const repository = new URL(upstream.repository).pathname.replace(/\.git$/u, '').slice(1)
const tagPattern = /^dsh-v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/u
const stage = { alpha: 0, beta: 1, rc: 2, stable: 3 }

function version(tag) {
  const match = tagPattern.exec(tag)
  return match && [Number(match[1]), Number(match[2]), Number(match[3]), stage[match[4] ?? 'stable'], Number(match[5] ?? 0)]
}

function compare(left, right) {
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] - right[i]
  }
  return 0
}

const baseline = version(upstream.tag)
if (!baseline) throw new Error(`Unsupported DSH baseline tag: ${upstream.tag}`)
const releasePages = JSON.parse(execFileSync('gh', [
  'api', '--paginate', '--slurp', `repos/${repository}/releases?per_page=100`,
], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }))
const candidates = releasePages.flat()
  .filter(release => !release.draft)
  .map(release => ({ tag: release.tag_name, parsed: version(release.tag_name), prerelease: release.prerelease }))
  .filter(candidate => candidate.parsed && compare(candidate.parsed, baseline) > 0)
  .sort((left, right) => compare(right.parsed, left.parsed))

console.log(`Pinned DSH: ${upstream.tag} (${upstream.commit})`)
for (const [label, candidate] of [
  ['Stable candidate', candidates.find(release => !release.prerelease && release.parsed[3] === stage.stable)],
  ['Pilot candidate', candidates.find(release => release.prerelease && release.parsed[3] !== stage.stable)],
]) {
  if (candidate) {
    const tag = `refs/tags/${candidate.tag}`
    const refs = execFileSync('git', ['ls-remote', upstream.repository, tag, `${tag}^{}`], { encoding: 'utf8' })
      .trim().split('\n').map(line => line.split('\t'))
    const revision = refs.find(([, name]) => name === `${tag}^{}`) ?? refs.find(([, name]) => name === tag)
    if (!revision) throw new Error(`Official release tag is unavailable: ${candidate.tag}`)
    console.log(`${label}: ${candidate.tag} (${revision[0]})`)
  } else {
    console.log(`${label}: none newer than the pinned release`)
  }
}
