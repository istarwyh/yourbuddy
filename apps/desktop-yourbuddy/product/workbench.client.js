/** Personal branding, profile settings and offline guidance for the Electron workbench. */
import { useRef, useState, useSyncExternalStore } from 'react'
import { EnvironmentPermissionsRow } from '../../desktop-tauri/product/personal-workbench/src/client/EnvironmentPermissionsRow.tsx'
import { NetworkProxyRow } from '../../desktop-tauri/product/personal-workbench/src/client/NetworkProxyRow.tsx'
import { BrandSettingsRow } from '../../desktop-tauri/product/personal-workbench/src/client/BrandSettingsRow.tsx'
import { resolveWorkbenchBrand } from '../../desktop-tauri/product/personal-workbench/src/client/brand.tsx'
import { helpUrl } from '../../desktop-tauri/product/personal-workbench/src/client/help-links.ts'
import { en, zh } from '../../desktop-tauri/product/personal-workbench/src/client/locales.ts'
import { installPersonalWorkbenchStyles } from '../../desktop-tauri/product/personal-workbench/src/client/styles.ts'
import productLogo from '../../desktop-tauri/app-icon.svg'

const locale = 'yourbuddy-workbench'
const messages = {
  en: {
    ...en,
    'lifecycle.description': 'Restart to apply settings or manage the bundled dsh command for YourBuddy Desktop.',
    'lifecycle.cli.action': 'Manage dsh command',
    'proxy.description': 'Set a proxy for the desktop, Host and plugins. Save to restart YourBuddy.',
    'proxy.ca.hint': 'Add a PEM root certificate for the Node Host and its plugins. Chromium uses the macOS Keychain.',
    help: 'YourBuddy Help',
    close: 'Close',
    firstUse: 'Choose a local folder for your workspace. Start a session with Coding or Content creation.',
    connection: 'You can browse files and use the timer offline. Connect a model in Settings before sending a message.',
  },
  zh: {
    ...zh,
    'lifecycle.description': '重启以应用设置，或管理 YourBuddy Desktop 自带的 dsh 终端命令。',
    'lifecycle.cli.action': '管理 dsh 命令',
    'proxy.description': '为桌面端、私有 Host 和插件设置网络代理。保存后会重启 YourBuddy。',
    'proxy.ca.hint': '为 Node Host 和插件添加 PEM 格式的根证书。Chromium 使用 macOS 钥匙串中的证书。',
    help: 'YourBuddy 帮助',
    close: '关闭',
    firstUse: '选择一个本地目录作为工作区，使用「编码」或「内容创作」预设新建会话。',
    connection: '断网时仍可浏览文件和使用番茄钟。发送消息前，请在设置中连接模型。',
  },
}

function DesktopActions({ t }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action, errorKey) => {
    setBusy(true)
    setError('')
    try { await action() }
    catch (cause) { setError(t(errorKey) + cause.message) }
    finally { setBusy(false) }
  }
  return (
    <section className="dpw-card">
      <div className="dpw-heading">
        <div className="dpw-title">{t('lifecycle.title')}</div>
        <div className="dpw-description">{t('lifecycle.description')}</div>
      </div>
      <div className="dpw-actions">
        <button className="dpw-button" type="button" disabled={busy}
          onClick={() => run(window.yourBuddyDesktop.manageCommand, 'lifecycle.cli.error')}>
          {t('lifecycle.cli.action')}
        </button>
        <button className="dpw-button" type="button" disabled={busy}
          onClick={() => run(window.yourBuddyDesktop.restart, 'lifecycle.restart.error')}>
          {t('lifecycle.restart.action')}
        </button>
      </div>
      {error && <div role="alert" className="dpw-hint">{error}</div>}
    </section>
  )
}

function Help({ t, wide, readLocale }) {
  const dialog = useRef(null)
  return (
    <div>
      <button
        className="dpw-help-trigger"
        type="button"
        aria-label={t('help')}
        title={t('help')}
        onClick={() => dialog.current.showModal()}
      >
        <span className="dpw-help-icon" aria-hidden="true">?</span>
        {wide && t('help')}
      </button>
      <dialog ref={dialog} aria-label={t('help')} className="yourbuddy-guide">
        <h2>{t('help')}</h2>
        <p>{t('firstUse')}</p>
        <p>{t('connection')}</p>
        <nav aria-label={t('help.title')}>
          {['start', 'plugins', 'develop', 'troubleshooting', 'feedback'].map(route => (
            <a href={helpUrl(route, readLocale())} key={route} target="_blank" rel="noopener noreferrer">
              {t(`help.${route}`)}
            </a>
          ))}
        </nav>
        <form method="dialog">
          <span className="dpw-hint">{t('help.external')}</span>
          <button type="submit" className="dpw-button">{t('close')}</button>
        </form>
      </dialog>
    </div>
  )
}

function useBrand(scope) {
  const snapshot = useSyncExternalStore(listener => scope.subscribe(listener), () => scope.getSnapshot())
  return resolveWorkbenchBrand(snapshot.value)
}

function BrandName({ scope }) {
  const { name } = useBrand(scope)
  return <span>{name ?? 'YourBuddy'}</span>
}

function BrandMark({ size, scope, hero, t }) {
  const { logo, heroHeadline, heroBadge } = useBrand(scope)
  const customHeading = hero && (heroHeadline !== undefined || heroBadge !== undefined)
  return (
    <>
      <img src={logo ?? productLogo} width={size} height={size} alt="" className="yourbuddy-mark" />
      {customHeading && (
        <span className="yourbuddy-heading">
          <span>{heroHeadline ?? t('hero.headline.default')}</span>
          {heroBadge !== null && <span className="dpw-preview-badge">{heroBadge ?? t('hero.badge.default')}</span>}
        </span>
      )}
    </>
  )
}

// DSH 0.3 owns the title next to the hero mark. Only hide its fallback when the
// profile actually supplies a replacement title or changes the badge.
const css = `
  div:has(> [data-slot="sidebar.footer.action"]) { flex-direction: column; }
  .yourbuddy-mark { object-fit: contain; border-radius: 24%; }
  span:has(.yourbuddy-heading) { flex-wrap: wrap; gap: 10px; max-width: 100%; }
  span:has(.yourbuddy-heading) + span { display: none; }
  .yourbuddy-heading { display: flex; flex-wrap: wrap; align-items: start; justify-content: center; gap: 7px; overflow-wrap: anywhere; }
  .yourbuddy-guide {
    width: min(420px, calc(100vw - 48px)); max-height: 85vh; overflow: auto;
    padding: 24px; margin: auto; border-radius: 16px; border: 1px solid var(--dsw-alias-border-l1);
    color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1);
  }
  .yourbuddy-guide::backdrop { background: rgb(0 0 0 / 25%); }
  .yourbuddy-guide h2 { margin: 0; font-size: 18px; }
  .yourbuddy-guide p { margin: 12px 0; line-height: 1.5; }
  .yourbuddy-guide nav { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 16px 0; }
  .yourbuddy-guide a { color: var(--dsw-alias-label-primary-bluish); text-decoration: underline; }
  .yourbuddy-guide form { display: flex; align-items: center; gap: 12px; justify-content: space-between; }
`

/** Services consumed by profile-driven slots. */
export const inject = ['slots', 'locale', 'configForms']

/**
 * Install the settings card and shared occupants for the new-session and sidebar surfaces.
 * @param {object} ctx - Workbench Client context.
 */
export function apply(ctx) {
  const scope = ctx.configForms.get('yourbuddy-workbench')
  const readLocale = () => ctx.locale.getLocale().active
  ctx.effect(() => ctx.locale.register(locale, messages), 'YourBuddy workbench locale')
  installPersonalWorkbenchStyles(ctx)
  ctx.effect(() => {
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
    return () => style.remove()
  }, 'YourBuddy home and help styles')
  ctx.slots.inject('settings.general.item', () => ctx.slots.register({
    name: 'settings.general.item', id: 'personal-workbench', order: 20, locale,
    inject: () => ({ scope, readLocale }),
  }, BrandSettingsRow))
  if (window.yourBuddyDesktop) {
    for (const [id, order, Row] of [
      ['yourbuddy-environment', 30, EnvironmentPermissionsRow],
      ['yourbuddy-network', 35, NetworkProxyRow],
      ['yourbuddy-lifecycle', 40, DesktopActions],
    ]) {
      ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item', id, order, locale,
      }, Row))
    }
  }
  ctx.slots.inject('sidebar.brand.name', () => ctx.slots.register({
    name: 'sidebar.brand.name', inject: () => ({ scope }),
  }, BrandName))
  for (const name of ['sidebar.brand.mark', 'conversation.hero.brand.mark']) {
    ctx.slots.inject(name, () => ctx.slots.register({
      name, locale, inject: () => ({ scope, hero: name === 'conversation.hero.brand.mark' }),
    }, BrandMark))
  }
  ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
    name: 'sidebar.footer.action', id: 'yourbuddy.help', order: 20, locale,
    inject: () => ({ readLocale }),
  }, Help))
}
