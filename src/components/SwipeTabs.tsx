import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/util'

export interface SwipeTab {
  id: string
  label: ReactNode
  count?: number
}

interface Props {
  tabs: SwipeTab[]
  active: string
  onChange: (id: string) => void
  renderPane: (id: string) => ReactNode
  label: string
}

/**
 * Tabs over side-by-side pages, like Google Tasks: the pages follow your finger
 * (native scrolling with snap points), the underline slides with them, and
 * each page keeps its own vertical scroll.
 */
export function SwipeTabs({ tabs, active, onChange, renderPane, label }: Props) {
  const rowRef = useRef<HTMLDivElement>(null)
  const pagerRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const settle = useRef<number | undefined>(undefined)

  // Latest values for scroll handlers without re-binding them.
  const live = useRef({ tabs, active, onChange })
  useEffect(() => {
    live.current = { tabs, active, onChange }
  })

  const index = Math.max(0, tabs.findIndex((t) => t.id === active))
  // The tab highlighted right now: follows the swipe live (whichever page is mostly on screen).
  const [liveIndex, setLiveIndex] = useState(index)
  const lastLive = useRef(index)
  useEffect(() => {
    lastLive.current = index
    setLiveIndex(index)
  }, [index])
  const ids = tabs.map((t) => t.id).join('|')

  /** Put the underline at a fractional page position (e.g. 1.4 = 40% of the way from tab 1 to tab 2). */
  const placeBar = useCallback((pos: number) => {
    const row = rowRef.current
    const bar = barRef.current
    if (!row || !bar) return
    const btns = row.querySelectorAll<HTMLElement>('.stab')
    if (!btns.length) return
    const i = Math.min(Math.max(Math.floor(pos), 0), btns.length - 1)
    const j = Math.min(i + 1, btns.length - 1)
    const f = Math.min(Math.max(pos - i, 0), 1)
    const a = btns[i]
    const b = btns[j]
    const inset = 12
    const left = a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f + inset
    const width = a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f - inset * 2
    bar.style.transform = `translateX(${left}px)`
    bar.style.width = `${Math.max(width, 12)}px`
    // Slide the tab row with the pages so the heading you're heading to is always in view.
    const centre = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2
    const target = centre(a) + (centre(b) - centre(a)) * f - row.clientWidth / 2
    row.scrollLeft = Math.max(0, Math.min(target, row.scrollWidth - row.clientWidth))
  }, [])

  // Jump (no animation) to the active page on first show, when tabs change, and on resize.
  useLayoutEffect(() => {
    const pager = pagerRef.current
    if (!pager) return
    const jump = () => {
      const i = Math.max(0, live.current.tabs.findIndex((t) => t.id === live.current.active))
      pager.scrollLeft = i * pager.clientWidth
      placeBar(i)
    }
    jump()
    document.fonts?.ready.then(jump).catch(() => {})
    window.addEventListener('resize', jump)
    return () => window.removeEventListener('resize', jump)
  }, [ids, placeBar])


  const onScroll = () => {
    const pager = pagerRef.current
    if (!pager || !pager.clientWidth) return
    const pos = pager.scrollLeft / pager.clientWidth
    placeBar(pos)
    const nearest = Math.round(pos)
    if (nearest !== lastLive.current) {
      lastLive.current = nearest
      setLiveIndex(nearest)
    }
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const i = Math.round(pager.scrollLeft / pager.clientWidth)
      const t = live.current.tabs[i]
      if (t && t.id !== live.current.active) live.current.onChange(t.id)
    }, 80)
  }

  const select = (id: string) => {
    const pager = pagerRef.current
    const i = tabs.findIndex((t) => t.id === id)
    if (!pager || i < 0) return
    lastLive.current = i
    setLiveIndex(i)
    onChange(id)
    pager.scrollTo({ left: i * pager.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="swipe">
      <div className="stabs" role="tablist" aria-label={label} ref={rowRef}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active}
            className={cx('stab', i === liveIndex && 'is-on')}
            onClick={() => select(t.id)}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && <span className="stab-count num">{t.count}</span>}
          </button>
        ))}
        <span className="stabs-bar" ref={barRef} aria-hidden="true" />
      </div>
      <div className="pager" ref={pagerRef} onScroll={onScroll}>
        {tabs.map((t) => (
          <section key={t.id} className="pane" role="tabpanel" aria-label={typeof t.label === 'string' ? t.label : undefined}>
            {renderPane(t.id)}
          </section>
        ))}
      </div>
    </div>
  )
}
