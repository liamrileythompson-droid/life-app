import type { HomePlan, PlanMark, PlanRoom, PlanSheet, Pt, Rect } from '../../store'

/*
 * Draws a floor-plan sheet as SVG, to true scale. Ported unchanged in its maths
 * from the plan page it came from: one scale factor turns metres into pixels,
 * and under 600px wide a wide sheet is turned 90° to fit a phone. Everything
 * plan-specific (rooms, doors, windows, furniture, stairs, garden) comes from the
 * imported plan, so none of it is in the app's code.
 */

export interface DrawOptions {
  furn: boolean
  dim: boolean
  grid: boolean
}

/** Fills by room type, in Life's colours (garden by texture, not colour). */
const TYPE: Record<string, string> = {
  live: 'var(--pl-live)',
  bed: 'var(--pl-bed)',
  wet: 'var(--pl-wet)',
  serv: 'var(--pl-serv)',
  gar: 'var(--pl-gar)',
  circ: 'var(--pl-paper)',
  out: 'var(--pl-out)',
  grass: 'url(#pl-grass)',
  soil: 'url(#pl-soil)',
  none: 'none',
}
const COLOUR: Record<string, string> = { ink: 'var(--pl-ink)', mute: 'var(--pl-mute)', acc: 'var(--pl-acc)', furn: 'var(--pl-furn)', tree: 'var(--pl-tree)', paper: 'var(--pl-paper)' }
const paint = (v?: string) => (v ? (TYPE[v] ?? COLOUR[v] ?? (v.startsWith('url(#') ? v.replace('url(#hx)', 'url(#pl-hx)') : v)) : 'none')

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const f1 = (v: number) => v.toFixed(1)
export const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1])
export const size = (r: Rect) => `${f1(r[2] - r[0])} × ${f1(r[3] - r[1])}`

export const roomsOf = (sh: PlanSheet) => sh.rooms

/** The size line for a room's info card. */
export function roomSize(r: PlanRoom) {
  if (r.sz) return r.sz
  if (r.poly || !r.r) return ''
  return `${size(r.r)} m · ${f1(area(r.r))} m²`
}

export function drawSheet(plan: HomePlan, key: string, W: number, opt: DrawOptions, sel: string | null): { svg: string; H: number } {
  const sh = plan.sheets[key]
  const [bx0, by0, bx1, by1] = sh.b
  const bw = bx1 - bx0
  const bh = by1 - by0
  const rot = W < 600 && bw > bh
  const pad = 12
  const foot = 44
  let s: number
  let H: number
  let P: (x: number, y: number) => [number, number]
  if (!rot) {
    s = (W - 2 * pad) / bw
    P = (x, y) => [pad + (x - bx0) * s, pad + (y - by0) * s]
    H = bh * s + 2 * pad + foot
  } else {
    s = (W - 2 * pad) / bh
    P = (x, y) => [pad + (by1 - y) * s, pad + (x - bx0) * s]
    H = bw * s + 2 * pad + foot
  }
  const pt = (x: number, y: number) => P(x, y).map(f1).join(',')
  const rp = ([x0, y0, x1, y1]: Rect) => `M${pt(x0, y0)}L${pt(x1, y0)}L${pt(x1, y1)}L${pt(x0, y1)}Z`
  const pp = (a: Pt[]) => `M${a.map((p) => pt(p[0], p[1])).join('L')}Z`
  const ln = (a: Pt, b: Pt, c: string, sw?: number) => {
    const [x1, y1] = P(a[0], a[1])
    const [x2, y2] = P(b[0], b[1])
    return `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" class="${c}"${sw ? ` stroke-width="${f1(sw)}"` : ''}/>`
  }
  const bbox = (r: Rect) => {
    const a = P(r[0], r[1])
    const b = P(r[2], r[3])
    return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) }
  }

  /** Extra linework from the plan file. */
  const mark = (m: PlanMark) => {
    const style = (defFill = 'none') =>
      `fill="${m.fill ? paint(m.fill) : defFill}"${m.stroke ? ` stroke="${paint(m.stroke)}"` : ''}${m.sw ? ` stroke-width="${f1(m.sw)}"` : ''}${m.dash ? ` stroke-dasharray="${m.dash}"` : ''}${m.opacity ? ` fill-opacity="${m.opacity}"` : ''}${m.cls ? ` class="${m.cls}"` : ''}`
    switch (m.k) {
      case 'rect':
        return `<path d="${rp(m.r!)}" ${style()}/>`
      case 'poly':
        return `<path d="${pp(m.pts!)}" ${style()}/>`
      case 'line':
        return ln(m.a!, m.b!, m.cls ?? 'wl', m.sw)
      case 'circle': {
        const [cx, cy] = P(m.c![0], m.c![1])
        return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1((m.rad ?? 0) * s)}" ${style()}/>`
      }
      case 'dot': {
        const [cx, cy] = P(m.c![0], m.c![1])
        return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${m.rad ?? 6}" ${style()}/>`
      }
      case 'square': {
        const [cx, cy] = P(m.c![0], m.c![1])
        const h = m.rad ?? 4
        return `<rect x="${f1(cx - h)}" y="${f1(cy - h)}" width="${2 * h}" height="${2 * h}" fill="${paint(m.fill ?? 'ink')}"/>`
      }
      case 'arrow': {
        const [a, b] = [P(m.a![0], m.a![1]), P(m.b![0], m.b![1])]
        return `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="var(--pl-ink)" stroke-width="1.4" marker-end="url(#pl-ar)"/>`
      }
      case 'curve': {
        const [a0, c0, c1, a1] = m.pts!.map((p) => P(p[0], p[1]))
        return `<path d="M${f1(a0[0])},${f1(a0[1])}C${f1(c0[0])},${f1(c0[1])} ${f1(c1[0])},${f1(c1[1])} ${f1(a1[0])},${f1(a1[1])}" ${style()}/>`
      }
      case 'text': {
        if (rot && m.rotAt) {
          const [cx, cy] = P(m.rotAt[0], m.rotAt[1])
          return `<text x="${f1(cx + (m.rdx ?? 0))}" y="${f1(cy + (m.rdy ?? 0))}" class="${m.cls ?? 'rd'}" text-anchor="${m.rotAnchor ?? 'middle'}">${esc(m.t ?? '')}</text>`
        }
        const [x, y] = P(m.c![0], m.c![1])
        const turn = rot && m.turn ? ` transform="rotate(90 ${f1(x)} ${f1(y)})"` : ''
        return `<text x="${f1(x + (m.dx ?? 0))}" y="${f1(y + (m.dy ?? 0))}" class="${m.cls ?? 'rd'}" text-anchor="${m.anchor ?? 'middle'}"${turn}>${esc(m.t ?? '')}</text>`
      }
    }
    return ''
  }
  const marks = (layer: 'under' | 'boundary' | 'over') => (sh.marks ?? []).filter((m) => (m.layer ?? 'under') === layer).map(mark).join('')

  let o = `<defs><pattern id="pl-hx" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--pl-mute)" stroke-width="1" opacity=".35"/></pattern><pattern id="pl-grass" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="var(--pl-grass)"/><circle cx="2" cy="2" r=".9" fill="var(--pl-grass-dot)"/><circle cx="5.5" cy="5.5" r=".9" fill="var(--pl-grass-dot)"/></pattern><pattern id="pl-soil" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="6" height="6" fill="var(--pl-soil)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--pl-soil-line)" stroke-width="1.4"/></pattern><marker id="pl-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--pl-ink)"/></marker></defs>`
  const list = sh.rooms
  // fills
  for (const r of list) {
    if (r.t === 'none') continue
    o += `<path d="${r.poly ? pp(r.poly) : rp(r.r!)}" fill="${TYPE[r.t] ?? 'none'}"/>`
  }
  // the plan's own extras: house outline on the site, garden, posts, floor below
  o += marks('under')
  for (const i of list) if (i.dash && i.r) o += `<path d="${rp(i.r)}" fill="none" stroke="var(--pl-acc)" stroke-dasharray="4 3"/>`
  o += marks('boundary')
  if (opt.grid) {
    for (let x = Math.ceil(bx0); x <= bx1; x++) o += ln([x, by0], [x, by1], 'grid')
    for (let y = Math.ceil(by0); y <= by1; y++) o += ln([bx0, y], [bx1, y], 'grid')
  }
  // furniture
  if (opt.furn && sh.furn)
    for (const f of sh.furn) {
      const v = f.slice(1) as number[]
      if (f[0] === 'r') o += `<path d="${rp(v as Rect)}" class="fu"/>`
      else if (f[0] === 'c') {
        const [cx, cy] = P(v[0], v[1])
        o += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(v[2] * s)}" class="fu"/>`
      } else o += ln([v[0], v[1]], [v[2], v[3]], 'fl')
    }
  // stairs and other over-furniture linework
  o += marks('over')
  // walls, doors, windows
  if (!sh.site) {
    for (const r of list) o += r.w === 0 ? `<path d="${rp(r.r!)}" class="zone"/>` : `<path d="${r.poly ? pp(r.poly) : rp(r.r!)}" class="wall" stroke-width="${f1(0.12 * s)}"/>`
    if (sh.outline) o += `<path d="${pp(sh.outline)}" class="wall" stroke-width="${f1(0.28 * s)}"/>`
    for (const d of sh.doors ?? []) {
      if (d.k) {
        o += ln(d.a!, d.b!, 'gap', 0.36 * s)
        if (d.k === 'slide') {
          const a = d.a!
          const b = d.b!
          const v = a[0] === b[0]
          const off = 0.06
          const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
          o += v
            ? ln([a[0] - off, a[1]], [m[0] - off, m[1] + 0.1], 'gl') + ln([a[0] + off, m[1] - 0.1], [b[0] + off, b[1]], 'gl')
            : ln([a[0], a[1] - off], [m[0] + 0.1, m[1] - off], 'gl') + ln([m[0] - 0.1, a[1] + off], [b[0], b[1] + off], 'gl')
        }
        if (d.k === 'roller') o += ln(d.a!, d.b!, 'above', 2)
        continue
      }
      const Hh = d.h!
      const w = d.w!
      const E: Pt = d.ax === 'x' ? [Hh[0] + d.d! * w, Hh[1]] : [Hh[0], Hh[1] + d.d! * w]
      const L: Pt = d.ax === 'x' ? [Hh[0], Hh[1] + d.s! * w] : [Hh[0] + d.s! * w, Hh[1]]
      const [hx, hy] = P(...Hh)
      const [ex, ey] = P(...E)
      const [lx, ly] = P(...L)
      const cr = (ex - hx) * (ly - hy) - (ey - hy) * (lx - hx)
      o += ln(Hh, E, 'gap', 0.36 * s) + `<line x1="${f1(hx)}" y1="${f1(hy)}" x2="${f1(lx)}" y2="${f1(ly)}" class="leaf"/><path d="M${f1(ex)},${f1(ey)}A${f1(w * s)},${f1(w * s)} 0 0 ${cr > 0 ? 1 : 0} ${f1(lx)},${f1(ly)}" class="swing"/>`
    }
    for (const wn of sh.wins ?? []) {
      const h = wn.a[1] === wn.b[1]
      const t = 0.11
      o += ln(wn.a, wn.b, 'gap', 0.3 * s)
      o += h
        ? ln([wn.a[0], wn.a[1] - t], [wn.b[0], wn.b[1] - t], 'wl') + ln([wn.a[0], wn.a[1] + t], [wn.b[0], wn.b[1] + t], 'wl')
        : ln([wn.a[0] - t, wn.a[1]], [wn.b[0] - t, wn.b[1]], 'wl') + ln([wn.a[0] + t, wn.a[1]], [wn.b[0] + t, wn.b[1]], 'wl')
      o += ln(wn.a, wn.b, 'gl', wn.k ? 3 : 2)
    }
  }
  // selection
  const selItem = list.find((r) => r.id === sel)
  if (selItem) o += `<path d="${selItem.poly ? pp(selItem.poly) : rp(selItem.r!)}" class="sel"/>`
  // labels: names, then size and area if they fit
  const cw = (c: string) => (c === ' ' ? 0.28 : c === '.' || c === '·' ? 0.3 : /[0-9]/.test(c) ? 0.56 : c === 'm' ? 0.86 : c === '²' ? 0.36 : /[A-Z]/.test(c) ? 0.66 : 0.56)
  const tw = (t: string, fs: number) => [...t].reduce((a, c) => a + cw(c), 0) * fs
  // Each room tries its fullest label first, then simpler ones, and takes the first that
  // doesn't run into a label already placed (narrow rooms on a turned phone drawing).
  const placed: Array<{ x0: number; y0: number; x1: number; y1: number }> = []
  const blockOf = (cx: number, y0: number, lines: Array<[string, string]>) => {
    const w = Math.max(...lines.map(([t, c]) => tw(t, c === 'rn' ? 14 : 13))) * 1.08
    return { x0: cx - w / 2, x1: cx + w / 2, y0: y0 - 13, y1: y0 + (lines.length - 1) * 16 + 4 }
  }
  const clashes = (b: { x0: number; y0: number; x1: number; y1: number }) => placed.some((q) => b.x0 < q.x1 && q.x0 < b.x1 && b.y0 < q.y1 && q.y0 < b.y1)
  for (const r of list) {
    if (r.nl || r.ref || !r.n) continue
    const B = bbox((r.r ?? r.bb)!)
    const centre: Pt = [B.x + B.w / 2, B.y + B.h / 2]
    const spots: Pt[] = r.lp ? [P(r.lp[0], r.lp[1]), centre] : [centre]
    const plain = sh.site || r.out
    const sz = plain ? '' : size(r.r!)
    const ar = plain ? '' : `${f1(area(r.r!))} m²`
    const room = B.w - 4
    let name = r.n
    if (tw(name, 14) > room) name = r.s || ''
    if (name && tw(name, 14) > room) name = ''
    if (!name) continue
    const lines: Array<[string, string]> = [[name, 'rn']]
    if (sz) {
      const one = r.lab || `${sz} · ${ar}`
      if (tw(one, 13) <= room && B.h >= 40) lines.push([one, 'rd'])
      else if (r.lab) {
        /* custom label that doesn't fit: name only */
      } else if (tw(`${sz} m`, 13) <= room && B.h >= 58) lines.push([`${sz} m`, 'rd'], [ar, 'rd'])
      else if (tw(`${sz} m`, 13) <= room && B.h >= 40) lines.push([`${sz} m`, 'rd'])
    }
    const options: Array<Array<[string, string]>> = [lines]
    if (lines.length > 1) options.push([lines[0]])
    if (r.s && r.s !== name) options.push([[r.s, 'rn']])
    let done = false
    for (const opt of options) {
      for (const [cx, cy] of spots) {
        const y0 = cy - (opt.length - 1) * 8 + 5
        const block = blockOf(cx, y0, opt)
        if (clashes(block)) continue
        placed.push(block)
        opt.forEach(([t, c], i) => {
          o += `<text x="${f1(cx)}" y="${f1(y0 + i * 16)}" text-anchor="middle" class="${c}">${esc(t)}</text>`
        })
        done = true
        break
      }
      if (done) break
    }
  }
  for (const l of sh.labels ?? []) {
    const [x, y] = rot && l.rp ? P(l.rp[0], l.rp[1]) : P(l.x + (rot ? 0 : l.dx || 0), l.y + (l.dy || 0))
    o += `<text x="${f1(x)}" y="${f1(y + (l.sub ? -3 : 4))}" text-anchor="${rot ? 'middle' : l.a || 'middle'}" class="${l.c}">${esc(l.t)}</text>`
    if (l.sub) o += `<text x="${f1(x)}" y="${f1(y + 13)}" text-anchor="middle" class="rd">${esc(l.sub)}</text>`
  }
  // dimensions
  if (opt.dim)
    for (const d of sh.dims ?? []) {
      o += ln(d.a, d.b, 'dim')
      const h = d.a[1] === d.b[1]
      const tk = 0.25
      for (const p of [d.a, d.b])
        o += ln([p[0] - tk, p[1] + tk], [p[0] + tk, p[1] - tk], 'dim', 2) + (h ? ln([p[0], p[1] - 0.4], [p[0], p[1] + 0.4], 'dim') : ln([p[0] - 0.4, p[1]], [p[0] + 0.4, p[1]], 'dim'))
      const m: Pt = [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2]
      const [x, y] = P(m[0], m[1])
      const vert = rot ? h : !h
      const lbl = vert ? `transform="rotate(-90 ${f1(x)} ${f1(y)})"` : ''
      o += `<text x="${f1(x)}" y="${f1(y - 6)}" text-anchor="middle" class="dimt" ${lbl}>${esc(d.t)}</text>`
    }
  // tap targets
  for (const r of list) {
    if (r.ns || (r.t === 'none' && !r.note && !r.ref)) continue
    const target = r.ref ? list.find((x) => x.id === r.ref) : r
    o += `<path d="${r.poly ? pp(r.poly) : rp((r.r ?? r.bb)!)}" class="hit" data-id="${esc(r.ref || r.id)}"><title>${esc(target?.n ?? '')}</title></path>`
  }
  // north point and scale bar
  const [n0x, n0y] = P(0, 0)
  const [n1x, n1y] = P(0, -1)
  const L = Math.hypot(n1x - n0x, n1y - n0y)
  const ux = (n1x - n0x) / L
  const uy = (n1y - n0y) / L
  const ncx = W - 30
  const ncy = H - 24
  o += `<g transform="translate(${f1(ncx)},${f1(ncy)})"><circle r="17" fill="var(--pl-paper)" stroke="var(--pl-rule)"/><path d="M${f1(ux * 14)},${f1(uy * 14)}L${f1(-uy * 6 - ux * 8)},${f1(ux * 6 - uy * 8)}L${f1(uy * 6 - ux * 8)},${f1(-ux * 6 - uy * 8)}Z" fill="var(--pl-acc)"/><text x="-26" y="5" text-anchor="end" class="rn">N</text></g>`
  const sm = sh.scale ?? 5
  const sx = 16
  const sy = H - 16
  o += `<g><rect x="${sx}" y="${f1(sy - 6)}" width="${f1((sm / 2) * s)}" height="6" fill="var(--pl-ink)"/><rect x="${f1(sx + (sm / 2) * s)}" y="${f1(sy - 6)}" width="${f1((sm / 2) * s)}" height="6" fill="none" stroke="var(--pl-ink)"/><text x="${sx}" y="${f1(sy - 12)}" class="rd">0</text><text x="${f1(sx + sm * s)}" y="${f1(sy - 12)}" text-anchor="middle" class="rd">${sm} m</text><text x="${f1(sx + sm * s + 26)}" y="${f1(sy - 1)}" class="rd">scale bar</text></g>`
  return { svg: o, H }
}
