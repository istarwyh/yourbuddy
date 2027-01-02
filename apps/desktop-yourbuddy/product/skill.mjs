/** One product skill. Only domain pages know the tasks and their dependencies. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('cli/', import.meta.url))
const installed = 'yourbuddy-cli/skills/y8'
const tree = root => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(file => file.isFile()).map(file => join(file.parentPath, file.name).slice(root.length + 1).replaceAll('\\', '/')).sort()

/** Resolve the same source tree for local builds and for a specific release commit. */
export function skillFiles(root = source, commit) {
  const prefix = 'apps/desktop-yourbuddy/product/cli/'
  const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf8' })
  const paths = commit
    ? git('ls-tree', '-r', '--full-tree', '--name-only', '-z', commit + ':' + prefix + 'references').split('\0').filter(Boolean).map(p => 'references/' + p)
    : tree(join(root, 'references')).map(p => 'references/' + p)
  const files = new Map(['SKILL.md', ...paths.sort()].map(path => [path,
    commit ? git('show', commit + ':' + prefix + path) : readFileSync(join(root, path), 'utf8')]))
  const domains = paths.filter(path => /^references\/[^/]+\/index\.md$/u.test(path)).map(path => {
    const match = /^# ([^\n]+)\n\n([^\n]+)/u.exec(files.get(path))
    if (!match) throw new Error('Missing title or summary: ' + path)
    return { path, title: match[1], summary: match[2] }
  })
  if (!domains.length) throw new Error('Missing domain indexes')
  const nav = domains.map(d => '- [' + d.title + '](' + d.path + ') ' + d.summary).join('\n')
  const entry = files.get('SKILL.md').replace('<!-- domains -->', () => nav)
    .replace('<!-- titles -->', () => domains.map(d => d.title).join('、'))
  files.set('SKILL.md', entry)
  const visited = new Set()
  function visit(path) {
    if (visited.has(path)) return
    const body = files.get(path)
    if (body === undefined || path.endsWith('/SKILL.md')) throw new Error('Invalid skill reference: ' + path)
    visited.add(path)
    for (const [, href] of body.matchAll(/\]\(([^)\s]+)\)/gu)) {
      const target = href.split('#')[0]
      if (target && !/^\w+:/u.test(target)) visit(posix.join(posix.dirname(path), target))
    }
  }
  visit('SKILL.md')
  for (const path of paths) if (!visited.has(path)) throw new Error('Unreachable skill reference: ' + path)
  return files
}

/** Copy the reachable tree preserving relative paths. */
export function installSkill(resources, files = skillFiles()) {
  for (const [path, body] of files) {
    const file = join(resources, installed, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
}

/** Verify the mounted release against the tagged source, including newly added domains. */
export function verifySkill(resources, commit) {
  const root = join(resources, installed)
  const expected = skillFiles(source, commit)
  for (const path of new Set([...tree(root), ...expected.keys()])) {
    if (!expected.has(path) || readFileSync(join(root, path), 'utf8') !== expected.get(path)) {
      throw new Error('Packaged y8 skill differs at ' + path + '. Run --refresh-product.')
    }
  }
}
