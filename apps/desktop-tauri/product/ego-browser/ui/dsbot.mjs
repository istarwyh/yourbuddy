// DS Bot desktop UI adapter for dsh-ego-browser (#120).
//
// DS Bot 0.4.x ships its own Electron frontend (dsbot-engine + ui/) and no
// longer mounts DSH Web client plugins. Desktop UI plugins are discovered by
// dsbot-engine from packages that declare `dsBot.ui` in package.json
// (engine/ui-plugins.js) and run against the Cordis-style plugin runtime in
// ui/src/plugin-runtime.js. The seat for a right-pane tab is the
// `sidebar.right.pane.tab` slot: an entry registers there, appears in the
// workspace tab strip's "+" menu (buildWorkspacePluginMenuItems in
// ui/src/right-panel-tabs.js → actions.setRightPanelTab), and once opened the
// component mounts with props { sessionId, team, actions } inside a
// `.dsb-ws-pane` div (ui/src/right-panel.js).
//
// This file is the whole adapter: plain ESM, no imports (React comes from
// ctx.get('react')), one ctx.slot registration plus one ctx.style stylesheet.
// The panel mirrors the DSH watch tab's data sources exactly — the payload
// shapes below are the ones src/client/index.ts consumes, not a new protocol:
//   GET  /api/ego/spaces  → { ok: true, spaces: [{ targetId, url, title,
//                            active, lastActive, humanCheck?, space?, fit? }] }
//                            or { ok: false, reason: 'no live agent browser' }
//   SSE  /api/ego/stream  → `frame`  events { targetId, data(base64 jpeg), vw, vh }
//                            `spaces` events: the same flat page list
//   POST /api/ego/open-window { url, sessionId? } → { ok: true, targetId }
//   POST /api/ego/release    {} → { ok: true, stopped: boolean }

const TAB_ID = 'ego-browser'
const TAB_LABEL = 'Agent 浏览器'
const POLL_MS = 2000
const SELECT_GRACE_MS = 3000
const RELEASE_ARM_MS = 4000
const MAX_CACHED_FRAMES = 12
const LIVE_WINDOW_MS = 5000
const FIT_DEBOUNCE_MS = 180
const FIT_MIN_WIDTH = 240
const FIT_MIN_HEIGHT = 160

/** The stage CSS size a page is laid out at while 铺满 is on, or null when too small. */
export function dsbotFitSize(stageWidth, stageHeight) {
  if (!Number.isFinite(stageWidth) || !Number.isFinite(stageHeight)) return null
  const width = Math.round(stageWidth)
  const height = Math.round(stageHeight)
  if (width < FIT_MIN_WIDTH || height < FIT_MIN_HEIGHT) return null
  return { width, height }
}

/** Same tolerance as the DSH panel's fitIsCurrent: ignore sub-pixel/sidebar jitter. */
export function dsbotFitIsCurrent(applied, target, tolerance = 2) {
  return applied !== null && applied !== undefined
    && Math.abs(applied.width - target.width) <= tolerance
    && Math.abs(applied.height - target.height) <= tolerance
}

// The canonical agent-browser glyph (same geometry as the DSH tab icon).
const ICON_PATHS = [
  { d: 'M1.4 5.9h13.2' },
  { d: 'M8.2 7.0L12.6 10.6L10.6 10.9L11.7 13.2L10.6 13.8L9.5 11.5L8.0 13.1Z', fill: true },
]

export function apply(ctx) {
  if (!ctx || typeof ctx.get !== 'function' || typeof ctx.slot !== 'function') return undefined
  const react = ctx.get('react')
  if (!react || typeof react.createElement !== 'function') {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('[dsh-ego-browser] ctx.get("react") is unavailable; the DS Bot panel is not mounted')
    }
    return undefined
  }

  const { createElement: h, useState, useEffect, useRef, useMemo, useCallback } = react

  const disposers = []
  const track = (disposer) => {
    if (typeof disposer !== 'function') return () => {}
    disposers.push(disposer)
    return disposer
  }

  function EgoIcon(props) {
    const size = Number(props && props.size) > 0 ? Number(props.size) : 14
    return h('svg', {
      viewBox: '0 0 16 16',
      width: size,
      height: size,
      className: 'ego-dsb-ico',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
      h('rect', { x: 1.2, y: 2.4, width: 13.6, height: 11.2, rx: 2.4 }),
      h('path', { d: ICON_PATHS[0].d }),
      h('circle', { cx: 3.7, cy: 4.15, r: 0.6, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 5.5, cy: 4.15, r: 0.6, fill: 'currentColor', stroke: 'none' }),
      h('path', { d: ICON_PATHS[1].d, fill: 'currentColor', stroke: 'none' }),
    )
  }

  const isBlankUrl = (url) => url == null || url === '' || url === 'about:blank'

  // `example.com/docs` for a web page; empty for a blank one (spaces-model.ts).
  const pageSubtitle = (url) => {
    if (isBlankUrl(url)) return ''
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url
      const path = parsed.pathname === '/' ? '' : parsed.pathname
      return parsed.host.replace(/^www\./, '') + path + parsed.search
    } catch (err) {
      return url
    }
  }

  // Same normalization as the DSH panel's address box.
  const normalizeAddress = (value) => {
    let url = String(value || '').trim()
    if (url === '') return ''
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url
    if (!/^(https?:\/\/|about:blank$)/i.test(url)) return ''
    return url
  }

  const jsonFetch = (path, init) =>
    fetch(path, init)
      .then((res) => res.json().catch(() => null).then((data) => ({ status: res.status, ok: res.ok, data })))
      .catch((err) => ({ status: 0, ok: false, data: null, failed: err }))

  function EgoBrowserPane(props) {
    const sessionId = props && typeof props.sessionId === 'string' && props.sessionId !== '' ? props.sessionId : null
    const [spaces, setSpaces] = useState(null) // null until the first poll answers
    const [error, setError] = useState(null) // { status, reason }
    const [frames, setFrames] = useState({}) // targetId → data:image/jpeg;base64,…
    const [selectedId, setSelectedId] = useState(null)
    const [address, setAddress] = useState('')
    const [notice, setNotice] = useState('')
    const [releaseArmed, setReleaseArmed] = useState(false)
    const [busy, setBusy] = useState(false)
    const [fitMode, setFitMode] = useState(false)
    // 铺满: the stage element, who the last /api/ego/viewport apply belongs
    // to, and the size the host acknowledged. Refs — the resize loop and the
    // unmount cleanup read/write these without re-subscribing.
    const stageRef = useRef(null)
    const fitTargetRef = useRef(null)
    const fitAppliedRef = useRef(null)
    // Watch lease bookkeeping, mirroring LivePreviewController's _syncWatch:
    // the capture backend only streams while a lease for this client is held,
    // and the worker renews it for as long as our SSE stream is open.
    const clientIdRef = useRef('dsbot-' + Math.random().toString(36).slice(2))
    const watchRef = useRef({ started: false, targetId: null, inFlight: false })
    const watchActivateRef = useRef(false)

    // Poll /api/ego/spaces. { ok: false, reason: 'no live agent browser' } is
    // the host's expected "browser not running" answer (HTTP 200), not a
    // transport failure, so it renders as the empty state and never as a
    // blank panel.
    useEffect(() => {
      let alive = true
      const refresh = () => {
        jsonFetch('/api/ego/spaces', { cache: 'no-store' }).then((res) => {
          if (!alive) return
          if (res.failed) {
            setSpaces((prev) => prev ?? [])
            setError({ status: 0, reason: String((res.failed && res.failed.message) || res.failed) })
            return
          }
          if (!res.ok || !res.data || res.data.ok !== true) {
            setSpaces([])
            setError({
              status: res.status,
              reason: typeof res.data?.reason === 'string' && res.data.reason !== '' ? res.data.reason : `HTTP ${res.status}`,
            })
            return
          }
          setError(null)
          setSpaces(Array.isArray(res.data.spaces) ? res.data.spaces : [])
        })
      }
      void refresh()
      const timer = setInterval(refresh, POLL_MS)
      return () => {
        alive = false
        clearInterval(timer)
      }
    }, [])

    // Live frames and the push-spaces path over /api/ego/stream (the same
    // events the DSH panel consumes). The 2s poll above stays as the
    // reconnect fallback, mirroring LivePreviewController's split.
    useEffect(() => {
      let source = null
      try {
        source = new EventSource('/api/ego/stream')
      } catch (err) {
        return undefined
      }
      const onFrame = (ev) => {
        try {
          const m = JSON.parse(ev.data)
          if (!m || typeof m.targetId !== 'string' || typeof m.data !== 'string' || m.data === '') return
          const dataUrl = 'data:image/jpeg;base64,' + m.data
          setFrames((prev) => {
            if (prev[m.targetId] === dataUrl) return prev
            const next = { ...prev, [m.targetId]: dataUrl }
            const keys = Object.keys(next)
            while (keys.length > MAX_CACHED_FRAMES) delete next[keys.shift()]
            return next
          })
        } catch (err) {
          // malformed frame; keep the previous one
        }
      }
      const onSpaces = (ev) => {
        try {
          const list = JSON.parse(ev.data)
          if (Array.isArray(list)) {
            setSpaces(list)
            setError(null)
          }
        } catch (err) {
          // ignore
        }
      }
      source.addEventListener('frame', onFrame)
      source.addEventListener('spaces', onSpaces)
      return () => {
        try {
          source.removeEventListener('frame', onFrame)
          source.removeEventListener('spaces', onSpaces)
          source.close()
        } catch (err) {
          // already closed
        }
      }
    }, [])

    // A page opened from this panel may be missing from the list for a
    // moment (open-window returns before the next spaces event): keep it
    // pinned for a short grace period, like the DSH panel's SELECT_GRACE_MS.
    useEffect(() => {
      if (selectedId === null) return undefined
      if (spaces !== null && spaces.some((s) => s.targetId === selectedId)) return undefined
      const timer = setTimeout(() => setSelectedId(null), SELECT_GRACE_MS)
      return () => clearTimeout(timer)
    }, [selectedId, spaces])

    useEffect(() => {
      if (!releaseArmed) return undefined
      const timer = setTimeout(() => setReleaseArmed(false), RELEASE_ARM_MS)
      return () => clearTimeout(timer)
    }, [releaseArmed])

    const openNewWindow = useCallback(() => {
      const raw = String(address || '').trim()
      const target = raw === '' ? 'about:blank' : normalizeAddress(raw)
      if (target === '') {
        setNotice('仅支持 http/https 地址')
        return
      }
      setNotice('')
      setBusy(true)
      const body = Object.assign({ url: target }, sessionId ? { sessionId } : {})
      jsonFetch('/api/ego/open-window', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).then((res) => {
        setBusy(false)
        if (res.failed) {
          setNotice('打开失败：网络错误')
          return
        }
        if (res.data && res.data.ok === true && typeof res.data.targetId === 'string' && res.data.targetId !== '') {
          setAddress('')
          setSelectedId(res.data.targetId)
          setError(null)
          setNotice('')
          // Ask the worker to focus the fresh page when the watch lease for it
          // is issued below (the same `activate` hint the DSH panel sends).
          watchActivateRef.current = true
        } else {
          setNotice((res.data && res.data.error) || `打开失败 (HTTP ${res.status})`)
        }
      })
    }, [address, sessionId])

    const releaseBrowser = useCallback(() => {
      if (!releaseArmed) {
        setReleaseArmed(true)
        setNotice('再次点击"释放"以确认停止浏览器')
        return
      }
      setReleaseArmed(false)
      setNotice('')
      setBusy(true)
      jsonFetch('/api/ego/release', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }).then((res) => {
        setBusy(false)
        if (res.failed) {
          setNotice('释放失败：网络错误')
          return
        }
        if (res.data && res.data.ok === true) {
          setNotice(res.data.stopped === false ? '浏览器已经不在运行' : '浏览器已释放')
          setSpaces([])
          setFrames({})
          setSelectedId(null)
          setFitMode(false)
          fitTargetRef.current = null
          fitAppliedRef.current = null
        } else {
          setNotice((res.data && res.data.error) || `释放失败 (HTTP ${res.status})`)
        }
      })
    }, [releaseArmed])

    const current = useMemo(() => {
      const list = spaces || []
      if (list.length === 0) return null
      if (selectedId !== null) {
        const pinned = list.find((s) => s.targetId === selectedId)
        if (pinned) return pinned
      }
      const active = list.find((s) => s.active === true)
      if (active) return active
      const recency = list.slice().sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0))
      return recency[0]
    }, [spaces, selectedId])

    const currentTargetId = current ? current.targetId : null

    // ── 铺满 (fit the page to the stage, #147) ────────────────────────────
    // Same protocol the DSH watch panel uses: POST /api/ego/viewport for the
    // stage's CSS size (>= 240x160), re-sent when the ResizeObserver sees a
    // real change, and a clear for the page that was laid out as soon as the
    // toggle goes off, the page changes, the browser is released, or the pane
    // unmounts. keepalive so an unmount's clear still reaches the host.
    const clearFittedPage = useCallback((targetId) => {
      if (!targetId) return Promise.resolve({ ok: true })
      return jsonFetch('/api/ego/viewport', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ targetId, clear: true }),
        keepalive: true,
      })
    }, [])

    const prevTargetRef = useRef(null)
    useEffect(() => {
      const prev = prevTargetRef.current
      if (prev !== null && prev !== currentTargetId && fitTargetRef.current === prev) {
        // A fit lives only while its page is watched live: give the page we
        // leave its own viewport back (same rule as the web panel's
        // fitsToRelease).
        fitTargetRef.current = null
        fitAppliedRef.current = null
        void clearFittedPage(prev)
      }
      prevTargetRef.current = currentTargetId
    }, [currentTargetId, clearFittedPage])

    useEffect(() => () => {
      const id = fitTargetRef.current
      fitTargetRef.current = null
      fitAppliedRef.current = null
      if (id !== null) void clearFittedPage(id)
    }, [clearFittedPage])

    const fitActive = fitMode && currentTargetId !== null
    useEffect(() => {
      if (!fitActive) return undefined
      const stage = stageRef.current
      if (!stage) return undefined
      let timer = null
      let alive = true
      const send = () => {
        timer = null
        if (!alive) return
        const size = dsbotFitSize(stage.clientWidth, stage.clientHeight)
        if (size === null) return
        if (fitTargetRef.current === currentTargetId && dsbotFitIsCurrent(fitAppliedRef.current, size)) return
        fitTargetRef.current = currentTargetId
        // Remember the requested size optimistically: the next resize callback
        // with the same size then dedupes instead of re-sending per frame.
        fitAppliedRef.current = size
        jsonFetch('/api/ego/viewport', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            targetId: currentTargetId,
            width: size.width,
            height: size.height,
            deviceScaleFactor: (typeof window !== 'undefined' && window.devicePixelRatio) || 1,
          }),
        }).then((res) => {
          if (!alive) return
          if (res.failed || !res.data || res.data.ok !== true) {
            setFitMode(false)
            fitTargetRef.current = null
            fitAppliedRef.current = null
            setNotice('铺满失败：' + (res.data && res.data.error ? res.data.error : (res.failed ? '网络错误' : 'HTTP ' + res.status)))
            return
          }
          const viewport = res.data.viewport
          if (viewport && Number(viewport.width) > 0 && Number(viewport.height) > 0) {
            fitAppliedRef.current = { width: Math.round(viewport.width), height: Math.round(viewport.height) }
          }
          setNotice('')
        })
      }
      const schedule = (immediately) => {
        if (timer !== null) clearTimeout(timer)
        timer = setTimeout(send, immediately ? 0 : FIT_DEBOUNCE_MS)
      }
      let observer = null
      if (typeof ResizeObserver !== 'undefined') {
        let seen = false
        try {
          // The first callback only reports the size the stage already has.
          observer = new ResizeObserver(() => { if (seen) schedule(false); else seen = true })
          observer.observe(stage)
        } catch (err) {
          observer = null
        }
      }
      schedule(true)
      return () => {
        alive = false
        if (timer !== null) clearTimeout(timer)
        if (observer) { try { observer.disconnect() } catch (err) {} }
      }
    }, [fitActive, currentTargetId])

    const toggleFit = useCallback(() => {
      if (currentTargetId === null) {
        setNotice('没有可铺满的页面')
        return
      }
      if (fitMode) {
        setFitMode(false)
        const targetId = fitTargetRef.current || currentTargetId
        fitTargetRef.current = null
        fitAppliedRef.current = null
        setNotice('')
        void clearFittedPage(targetId).then((res) => {
          if (res.failed || !res.data || res.data.ok !== true) {
            setNotice('还原失败：' + (res.data && res.data.error ? res.data.error : (res.failed ? '网络错误' : 'HTTP ' + res.status)))
          }
        })
        return
      }
      if (dsbotFitSize(stageRef.current && stageRef.current.clientWidth, stageRef.current && stageRef.current.clientHeight) === null) {
        setNotice('面板太小，无法铺满')
        return
      }
      setNotice('')
      setFitMode(true)
    }, [fitMode, currentTargetId, clearFittedPage])

    // Hold the capture watch lease on the page the panel shows. `start` on the
    // first live page, `switch` when the panel's page changes, `stop` when the
    // pane unmounts — the same /api/ego/watch-fallback lease transitions the
    // DSH panel issues (via its Remote service or this fallback route).
    useEffect(() => {
      if (currentTargetId === null) return undefined
      const watch = watchRef.current
      const activate = watchActivateRef.current
      if (watch.inFlight) return undefined
      if (watch.started && watch.targetId === currentTargetId && !activate) return undefined
      watch.inFlight = true
      watchActivateRef.current = false
      const action = watch.started ? 'switch' : 'start'
      const request = Object.assign({ action, clientId: clientIdRef.current, targetId: currentTargetId }, activate ? { activate: true } : {})
      jsonFetch('/api/ego/watch-fallback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
      }).then((res) => {
        watch.inFlight = false
        if (res.failed || !res.data || res.data.ok === false) return
        watch.started = true
        watch.targetId = typeof res.data.targetId === 'string' ? res.data.targetId : currentTargetId
      }).catch(() => {
        watch.inFlight = false
      })
    }, [currentTargetId])

    useEffect(() => {
      const clientId = clientIdRef.current
      return () => {
        jsonFetch('/api/ego/watch-fallback', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'stop', clientId }),
        }).catch(() => {
          // pane closed; the worker's lease sweep would expire it anyway
        })
      }
    }, [])

    const isLive = (page) => {
      const at = page && page.lastActive
      return Number.isFinite(at) && at > 0 && Date.now() - at <= LIVE_WINDOW_MS
    }

    const browserGone = error !== null && error.reason === 'no live agent browser'
    const state = error === null
      ? (spaces !== null && spaces.length > 0 ? 'live' : 'empty')
      : (browserGone ? 'empty' : 'error')
    const frameUrl = current ? frames[current.targetId] || null : null

    return h('div', {
      className: 'ego-dsb-root',
      'data-ego-state': state,
      style: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        color: 'var(--bt-ink, #14161a)',
        background: 'var(--bt-pane, var(--bt-main, #ffffff))',
      },
    },
      h('form', {
        className: 'ego-dsb-bar',
        onSubmit: (ev) => {
          ev.preventDefault()
          openNewWindow()
        },
      },
        h('input', {
          className: 'ego-dsb-input',
          type: 'text',
          value: address,
          placeholder: '网址（留空打开空白页）',
          spellCheck: false,
          onChange: (ev) => setAddress(ev.target.value),
        }),
        h('button', { className: 'ego-dsb-btn ego-dsb-btn--accent', type: 'submit', disabled: busy, title: '打开新页面' }, '打开'),
        h('button', {
          className: fitMode ? 'ego-dsb-btn ego-dsb-btn--on' : 'ego-dsb-btn',
          type: 'button',
          disabled: current === null,
          'aria-pressed': fitMode ? 'true' : 'false',
          title: fitMode ? '还原页面原始大小' : '把页面铺满预览区域',
          onClick: toggleFit,
        }, fitMode ? '还原' : '铺满'),
        h('button', {
          className: releaseArmed ? 'ego-dsb-btn ego-dsb-btn--danger' : 'ego-dsb-btn',
          type: 'button',
          disabled: busy,
          title: releaseArmed ? '再次点击确认释放' : '释放浏览器',
          onClick: releaseBrowser,
        }, releaseArmed ? '确认释放' : '释放'),
      ),
      notice !== '' && h('div', { className: 'ego-dsb-notice', 'data-ego-notice': 'true' }, notice),
      state === 'error' && h('div', { className: 'ego-dsb-status' },
        h('div', { className: 'ego-dsb-status-title' }, '无法连接 Agent 浏览器'),
        h('div', { className: 'ego-dsb-status-meta' }, error.status > 0 ? 'HTTP ' + error.status : '网络错误'),
        h('div', { className: 'ego-dsb-status-meta' }, error.reason),
      ),
      state === 'empty' && h('div', { className: 'ego-dsb-empty' },
        h('div', { className: 'ego-dsb-empty-ico' }, h(EgoIcon, { size: 34 })),
        h('div', { className: 'ego-dsb-empty-title' },
          spaces === null ? '连接中…' : browserGone ? '没有正在运行的 Agent 浏览器' : '还没有打开的页面'),
        h('div', { className: 'ego-dsb-empty-hint' },
          '在上方输入网址并点击"打开"，或在对话中调用 ego_* 工具，浏览器会随第一个调用自动启动。'),
      ),
      current !== null && h('div', { className: fitMode ? 'ego-dsb-live ego-dsb-live--fit' : 'ego-dsb-live' },
        h('div', { className: 'ego-dsb-stage', ref: stageRef },
          frameUrl
            ? h('img', { className: 'ego-dsb-frame', src: frameUrl, alt: '', 'data-ego-frame': 'true' })
            : h('div', { className: 'ego-dsb-frame-wait' }, '等待画面…'),
        ),
        h('div', { className: 'ego-dsb-meta' },
          h('span', { className: isLive(current) ? 'ego-dsb-dot ego-dsb-dot--live' : 'ego-dsb-dot' }),
          h('span', { className: 'ego-dsb-meta-title' }, isBlankUrl(current.url) ? '(空白页)' : (current.title || current.url || '(无标题)')),
          !isBlankUrl(current.url) && h('span', { className: 'ego-dsb-meta-url' }, pageSubtitle(current.url)),
        ),
        !fitMode && h('ul', { className: 'ego-dsb-pages' },
          (spaces || []).map((page) => h('li', {
            key: page.targetId,
            className: 'ego-dsb-page' + (page.targetId === current.targetId ? ' ego-dsb-page--current' : ''),
            'data-ego-page': page.targetId,
            title: '切换到此页面',
            onClick: () => setSelectedId(page.targetId),
          },
            h('span', { className: page.active === true ? 'ego-dsb-dot ego-dsb-dot--active' : 'ego-dsb-dot' }),
            h('span', { className: 'ego-dsb-page-text' },
              h('span', { className: 'ego-dsb-page-title' }, isBlankUrl(page.url) ? '(空白页)' : (page.title || page.url || '(无标题)')),
              !isBlankUrl(page.url) && h('span', { className: 'ego-dsb-page-url' }, pageSubtitle(page.url)),
            ),
          )),
        ),
      ),
    )
  }

  if (typeof ctx.style === 'function') track(ctx.style(PANEL_CSS))
  const disposeSlot = ctx.slot(
    {
      name: 'sidebar.right.pane.tab',
      id: TAB_ID,
      priority: 50,
      meta: { label: TAB_LABEL, icon: EgoIcon },
    },
    EgoBrowserPane,
  )
  if (typeof disposeSlot === 'function') track(disposeSlot)

  return () => {
    while (disposers.length > 0) {
      try {
        disposers.pop()()
      } catch (err) {
        // A disposed slot/style is already cleaned up; nothing to do.
      }
    }
  }
}

// DS Bot theme tokens (--bt-*) with static fallbacks, so the panel follows
// the app's light/dark theme exactly like the DSH tab follows --dsw-alias-*.
// No url()/@import anywhere: ctx.style sanitizes through a detached CSSOM.
const PANEL_CSS = `.ego-dsb-root {
  --ego-text: var(--bt-ink, #14161a);
  --ego-text-2: var(--bt-ink-2, #5a6068);
  --ego-text-3: var(--bt-ink-3, #8b929c);
  --ego-bg: var(--bt-pane, var(--bt-main, #ffffff));
  --ego-hover: var(--bt-hover, rgba(20, 22, 26, 0.05));
  --ego-active: var(--bt-active, rgba(20, 22, 26, 0.09));
  --ego-line: var(--bt-line, rgba(20, 22, 26, 0.12));
  --ego-line-2: var(--bt-line-2, rgba(20, 22, 26, 0.08));
  --ego-accent: var(--bt-accent, #4176e6);
  --ego-accent-soft: var(--bt-accent-soft, rgba(65, 118, 230, 0.12));
  --ego-danger: var(--bt-danger, #e02135);
  --ego-green: var(--bt-green, #22c55e);
  --ego-stage: color-mix(in srgb, var(--ego-text) 4%, var(--ego-bg));
  font-family: var(--bt-font, inherit);
  font-size: 12px;
  line-height: 1.45;
}
.ego-dsb-root * { box-sizing: border-box; }
.ego-dsb-bar { display: flex; gap: 6px; padding: 8px; border-bottom: 1px solid var(--ego-line-2); flex: none; }
.ego-dsb-input {
  flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 8px;
  border: 1px solid var(--ego-line); border-radius: 7px;
  background: var(--ego-bg); color: var(--ego-text);
  font: inherit; font-size: 12px;
}
.ego-dsb-input:focus { outline: 2px solid var(--ego-accent); outline-offset: -1px; border-color: var(--ego-accent); }
.ego-dsb-input::placeholder { color: var(--ego-text-3); }
.ego-dsb-btn {
  flex: none; height: 26px; padding: 0 10px; border: 0; border-radius: 7px;
  background: var(--ego-hover); color: var(--ego-text);
  font: inherit; font-size: 12px; font-weight: 500; cursor: pointer;
}
.ego-dsb-btn:hover:not(:disabled) { background: var(--ego-active); }
.ego-dsb-btn:disabled { opacity: 0.5; cursor: default; }
.ego-dsb-btn--accent { background: var(--ego-accent); color: var(--bt-accent-ink, #ffffff); }
.ego-dsb-btn--accent:hover:not(:disabled) { background: var(--ego-accent); }
.ego-dsb-btn--on { background: var(--ego-accent-soft); color: var(--ego-accent); }
.ego-dsb-btn--danger { background: var(--ego-danger); color: #ffffff; }
.ego-dsb-notice {
  flex: none; padding: 5px 10px; font-size: 11px; line-height: 1.5;
  color: var(--ego-text-2); background: var(--ego-accent-soft);
  word-break: break-all;
}
.ego-dsb-status, .ego-dsb-empty {
  flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 6px;
  padding: 20px 16px; text-align: center; overflow-y: auto;
}
.ego-dsb-empty-ico { color: var(--ego-text-3); opacity: 0.5; display: flex; }
.ego-dsb-empty-title { font-size: 13px; font-weight: 600; color: var(--ego-text); }
.ego-dsb-empty-hint { font-size: 11px; color: var(--ego-text-2); line-height: 1.6; }
.ego-dsb-status-title { font-size: 13px; font-weight: 600; color: var(--ego-danger); }
.ego-dsb-status-meta { font-size: 11px; color: var(--ego-text-2); word-break: break-all; max-width: 100%; }
.ego-dsb-live { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.ego-dsb-live--fit .ego-dsb-stage { flex: 1 1 auto; }
.ego-dsb-stage {
  flex: 1 1 56%; min-height: 0; position: relative; display: flex;
  align-items: center; justify-content: center; overflow: hidden;
  background: var(--ego-stage); border-bottom: 1px solid var(--ego-line-2);
}
.ego-dsb-frame { display: block; max-width: 100%; max-height: 100%; object-fit: contain; }
.ego-dsb-frame-wait { font-size: 11px; color: var(--ego-text-3); }
.ego-dsb-meta {
  flex: none; display: flex; align-items: center; gap: 6px; min-width: 0;
  padding: 6px 10px; border-bottom: 1px solid var(--ego-line-2);
}
.ego-dsb-meta-title { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.ego-dsb-meta-url { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ego-text-2); font-size: 11px; }
.ego-dsb-dot { flex: none; width: 7px; height: 7px; border-radius: 999px; background: var(--ego-text-3); }
.ego-dsb-dot--active, .ego-dsb-dot--live { background: var(--ego-green); }
.ego-dsb-pages { flex: 1 1 44%; min-height: 0; margin: 0; padding: 4px; list-style: none; overflow-y: auto; }
.ego-dsb-page {
  display: flex; align-items: flex-start; gap: 7px; padding: 5px 7px;
  border: 1px solid transparent; border-radius: 8px; cursor: pointer;
}
.ego-dsb-page:hover { background: var(--ego-hover); }
.ego-dsb-page--current { background: var(--ego-accent-soft); border-color: color-mix(in srgb, var(--ego-accent) 40%, transparent); }
.ego-dsb-page .ego-dsb-dot { margin-top: 4px; }
.ego-dsb-page-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.ego-dsb-page-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ego-dsb-page-url { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ego-text-2); font-size: 11px; }
.ego-dsb-ico { display: block; }
`

export default apply