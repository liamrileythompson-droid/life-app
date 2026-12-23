import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose, IconSearch, type Icon } from '../icons'
import { useBackHandler } from '../lib/back'
import { useJumpStore } from '../lib/jump'
import { cx } from '../lib/util'
import { PAGES } from '../pages/registry'
import { useStore, type PageId } from '../store'
import type { BibleBook } from '../pages/bible/books'
import { usePresence } from './overlays'

/*
 * Search everything: tasks, notes, prayers, stories, people, books, topics, Bible books
 * and pages, from one box. Ctrl/⌘+K on desktop (or the sidebar's Search); on a phone,
 * Search at the top of More. Picking a result goes to its page and opens it.
 */

interface Hit {
  key: string
  page: PageId | null
  id: string | null
  title: string
  /** Where it lives or what it is, e.g. "Long term" or "Answered". */
  meta: string
  /** A short excerpt around the match in the body, if the title didn't match. */
  snippet: string
  score: number
}

interface Group {
  page: PageId | 'pages'
  label: string
  icon: Icon | null
  hits: Hit[]
}

const PER_GROUP = 5
const RECENT_KEY = 'life.searchRecent'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Every word must appear somewhere; title matches (and starts of words) rank higher. */
function scoreOf(words: string[], title: string, body: string): { score: number; snippet: string } | null {
  if (!words.length) return null
  const t = norm(title)
  const b = norm(body)
  let score = 0
  for (const w of words) {
    const ti = t.indexOf(w)
    if (ti >= 0) {
      score += ti === 0 ? 30 : /\W/.test(t[ti - 1] ?? ' ') ? 20 : 12
      continue
    }
    if (b.indexOf(w) >= 0) {
      score += 4
      continue
    }
    return null
  }
  if (t === words.join(' ')) score += 40
  // Excerpt from the body when a word only matched there.
  let snippet = ''
  const first = words.find((w) => !t.includes(w))
  if (first) {
    const i = b.indexOf(first)
    // Start the excerpt at a word, a little before the match.
    let start = Math.max(0, i - 28)
    if (start > 0) {
      const sp = body.slice(start, i).search(/\s/)
      if (sp >= 0) start += sp + 1
    }
    const raw = body.slice(start, i + first.length + 60).replace(/\s+/g, ' ').replace(/^[#\-\s[\]x]+/, '')
    snippet = (start > 0 ? '…' : '') + raw.trim() + (i + first.length + 60 < body.length ? '…' : '')
  }
  return { score, snippet }
}

/** The text with the searched words highlighted. */
function Marked({ text, words }: { text: string; words: string[] }) {
  if (!words.length || !text) return <>{text}</>
  const n = norm(text)
  const marks: Array<[number, number]> = []
  for (const w of words) {
    let i = n.indexOf(w)
    while (i >= 0 && marks.length < 20) {
      marks.push([i, i + w.length])
      i = n.indexOf(w, i + w.length)
    }
  }
  marks.sort((a, b) => a[0] - b[0])
  const out: ReactNode[] = []
  let at = 0
  for (const [s, e] of marks) {
    if (s < at) continue
    if (s > at) out.push(text.slice(at, s))
    out.push(<mark key={s}>{text.slice(s, e)}</mark>)
    at = e
  }
  out.push(text.slice(at))
  return <>{out.map((x, i) => <Fragment key={i}>{x}</Fragment>)}</>
}

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}
function saveRecent(q: string) {
  const t = q.trim()
  if (t.length < 2) return
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...readRecent().filter((x) => norm(x) !== norm(t))].slice(0, 6)))
  } catch {
    /* private mode */
  }
}

let biblePromise: Promise<BibleBook[]> | null = null
const loadBible = () => (biblePromise ??= import('../pages/bible/books').then((m) => m.BOOKS))

export function GlobalSearch({ open, onClose, pages, onGo }: { open: boolean; onClose: () => void; pages: PageId[]; onGo: (page: PageId) => void }) {
  useBackHandler(open, onClose)
  const { render, shown } = usePresence(open, 200)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<string[]>([])
  const [bible, setBible] = useState<BibleBook[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    setRecent(readRecent())
    if (pages.includes('bible')) void loadBible().then(setBible)
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(t)
  }, [open, pages])

  const tasks = useStore((s) => s.tasks)
  const lists = useStore((s) => s.lists)
  const notes = useStore((s) => s.notes)
  const notebooks = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const prayers = useStore((s) => s.prayers)
  const stories = useStore((s) => s.stories)
  const people = useStore((s) => s.people)
  const books = useStore((s) => s.books)
  const topics = useStore((s) => s.ministryTopics)
  const habits = useStore((s) => s.habits)

  const words = useMemo(() => norm(query).split(/\s+/).filter(Boolean), [query])

  const groups = useMemo<Group[]>(() => {
    if (!words.length) return []
    const has = (p: PageId) => pages.includes(p)
    const out: Group[] = []
    const add = (page: PageId | 'pages', hits: Hit[]) => {
      if (!hits.length) return
      hits.sort((a, b) => b.score - a.score)
      out.push({ page, label: page === 'pages' ? 'Pages' : PAGES[page].label, icon: page === 'pages' ? null : PAGES[page].icon, hits })
    }
    /** `sub` is shown under the title when the body didn't supply an excerpt. */
    const hit = (page: PageId | null, id: string | null, title: string, body: string, meta: string, boost = 0, sub = ''): Hit | null => {
      const r = scoreOf(words, title, body)
      return r ? { key: `${page}:${id ?? title}`, page, id, title: title || 'Untitled', meta, snippet: r.snippet || sub, score: r.score + boost } : null
    }
    const keep = <T,>(xs: Array<T | null>) => xs.filter((x): x is T => !!x)

    add(
      'pages',
      keep(pages.map((p) => hit(p, null, PAGES[p].label, '', 'Go to page', 10))),
    )
    if (has('todo')) {
      const listName = (id: string) => lists.find((l) => l.id === id)?.name ?? 'To-do'
      add(
        'todo',
        keep(tasks.map((t) => hit('todo', t.id, t.title, `${t.notes}\n${t.subtasks.map((x) => x.title).join('\n')}`, t.done ? `${listName(t.list)} · Done` : listName(t.list), t.done ? -15 : 0))),
      )
    }
    if (has('notes')) {
      const place = (n: (typeof notes)[number]) =>
        [notebooks.find((c) => c.id === n.categoryId)?.name, n.sectionId ? sections.find((x) => x.id === n.sectionId)?.name : null].filter(Boolean).join(' · ')
      add('notes', keep(notes.filter((n) => !n.trashedAt).map((n) => hit('notes', n.id, n.title, n.body, place(n), n.pinned ? 2 : 0))))
    }
    if (has('prayer'))
      add(
        'prayer',
        keep(
          prayers.map((p) =>
            hit('prayer', p.id, p.person || p.request, `${p.person ? p.request : ''}\n${p.answered?.note ?? ''}`, p.answered ? 'Answered' : p.recurring === false ? 'One-off' : 'Praying', p.answered ? -5 : 0, p.person ? p.request : ''),
          ),
        ),
      )
    if (has('stories'))
      add('stories', keep(stories.map((s) => hit('stories', s.id, s.title, [...s.who, ...s.what, ...s.where, s.when.note].join(' · '), [...s.who].slice(0, 2).join(', ')))))
    if (has('people'))
      add(
        'people',
        keep(
          people.map((p) => {
            const name = [p.nickname || p.firstName, p.lastName].filter(Boolean).join(' ')
            return hit('people', p.id, name, `${p.firstName} ${p.nickname}\n${p.notes}`, p.status)
          }),
        ),
      )
    if (has('reading')) add('reading', keep(books.map((b) => hit('reading', b.id, b.title, `${b.author}\n${b.notes}`, b.author || (b.status === 'reading' ? 'Reading' : b.status === 'finished' ? 'Finished' : 'Want to read')))))
    if (has('topics')) add('topics', keep(topics.map((t) => hit('topics', t.id, t.name, `${t.category}\n${t.summary}\n${t.passages.map((p) => p.ref).join(' ')}\n${t.notes}`, t.category))))
    if (has('bible'))
      add(
        'bible',
        keep(bible.map((b) => hit('bible', b.id, b.name, `${b.author}\n${b.purpose}\n${b.themes.join(' · ')}\n${b.verses.join(' ')}`, `${b.testament === 'OT' ? 'Old' : 'New'} Testament · ${b.section}`))),
      )
    if (has('habits')) add('habits', keep(habits.filter((h) => !h.archived).map((h) => hit('habits', null, h.name, '', 'Habit'))))
    // Best group first: pages only lead when one is a strong match.
    out.sort((a, b) => b.hits[0].score - a.hits[0].score)
    return out.map((g) => ({ ...g, hits: g.hits.slice(0, PER_GROUP) }))
  }, [words, pages, tasks, lists, notes, notebooks, sections, prayers, stories, people, books, topics, bible, habits])

  const flat = useMemo(() => groups.flatMap((g) => g.hits), [groups])
  const total = flat.length

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector('.gs-hit.is-active')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const pick = (h: Hit) => {
    saveRecent(query)
    onClose()
    if (!h.page) return
    onGo(h.page)
    if (h.id) useJumpStore.getState().jump(h.page, h.id)
  }

  if (!render) return null
  let i = -1
  return createPortal(
    <div className={cx('gs-wrap', shown && 'is-open')} role="dialog" aria-modal="true" aria-label="Search">
      <div className="gs-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="gs-panel">
        <div className="gs-field">
          <IconSearch size={20} />
          <input
            ref={inputRef}
            className="gs-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, notes, prayers, people…"
            aria-label="Search everything"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => (total ? (a + 1) % total : 0))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => (total ? (a - 1 + total) % total : 0))
              } else if (e.key === 'Enter' && flat[active]) {
                e.preventDefault()
                pick(flat[active])
              }
            }}
          />
          {query ? (
            <button type="button" className="gs-clear" aria-label="Clear search" onClick={() => (setQuery(''), inputRef.current?.focus())}>
              <IconClose size={18} />
            </button>
          ) : (
            <button type="button" className="gs-cancel" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>

        <div className="gs-results" ref={listRef}>
          {!words.length &&
            (recent.length ? (
              <div className="gs-group">
                <div className="gs-group-head">Recent searches</div>
                <div className="gs-chips">
                  {recent.map((r) => (
                    <button key={r} type="button" className="gs-chip" onClick={() => (setQuery(r), inputRef.current?.focus())}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="gs-empty">Find anything in Life: a task, a note, a prayer, a person, a book or a Bible book.</p>
            ))}
          {words.length > 0 && !total && <p className="gs-empty">Nothing matches “{query.trim()}”.</p>}
          {groups.map((g) => (
            <div key={g.page} className="gs-group">
              <div className="gs-group-head">
                {g.icon && <g.icon size={15} />}
                {g.label}
              </div>
              {g.hits.map((h) => {
                i++
                const idx = i
                const PageIcon = h.page ? PAGES[h.page].icon : null
                return (
                  <button
                    key={h.key}
                    type="button"
                    className={cx('gs-hit', idx === active && 'is-active')}
                    onMouseMove={() => idx !== active && setActive(idx)}
                    onClick={() => pick(h)}
                  >
                    {g.page === 'pages' && PageIcon && (
                      <span className="gs-hit-icon">
                        <PageIcon size={18} />
                      </span>
                    )}
                    <span className="gs-hit-text">
                      <span className="gs-hit-title">
                        <Marked text={h.title} words={words} />
                      </span>
                      {h.snippet ? (
                        <span className="gs-hit-snippet">
                          <Marked text={h.snippet} words={words} />
                        </span>
                      ) : null}
                    </span>
                    {h.meta && <span className="gs-hit-meta">{h.meta}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <div className="gs-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>Enter</kbd> to open
          </span>
          <span>
            <kbd>Esc</kbd> to close
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
