import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconBack, IconChevron, IconPin } from '../icons'
import { cx } from '../lib/util'

/*
 * A side panel on a computer (Notes' notebooks and pages, the Reviews list):
 *  - drag its right edge to make it wider or narrower (double-click resets);
 *  - « closes it to a thin strip, so the page gets the room;
 *  - from the strip, » slides it out over the page for a quick pick (it tucks
 *    away again after you choose something or click elsewhere), and the pin
 *    sticks it open beside the page again.
 * Width and open/closed are remembered per panel.
 */

interface Saved {
  w: number
  pinned: boolean
}

const load = (id: string, w: number): Saved => {
  try {
    const v = JSON.parse(localStorage.getItem(`life.panel.${id}`) ?? 'null') as Partial<Saved> | null
    return { w: typeof v?.w === 'number' ? v.w : w, pinned: v?.pinned !== false }
  } catch {
    return { w, pinned: true }
  }
}

export function SidePanel({
  id,
  label,
  width: defaultWidth,
  min = 180,
  max = 520,
  className,
  children,
}: {
  id: string
  label: string
  width: number
  min?: number
  max?: number
  className?: string
  children: ReactNode
}) {
  const [saved, setSaved] = useState<Saved>(() => load(id, defaultWidth))
  const [peek, setPeek] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const w = Math.min(max, Math.max(min, saved.w))

  const save = (next: Saved) => {
    setSaved(next)
    try {
      localStorage.setItem(`life.panel.${id}`, JSON.stringify(next))
    } catch {
      /* private mode */
    }
  }

  // A slid-out panel tucks away when you click elsewhere.
  useEffect(() => {
    if (!peek) return
    const away = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setPeek(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPeek(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [peek])

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = w
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    document.body.classList.add('is-resizing')
    let latest = startW
    const move = (ev: PointerEvent) => {
      latest = Math.min(max, Math.max(min, startW + ev.clientX - startX))
      setSaved((s) => ({ ...s, w: latest }))
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      document.body.classList.remove('is-resizing')
      save({ ...saved, w: latest })
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const edge = (
    <div
      className="sp-edge"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuenow={Math.round(w)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={startResize}
      onDoubleClick={() => save({ ...saved, w: defaultWidth })}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') save({ ...saved, w: Math.max(min, w - 16) })
        if (e.key === 'ArrowRight') save({ ...saved, w: Math.min(max, w + 16) })
      }}
    />
  )

  if (saved.pinned) {
    return (
      <div className="sp is-pinned" style={{ width: w }} ref={ref}>
        <div className={cx('sp-body', className)}>{children}</div>
        {edge}
        <button type="button" className="sp-btn sp-close" aria-label={`Close ${label}`} title={`Close ${label}`} onClick={() => save({ ...saved, pinned: false })}>
          <IconBack size={16} />
        </button>
      </div>
    )
  }

  return (
    <div className="sp is-closed" ref={ref}>
      <button type="button" className="sp-rail" aria-label={`Show ${label}`} title={`Show ${label}`} aria-expanded={peek} onClick={() => setPeek((v) => !v)}>
        <IconChevron size={18} />
        <span className="sp-rail-label">{label}</span>
      </button>
      {peek && (
        <div
          className="sp-float"
          style={{ width: w }}
          onClickCapture={(e) => {
            // Picking something (a section, a page, a review) tucks the panel away.
            if ((e.target as Element).closest('[data-nav]')) window.setTimeout(() => setPeek(false), 0)
          }}
        >
          <div className={cx('sp-body', className)}>{children}</div>
          {edge}
          <span className="sp-float-btns">
            <button type="button" className="sp-btn" aria-label={`Keep ${label} open`} title="Keep open" onClick={() => (save({ ...saved, pinned: true }), setPeek(false))}>
              <IconPin size={16} />
            </button>
            <button type="button" className="sp-btn" aria-label={`Hide ${label}`} title="Hide" onClick={() => setPeek(false)}>
              <IconBack size={16} />
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
