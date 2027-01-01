/** Adapt upstream Electron packaging to the first YourBuddy Desktop product lane. */

import { chmodSync, copyFileSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = import.meta.dirname
const assembly = JSON.parse(readFileSync(join(root, 'assembly.json'), 'utf8'))
const env = process.env
const desktop = join(env.YOURBUDDY_BUILD_UPSTREAM, 'apps/desktop')
const fromDesktop = file => import(pathToFileURL(join(desktop, file)).href)
const { createElectronBuilderConfig } = await fromDesktop('scripts/electron-builder-config.mjs')
const {
  resolveMacOSAppUpdateFeed, verifyMacOSAppUpdateConfig, writeMacOSAppUpdateConfig,
} = await fromDesktop('scripts/macos-app-update-config.mjs')
const release = env.YOURBUDDY_BUILD_RELEASE === '1'
const manual = env.YOURBUDDY_BUILD_MANUAL === '1'
const dmg = env.YOURBUDDY_BUILD_DMG === '1'
const single = manual || dmg
const testDmg = dmg && Boolean(env.YOURBUDDY_TEST_PUBLIC_KEY)
const production = release || manual || (dmg && !testDmg)
const { resolveMacOSSigningEnvironment } = await fromDesktop('scripts/desktop-release-environment.mjs')
const { notarizeMacOSDiskImageArtifact } = await fromDesktop('scripts/notarize-macos-disk-images.mjs')
const { verifyMacOSSignatureAfterSign } = await fromDesktop('scripts/verify-macos-signature.mjs')
const signing = release ? resolveMacOSSigningEnvironment(env) : undefined
// The shared Electron layout is independent of the upstream release service. Product
// signing and feed options are set below.
const base = createElectronBuilderConfig({ ...env, DSH_DESKTOP_UNSIGNED: '1' })
const publish = single ? null : [{ provider: 'generic', url: env.YOURBUDDY_BUILD_FEED, channel: assembly.channel }]
const feed = publish === null ? undefined : resolveMacOSAppUpdateFeed(publish)
const updaterCache = `${assembly.appId}-updater`
const icon = join(root, '../desktop-tauri/src-tauri/icons/icon.icns')
// Retain Chromium's regional variants for each language the native app declares.
const electronLanguages = base.mac.extendInfo.CFBundleLocalizations.map(locale => locale.split(/[-_]/u)[0])

export default {
  ...base,
  productName: assembly.productName,
  protocols: [{ name: assembly.productName, schemes: [assembly.protocol] }],
  artifactName: `yourbuddy-desktop-\${version}-mac-\${arch}${production ? '' : '-local'}.\${ext}`,
  directories: { ...base.directories, output: env.YOURBUDDY_BUILD_OUTPUT },
  extraMetadata: {
    ...base.extraMetadata,
    // Electron reads app.getName() from the packaged manifest.
    productName: assembly.productName,
    version: env.YOURBUDDY_BUILD_VERSION,
    yourbuddyAutoUpdate: !manual,
    ...(production ? {} : { yourbuddyLocalBuild: true }),
    ...(dmg ? { yourbuddyDmgUpdate: {
      endpoint: testDmg ? 'http://127.0.0.1:4177/latest' : 'https://api.github.com/repos/istarwyh/yourbuddy/releases/latest',
      publicKey: readFileSync(env.YOURBUDDY_TEST_PUBLIC_KEY || join(root, 'update/public.pem'), 'utf8'),
    } } : {}),
    yourbuddyProfileBundles: JSON.parse(readFileSync(env.YOURBUDDY_BUILD_ROOTS, 'utf8')),
  },
  asarUnpack: [
    ...base.asarUnpack,
    '**/node_modules/dsh-claude-design/**/*',
    '**/node_modules/dsh-claude-artifacts/**/*',
    '**/node_modules/dsh-yourbuddy-design/**/*',
    '**/node_modules/dsh-oil-creator/**/*',
    '**/node_modules/dsh-ego-browser/bin/**/*',
    '**/node_modules/dsh-ego-browser/runtime/**/*',
    '**/node_modules/dsh-ego-browser/extension/**/*',
    '**/node_modules/@openai/codex/**/*',
    '**/node_modules/@openai/codex-darwin-arm64/**/*',
  ],
  extraResources: [
    ...(dmg ? [{ from: env.YOURBUDDY_SWAP, to: 'yourbuddy-swap' }] : []),
    { from: env.YOURBUDDY_HARBOR_RUNTIME, to: 'yourbuddy-harbor', filter: ['**/*', '!**/__pycache__/**'] },
    ...base.extraResources.filter(resource => resource.to !== 'icon.png'),
    { from: join(root, '../desktop-tauri/app-icon.png'), to: 'icon.png' },
    { from: join(root, '../../YOURBUDDY_NOTICES.md'), to: 'YOURBUDDY_NOTICES.md' },
    { from: join(env.YOURBUDDY_BUILD_UPSTREAM, 'LICENSE'), to: 'DEEPSEEK_HARNESS_LICENSE' },
  ],
  mac: {
    ...base.mac,
    icon,
    electronLanguages,
    extendInfo: {
      ...base.mac.extendInfo,
      NSMicrophoneUsageDescription: 'YourBuddy Desktop uses your microphone to transcribe speech into message drafts.',
    },
    target: single ? ['dmg'] : ['dmg', 'zip'],
    ...(signing === undefined ? {} : { identity: signing.signingIdentity, forceCodeSigning: true, notarize: true }),
  },
  dmg: { ...base.dmg, sign: release },
  afterPack: async context => {
    await base.afterPack(context)
    const resources = context.packager.getResourcesDir(context.appOutDir)
    const cli = join(root, 'product/cli')
    const bin = join(resources, 'runtime/cli/bin')
    const command = join(bin, 'y8')
    const profile = join(resources, 'yourbuddy-cli/profile')
    const skill = join(resources, 'yourbuddy-cli/skills/y8')
    mkdirSync(profile, { recursive: true })
    mkdirSync(join(skill, 'references'), { recursive: true })
    copyFileSync(join(cli, 'y8'), command)
    chmodSync(command, 0o755)
    // Existing user links point to the previous executable inside the app.
    symlinkSync('y8', join(bin, 'yourbuddy'))
    copyFileSync(join(cli, 'SKILL.md'), join(skill, 'SKILL.md'))
    copyFileSync(join(cli, 'references/wechat.md'), join(skill, 'references/wechat.md'))
    copyFileSync(join(cli, 'profile.json'), join(profile, 'package.json'))
    for (const file of ['cordis.yml', 'cordis.patch.yml', 'client.mjs', 'protocol.mjs']) copyFileSync(join(cli, file), join(profile, file))
    // A Python bytecode cache inside the signed .app invalidates its resource seal.
    for (const command of ['harbor', 'harbor-dsh']) {
      const file = join(resources, 'yourbuddy-harbor/venv/bin', command)
      const launcher = readFileSync(file, 'utf8')
      const prefix = "'''exec' env PYTHONHOME="
      if (!launcher.includes(prefix)) throw new Error(`Unexpected Harbor launcher: ${command}`)
      writeFileSync(file, launcher.replace(prefix, "'''exec' env PYTHONDONTWRITEBYTECODE=1 PYTHONHOME="))
    }
    if (feed !== undefined) {
      await writeMacOSAppUpdateConfig(resources, feed, updaterCache)
    }
  },
  afterSign: async context => {
    if (feed !== undefined) {
      const app = join(context.appOutDir, `${assembly.productName}.app`)
      await verifyMacOSAppUpdateConfig(app, feed, updaterCache)
    }
    if (signing !== undefined) verifyMacOSSignatureAfterSign(context, signing)
  },
  artifactBuildCompleted: async artifact => {
    if (signing !== undefined) await notarizeMacOSDiskImageArtifact(artifact, env, signing)
  },
  publish,
}
