/** Build the pinned YourBuddy Desktop application and distribution assets. */

import { prepareHarborRuntime } from './product/extensions.mjs'
import { verifyProduct } from './product/verify-product.mjs'
import { verifyCreatorSkills } from './product/creator.mjs'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

const root = import.meta.dirname
const assembly = JSON.parse(readFileSync(join(root, 'assembly.json'), 'utf8'))
const { values } = parseArgs({
  options: {
    upstream: { type: 'string' },
    version: { type: 'string' },
    feed: { type: 'string' },
    release: { type: 'boolean', default: false },
    dmg: { type: 'boolean', default: false },
    'test-public-key': { type: 'string' },
    manual: { type: 'boolean', default: false },
    'refresh-product': { type: 'boolean', default: false },
    'reuse-prepared': { type: 'boolean', default: false },
  },
})

if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  throw new Error('YourBuddy Desktop packaging requires an Apple Silicon Mac')
}
if (!values.upstream || !values.version) {
  throw new Error('Usage: node build.mjs --upstream <pinned checkout> --version <semver> [--release | --manual | --dmg] [--feed <URL>] [--refresh-product | --reuse-prepared]')
}
if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u.test(values.version)) {
  throw new Error('YourBuddy Desktop requires a SemVer without build metadata')
}
const reuse = values['reuse-prepared']
const refresh = values['refresh-product']
const { release, manual, dmg } = values
const testKey = values['test-public-key']
const single = manual || dmg
if (dmg && (release || manual || values.version.includes('-'))) throw new Error('Use --dmg alone with a stable version')
if (testKey && !dmg) throw new Error('--test-public-key requires --dmg')
if (dmg && Boolean(values.feed) !== Boolean(testKey)) throw new Error('A test DMG needs both --feed and --test-public-key')
if (dmg && values.feed && values.feed !== 'http://127.0.0.1:4177/latest') {
  throw new Error('Use the local DMG test feed at http://127.0.0.1:4177/latest')
}
if (reuse && refresh) throw new Error('Choose one local rebuild mode')
if (manual && (release || values.feed !== undefined)) {
  throw new Error('Manual DMG builds do not accept --release or --feed')
}
if (release && (!values.feed || reuse || refresh)) {
  throw new Error('Release builds require --feed and a fresh runtime build')
}
let feed
if (!single) {
  feed = new URL(values.feed ?? 'http://127.0.0.1:4177/')
  const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(feed.hostname)
  if (feed.username || feed.password || feed.search || feed.hash) {
    throw new Error('The update feed must be a directory URL without credentials, query or fragment')
  }
  if (release ? feed.protocol !== 'https:' || loopback : !['http:', 'https:'].includes(feed.protocol) || !loopback) {
    throw new Error(release ? 'Release builds require an HTTPS update feed' : 'Local builds require a loopback update feed')
  }
  if (!feed.pathname.endsWith('/')) feed.pathname += '/'
}

const upstream = resolve(values.upstream)
const git = args => execFileSync('git', ['-C', upstream, ...args], { encoding: 'utf8' }).trim()
if (git(['rev-parse', 'HEAD']) !== assembly.upstream.commit) {
  throw new Error(`Use ${assembly.upstream.tag} (${assembly.upstream.commit}) as the build checkout`)
}

// Compare the worktree against the ordered patch prefixes without changing its index.
const patchDirectory = join(root, 'patches')
const patchFiles = readdirSync(patchDirectory).filter(name => name.endsWith('.patch')).sort()
const scratch = mkdtempSync(join(tmpdir(), 'yourbuddy-build-index-'))
try {
  const staged = { ...process.env, GIT_INDEX_FILE: join(scratch, 'index') }
  const gitStaged = args => execFileSync('git', args, { cwd: upstream, env: staged })
  const workingMatches = () => spawnSync('git', ['diff', '--quiet', '--no-ext-diff'], {
    cwd: upstream, env: staged,
  }).status === 0
  const tree = () => gitStaged(['write-tree']).toString().trim()
  gitStaged(['read-tree', 'HEAD'])
  let startingTree = workingMatches() ? tree() : undefined
  for (const file of patchFiles) {
    gitStaged(['apply', '--cached', join(patchDirectory, file)])
    if (workingMatches()) startingTree = tree()
  }
  if (startingTree === undefined) {
    throw new Error('Use a clean pinned checkout or an unmodified checkout with a prefix of the product patch series applied')
  }
  const finalTree = tree()
  if (startingTree !== finalTree) {
    const patch = gitStaged(['diff', '--binary', startingTree, finalTree])
    execFileSync('git', ['apply'], { cwd: upstream, input: patch, stdio: ['pipe', 'inherit', 'inherit'] })
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

const desktop = join(upstream, 'apps/desktop')
const fromDesktop = file => import(pathToFileURL(join(desktop, file)).href)
const { desktopTargetBuildPaths } = await fromDesktop('scripts/desktop-build-paths.mjs')
const paths = desktopTargetBuildPaths(assembly.target)
const packedProduct = join(paths.root, 'packed', 'yourbuddy')
const artifactRoot = dmg ? join(paths.root, testKey ? 'dmg-test-artifacts' : 'dmg-artifacts') : manual ? join(paths.root, 'manual-artifacts') : release ? paths.artifacts : paths.unsignedArtifacts
const output = join(artifactRoot, values.version)
const env = {
  ...process.env,
  DSH_DESKTOP_TARGET_PLATFORM: 'darwin',
  DSH_DESKTOP_TARGET_ARCH: 'arm64',
  DSH_DESKTOP_APP_ID: assembly.appId,
  DSH_DESKTOP_UNSIGNED: release ? '0' : '1',
  DSH_DESKTOP_UPDATE_CHANNEL: assembly.channel,
  ...(release ? {} : { CSC_IDENTITY_AUTO_DISCOVERY: 'false' }),
  YOURBUDDY_BUILD_RELEASE: release ? '1' : '0',
  YOURBUDDY_BUILD_DMG: dmg ? '1' : '0',
  YOURBUDDY_TEST_PUBLIC_KEY: testKey ? resolve(testKey) : undefined,
  YOURBUDDY_BUILD_MANUAL: manual ? '1' : '0',
  YOURBUDDY_BUILD_UPSTREAM: upstream,
  YOURBUDDY_BUILD_VERSION: values.version,
  YOURBUDDY_BUILD_FEED: feed?.href,
  YOURBUDDY_BUILD_OUTPUT: output,
  YOURBUDDY_BUILD_ROOTS: join(packedProduct, 'roots.json'),
}
delete env.DSH_DESKTOP_BUILD_VERSION
delete env.DSH_DESKTOP_MACOS_SKIP_NOTARIZATION
if (single) {
  delete env.CSC_LINK
  delete env.CSC_KEY_PASSWORD
  delete env.MAC_CSC_LINK
  delete env.MAC_CSC_KEY_PASSWORD
}
if (release) {
  const { resolveMacOSNotarizationEnvironment, resolveMacOSSigningEnvironment } = await fromDesktop('scripts/desktop-release-environment.mjs')
  resolveMacOSSigningEnvironment(env)
  resolveMacOSNotarizationEnvironment(env)
  if (!env.CSC_LINK || env.CSC_KEY_PASSWORD === undefined) throw new Error('Provide CSC_LINK and CSC_KEY_PASSWORD for the Developer ID p12')
}

function run(command, args, cwd, childEnv = env) {
  console.log(`YourBuddy Desktop: ${command} ${args.map(arg => JSON.stringify(arg)).join(' ')}`)
  execFileSync(command, args, { cwd, env: childEnv, stdio: 'inherit' })
}

function pnpm(cwd, ...args) {
  run('pnpm', args, cwd)
}

if (reuse || refresh) {
  const required = [paths.packedDsh, paths.packedVendor, paths.packedLandlock, paths.electron, paths.runtime]
  if (reuse) required.push(env.YOURBUDDY_BUILD_ROOTS, paths.dsh)
  if (!required.every(path => existsSync(path))) {
    throw new Error('Run a full local build before reusing prepared inputs')
  }
}
if (!reuse && !refresh) {
  pnpm(upstream, 'install', '--frozen-lockfile')
  pnpm(upstream, 'run', 'build', '--profile', 'local', '--scope', 'artifacts')
  pnpm(desktop, 'run', 'build:native', '--arch', 'arm64')
  pnpm(upstream, 'exec', 'tsx', 'apps/desktop/scripts/pack-local-packages.ts', '--out', paths.packedDsh)
  pnpm(upstream, '--dir', 'apps/desktop-host', 'pack', '--pack-destination', paths.packedDsh)
  pnpm(upstream, 'run', 'release:pack', '--family', 'vendor', '--out', paths.packedVendor)
  rmSync(paths.packedLandlock, { recursive: true, force: true })
  mkdirSync(paths.packedLandlock, { recursive: true })
  pnpm(upstream, '--dir', 'native/system', 'run', 'build:ts')
  pnpm(upstream, '--dir', 'native/system/packages/entry', 'pack', '--pack-destination', paths.packedLandlock)
}
// A separately prepared DSH runtime lacks the product's Host package manager launcher.
const hostLauncher = join(paths.runtime, 'cli/host/pnpm')
if ((!reuse && !refresh) || !existsSync(hostLauncher)) {
  pnpm(desktop, 'run', 'prepare:runtime')
  if (!existsSync(hostLauncher)) throw new Error('The YourBuddy Host pnpm launcher is missing')
}
if (!reuse) {
  rmSync(packedProduct, { recursive: true, force: true })
  mkdirSync(packedProduct, { recursive: true })
  run(process.execPath, [join(root, 'product/pack.mjs'), upstream, packedProduct], root)
  const roots = JSON.parse(readFileSync(env.YOURBUDDY_BUILD_ROOTS, 'utf8'))
  // Replace the source-only provider before DSH inventories the runtime. The matching release
  // contains the signed Computer Use app that macOS associates with user permissions.
  const cua = JSON.parse(readFileSync(join(upstream, 'packages/computer-use/cua-macos/package.json'), 'utf8'))
  run('npm', ['pack', `${cua.name}@${cua.version}`, '--ignore-scripts'], paths.packedDsh)
  const inputs = [paths.packedDsh, paths.packedVendor, paths.packedLandlock, packedProduct]
  pnpm(desktop, 'run', 'prepare:packages', ...inputs.flatMap(input => ['--from', input]), ...roots.flatMap(name => ['--root', name]))
}

env.YOURBUDDY_HARBOR_RUNTIME = prepareHarborRuntime(paths.root)

if (dmg) {
  env.YOURBUDDY_SWAP = join(paths.root, 'yourbuddy-swap')
  run('/usr/bin/xcrun', ['swiftc', '-O', '-target', 'arm64-apple-macos13.0',
    join(root, 'update/Swap.swift'), '-o', env.YOURBUDDY_SWAP], root)
}

async function packageApp(buildEnv) {
  if (!reuse) run('pnpm', ['run', 'prepare:dsh'], desktop, buildEnv)
  if (!existsSync(join(paths.dsh, 'node_modules/@deepseek-ai/dsh-cua-macos/native/bin/darwin-arm64/current.json'))) {
    throw new Error('Computer Use helper missing from Desktop runtime. Rebuild with --refresh-product.')
  }
  const ids = await verifyProduct(paths.dsh)
  console.log('YourBuddy Desktop: checked ' + ids.length + ' public operation definitions')
  run('pnpm', ['exec', 'electron-builder', '--config', join(root, 'electron-builder.mjs'),
    '--mac', '--arm64', '--publish', 'never'], desktop, buildEnv)
}
if (release) {
  const { withMacOSSigningKeychain } = await fromDesktop('scripts/macos-signing-keychain.mjs')
  await withMacOSSigningKeychain(env, packageApp)
} else {
  await packageApp(env)
}
const app = join(output, 'mac-arm64', `${assembly.productName}.app`)
run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app], desktop)
verifyCreatorSkills(join(app, 'Contents/Resources'))
const artifacts = readdirSync(output)
const hasImage = artifacts.some(file => file.endsWith('.dmg'))
if (single) {
  if (!hasImage) throw new Error(`Expected a DMG under ${output}`)
  console.log(`YourBuddy Desktop ${values.version}: ${basename(app)} and DMG in ${output}`)
} else {
  if (!hasImage || !artifacts.includes(`${assembly.channel}-mac.yml`) || !artifacts.some(file => file.endsWith('.zip'))) {
    throw new Error(`Expected DMG, ZIP, and ${assembly.channel}-mac.yml under ${output}`)
  }
  console.log(`YourBuddy Desktop ${values.version}: ${basename(app)} and update assets in ${output}`)
}
