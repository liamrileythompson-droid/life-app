import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chip, ChipRow, SearchField } from '../../components/controls'
import { DocText } from '../../components/DocText'
import { Screen } from '../../components/overlays'
import { PageHeader } from '../../components/ui'
import { IconBack, IconChevron } from '../../icons'
import { useIsDesktop } from '../../lib/desktop'
import { cx } from '../../lib/util'
import { useStore, type BibleProgress, type TopicStatus } from '../../store'
import { EsvKeyForm, EsvText, useEsvFill } from '../topics/EsvParts'
import type { BibleBook } from './books'
import { useJump } from '../../lib/jump'

/*
 * Bible Overview: every book of the Bible with the key facts worth knowing by
 * heart (author, date, purpose, themes, two key verses in the ESV, outline…),
 * and a status for each so you can track which overviews you've memorised.
 */

const STATUS: Array<{ v: TopicStatus; label: string }> = [
  { v: 'new', label: 'New' },
  { v: 'learning', label: 'Learning' },
  { v: 'memorised', label: 'Memorised' },
]
const RANK: Record<TopicStatus, number> = { new: 1, learning: 2, memorised: 3 }

type SortKey = 'order' | 'section' | 'chapters' | 'status'
const SORT_KEYS: SortKey[] = ['order', 'section', 'chapters', 'status']
interface Prefs {
  sort: SortKey
  desc: boolean
  /** '' = all, 'OT' / 'NT', or a section name. */
  filter: string
}
const PREFS_KEY = 'life.bible'
const readPrefs = (): Prefs => {
  const base: Prefs = { sort: 'order', desc: false, filter: '' }
  try {
    const saved = { ...base, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>) }
    return SORT_KEYS.includes(saved.sort) ? saved : base
  } catch {
    return base
  }
}


/** Your progress on each book, by book id. */
function useProgress() {
  const list = useStore((s) => s.bibleBooks)
  return useMemo(() => new Map<string, BibleProgress>(list.map((b) => [b.id.slice('bible-'.length), b])), [list])
}
const statusOf = (p?: BibleProgress): TopicStatus => (p?.status && RANK[p.status] ? p.status : 'new')

/* ===================== Page ===================== */

export function BiblePage() {
  const [books, setBooks] = useState<BibleBook[] | null>(null)
  const [sections, setSections] = useState<readonly string[]>([])
  const desktop = useIsDesktop()
  const [prefs, setPrefsState] = useState(readPrefs)
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  useJump('bible', setOpenId)
  const progress = useProgress()
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    void import('./books').then((m) => {
      if (!live) return
      setBooks(m.BOOKS)
      setSections(m.SECTIONS)
    })
    return () => {
      live = false
    }
  }, [])

  const setPrefs = (patch: Partial<Prefs>) =>
    setPrefsState((p) => {
      const next = { ...p, ...patch }
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next))
      } catch {
        /* private mode */
      }
      return next
    })

  // On a computer the book replaces the table: start it at the top.
  useLayoutEffect(() => {
    if (desktop && openId) topRef.current?.scrollIntoView({ block: 'start' })
  }, [desktop, openId])

  const index = books?.findIndex((b) => b.id === openId) ?? -1
  const open = books && index >= 0 ? books[index] : null
  const nav = {
    prev: books && index > 0 ? books[index - 1] : null,
    next: books && index >= 0 && index < books.length - 1 ? books[index + 1] : null,
    go: setOpenId,
  }

  if (desktop && open) {
    return (
      <div className="page mt-page mt-desk-topic" ref={topRef}>
        <div className="mt-desk-bar">
          <button type="button" className="mt-back" onClick={() => setOpenId(null)}>
            <IconBack size={18} />
            All books
          </button>
        </div>
        <BookDoc book={open} nav={nav} wide />
      </div>
    )
  }

  const done = books ? books.filter((b) => statusOf(progress.get(b.id)) === 'memorised').length : 0
  return (
    <div className="page mt-page">
      <PageHeader title="Bible Overview" subtitle={books ? `${done} of ${books.length} memorised` : 'Loading…'} />
      {books && <BookTable books={books} sections={sections} prefs={prefs} setPrefs={setPrefs} query={query} setQuery={setQuery} onOpen={setOpenId} />}
      {!desktop && (
        <Screen open={!!open} onClose={() => setOpenId(null)} title={open?.name ?? 'Book'} heading="Book">
          {open && <BookDoc book={open} nav={nav} />}
        </Screen>
      )}
    </div>
  )
}

/* ===================== The table ===================== */

function BookTable({
  books,
  sections,
  prefs,
  setPrefs,
  query,
  setQuery,
  onOpen,
}: {
  books: BibleBook[]
  sections: readonly string[]
  prefs: Prefs
  setPrefs: (p: Partial<Prefs>) => void
  query: string
  setQuery: (q: string) => void
  onOpen: (id: string) => void
}) {
  const progress = useProgress()
  const update = useStore((s) => s.updateBibleBook)
  const order = useMemo(() => new Map(books.map((b, i) => [b.id, i])), [books])

  const inFilter = (b: BibleBook, f: string) => !f || b.testament === f || b.section === f
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (b: BibleBook) =>
      !q || [b.name, b.author, b.date, b.audience, b.purpose, b.christ, ...b.themes, ...b.facts, ...b.verses].some((f) => f.toLowerCase().includes(q))
    const val = (b: BibleBook): string | number => {
      switch (prefs.sort) {
        case 'section':
          return sections.indexOf(b.section)
        case 'chapters':
          return b.chapters
        case 'status':
          return RANK[statusOf(progress.get(b.id))]
        default:
          return order.get(b.id) ?? 0
      }
    }
    const dir = prefs.desc ? -1 : 1
    return books
      .filter((b) => inFilter(b, prefs.filter) && match(b))
      .sort((a, b) => {
        const x = val(a)
        const y = val(b)
        if (x !== y) return (x < y ? -1 : 1) * dir
        return (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
      })
  }, [books, sections, query, prefs.filter, prefs.sort, prefs.desc, progress, order])

  const sortBy = (key: SortKey) => setPrefs(prefs.sort === key ? { desc: !prefs.desc } : { sort: key, desc: key === 'chapters' || key === 'status' })
  const head = (key: SortKey, label: string, className?: string) => (
    <th className={className} aria-sort={prefs.sort === key ? (prefs.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className={cx('mt-sort', prefs.sort === key && 'is-on')} onClick={() => sortBy(key)}>
        {label}
        <span className="mt-sort-mark" aria-hidden="true">
          {prefs.sort === key ? (prefs.desc ? '▼' : '▲') : ''}
        </span>
      </button>
    </th>
  )
  const count = (f: string) => books.filter((b) => inFilter(b, f)).length
  const memorised = (f: string) => books.filter((b) => inFilter(b, f) && statusOf(progress.get(b.id)) === 'memorised').length
  const chip = (f: string, label: string) => (
    <Chip key={f || 'all'} selected={prefs.filter === f} onClick={() => setPrefs({ filter: prefs.filter === f ? '' : f })} count={count(f)}>
      {label}
    </Chip>
  )

  return (
    <div className="mt-sheet">
      <SearchField value={query} onChange={setQuery} placeholder="Search books, authors, themes and verses" />
      <ChipRow scroll>
        {chip('', 'All')}
        {chip('OT', 'Old Testament')}
        {chip('NT', 'New Testament')}
        {sections.map((s) => chip(s, s))}
      </ChipRow>
      {prefs.filter && (
        <p className="bb-progress">
          <span className="num">{memorised(prefs.filter)}</span> of <span className="num">{count(prefs.filter)}</span> memorised in{' '}
          {prefs.filter === 'OT' ? 'the Old Testament' : prefs.filter === 'NT' ? 'the New Testament' : prefs.filter}
        </p>
      )}

      <div className="mt-scroll">
        <table className="mt-table bb-table">
          <thead>
            <tr>
              {head('order', 'Book', 'mt-col-name')}
              {head('section', 'Section', 'bb-col-section')}
              {head('chapters', 'Ch.', 'r bb-col-ch')}
              {head('status', 'Status', 'bb-col-status')}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="mt-row" onClick={() => onOpen(b.id)}>
                <td className="mt-col-name">
                  <button type="button" className="mt-name" onClick={(e) => (e.stopPropagation(), onOpen(b.id))}>
                    <span className="mt-name-text">{b.name}</span>
                    <span className="mt-summary">{b.purpose}</span>
                  </button>
                </td>
                <td className="bb-section bb-col-section">{b.section}</td>
                <td className="r num mt-count">{b.chapters}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <StatusSelect status={statusOf(progress.get(b.id))} className="mt-cell-select" label={`Status for ${b.name}`} onChange={(status) => update(b.id, { status })} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="mt-empty">
                  {query ? `Nothing matches “${query}”.` : 'No books here.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StatusSelect({ status, className, label, onChange }: { status: TopicStatus; className: string; label: string; onChange: (s: TopicStatus) => void }) {
  return (
    <select className={cx(className, 'mt-status', `is-${status}`)} value={status} aria-label={label} onChange={(e) => onChange(e.target.value as TopicStatus)}>
      {STATUS.map((s) => (
        <option key={s.v} value={s.v}>
          {s.label}
        </option>
      ))}
    </select>
  )
}

/* ===================== One book ===================== */

interface Nav {
  prev: BibleBook | null
  next: BibleBook | null
  go: (id: string) => void
}

function BookDoc({ book: b, nav, wide }: { book: BibleBook; nav: Nav; wide?: boolean }) {
  const progress = useProgress().get(b.id)
  const update = useStore((s) => s.updateBibleBook)
  const status = statusOf(progress)

  const main = (
    <>
      <section className="bb-block" aria-label="Purpose">
        <h2 className="mt-h">Purpose</h2>
        <p className="bb-purpose">{b.purpose}</p>
      </section>
      <KeyVerses book={b} progress={progress} />
      <section className="bb-block" aria-label={`Christ in ${b.name}`}>
        <h2 className="mt-h">Christ in {b.name}</h2>
        <p className="bb-text">{b.christ}</p>
      </section>
    </>
  )
  const side = (
    <>
      <section className="bb-block" aria-label="Key facts">
        <h2 className="mt-h">Key facts</h2>
        <dl className="bb-facts">
          {(
            [
              ['Author', b.author],
              ['Date', b.date],
              ['Audience', b.audience],
              ['Setting', b.setting],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="bb-fact">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="bb-block" aria-label="Main themes">
        <h2 className="mt-h">Main themes</h2>
        <ul className="bb-list">
          {b.themes.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section className="bb-block" aria-label="Outline">
        <h2 className="mt-h">Outline</h2>
        <ul className="bb-outline">
          {b.outline.map((o) => {
            // "1–11: Primeval history" → chapters on the left, what happens on the right.
            const m = o.match(/^([\d–\-:, ]+?):\s+(.*)$/)
            return (
              <li key={o}>
                <span className="bb-ch">{m ? m[1] : ''}</span>
                <span>{m ? m[2] : o}</span>
              </li>
            )
          })}
        </ul>
      </section>
      <section className="bb-block" aria-label="Worth remembering">
        <h2 className="mt-h">Worth remembering</h2>
        <ul className="bb-list">
          {b.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>
      <section className="bb-block" aria-label="My notes">
        <h2 className="mt-h">My notes</h2>
        <DocText key={b.id} value={progress?.notes ?? ''} onChange={(notes) => update(b.id, { notes })} label={`Notes on ${b.name}`} placeholder="Tap to add your own notes or memory hooks" headings className="mt-notes-body" />
      </section>
    </>
  )

  return (
    <article className={cx('mt-doc', wide && 'is-wide')}>
      <header className="mt-doc-head">
        <h1 className="bb-title">{b.name}</h1>
        <p className="bb-sub">
          {b.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {b.section} · <span className="num">{b.chapters}</span> chapter{b.chapters === 1 ? '' : 's'}
        </p>
        <div className="mt-meta bb-meta">
          <label className="mt-meta-field">
            <span>Status</span>
            <StatusSelect status={status} className="field-input" label="Status" onChange={(s) => update(b.id, { status: s })} />
          </label>
        </div>
      </header>

      {wide ? (
        <div className="mt-doc-body">
          <div className="bb-col">{main}</div>
          <div className="bb-col">{side}</div>
        </div>
      ) : (
        <div className="mt-doc-body">
          {main}
          {side}
        </div>
      )}

      <nav className="bb-nav" aria-label="Other books">
        {nav.prev ? (
          <button type="button" className="bb-nav-btn" onClick={() => nav.go(nav.prev!.id)}>
            <IconBack size={18} />
            {nav.prev.name}
          </button>
        ) : (
          <span />
        )}
        {nav.next && (
          <button type="button" className="bb-nav-btn is-next" onClick={() => nav.go(nav.next!.id)}>
            {nav.next.name}
            <IconChevron size={18} />
          </button>
        )}
      </nav>
    </article>
  )
}

function KeyVerses({ book: b, progress }: { book: BibleBook; progress?: BibleProgress }) {
  const update = useStore((s) => s.updateBibleBook)
  const saved = progress?.verses ?? {}
  const [changeKey, setChangeKey] = useState(false)
  const missing = b.verses.filter((ref) => !saved[ref])
  const esv = useEsvFill(missing, (ref, text) => {
    const now = useStore.getState().bibleBooks.find((x) => x.id === `bible-${b.id}`)
    update(b.id, { verses: { ...(now?.verses ?? {}), [ref]: text } })
  })
  const anyText = b.verses.some((ref) => saved[ref])

  return (
    <section className="bb-block mt-passages" aria-label="Key verses">
      <h2 className="mt-h">
        Key verses <span className="mt-h-count">ESV</span>
      </h2>
      <ol className="mt-pass-list">
        {b.verses.map((ref) => (
          <li key={ref} className="mt-pass bb-verse">
            <span className="mt-ref">{ref}</span>
            {saved[ref] ? <EsvText text={saved[ref]} /> : esv.busy && esv.key ? <p className="mt-esv-wait">Loading the ESV text…</p> : null}
          </li>
        ))}
      </ol>
      {esv.error && (
        <div className="mt-esv-error" role="alert">
          <span>{esv.error.message}</span>
          {!esv.error.badKey && (
            <button type="button" className="set-action" onClick={esv.retry}>
              Try again
            </button>
          )}
        </div>
      )}
      {esv.missing > 0 && (!esv.key || esv.error?.badKey || changeKey) && <EsvKeyForm onSaved={() => (setChangeKey(false), esv.retry())} />}
      {anyText && (
        <p className="mt-esv-copy">
          {esv.key && !changeKey && (
            <>
              <button type="button" className="mt-esv-change" onClick={() => setChangeKey(true)}>
                Change ESV key
              </button>
            </>
          )}
        </p>
      )}
      {changeKey && esv.missing === 0 && <EsvKeyForm onSaved={() => setChangeKey(false)} />}
    </section>
  )
}
