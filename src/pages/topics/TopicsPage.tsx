import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AutoTextarea, Chip, ChipRow, SearchField } from '../../components/controls'
import { DocText, plainText } from '../../components/DocText'
import { Confirm, Screen } from '../../components/overlays'
import { Button, IconButton, PageHeader } from '../../components/ui'
import { IconBack, IconCheck, IconEdit, IconExternal, IconPlus, IconTrash } from '../../icons'
import { useIsDesktop } from '../../lib/desktop'
import { cx } from '../../lib/util'
import { useStore, type MinistryTopic, type TopicPassage, type TopicStatus } from '../../store'

/*
 * Ministry Topics: a sortable, filterable table of topics. Open one for the key
 * Bible passages on it (each opens in your Bible version) and background notes
 * such as the main views. Status and "last taught" can be changed right in the
 * table. Starter topics are added the first time the page opens.
 */

const STATUS: Array<{ v: TopicStatus; label: string }> = [
  { v: 'idea', label: 'Idea' },
  { v: 'studying', label: 'Studying' },
  { v: 'ready', label: 'Ready' },
  { v: 'taught', label: 'Taught' },
]
const STATUS_RANK: Record<string, number> = { idea: 1, studying: 2, ready: 3, taught: 4 }
const VERSIONS = ['NIV', 'ESV', 'NKJV', 'CSB', 'NLT', 'NASB', 'KJV']

type SortKey = 'name' | 'category' | 'passages' | 'status' | 'lastTaught'
interface Prefs {
  sort: SortKey
  desc: boolean
  category: string
  version: string
}
const PREFS_KEY = 'life.topics'
const readPrefs = (): Prefs => {
  const base: Prefs = { sort: 'category', desc: false, category: '', version: 'NIV' }
  try {
    return { ...base, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>) }
  } catch {
    return base
  }
}
function usePrefs() {
  const [prefs, setPrefsState] = useState(readPrefs)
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
  return [prefs, setPrefs] as const
}

/** Bible Gateway link for a reference, in the chosen version. */
const bibleUrl = (ref: string, version: string) =>
  `https://www.biblegateway.com/passage/?search=${encodeURIComponent(ref.replace(/[–—]/g, '-'))}&version=${encodeURIComponent(version)}`

function useCategories() {
  const topics = useStore((s) => s.ministryTopics)
  return useMemo(() => {
    const seen = new Map<string, number>()
    for (const t of topics) if (t.category.trim()) seen.set(t.category.trim(), (seen.get(t.category.trim()) ?? 0) + 1)
    return [...seen.entries()].map(([name, count]) => ({ name, count }))
  }, [topics])
}

/* ===================== Page ===================== */

export function TopicsPage() {
  const topics = useStore((s) => s.ministryTopics)
  const seeded = useStore((s) => !!s.stamps['seed:topics'])
  const seed = useStore((s) => s.seedTopics)
  const desktop = useIsDesktop()
  const [prefs, setPrefs] = usePrefs()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  // Starter topics, once (loaded only when needed).
  useEffect(() => {
    if (!seeded) void import('./seed').then((m) => seed(m.SEED_TOPICS))
  }, [seeded, seed])

  const open = topics.find((t) => t.id === openId)
  const topRef = useRef<HTMLDivElement>(null)
  // On a computer the topic replaces the table: start it at the top.
  useLayoutEffect(() => {
    if (desktop && openId) topRef.current?.scrollIntoView({ block: 'start' })
  }, [desktop, openId])

  if (desktop && open) {
    return (
      <div className="page mt-page mt-desk-topic" ref={topRef}>
        <div className="mt-desk-bar">
          <button type="button" className="mt-back" onClick={() => setOpenId(null)}>
            <IconBack size={18} />
            All topics
          </button>
        </div>
        <TopicDoc topic={open} version={prefs.version} onVersion={(version) => setPrefs({ version })} onDeleted={() => setOpenId(null)} wide />
      </div>
    )
  }

  return (
    <div className="page mt-page">
      <PageHeader title="Ministry Topics" subtitle={`${topics.length} topic${topics.length === 1 ? '' : 's'}`} />
      <TopicTable prefs={prefs} setPrefs={setPrefs} query={query} setQuery={setQuery} onOpen={setOpenId} />
      {!desktop && (
        <Screen open={!!open} onClose={() => setOpenId(null)} title={open?.name || 'Topic'} heading="Topic">
          {open && <TopicDoc topic={open} version={prefs.version} onVersion={(version) => setPrefs({ version })} onDeleted={() => setOpenId(null)} />}
        </Screen>
      )}
    </div>
  )
}

/* ===================== The table ===================== */

function TopicTable({
  prefs,
  setPrefs,
  query,
  setQuery,
  onOpen,
}: {
  prefs: Prefs
  setPrefs: (p: Partial<Prefs>) => void
  query: string
  setQuery: (q: string) => void
  onOpen: (id: string) => void
}) {
  const topics = useStore((s) => s.ministryTopics)
  const update = useStore((s) => s.updateTopic)
  const addTopic = useStore((s) => s.addTopic)
  const categories = useCategories()
  const [newName, setNewName] = useState('')
  const category = categories.some((c) => c.name === prefs.category) ? prefs.category : ''

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (t: MinistryTopic) =>
      !q ||
      [t.name, t.category, t.summary, plainText(t.notes), ...t.passages.flatMap((p) => [p.ref, p.note])].some((f) => f.toLowerCase().includes(q))
    const val = (t: MinistryTopic): string | number => {
      switch (prefs.sort) {
        case 'passages':
          return t.passages.length
        case 'status':
          return STATUS_RANK[t.status ?? ''] ?? 0
        case 'lastTaught':
          return t.lastTaught ?? ''
        case 'category':
          return t.category.toLowerCase()
        default:
          return t.name.toLowerCase()
      }
    }
    const dir = prefs.desc ? -1 : 1
    return topics
      .filter((t) => (!category || t.category.trim() === category) && match(t))
      .sort((a, b) => {
        const x = val(a)
        const y = val(b)
        if (x !== y) return (x < y ? -1 : 1) * dir
        return a.name.localeCompare(b.name)
      })
  }, [topics, query, category, prefs.sort, prefs.desc])

  const sortBy = (key: SortKey) => setPrefs(prefs.sort === key ? { desc: !prefs.desc } : { sort: key, desc: key === 'lastTaught' || key === 'passages' })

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

  const add = () => {
    const name = newName.trim()
    if (!name) return
    const id = addTopic(name, category || categories[0]?.name || 'General')
    setNewName('')
    onOpen(id)
  }

  return (
    <div className="mt-sheet">
      <SearchField value={query} onChange={setQuery} placeholder="Search topics, passages and notes" />
      <ChipRow scroll>
        <Chip selected={!category} onClick={() => setPrefs({ category: '' })} count={topics.length}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.name} selected={category === c.name} onClick={() => setPrefs({ category: category === c.name ? '' : c.name })} count={c.count}>
            {c.name}
          </Chip>
        ))}
      </ChipRow>

      <div className="mt-scroll">
        <table className="mt-table">
          <thead>
            <tr>
              {head('name', 'Topic', 'mt-col-name')}
              {head('category', 'Category')}
              {head('passages', 'Passages', 'r')}
              {head('status', 'Status')}
              {head('lastTaught', 'Last taught')}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="mt-row" onClick={() => onOpen(t.id)}>
                <td className="mt-col-name">
                  <button type="button" className="mt-name" onClick={(e) => (e.stopPropagation(), onOpen(t.id))}>
                    <span className="mt-name-text">{t.name || 'Untitled topic'}</span>
                    {t.summary && <span className="mt-summary">{t.summary}</span>}
                  </button>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <select className="mt-cell-select" value={t.category} aria-label={`Category for ${t.name}`} onChange={(e) => update(t.id, { category: e.target.value })}>
                    {!categories.some((c) => c.name === t.category) && <option value={t.category}>{t.category || '—'}</option>}
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="r num mt-count">{t.passages.length}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <select
                    className={cx('mt-cell-select mt-status', t.status && `is-${t.status}`)}
                    value={t.status ?? ''}
                    aria-label={`Status for ${t.name}`}
                    onChange={(e) => update(t.id, { status: (e.target.value || null) as TopicStatus | null })}
                  >
                    <option value="">—</option>
                    {STATUS.map((s) => (
                      <option key={s.v} value={s.v}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <input
                    type="date"
                    className={cx('mt-cell-date', !t.lastTaught && 'is-empty')}
                    value={t.lastTaught ?? ''}
                    aria-label={`Last taught ${t.name}`}
                    onChange={(e) => update(t.id, { lastTaught: e.target.value || null, ...(e.target.value && !t.status ? { status: 'taught' as const } : {}) })}
                  />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="mt-empty">
                  {query ? `Nothing matches “${query}”.` : topics.length ? 'No topics in this category.' : 'Loading starter topics…'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form
        className="mt-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className="field-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`Add a topic${category ? ` to ${category}` : ''}`} aria-label="New topic name" enterKeyHint="done" />
        <Button type="submit" variant="primary" icon={IconPlus} disabled={!newName.trim()}>
          Add
        </Button>
      </form>
      <p className="list-hint">Tap a column heading to sort. Change status and the date last taught right in the table. Tap a topic to open its passages and notes.</p>
    </div>
  )
}

/* ===================== One topic ===================== */

function TopicDoc({ topic: t, version, onVersion, onDeleted, wide }: { topic: MinistryTopic; version: string; onVersion: (v: string) => void; onDeleted: () => void; wide?: boolean }) {
  const update = useStore((s) => s.updateTopic)
  const remove = useStore((s) => s.deleteTopic)
  const categories = useCategories()
  const [confirm, setConfirm] = useState(false)

  return (
    <article className={cx('mt-doc', wide && 'is-wide')}>
      <header className="mt-doc-head">
        <AutoTextarea className="mt-title" value={t.name} placeholder="Topic name" aria-label="Topic name" onChange={(e) => update(t.id, { name: e.target.value.replace(/\n/g, ' ') })} />
        <AutoTextarea className="mt-lede" value={t.summary} placeholder="One-line summary" aria-label="Summary" onChange={(e) => update(t.id, { summary: e.target.value.replace(/\n/g, ' ') })} />
        <div className="mt-meta">
          <label className="mt-meta-field">
            <span>Category</span>
            <input className="field-input" list="mt-cats" value={t.category} onChange={(e) => update(t.id, { category: e.target.value })} />
            <datalist id="mt-cats">
              {categories.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </label>
          <label className="mt-meta-field">
            <span>Status</span>
            <select className="field-input" value={t.status ?? ''} onChange={(e) => update(t.id, { status: (e.target.value || null) as TopicStatus | null })}>
              <option value="">—</option>
              {STATUS.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-meta-field">
            <span>Last taught</span>
            <input type="date" className="field-input" value={t.lastTaught ?? ''} onChange={(e) => update(t.id, { lastTaught: e.target.value || null })} />
          </label>
        </div>
      </header>

      <div className="mt-doc-body">
        <Passages topic={t} version={version} onVersion={onVersion} />
        <section className="mt-notes" aria-label="Notes">
          <h2 className="mt-h">Notes</h2>
          <DocText key={t.id} value={t.notes} onChange={(notes) => update(t.id, { notes })} label="Notes" placeholder="Tap to add notes: main views, key terms, illustrations…" headings className="mt-notes-body" />
        </section>
      </div>

      <div className="mt-doc-foot">
        <button type="button" className="mt-delete" onClick={() => setConfirm(true)}>
          <IconTrash size={16} />
          Delete topic
        </button>
      </div>

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${t.name || 'this topic'}?`}
        message="Its passages and notes will be deleted on all your devices."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          remove(t.id)
          onDeleted()
        }}
      />
    </article>
  )
}

function Passages({ topic: t, version, onVersion }: { topic: MinistryTopic; version: string; onVersion: (v: string) => void }) {
  const addPassage = useStore((s) => s.addPassage)
  const [ref, setRef] = useState('')
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const add = () => {
    if (!ref.trim()) return
    addPassage(t.id, ref, note)
    setRef('')
    setNote('')
  }

  return (
    <section className="mt-passages" aria-label="Bible passages">
      <div className="mt-h-row">
        <h2 className="mt-h">
          Bible passages <span className="mt-h-count num">{t.passages.length}</span>
        </h2>
        <label className="mt-version">
          <span className="sr-only">Bible version</span>
          <select value={version} onChange={(e) => onVersion(e.target.value)} aria-label="Bible version">
            {VERSIONS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ol className="mt-pass-list">
        {t.passages.map((p, i) =>
          editing === p.id ? (
            <PassageEdit key={p.id} topicId={t.id} p={p} index={i} last={i === t.passages.length - 1} onDone={() => setEditing(null)} />
          ) : (
            <li key={p.id} className="mt-pass">
              <a className="mt-ref" href={bibleUrl(p.ref, version)} target="_blank" rel="noopener noreferrer" title={`Open ${p.ref} (${version})`}>
                {p.ref}
                <IconExternal size={14} />
              </a>
              {p.note && <p className="mt-pass-note">{p.note}</p>}
              <IconButton label={`Edit ${p.ref}`} icon={IconEdit} className="mt-pass-edit" onClick={() => setEditing(p.id)} />
            </li>
          ),
        )}
      </ol>
      {!t.passages.length && <p className="list-note">No passages yet.</p>}
      <form
        className="mt-pass-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className="field-input" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference, e.g. Romans 8:28–30" aria-label="New passage reference" />
        <input className="field-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What it says about this (optional)" aria-label="New passage note" enterKeyHint="done" />
        <Button type="submit" icon={IconPlus} disabled={!ref.trim()}>
          Add passage
        </Button>
      </form>
    </section>
  )
}

function PassageEdit({ topicId, p, index, last, onDone }: { topicId: string; p: TopicPassage; index: number; last: boolean; onDone: () => void }) {
  const update = useStore((s) => s.updatePassage)
  const remove = useStore((s) => s.removePassage)
  const move = useStore((s) => s.movePassage)
  return (
    <li className="mt-pass is-editing">
      <input className="field-input" value={p.ref} onChange={(e) => update(topicId, p.id, { ref: e.target.value })} aria-label="Reference" autoFocus />
      <AutoTextarea className="field-input mt-pass-note-input" value={p.note} onChange={(e) => update(topicId, p.id, { note: e.target.value })} aria-label="Note" placeholder="What it says about this" />
      <div className="mt-pass-tools">
        <button type="button" className="set-action set-action-quiet" disabled={index === 0} onClick={() => move(topicId, index, index - 1)}>
          Move up
        </button>
        <button type="button" className="set-action set-action-quiet" disabled={last} onClick={() => move(topicId, index, index + 1)}>
          Move down
        </button>
        <button type="button" className="set-action set-action-quiet" onClick={() => (remove(topicId, p.id), onDone())}>
          Remove
        </button>
        <button type="button" className="set-action" onClick={onDone}>
          <IconCheck size={18} />
          Done
        </button>
      </div>
    </li>
  )
}
