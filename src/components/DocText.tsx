import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconBullets, IconChecklist, IconHeading, IconIndent, IconOutdent, type Icon } from '../icons'
import { useFormatBar } from '../lib/format'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'

/*
 * Writing for notes and reviews. The text is stored as plain lines with light
 * markup, so it syncs, searches and exports cleanly:
 *   "# Heading"   "- Bullet"   "[ ] To do" / "[x] Done"   two spaces per indent
 * While you type, it's a plain text box that carries bullets and indents onto
 * the next line. The rest of the time it reads as a tidy document, and
 * checkboxes can be ticked with a tap.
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

function inline(text: string): ReactNode {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return parts.map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : <Fragment key={i}>{p}</Fragment>))
}

/** Read-only rendering (also used for "last quarter" notes). */
export function DocView({ text, onToggle, placeholder }: { text: string; onToggle?: (index: number) => void; placeholder?: string }) {
  if (!text.trim()) return <p className="doc-empty">{placeholder ?? 'Nothing written'}</p>
  return (
    <div className="doc">
      {text.split('\n').map((raw, i) => {
        const l = parseLine(raw)
        const style = { paddingLeft: `${l.indent * 20}px` }
        if (!l.text.trim() && l.kind !== 'check') return <div key={i} className="doc-gap" />
        if (l.kind === 'h') return <h3 key={i} className="doc-h">{inline(l.text)}</h3>
        if (l.kind === 'check') {
          return (
            <div key={i} className={cx('doc-line doc-check', l.done && 'is-done')} style={style}>
              <button
                type="button"
                className="doc-box"
                role="checkbox"
                aria-checked={l.done}
                aria-label={l.text || 'Checklist item'}
                disabled={!onToggle}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggle?.(i)
                }}
              >
                {l.done && (
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              <span>{inline(l.text)}</span>
            </div>
          )
        }
        return (
          <div
            key={i}
            className={cx('doc-line', l.kind === 'bullet' && 'doc-bullet', l.kind === 'bullet' && `bullet-lvl-${Math.min(l.indent, 2)}`)}
            style={l.kind === 'bullet' ? { marginLeft: `${18 + l.indent * 20}px` } : style}
          >
            {inline(l.text)}
          </div>
        )
      })}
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
  const caretAfter = useRef<number | null>(null)
  const formatOpen = useFormatBar((f) => f.open)

  // Phone back button: Android closes the keyboard without telling the page, so
  // when the keyboard goes away while writing, finish editing (like tapping Done).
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
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
    if (caretAfter.current !== null) {
      el.setSelectionRange(caretAfter.current, caretAfter.current)
      caretAfter.current = null
    }
  }, [value, editing])

  useLayoutEffect(() => {
    if (editing && ref.current && document.activeElement !== ref.current) {
      ref.current.focus({ preventScroll: !startEditing })
      if (!startEditing) {
        const end = ref.current.value.length
        ref.current.setSelectionRange(end, end)
      }
    }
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

  const toggleLine = (index: number) => {
    const lines = value.split('\n')
    const l = parseLine(lines[index])
    lines[index] = rebuild({ ...l, done: !l.done })
    onChange(lines.join('\n'))
  }

  if (!editing) {
    return (
      <div
        className={cx('doc-text', className)}
        role="button"
        tabIndex={0}
        aria-label={`${label}: tap to edit`}
        onClick={() => setEditing(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setEditing(true)
        }}
      >
        <DocView text={value} onToggle={toggleLine} placeholder={placeholder} />
      </div>
    )
  }

  return (
    <div className={cx('doc-text is-editing', className)}>
      {formatOpen && (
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
      <textarea
        ref={ref}
        className="doc-input"
        value={value}
        rows={3}
        aria-label={label}
        placeholder={'Write here. Start a line with - for a bullet or [ ] for a checkbox.'}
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
    </div>
  )
}
