import { useEffect, useRef, useState } from 'react'

export interface Point {
  x: string // label for the x position (a date)
  y: number
  detail?: string // shown in the tooltip
}

/**
 * One series over time. Thin 2px line, 8px markers, recessive grid, the latest
 * value labelled directly, and a crosshair + tooltip on hover/tap.
 */
export function LineChart({ points, unit, label }: { points: Point[]; unit: string; label: string }) {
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

  const h = 150
  const pad = { l: 40, r: 16, t: 14, b: 26 }
  const ys = points.map((p) => p.y)
  let lo = Math.min(...ys)
  let hi = Math.max(...ys)
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const span = hi - lo
  lo = Math.max(0, lo - span * 0.15)
  hi = hi + span * 0.15
  const ticks = niceTicks(lo, hi, 3)
  lo = Math.min(lo, ticks[0])
  hi = Math.max(hi, ticks[ticks.length - 1])

  const X = (i: number) => pad.l + (points.length === 1 ? (w - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (w - pad.l - pad.r))
  const Y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')
  const last = points.length - 1
  const fmt = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}${unit}`

  const pick = (clientX: number) => {
    const box = wrap.current?.getBoundingClientRect()
    if (!box || !points.length) return
    const x = clientX - box.left
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(X(i) - x) < Math.abs(X(best) - x)) best = i
    setHover(best)
  }

  const hp = hover !== null ? points[hover] : null

  return (
    <div
      ref={wrap}
      className="chart"
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={() => setHover(null)}
    >
      <svg width={w} height={h} role="img" aria-label={`${label}: ${points.map((p) => `${p.x} ${fmt(p.y)}`).join(', ')}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)} className="chart-grid" />
            <text x={pad.l - 8} y={Y(t) + 4} className="chart-axis" textAnchor="end">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        ))}
        <text x={pad.l} y={h - 6} className="chart-axis">
          {points[0]?.x}
        </text>
        {points.length > 1 && (
          <text x={w - pad.r} y={h - 6} className="chart-axis" textAnchor="end">
            {points[last].x}
          </text>
        )}
        {hover !== null && <line x1={X(hover)} x2={X(hover)} y1={pad.t} y2={h - pad.b} className="chart-cross" />}
        <path d={path} className="chart-line" />
        {points.map((p, i) => (
          <circle key={i} cx={X(i)} cy={Y(p.y)} r={hover === i ? 5.5 : 4} className="chart-dot" />
        ))}
        {hover === null && points.length > 0 && (
          <text x={Math.min(X(last), w - pad.r)} y={Y(points[last].y) - 10} className="chart-value" textAnchor={points.length > 1 ? 'end' : 'middle'}>
            {fmt(points[last].y)}
          </text>
        )}
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(X(hover!), 70), w - 70) }}>
          <strong className="num">{fmt(hp.y)}</strong>
          <span>{hp.x}</span>
          {hp.detail && <span className="num">{hp.detail}</span>}
        </div>
      )}
    </div>
  )
}

function niceTicks(lo: number, hi: number, count: number) {
  const raw = (hi - lo) / count
  const mag = 10 ** Math.floor(Math.log10(raw || 1))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const start = Math.floor(lo / step) * step
  const out: number[] = []
  for (let v = start; v <= hi + step * 0.01; v += step) out.push(Math.round(v * 100) / 100)
  return out
}
