import { useEffect, useRef, useState } from 'react'

export interface Bar {
  label: string // under the bar ("J", "2025")
  name: string // full name for the tooltip and screen readers ("January")
  value: number
  detail?: string
}

/** Columns with the value written above each non-empty bar. Tap a bar for its detail. */
export function BarChart({ bars, unit, label }: { bars: Bar[]; unit: string; label: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const h = 160
  const pad = { l: 4, r: 4, t: 20, b: 24 }
  const max = Math.max(1, ...bars.map((b) => b.value))
  const slot = (w - pad.l - pad.r) / Math.max(1, bars.length)
  const bw = Math.min(28, slot * 0.62)
  const X = (i: number) => pad.l + slot * i + slot / 2
  const H = (v: number) => (v / max) * (h - pad.t - pad.b)
  const base = h - pad.b
  const fmt = (v: number) => `${v.toLocaleString('en-AU')}${unit}`
  const hb = hover !== null ? bars[hover] : null

  return (
    <div ref={wrap} className="chart" onPointerLeave={() => setHover(null)}>
      <svg width={w} height={h} role="img" aria-label={`${label}: ${bars.map((b) => `${b.name} ${fmt(b.value)}`).join(', ')}`}>
        <line x1={pad.l} x2={w - pad.r} y1={base} y2={base} className="chart-grid" />
        {bars.map((b, i) => (
          <g key={i} onPointerDown={() => setHover(i)} onPointerEnter={() => setHover(i)}>
            <rect x={X(i) - slot / 2} y={pad.t} width={slot} height={h - pad.t} fill="transparent" />
            {b.value > 0 && (
              <>
                <rect
                  x={X(i) - bw / 2}
                  y={base - H(b.value)}
                  width={bw}
                  height={H(b.value)}
                  rx={4}
                  className={hover === i ? 'chart-bar is-on' : 'chart-bar'}
                />
                <text x={X(i)} y={base - H(b.value) - 6} className="chart-value" textAnchor="middle">
                  {b.value.toLocaleString('en-AU')}
                </text>
              </>
            )}
            <text x={X(i)} y={h - 6} className="chart-axis" textAnchor="middle">
              {b.label}
            </text>
          </g>
        ))}
      </svg>
      {hb && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(X(hover!), 70), w - 70) }}>
          <strong className="num">{fmt(hb.value)}</strong>
          <span>{hb.name}</span>
          {hb.detail && <span>{hb.detail}</span>}
        </div>
      )}
    </div>
  )
}
