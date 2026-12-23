import { useEffect, useMemo, useRef, useState } from 'react'
import { IconMore, IconSearch, IconSettings, IconSidebar, type Icon } from './icons'
import { useToast } from './lib/toast'
import { useIsDesktop } from './lib/desktop'
import { bootSync, syncNow } from './sync/client'
import { useSync } from './sync/state'
import { cx } from './lib/util'
import { PAGES } from './pages/registry'
import { SettingsPage } from './pages/Settings'
import { barPagesOf, migrateNotebooks, startChangeStamps, useStore, type PageId } from './store'
import { Sheet } from './components/overlays'
import { GlobalSearch } from './components/GlobalSearch'

type TabId = PageId | 'more' | 'settings'

const LAST_TAB = 'life.lastTab'
const SIDE_KEY = 'life.sidebar'
const readLastTab = (): TabId | null => {
  try {
    return localStorage.getItem(LAST_TAB) as TabId | null
  } catch {
    return null
  }
}

export default function App() {
  const [ready, setReady] = useState(useStore.persist.hasHydrated())
  useEffect(() => {
    if (useStore.persist.hasHydrated()) setReady(true)
    return useStore.persist.onFinishHydration(() => setReady(true))
  }, [])
  useEffect(() => {
    // Save the starting data on first launch so its ids stay fixed from then on.
    if (!ready) return
    startChangeStamps()
    useStore.setState((s) => ({ schema: s.schema }))
    migrateNotebooks()
  }, [ready])
  useEffect(() => {
    // Microsoft To Do: only does anything on a phone that has connected it.
    if (!ready) return
    if (useSync.persist.hasHydrated()) bootSync()
    else return useSync.persist.onFinishHydration(() => bootSync())
  }, [ready])
  return ready ? <Shell /> : <div className="boot" />
}

function Shell() {
  const allOrder = useStore((s) => s.tabOrder)
  const savedHidden = useStore((s) => s.hiddenPages)
  // Dream Home only shows once a plan has been imported on this account.
  const hasPlan = useStore((s) => s.homePlans.length > 0)
  const hidden = useMemo(() => (hasPlan ? savedHidden : [...savedHidden, 'home' as PageId]), [hasPlan, savedHidden])
  const order = allOrder.filter((p) => !hidden.includes(p))
  const [tabPref, setTab] = useState<TabId>(() => readLastTab() ?? order[0])
  // A page that was hidden (or no longer exists) falls back to the first shown page.
  const tab: TabId = tabPref === 'settings' || order.includes(tabPref as PageId) ? tabPref : order[0] ?? 'settings'
  const barChoice = useStore((s) => s.barPages)
  const [moreOpen, setMoreOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  // Ctrl/⌘+K opens Search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const mainRef = useRef<HTMLElement>(null)
  const desktop = useIsDesktop()
  const [sideOpen, setSideOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(SIDE_KEY)
      if (saved) return saved === 'open'
    } catch {
      /* private mode */
    }
    return window.innerWidth >= 1280 // half a monitor starts with it tucked away
  })

  // Phone: your chosen pages (up to 5) on the bar, then More (bottom right), a panel
  // with the other pages and Settings. Desktop: everything is in the sidebar.
  const hasMore = !desktop
  const onBar = desktop ? order : barPagesOf({ tabOrder: allOrder, hiddenPages: hidden, barPages: barChoice })
  const inMore = desktop ? [] : order.filter((p) => !onBar.includes(p))

  const go = (t: TabId) => {
    if (t === 'more') {
      setMoreOpen(true)
      return
    }
    setMoreOpen(false)
    if (t === tab) {
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setTab(t)
    try {
      localStorage.setItem(LAST_TAB, t)
    } catch {
      /* private mode */
    }
  }

  let content
  if (tab === 'settings') content = <SettingsPage />
  else {
    const P = PAGES[tab as PageId] ?? PAGES[order[0]]
    content = P ? <P.Component /> : <SettingsPage />
  }

  const activeTab: TabId = inMore.includes(tab as PageId) || tab === 'settings' ? 'more' : tab

  const items: Array<{ id: TabId; label: string; icon: Icon }> = [
    ...onBar.map((id) => ({ id, label: PAGES[id].label, icon: PAGES[id].icon })),
    ...(hasMore ? [{ id: 'more' as const, label: 'More', icon: IconMore }] : []),
  ]

  if (desktop) {
    const pages = order.map((id) => ({ id: id as TabId, label: PAGES[id].label, icon: PAGES[id].icon }))
    const toggleSide = () => {
      const next = !sideOpen
      setSideOpen(next)
      try {
        localStorage.setItem(SIDE_KEY, next ? 'open' : 'closed')
      } catch {
        /* private mode */
      }
    }
    const current: TabId = tab === 'more' ? order[0] : tab
    const NavItem = ({ id, label, icon: I }: { id: TabId; label: string; icon: Icon }) => (
      <button
        type="button"
        className={cx('side-item', current === id && 'is-active')}
        aria-current={current === id ? 'page' : undefined}
        onClick={() => go(id)}
        title={sideOpen ? undefined : label}
      >
        <I size={22} />
        <span>{label}</span>
      </button>
    )
    return (
      <div className={cx('app app-desktop', !sideOpen && 'side-closed')}>
        <div className="titlebar" />
        <nav className="sidebar" aria-label="Pages">
          <div className="side-brand">
            <img src={`${import.meta.env.BASE_URL}icons/life-v3.svg`} alt="" width={28} height={28} />
            <span>Life</span>
            <button
              type="button"
              className="side-toggle"
              onClick={toggleSide}
              aria-label={sideOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              title={sideOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              <IconSidebar size={20} />
            </button>
          </div>
          <button type="button" className="side-search" onClick={() => setSearchOpen(true)} title="Search (Ctrl+K)">
            <IconSearch size={18} />
            <span>Search</span>
            <kbd>{navigator.platform.toLowerCase().includes('mac') ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <div className="side-items">
            {pages.map((p) => (
              <NavItem key={p.id} {...p} />
            ))}
          </div>
          <div className="side-foot">
            <SyncBadge />
            <NavItem id="settings" label="Settings" icon={IconSettings} />
          </div>
        </nav>
        <main ref={mainRef} className="main" key={current}>
          {current === 'settings' ? <SettingsPage /> : content}
        </main>
        <Toast />
        <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} pages={order} onGo={(p) => go(p)} />
      </div>
    )
  }

  return (
    <div className="app">
      <main ref={mainRef} className="main" key={tab}>
        {content}
      </main>

      <nav className="tabbar" aria-label="Pages">
        {items.map(({ id, label, icon: I }) => (
          <button
            key={id}
            type="button"
            className={cx('tab', activeTab === id && 'is-active')}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => go(id)}
          >
            <span className="tab-pill">
              <I size={24} />
            </span>
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <button
          type="button"
          className="more-search"
          onClick={() => {
            setMoreOpen(false)
            // After More's back-gesture entry is cleared, so the back gesture then closes Search.
            window.setTimeout(() => setSearchOpen(true), 160)
          }}
        >
          <IconSearch size={20} />
          <span>Search everything</span>
        </button>
        <div className="more-grid">
          {[...inMore.map((id) => ({ id: id as TabId, label: PAGES[id].label, icon: PAGES[id].icon })), { id: 'settings' as TabId, label: 'Settings', icon: IconSettings }].map(
            ({ id, label, icon: I }) => (
              <button key={id} type="button" className={cx('more-tile', tab === id && 'is-active')} onClick={() => go(id)}>
                <I size={30} />
                <span>{label}</span>
              </button>
            ),
          )}
        </div>
      </Sheet>

      <Toast />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} pages={order} onGo={(p) => go(p)} />
    </div>
  )
}

/** Sidebar: Microsoft To Do sync state, when connected. */
function SyncBadge() {
  const { connected, status, lastSync } = useSync()
  if (!connected) return null
  const mins = lastSync ? Math.round((Date.now() - lastSync) / 60000) : null
  const text =
    status === 'syncing'
      ? 'Syncing…'
      : status === 'signin'
        ? 'Sign-in needed'
        : status === 'error'
          ? navigator.onLine === false
            ? 'Offline: will sync later'
            : "Couldn't sync"
          : mins === null
            ? 'Microsoft To Do'
            : mins < 1
              ? 'Synced just now'
              : `Synced ${mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} hr`} ago`
  return (
    <button type="button" className={cx('side-sync', status === 'error' || status === 'signin' ? 'is-warn' : '')} onClick={() => syncNow()}>
      <span className="side-sync-dot" />
      {text}
    </button>
  )
}

function Toast() {
  const { id, msg, action, hide } = useToast()
  // Keep the last message on screen while it fades out, instead of an empty bubble.
  const [shown, setShown] = useState<{ msg: string; action: typeof action } | null>(null)
  if (msg && (shown?.msg !== msg || shown?.action !== action)) setShown({ msg, action })
  useEffect(() => {
    if (!msg) return
    const t = window.setTimeout(hide, action ? 4000 : 2400)
    return () => window.clearTimeout(t)
  }, [id, msg, action, hide])
  return (
    <div className={cx('toast', msg && 'is-shown', msg && action && 'has-action')} role="status" aria-live="polite">
      <span>{shown?.msg}</span>
      {msg && action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            action.run()
            hide()
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
