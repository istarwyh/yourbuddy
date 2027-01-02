/** Packs the bundled YourBuddy extensions for the pinned Desktop runtime. */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { prepareExtensions } from './extensions.mjs'
import { prepareCodexAuth } from './codex-auth.mjs'
import { prepareCreator } from './creator.mjs'
import { prepareDesign } from './design.mjs'
import { prepareMarketplace } from './marketplace.mjs'
import { officialBundles } from './official-bundles.mjs'
import { prepareSidebar } from './sidebar.mjs'
import { buildWorkbench } from './workbench.mjs'
import { prepareMediaDesk } from './media-desk.mjs'

const [upstreamArg, outputArg] = process.argv.slice(2)
if (!upstreamArg || !outputArg) throw new Error('Usage: node pack.mjs <DSH checkout> <tarball output>')

const upstream = resolve(upstreamArg)
const output = resolve(outputArg)
const legacyDesktop = resolve(import.meta.dirname, '../../desktop-tauri')
const workbenchName = 'dsh-yourbuddy-workbench'
const workbenchClient = 'dsh-yourbuddy-workbench-client'
const productVersion = '0.1.0'
const pomodoroName = '@xiaohui-wang/dsh-pomodoro'
const mediaDeskName = 'dsh-media-desk'
const codexBundle = '@deepseek-ai/dsh-subagent-codex'
const hostVersion = readJson(join(upstream, 'package.json')).version
const { dump, load, Type, DEFAULT_SCHEMA } = createRequire(join(upstream, 'apps/desktop/package.json'))('js-yaml')

// Keep upstream expressions tagged as Loader configuration when deriving the preset.
class LoaderExpression {
  constructor(source) {
    this.source = source
  }
}
const schema = DEFAULT_SCHEMA.extend(new Type('tag:yaml.org,2002:js', {
  kind: 'scalar',
  construct: source => new LoaderExpression(source),
  instanceOf: LoaderExpression,
  represent: expression => expression.source,
}))

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function writeJson(file, value) {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

function packPackage(directory) {
  execFileSync('npm', ['pack', '--ignore-scripts', '--pack-destination', output], {
    cwd: directory,
    stdio: 'inherit',
  })
}

function prepareWorkbench(directory, pomodoroVersion, mediaDeskVersion) {
  const webApp = join(upstream, 'packages/bundle/web-app')
  const standardPatch = readFileSync(join(webApp, 'presets/standard.patch.yml'), 'utf8')
  const [{ insert: [standardRow] }] = load(standardPatch, { schema })
  const { plugins } = standardRow.config
  // The bundle location follows the application, including a moved .app.
  const filesystem = plugins.find(row => row.id === 'skill-filesystem')
  filesystem.config.bundledSkillDir = new LoaderExpression(
    "process.getBuiltinModule('node:path').resolve(process.getBuiltinModule('node:module').createRequire(baseUrl).resolve('dsh-yourbuddy-workbench-client/package.json'), '../../../../../yourbuddy-cli/skills')",
  )
  const creatorPlugins = plugins.map(row => row.id === 'persona' ? {
    ...row,
    config: {
      ...row.config,
      prefix: 'Help the user plan and produce local video and article content. Keep recording, editing, subtitles, and publication subject to the user’s review.',
    },
  } : row)

  const preset = (id, name, order, rows) => ({
    id: `preset-${id}`,
    name: '@deepseek-ai/dsh-agent-preset',
    config: { id, name, order, plugins: rows },
  })
  const patch = [
    { id: 'ui-brand-official', disabled: true },
    { id: 'agent-preset-registry', config: { default: 'codex' } },
    { insert: [
      { id: 'yourbuddy-workbench', name: workbenchClient },
      { id: 'dsh-pomodoro', name: pomodoroName },
      { id: 'media-desk', name: mediaDeskName },
      preset('codex', 'Coding', 0, plugins),
      preset('creator', 'Content creation', 5, creatorPlugins),
    ] },
  ]

  // Preset rows resolve their packages through the bundle that supplies them.
  const webDependencies = readJson(join(webApp, 'package.json')).dependencies
  const deps = new Set(['@deepseek-ai/dsh-agent-preset'])
  function collectRows(rows) {
    for (const row of rows) {
      if (row.name === 'cordis:group') collectRows(row.config)
      else if (row.name.startsWith('@deepseek-ai/')) deps.add(row.name.split('/').slice(0, 2).join('/'))
    }
  }
  collectRows(plugins)

  mkdirSync(directory)
  writeJson(join(directory, 'package.json'), {
    name: workbenchName,
    version: productVersion,
    description: 'YourBuddy workbench, bundled extensions, and coding and content creation presets',
    license: 'MIT',
    files: ['cordis.patch.yml', 'LICENSE'],
    dependencies: {
      [workbenchClient]: productVersion,
      [pomodoroName]: pomodoroVersion,
      [mediaDeskName]: mediaDeskVersion,
      ...Object.fromEntries([...deps].sort().map(name => {
        if (!Object.hasOwn(webDependencies, name)) throw new Error(`Upstream Web does not declare preset package ${name}`)
        return [name, hostVersion]
      })),
    },
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  })
  cpSync(join(legacyDesktop, 'product/personal-workbench/LICENSE'), join(directory, 'LICENSE'))
  writeFileSync(join(directory, 'cordis.patch.yml'), dump(patch, { schema, lineWidth: -1, noRefs: true }))
}

async function prepareWorkbenchClient(directory) {
  mkdirSync(directory)
  writeJson(join(directory, 'package.json'), {
    name: workbenchClient,
    version: productVersion,
    description: 'YourBuddy branding, desktop settings and local workbench help',
    peerDependencies: {
      '@deepseek-ai/schemastery': readJson(join(upstream, 'vendor/schemastery/package.json')).version,
      '@deepseek-ai/dsh-error': hostVersion,
      '@deepseek-ai/dsh-http-proxy': hostVersion,
      '@deepseek-ai/dsh-tools': hostVersion,
      '@deepseek-ai/dsh-typert-protocol': hostVersion,
    },
    license: 'MIT',
    type: 'module',
    main: './index.js',
    exports: { '.': './index.js', './client': './client.js', './package.json': './package.json' },
    files: ['index.js', 'client.js', 'LICENSE'],
    dsh: {
      client: {
        platform: 'web',
        inject: [
          '@deepseek-ai/dsh-client-locale',
          '@deepseek-ai/dsh-client-ui-renderer',
          '@deepseek-ai/dsh-client-ui-sidebar',
          '@deepseek-ai/dsh-client-ui-settings-general',
          '@deepseek-ai/dsh-client-ui-settings',
          '@deepseek-ai/dsh-client-ui-slots',
          '@deepseek-ai/dsh-client-ui-conversation',
          '@deepseek-ai/dsh-api-remotes',
          '@deepseek-ai/dsh-client-ui-plugin-manager',
          '@deepseek-ai/dsh-api-session-controller',
          '@deepseek-ai/dsh-client-ui-session',
          '@deepseek-ai/dsh-client-ui-session-status',
          '@deepseek-ai/dsh-client-ui-sidebar-right',
        ],
        external: ['react', 'react/jsx-runtime'],
      },
    },
  })
  cpSync(join(legacyDesktop, 'product/personal-workbench/LICENSE'), join(directory, 'LICENSE'))
  await buildWorkbench(directory, upstream)
}

function preparePomodoro(directory) {
  cpSync(join(legacyDesktop, 'product/pomodoro'), directory, { recursive: true })
  const manifestFile = join(directory, 'package.json')
  const manifest = readJson(manifestFile)
  manifest.peerDependencies['@deepseek-ai/dsh-settings'] = hostVersion
  // The Plugins page owns these settings in this Desktop generation.
  manifest.dsh.client.inject = manifest.dsh.client.inject.filter(name => name !== '@deepseek-ai/dsh-client-ui-settings-plugins')
  manifest.dsh.client.external = ['react', '@deepseek-ai/dsh-client-ui-primitives/client']
  writeJson(manifestFile, manifest)
  const clientFile = join(directory, 'lib/client.js')
  const client = readFileSync(clientFile, 'utf8')
  writeFileSync(clientFile, client.replace('"dsh-pomodoro#dsh-pomodoro"', JSON.stringify(`${workbenchName}#dsh-pomodoro`)))
  return manifest.version
}

mkdirSync(output, { recursive: true })
const staging = mkdtempSync(join(tmpdir(), 'yourbuddy-product-'))
try {
  const workbench = join(staging, 'workbench')
  const client = join(staging, 'workbench-client')
  const pomodoro = join(staging, 'pomodoro')
  const mediaDesk = join(staging, 'media-desk')
  const pomodoroVersion = preparePomodoro(pomodoro)
  prepareMediaDesk(mediaDesk)
  await prepareWorkbenchClient(client)
  const sidebar = join(staging, 'sidebar')
  prepareSidebar(sidebar, upstream)
  const auth = join(staging, 'codex-auth')
  prepareCodexAuth(auth, upstream)
  const marketplace = join(staging, 'marketplace')
  prepareMarketplace(marketplace, upstream)
  const creator = join(staging, 'creator')
  prepareCreator(creator, upstream)
  const design = join(staging, 'design')
  for (const directory of prepareDesign(design, upstream)) packPackage(directory)
  const extensions = [sidebar, auth, ...prepareExtensions(staging, hostVersion), marketplace, creator, design]
  prepareWorkbench(workbench, pomodoroVersion, readJson(join(mediaDesk, 'package.json')).version)
  packPackage(workbench)
  packPackage(client)
  packPackage(pomodoro)
  packPackage(mediaDesk)
  const roots = [workbenchName, codexBundle, ...officialBundles]
  for (const directory of extensions) {
    packPackage(directory)
    roots.push(readJson(join(directory, 'package.json')).name)
  }
  writeJson(join(output, 'roots.json'), roots)
} finally {
  rmSync(staging, { recursive: true, force: true })
}
