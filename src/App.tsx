import { useEffect, useRef, useState } from 'react'
import { Group, PageHeader, Row } from './components/ui'
import { IconMore, IconSettings, type Icon } from './icons'
import { cx } from './lib/util'
import { BAR_SLOTS, PAGES } from './pages/registry'
import { SettingsPage } from './pages/Settings'
import { useStore, type PageId } from './store'

type TabId = PageId | 'more' | 'settings'

const LAST_TAB = 'life.lastTab'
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
    if (ready) useStore.setState((s) => ({ schema: s.schema }))
  }, [ready])
  return ready ? <Shell /> : <div className="boot" />
}

function Shell() {
  const order = useStore((s) => s.tabOrder)
  const [tab, setTab] = useState<TabId>(() => {
    const t = readLastTab()
    return t && (t === 'settings' || order.includes(t as PageId)) ? t : order[0]
  })
  const [toast, setToast] = useState<string | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  const hasMore = order.length > BAR_SLOTS
  const onBar = hasMore ? order.slice(0, BAR_SLOTS) : order
  const inMore = hasMore ? order.slice(BAR_SLOTS) : []

  const go = (t: TabId) => {
    if (t === tab) {
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setTab(t)
    mainRef.current?.scrollTo({ top: 0 })
    try {
      localStorage.setItem(LAST_TAB, t)
    } catch {
      /* private mode */
    }
  }

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(t)
  }, [toast])

  let content
  if (tab === 'settings') content = <SettingsPage onToast={setToast} />
  else if (tab === 'more')
    content = (
      <div className="page">
        <PageHeader title="More" />
        <Group>
          {inMore.map((id) => (
            <Row key={id} icon={PAGES[id].icon} label={PAGES[id].label} chevron onClick={() => go(id)} />
          ))}
        </Group>
      </div>
    )
  else {
    const P = PAGES[tab] ?? PAGES[order[0]]
    content = <P.Component />
  }

  const activeTab: TabId = inMore.includes(tab as PageId) ? 'more' : tab

  const items: Array<{ id: TabId; label: string; icon: Icon }> = [
    ...onBar.map((id) => ({ id, label: PAGES[id].label, icon: PAGES[id].icon })),
    ...(hasMore ? [{ id: 'more' as const, label: 'More', icon: IconMore }] : []),
    { id: 'settings', label: 'Settings', icon: IconSettings },
  ]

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

      <div className={cx('toast', toast && 'is-shown')} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  )
}
