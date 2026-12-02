/*
 * Turns a OneNote page (the HTML Microsoft returns) into Life's note text:
 * "# " headings, "- " bullets (two spaces per level), "[ ] " / "[x] " to-dos,
 * **bold**, and plain paragraphs. Images and attachments stay in OneNote; the
 * page notes how many were left behind.
 */

const BLOCK = new Set(['P', 'DIV', 'UL', 'OL', 'LI', 'TABLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE', 'BLOCKQUOTE'])

function isBold(el: Element) {
  if (el.tagName === 'B' || el.tagName === 'STRONG') return true
  const style = el.getAttribute('style') ?? ''
  return /font-weight:\s*(bold|[6-9]00)/i.test(style)
}

/** Text of inline content, keeping bold. Nested lists are left to the caller. */
function inline(node: Node): string {
  let out = ''
  node.childNodes.forEach((c) => {
    if (c.nodeType === Node.TEXT_NODE) out += (c.textContent ?? '').replace(/\s+/g, ' ')
    else if (c.nodeType === Node.ELEMENT_NODE) {
      const el = c as Element
      if (el.tagName === 'UL' || el.tagName === 'OL' || el.tagName === 'TABLE') return
      if (el.tagName === 'BR') out += ' '
      else if (el.tagName === 'IMG' || el.tagName === 'OBJECT') return
      else {
        const t = inline(el)
        out += isBold(el) && t.trim() ? `**${t.trim()}** ` : t
      }
    }
  })
  return out
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\*\*\s*\*\*/g, '').trim()

export function oneNoteHtmlToText(html: string): { text: string; images: number } {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const lines: string[] = []
  const images = doc.body.querySelectorAll('img, object').length
  const lead = (n: number) => '  '.repeat(n)

  const todo = (el: Element) => {
    const tag = el.getAttribute('data-tag') ?? ''
    if (!/to-do/.test(tag)) return null
    return /completed/.test(tag) ? '[x] ' : '[ ] '
  }

  const list = (el: Element, depth: number) => {
    for (const li of Array.from(el.children)) {
      if (li.tagName === 'UL' || li.tagName === 'OL') {
        list(li, depth + 1)
        continue
      }
      if (li.tagName !== 'LI') continue
      const t = tidy(inline(li))
      if (t) lines.push(lead(depth) + (todo(li) ?? '- ') + t)
      for (const sub of Array.from(li.children)) if (sub.tagName === 'UL' || sub.tagName === 'OL') list(sub, depth + 1)
    }
  }

  const walk = (el: Element, depth: number) => {
    for (const c of Array.from(el.children)) {
      const tag = c.tagName
      if (/^H[1-6]$/.test(tag)) {
        const t = tidy(inline(c))
        if (t) lines.push('', `# ${t}`)
      } else if (tag === 'UL' || tag === 'OL') list(c, depth)
      else if (tag === 'TABLE') {
        for (const tr of Array.from(c.querySelectorAll('tr'))) {
          const cells = Array.from(tr.children)
            .map((td) => tidy(td.textContent ?? ''))
            .filter(Boolean)
          if (cells.length) lines.push(lead(depth) + '- ' + cells.join(' | '))
        }
      } else if (tag === 'P' || tag === 'PRE' || tag === 'BLOCKQUOTE') {
        const t = tidy(inline(c))
        const box = todo(c)
        if (t) lines.push(lead(depth) + (box ?? '') + t)
        else if (lines.length && lines[lines.length - 1] !== '') lines.push('')
      } else if (Array.from(c.children).some((x) => BLOCK.has(x.tagName))) walk(c, depth)
      else {
        const t = tidy(inline(c))
        if (t) lines.push(lead(depth) + t)
      }
    }
  }
  walk(doc.body, 0)

  // No runs of blank lines, none at the start or end.
  const out: string[] = []
  for (const l of lines) if (l.trim() || (out.length && out[out.length - 1].trim())) out.push(l)
  while (out.length && !out[out.length - 1].trim()) out.pop()
  if (images) out.push('', `(${images} image${images === 1 ? '' : 's'} or attachment${images === 1 ? '' : 's'} left in OneNote)`)
  return { text: out.join('\n'), images }
}
