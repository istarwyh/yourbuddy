/** Read the running profile when the user opens component diagnostics. */
import { useEffect, useState } from 'react'
import { officialBundles } from './official-bundles.mjs'

const counter = 'yourbuddy.pomodoro.starts'
const harbor = 'dsh-harbor-evolution'

/**
 * Count successful timer starts in this Desktop profile, including resume.
 * @returns {Function} Remove the Pomodoro lifecycle listener.
 */
export function trackStarts() {
  const record = ({ detail }) => {
    if (detail.component === 'pomodoro' && detail.succeeded) {
      localStorage.setItem(counter, String(Number(localStorage.getItem(counter)) + 1))
    }
  }
  window.addEventListener('yourbuddy:component-invocation', record)
  return () => window.removeEventListener('yourbuddy:component-invocation', record)
}

async function harborReport() {
  const [dashboard, skills] = await Promise.allSettled([
    fetch('/_dsh/harbor-evolution/dashboard').then(response => response.json()),
    fetch('/api/dsh-context/skills', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      .then(response => response.json()),
  ])
  const checks = dashboard.status === 'fulfilled' && dashboard.value.value?.checks
  const available = skills.status === 'fulfilled' && skills.value.value?.skills
  return {
    'harbor-dsh': checks ? checks.harborDsh.status : 'unavailable',
    'evolve-agent-with-harbor': available
      ? available.some(skill => skill.name === 'evolve-agent-with-harbor') ? 'registered' : 'missing'
      : 'unavailable',
    dashboard: checks ? 'ok' : 'unavailable',
  }
}

async function inspect(remote, only) {
  const [bundles, inventory] = await Promise.all([remote.pluginManager.listBundles({}), remote.pluginInventory.list()])
  if (!bundles.ok || !inventory.ok) throw new Error('Component inventory unavailable')
  const entries = new Map(inventory.value.entries.map(entry => [entry.entryId, entry]))
  const report = []
  for (const pkg of bundles.value) {
    const web = pkg.name === '@deepseek-ai/dsh-web-app'
    if (only ? pkg.name !== only : !web && !pkg.name.startsWith('dsh-') && !officialBundles.includes(pkg.name)) continue
    const states = {}
    for (const row of pkg.rows) {
      if (web && row.rowId !== 'ui-cua' && row.rowId !== 'cua-macos') continue
      const entry = entries.get(row.entryId)
      states[row.rowId] = !pkg.enabled || entry?.enabled === false ? 'disabled' : entry?.fiberPhase ?? 'inactive'
    }
    if (pkg.name === harbor && pkg.enabled) Object.assign(states, await harborReport())
    report.push({ name: pkg.name, version: pkg.version, states })
  }
  return report
}

function Report({ t, remote, only }) {
  const [items, setItems] = useState()
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    inspect(remote, only).then(result => {
      if (active) setItems(result)
    }, () => {
      if (active) setMessage(t('components.error'))
    })
    return () => { active = false }
  }, [remote, only, t])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ desktop: window.yourBuddyDesktop.productVersion, packages: items }, null, 2))
      setMessage(t('capability.copied'))
    } catch (error) { setMessage(error.message) }
  }
  return (
    <div className="yourbuddy-diagnostics">
      {items?.map(({ name, version, states }) => (
        <div key={name} className="dpw-code">
          <strong>{name} {version}</strong>
          {Object.entries(states).map(([key, state]) => <div key={key}>{key} · {state}</div>)}
        </div>
      ))}
      {items && <button type="button" className="dpw-button" onClick={copy}>{t('capability.copy')}</button>}
      <span role="status" className="dpw-hint">{message || (!items && t('components.reading'))}</span>
    </div>
  )
}

/**
 * Show live package and Host status without republishing paths or project content.
 * @param {object} props - Shared locale, remote services and optional Plugins detail subject.
 * @returns {object | null} General settings or the Harbor detail card.
 */
export function Components({ t, remote, started, subject }) {
  const [expanded, setExpanded] = useState(false)
  if (subject && (subject.kind !== 'bundle' || subject.pkg.name !== harbor)) return null
  return (
    <section className="dpw-card" data-yourbuddy-components="">
      <div className="dpw-heading">
        <div className="dpw-title">{t(subject ? 'capability.title' : 'components.title')}</div>
        {!subject && <div className="dpw-description">
          {t('components.ready')} {started} ms · {t('components.starts')} {localStorage.getItem(counter) ?? '0'}
        </div>}
      </div>
      {subject
        ? <Report t={t} remote={remote} only={harbor} />
        : <details onToggle={event => setExpanded(event.currentTarget.open)}>
            <summary>{t('components.details')}</summary>
            {expanded && <Report t={t} remote={remote} />}
          </details>}
    </section>
  )
}
