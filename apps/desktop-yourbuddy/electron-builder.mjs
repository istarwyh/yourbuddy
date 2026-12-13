/** Adapt upstream Electron packaging to the first YourBuddy Desktop product lane. */

import { readFileSync } from 'node:fs'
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
const { resolveMacOSSigningEnvironment } = await fromDesktop('scripts/desktop-release-environment.mjs')
const { notarizeMacOSDiskImageArtifact } = await fromDesktop('scripts/notarize-macos-disk-images.mjs')
const { verifyMacOSSignatureAfterSign } = await fromDesktop('scripts/verify-macos-signature.mjs')
const signing = release ? resolveMacOSSigningEnvironment(env) : undefined
// The shared Electron layout is independent of the upstream release service. Product
// signing and feed options are set below.
const base = createElectronBuilderConfig({ ...env, DSH_DESKTOP_UNSIGNED: '1' })
const publish = manual ? null : [{ provider: 'generic', url: env.YOURBUDDY_BUILD_FEED, channel: assembly.channel }]
const feed = publish === null ? undefined : resolveMacOSAppUpdateFeed(publish)
const updaterCache = `${assembly.appId}-updater`
const icon = join(root, '../desktop-tauri/src-tauri/icons/icon.icns')
// Retain Chromium's regional variants for each language the native app declares.
const electronLanguages = base.mac.extendInfo.CFBundleLocalizations.map(locale => locale.split(/[-_]/u)[0])

export default {
  ...base,
  productName: assembly.productName,
  protocols: [{ name: assembly.productName, schemes: [assembly.protocol] }],
  artifactName: `yourbuddy-desktop-\${version}-mac-\${arch}${release || manual ? '' : '-local'}.\${ext}`,
  directories: { ...base.directories, output: env.YOURBUDDY_BUILD_OUTPUT },
  extraMetadata: {
    ...base.extraMetadata,
    version: env.YOURBUDDY_BUILD_VERSION,
    yourbuddyAutoUpdate: !manual,
    ...(release || manual ? {} : { yourbuddyLocalBuild: true }),
    yourbuddyProfileBundles: JSON.parse(readFileSync(env.YOURBUDDY_BUILD_ROOTS, 'utf8')),
  },
  asarUnpack: [
    ...base.asarUnpack,
    '**/node_modules/@openai/codex/**/*',
    '**/node_modules/@openai/codex-darwin-arm64/**/*',
  ],
  extraResources: [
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
    target: manual ? ['dmg'] : ['dmg', 'zip'],
    ...(signing === undefined ? {} : { identity: signing.signingIdentity, forceCodeSigning: true, notarize: true }),
  },
  dmg: { ...base.dmg, sign: release },
  afterPack: async context => {
    await base.afterPack(context)
    if (feed !== undefined) {
      const resources = context.packager.getResourcesDir(context.appOutDir)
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
