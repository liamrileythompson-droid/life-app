import { useEffect, useMemo, useRef, useState } from 'react'
import { Segmented } from '../../components/controls'
import { Empty, PageHeader } from '../../components/ui'
import { IconHome } from '../../icons'
import { cx } from '../../lib/util'
import { useStore } from '../../store'
import { drawSheet, roomSize, type DrawOptions } from './plan'

/*
 * Dream Home: a floor plan drawn to true scale from a privately imported plan.
 * Tap a room for its size and notes. Only view choices (last sheet, toggles)
 * are kept, on this device.
 */

const VIEW_KEY = 'life.dreamHome'
interface View extends DrawOptions {
  sheet: string
}
const readView = (): Partial<View> => {
  try {
    return JSON.parse(localStorage.getItem(VIEW_KEY) ?? '{}') as Partial<View>
  } catch {
    return {}
  }
}

export function HomePage() {
  const plan = useStore((s) => s.homePlans[0])
  const [view, setViewState] = useState<View>(() => ({ sheet: '', furn: true, dim: true, grid: false, ...readView() }))
  const [sel, setSel] = useState<string | null>(null)
  const figRef = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(0)

  useEffect(() => {
    const el = figRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [plan])

  const setView = (patch: Partial<View>) => {
    const next = { ...view, ...patch }
    setViewState(next)
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify(next))
    } catch {
      /* private mode */
    }
  }

  const sheetKey = plan && plan.sheets[view.sheet] ? view.sheet : plan?.start ?? ''
  const drawn = useMemo(() => (plan && W ? drawSheet(plan, sheetKey, W, view, sel) : null), [plan, sheetKey, W, view, sel])

  if (!plan) {
    return (
      <div className="page">
        <PageHeader title="Dream Home" />
        <Empty icon={IconHome} title="No plan yet" text="Import your plan file in Settings → Import file. It stays private: it's kept with your own data, not in the app." />
      </div>
    )
  }

  const sheet = plan.sheets[sheetKey]
  const room = sel ? sheet.rooms.find((r) => r.id === sel) : undefined

  const choose = (key: string) => {
    setSel(null)
    setView({ sheet: key })
  }

  return (
    <div className="page dh-page">
      <PageHeader title="Dream Home" />
      <header className="dh-top">
        <div>
          <h2 className="dh-title">{plan.title}</h2>
          <p className="dh-intro">{plan.intro}</p>
        </div>
        <div className="dh-figs">
          {plan.figures.map((f) => (
            <div key={f.label}>
              <b className="num">{f.value}</b>
              <span>{f.label}</span>
            </div>
          ))}
        </div>
      </header>

      <div className="dh-sheet">
        <section aria-label="Drawings" className="dh-draw">
          <Segmented<string> label="Sheet" value={sheetKey} onChange={choose} options={plan.order.map((k) => ({ value: k, label: plan.sheets[k].title }))} />
          <div className="dh-fig" ref={figRef}>
            {drawn && (
              <svg
                role="img"
                aria-label={`${sheet.title}, drawn to scale`}
                viewBox={`0 0 ${W.toFixed(1)} ${drawn.H.toFixed(1)}`}
                style={{ height: `${drawn.H.toFixed(1)}px` }}
                onClick={(e) => {
                  const t = (e.target as Element).closest('.hit') as SVGElement | null
                  const id = t?.dataset.id ?? null
                  setSel(id && id === sel ? null : id)
                }}
                dangerouslySetInnerHTML={{ __html: drawn.svg }}
              />
            )}
          </div>
          <div className="dh-key">
            {plan.key.map((k) => (
              <span key={k.t}>
                <i className={cx('dh-swatch', `dh-${k.t}`)} />
                {k.label}
              </span>
            ))}
          </div>
        </section>

        <aside className="card dh-card" aria-live="polite">
          <h2>{room ? room.n : sheet.title}</h2>
          <div className="dh-size num">{room ? roomSize(room) : sheet.sum}</div>
          <p>{room ? room.note ?? '' : `${sheet.note} Tap any room for its size and notes.`}</p>
          <small>{plan.footnote}</small>
        </aside>
      </div>
    </div>
  )
}
