/** Stage the tracked plugin marketplace with its Desktop settings page. */
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Share one settings form between the Plugins detail view and the Settings sidebar.
 * @param {string} directory - Empty staging path for the bundle.
 * @param {string} upstream - Pinned DeepSeek Harness checkout.
 */
export function prepareMarketplace(directory, upstream) {
  cpSync(resolve(import.meta.dirname, '../../desktop-tauri/product/plugin-marketplace'), directory, { recursive: true })
  const manifestPath = join(directory, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const { version } = JSON.parse(readFileSync(join(upstream, 'package.json'), 'utf8'))
  manifest.engines.dsh = version
  manifest.dsh.compatibility.dsh = version
  manifest.dsh.compatibility.dshReleases = { [version]: 'compatible' }
  manifest.peerDependencies['@deepseek-ai/dsh-llm'] = version
  manifest.peerDependencies['@deepseek-ai/dsh-settings'] = version
  manifest.peerDependencies.react = '^19.0.0'
  manifest.peerDependenciesMeta = { react: { optional: true } }
  manifest.dsh.client.inject = [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-settings',
    '@deepseek-ai/dsh-client-ui-plugin-manager',
  ]
  manifest.dsh.client.external = ['react']
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  // Desktop keeps built-in packages next to this bundle inside its ASAR.
  // Profile-managed packages continue to resolve from the user's profile first.
  const inventory = join(directory, 'management.js')
  const management = readFileSync(inventory, 'utf8')
  const updated = management.replace('    return { name, version: installed?.version', `    if (!installed && bundles.includes(name)) {
      const packaged = new URL("../" + name + "/package.json", import.meta.url);
      if (existsSync(packaged)) installed = JSON.parse(readFileSync(packaged, "utf8"));
    }
    return { name, version: installed?.version`)
  if (management === updated) throw new Error('Marketplace inventory lookup changed')
  writeFileSync(inventory, updated)

  const client = join(directory, 'client.js')
  let source = readFileSync(client, 'utf8')
  const replace = (pattern, replacement) => {
    const result = source.replace(pattern, replacement)
    if (source === result) throw new Error(`Marketplace client changed at ${pattern}`)
    source = result
  }
  replace('["slots", "locale", "configForms", "connection"]', '["slots", "locale", "configForms"]')
  replace(/      \/\/ dsh 0\.1\.2-rc\.1 dropped connection\.api[\s\S]*?(?=      ctx\.slots\.inject\("plugins.bundle.config")/, `      ctx.slots.inject("settings.section", function () {
        return ctx.slots.register({
          name: "settings.section", id: "plugin-marketplace", order: 21,
          label: function () { return t("nav"); },
          inject: function () { return { scope: scope, t: t, locale: ctx.locale }; }
        }, MarketplaceSection);
      });
`)
  // Targeted links go through Desktop's setWindowOpenHandler. DSH 0.3 returns
  // the write result even if the Host has already consumed the request.
  replace(/, onClick: function \(event\) \{ openMarketplaceLink\(event, \w+\); \}/g, '')
  replace(/    var marketplaceLinkChannel[\s\S]*?(?=    function PluginCard)/, `    async function writeField(scope, field, value) {
      try {
        return await scope.set(field, value) ? { ok: true } : { ok: false, error: { code: "settings-not-exposed" } };
      } catch (error) {
        return { ok: false, error: { message: String(error.message || error) } };
      }
    }

`)
  replace(/      var api = props.api;\r?\n/, '')
  replace(/scope, api, /g, 'scope, ')
  replace('scope: scope, api: api, t: t', 'scope: scope, t: t')
  replace(/      \/\/ Older hosts can still return[^\n]+\n      \/\/ instead[^\n]+\n/, '')
  replace(/notExposed: "无法写入.*/, 'notExposed: "写入失败，请刷新插件列表后重试。"')
  replace(/notExposed: "The plugin-marketplace.*/, 'notExposed: "Could not save the request. Refresh the plugin list and try again."')
  replace('GitHub API rate-limited (60/hr unauthenticated), try again later', 'Could not load the GitHub catalog. Check your network or try again later.')
  replace('GitHub API 请求失败（未认证限流 60 次/小时），请稍后再试', '无法加载 GitHub 插件目录，请检查网络或稍后重试。')
  replace('Built-in (updated with DSH)', 'Built-in (updated with YourBuddy)')
  replace('内置（随 DSH 更新）', '内置（随 YourBuddy 更新）')
  replace(/(重启|[Rr]estart) DSH/g, '$1 YourBuddy')
  // The Desktop host mounts both bundle and plain packages on the active profile.
  replace(/installHint: .*\r?\n +installHintBundle: "标准.*?,\r?\n/, 'installHint: "点击安装，重启 YourBuddy 后生效。",\n')
  replace(/installHint: .*\r?\n +installHintBundle: "Standard.*?,\r?\n/, 'installHint: "Click Install and restart YourBuddy to apply the change.",\n')
  replace('props.npmInfo.isBundle ? props.t("installHintBundle") : props.t("installHint")', 'props.t("installHint")')
  replace(/        installAvailable \? h\("code",[\s\S]*?\) : null,\r?\n/, '')
  writeFileSync(client, source)
}
