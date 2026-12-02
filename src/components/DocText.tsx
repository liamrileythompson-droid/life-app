import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconBullets, IconChecklist, IconHeading, IconIndent, IconOutdent, type Icon } from '../icons'
import { useFormatBar } from '../lib/format'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'

/*
 * Writing for notes and reviews. The text is stored as plain lines with light
 * markup, so it syncs, searches and exports cleanly:
 *   "# Heading"   "- Bullet"   "[ ] To do" / "[x] Done"   two spaces per indent
 *
 * It looks exactly the same whether you're reading or typing. The page is drawn
 * from the text character for character (a "- " becomes a yellow dot of the same
 * width, "[ ] " a checkbox), and when you tap in, an invisible text box with the
 * same font and line breaks sits on top to take your typing. Nothing moves, no
 * box appears; only the cursor does.
 */

export interface LineAction {
  label: string
  run: (lineText: string) => void
}

type Kind = 'p' | 'h' | 'bullet' | 'check'
interface Line {
  indent: number
  kind: Kind
  done: boolean
  text: string
}

const LINE = /^([ \t]*)(?:(#{1,2}) |([-*•]) |\[( |x|X)\] )?(.*)$/

export function parseLine(line: string): Line {
  const m = LINE.exec(line)!
  const ws = m[1].replace(/\t/g, '  ').length
  const kind: Kind = m[2] ? 'h' : m[3] ? 'bullet' : m[4] !== undefined ? 'check' : 'p'
  return { indent: Math.floor(ws / 2), kind, done: m[4] === 'x' || m[4] === 'X', text: m[5] }
}

/** The words of a text without its markup (for search, previews and word counts). */
export const plainText = (text: string) =>
  text
    .split('\n')
    .map((l) => parseLine(l).text.replace(/\*\*/g, ''))
    .join('\n')

export const wordCount = (text: string) => (plainText(text).match(/\S+/g) ?? []).length

/** Bold keeps its stars (so widths match the text box), drawn faint, with the words emphasised. */
function inline(text: string, key: string): ReactNode {
  const parts = text.split(/(\*\*.+?\*\*)/g)
  return parts.map((p, i) =>
    /^\*\*.+\*\*$/.test(p) ? (
      <Fragment key={`${key}-${i}`}>
        <span className="mk-dim">**</span>
        <span className="dt-bold">{p.slice(2, -2)}</span>
        <span className="mk-dim">**</span>
      </Fragment>
    ) : (
      <Fragment key={`${key}-${i}`}>{p}</Fragment>
    ),
  )
}

const MARK = /^([ \t]*)(?:(#{1,2} )|([-*•] )|(\[( |x|X)\] ))?([\s\S]*)$/

/**
 * The text drawn as a page. Every character of `text` is here in order (markers
 * included, just restyled), so it lines up exactly with the text box.
 */
function Page({ text, placeholder, onToggle }: { text: string; placeholder?: string; onToggle?: (line: number) => void }) {
  if (!text) return <div className="dt-page is-empty">{placeholder ?? ''}</div>
  const lines = text.split('\n')
  return (
    <div className="dt-page">
      {lines.map((raw, i) => {
        const m = MARK.exec(raw)!
        const [, lead, h, bullet, check, box, rest] = m
        const depth = Math.min(Math.floor(lead.replace(/\t/g, '  ').length / 2), 2)
        const done = box === 'x' || box === 'X'
        let line: ReactNode
        if (h) line = <span className="dt-h"><span className="mk">{h}</span>{inline(rest, `${i}`)}</span>
        else if (bullet)
          line = (
            <>
              {lead}
              <span className={cx('mk mk-bullet', `depth-${depth}`)}>{bullet}</span>
              {inline(rest, `${i}`)}
            </>
          )
        else if (check)
          line = (
            <>
              {lead}
              <span
                className={cx('mk mk-check', done && 'is-done')}
                data-line={i}
                role={onToggle ? 'checkbox' : undefined}
                aria-checked={onToggle ? done : undefined}
                aria-label={onToggle ? rest || 'Checklist item' : undefined}
              >
                {check}
              </span>
              <span className={done ? 'dt-done' : undefined}>{inline(rest, `${i}`)}</span>
            </>
          )
        else line = inline(raw, `${i}`)
        return (
          <Fragment key={i}>
            {line}
            {i < lines.length - 1 ? '\n' : ''}
          </Fragment>
        )
      })}
      {/* A trailing new line needs something to give it height, as the text box does. */}
      {text.endsWith('\n') ? '​' : ''}
    </div>
  )
}

/** Read-only rendering (e.g. last quarter's notes), identical in look to the editor. */
export function DocView({ text, placeholder }: { text: string; placeholder?: string }) {
  if (!text.trim()) return <p className="doc-empty">{placeholder ?? 'Nothing written'}</p>
  return (
    <div className="dt">
      <Page text={text} />
    </div>
  )
}

const lineBounds = (text: string, pos: number): [number, number] => {
  const start = text.lastIndexOf('\n', pos - 1) + 1
  const end = text.indexOf('\n', pos)
  return [start, end < 0 ? text.length : end]
}

const MARKER: Record<Exclude<Kind, 'p'>, string> = { h: '# ', bullet: '- ', check: '[ ] ' }

function rebuild(l: Line) {
  const lead = '  '.repeat(l.indent)
  if (l.kind === 'p') return lead + l.text
  if (l.kind === 'check') return `${lead}[${l.done ? 'x' : ' '}] ${l.text}`
  if (l.kind === 'h') return `# ${l.text}`
  return lead + MARKER[l.kind] + l.text
}

/** Where in the text a tap landed (character offset), using the page's own layout. */
function offsetAt(root: HTMLElement, x: number, y: number): number | null {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  let node: Node | null = null
  let off = 0
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y)
    if (p) ((node = p.offsetNode), (off = p.offset))
  } else if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y)
    if (r) ((node = r.startContainer), (off = r.startOffset))
  }
  if (!node || !root.contains(node)) return null
  let total = 0
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (t === node) return total + off
    total += t.textContent?.length ?? 0
  }
  return null
}

export function DocText({
  value,
  onChange,
  label,
  placeholder = 'Tap to write',
  startEditing = false,
  headings = false,
  actions = [],
  className,
}: {
  value: string
  onChange: (text: string) => void
  label: string
  placeholder?: string
  startEditing?: boolean
  headings?: boolean
  actions?: LineAction[]
  className?: string
}) {
  const [editing, setEditing] = useState(startEditing)
  const ref = useRef<HTMLTextAreaElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const caretAfter = useRef<number | null>(null)
  const startAt = useRef<number | null>(null)
  const formatOpen = useFormatBar((f) => f.open)

  // Phone back button: Android closes the keyboard without telling the page, so
  // when the keyboard goes away while writing, finish editing.
  useEffect(() => {
    const vv = window.visualViewport
    if (!editing || !vv) return
    let last = vv.height
    const onResize = () => {
      if (vv.height - last > 120 && document.activeElement === ref.current) ref.current?.blur()
      last = vv.height
    }
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [editing])

  useLayoutEffect(() => {
    const el = ref.current
    if (el && caretAfter.current !== null) {
      el.setSelectionRange(caretAfter.current, caretAfter.current)
      caretAfter.current = null
    }
  }, [value])

  useLayoutEffect(() => {
    const el = ref.current
    if (!editing || !el || document.activeElement === el) return
    el.focus({ preventScroll: true })
    const at = startAt.current ?? (startEditing ? 0 : el.value.length)
    el.setSelectionRange(at, at)
    startAt.current = null
    // Only when switching into editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  const set = (next: string, caret: number) => {
    caretAfter.current = caret
    onChange(next)
  }

  /** Keeps bullets, checklists and indents going on a new line; Enter on an empty item ends the list. */
  const onInput = (next: string, caret: number) => {
    const prev = value
    const inserted = next.length === prev.length + 1 && next[caret - 1] === '\n' && next.slice(0, caret - 1) + next.slice(caret) === prev
    if (!inserted) return onChange(next)
    const [ls] = lineBounds(prev, caret - 1)
    const line = prev.slice(ls, caret - 1)
    const restOfLine = prev.slice(caret - 1, lineBounds(prev, caret - 1)[1])
    const l = parseLine(line)
    if (l.kind === 'p' && l.indent === 0) return onChange(next)
    if (l.kind === 'h') return onChange(next)
    if (!l.text.trim() && !restOfLine.trim()) {
      // An empty item: step out one level, or end the list.
      const out = l.indent > 0 ? { ...l, indent: l.indent - 1 } : { ...l, kind: 'p' as Kind, indent: 0 }
      const replaced = rebuild(out)
      return set(prev.slice(0, ls) + replaced + prev.slice(ls + line.length), ls + replaced.length)
    }
    const lead = '  '.repeat(l.indent) + (l.kind === 'p' ? '' : l.kind === 'check' ? '[ ] ' : MARKER[l.kind])
    set(next.slice(0, caret) + lead + next.slice(caret), caret + lead.length)
  }

  const currentLine = () => {
    const el = ref.current
    const pos = el ? el.selectionStart : value.length
    const [s, e] = lineBounds(value, pos)
    return { s, e, pos, line: parseLine(value.slice(s, e)) }
  }

  const transform = (fn: (l: Line) => Line) => {
    const { s, e, pos } = currentLine()
    const before = value.slice(s, e)
    const after = rebuild(fn(parseLine(before)))
    set(value.slice(0, s) + after + value.slice(e), Math.max(s, pos + after.length - before.length))
  }

  const toggleLine = (index: number) => {
    const lines = value.split('\n')
    const l = parseLine(lines[index])
    lines[index] = rebuild({ ...l, done: !l.done })
    onChange(lines.join('\n'))
  }

  const tool = (I: Icon, title: string, run: () => void) => (
    <button
      type="button"
      className="doc-tool"
      aria-label={title}
      title={title}
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <I size={20} />
    </button>
  )

  /** Reading: tap a checkbox to tick it, anywhere else to start typing right there. */
  const onPageClick = (e: React.MouseEvent) => {
    const box = (e.target as Element).closest('.mk-check') as HTMLElement | null
    if (box && box.dataset.line) {
      toggleLine(Number(box.dataset.line))
      return
    }
    const at = pageRef.current ? offsetAt(pageRef.current, e.clientX, e.clientY) : null
    startAt.current = at === null ? value.length : Math.min(at, value.length)
    setEditing(true)
  }

  return (
    <div className={cx('doc-text', editing && 'is-editing', className)}>
      {editing && formatOpen && (
        <div className="doc-toolbar" role="toolbar" aria-label="Formatting">
          {headings && tool(IconHeading, 'Heading', () => transform((l) => ({ ...l, kind: l.kind === 'h' ? 'p' : 'h', indent: 0 })))}
          {tool(IconBullets, 'Bullet', () => transform((l) => ({ ...l, kind: l.kind === 'bullet' ? 'p' : 'bullet' })))}
          {tool(IconChecklist, 'Checkbox', () => transform((l) => ({ ...l, kind: l.kind === 'check' ? 'p' : 'check', done: false })))}
          {tool(IconOutdent, 'Move left', () => transform((l) => ({ ...l, indent: Math.max(0, l.indent - 1) })))}
          {tool(IconIndent, 'Move right', () => transform((l) => ({ ...l, indent: Math.min(6, l.indent + 1) })))}
          <span className="doc-tool-gap" />
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className="doc-tool doc-tool-text"
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const text = currentLine().line.text.replace(/\*\*/g, '').replace(/:\s*$/, '').trim()
                if (!text) return toast('Put the cursor on a line first')
                a.run(text)
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
      <div
        className="dt"
        ref={pageRef}
        onClick={editing ? undefined : onPageClick}
        role={editing ? undefined : 'button'}
        tabIndex={editing ? undefined : 0}
        aria-label={editing ? undefined : `${label}: tap to edit`}
        onKeyDown={editing ? undefined : (e) => e.key === 'Enter' && setEditing(true)}
      >
        <Page text={value} placeholder={placeholder} onToggle={editing ? undefined : toggleLine} />
        {editing && (
          <textarea
            ref={ref}
            className="dt-input"
            value={value}
            aria-label={label}
            spellCheck
            onChange={(e) => onInput(e.target.value, e.target.selectionStart)}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault()
                transform((l) => ({ ...l, indent: e.shiftKey ? Math.max(0, l.indent - 1) : Math.min(6, l.indent + 1) }))
              }
              if (e.key === 'Escape') ref.current?.blur()
            }}
          />
        )}
      </div>
    </div>
  )
}
