import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AutoTextarea, Chip, ChipRow, SearchField } from '../../components/controls'
import { DocText, plainText } from '../../components/DocText'
import { Confirm, Screen } from '../../components/overlays'
import { Button, IconButton, PageHeader } from '../../components/ui'
import { IconBack, IconCheck, IconEdit, IconExternal, IconPlus, IconTrash } from '../../icons'
import { useIsDesktop } from '../../lib/desktop'
import { cx } from '../../lib/util'
import { useStore, type MinistryTopic, type TopicPassage, type TopicStatus } from '../../store'
import { ESV_COPYRIGHT, EsvError, fetchEsv, setEsvKey, useEsvKey } from './esv'

/*
 * Ministry Topics: a sortable, filterable table of topics. Open one for its
 * three key passages (in the ESV) and objective background notes such as the
 * main views. Status can be changed right in the table. Starter topics are
 * added the first time the page opens.
 */

const STATUS: Array<{ v: TopicStatus; label: string }> = [
  { v: 'new', label: 'New' },
  { v: 'learning', label: 'Learning' },
  { v: 'memorised', label: 'Memorised' },
]
const STATUS_RANK: Record<TopicStatus, number> = { new: 1, learning: 2, memorised: 3 }
/** A topic's status (no status, or one from an older version, reads sensibly). */
const LEGACY: Record<string, TopicStatus> = { idea: 'new', studying: 'learning', ready: 'learning', taught: 'memorised' }
const statusOf = (t: MinistryTopic): TopicStatus => (t.status && STATUS_RANK[t.status] ? t.status : (LEGACY[t.status ?? ''] ?? 'new'))
/** Topics keep to the three key passages. */
const MAX_PASSAGES = 3

type SortKey = 'name' | 'category' | 'passages' | 'status'
const SORT_KEYS: SortKey[] = ['name', 'category', 'passages', 'status']
interface Prefs {
  sort: SortKey
  desc: boolean
  category: string
}
const PREFS_KEY = 'life.topics'
const readPrefs = (): Prefs => {
  const base: Prefs = { sort: 'category', desc: false, category: '' }
  try {
    const saved = { ...base, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>) }
    return SORT_KEYS.includes(saved.sort) ? saved : { ...saved, sort: 'category', desc: false }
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

/** Bible Gateway link for a reference, in the ESV. */
const bibleUrl = (ref: string) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(ref.replace(/[–—]/g, '-'))}&version=ESV`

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
  const seeded = useStore((s) => !!s.stamps['seed:topics'] && !!s.stamps['seed:topics2'])
  const seed = useStore((s) => s.seedTopics)
  const desktop = useIsDesktop()
  const [prefs, setPrefs] = usePrefs()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  // Starter topics, once; or the second starter set over untouched first-set topics (loaded only when needed).
  useEffect(() => {
    if (!seeded) void import('./seed').then((m) => seed(m.SEED_TOPICS, m.upgradeTopics))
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
        <TopicDoc topic={open} onDeleted={() => setOpenId(null)} wide />
      </div>
    )
  }

  return (
    <div className="page mt-page">
      <PageHeader title="Ministry Topics" subtitle={`${topics.length} topic${topics.length === 1 ? '' : 's'}`} />
      <TopicTable prefs={prefs} setPrefs={setPrefs} query={query} setQuery={setQuery} onOpen={setOpenId} />
      {!desktop && (
        <Screen open={!!open} onClose={() => setOpenId(null)} title={open?.name || 'Topic'} heading="Topic">
          {open && <TopicDoc topic={open} onDeleted={() => setOpenId(null)} />}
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
          return STATUS_RANK[statusOf(t)]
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

  const sortBy = (key: SortKey) => setPrefs(prefs.sort === key ? { desc: !prefs.desc } : { sort: key, desc: key === 'passages' || key === 'status' })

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
                  <StatusSelect topic={t} className="mt-cell-select" label={`Status for ${t.name}`} onChange={(status) => update(t.id, { status })} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="mt-empty">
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
    </div>
  )
}

function StatusSelect({ topic, className, label, onChange }: { topic: MinistryTopic; className: string; label: string; onChange: (s: TopicStatus) => void }) {
  const status = statusOf(topic)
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

/* ===================== One topic ===================== */

function TopicDoc({ topic: t, onDeleted, wide }: { topic: MinistryTopic; onDeleted: () => void; wide?: boolean }) {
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
            <StatusSelect topic={t} className="field-input" label="Status" onChange={(status) => update(t.id, { status })} />
          </label>
        </div>
      </header>

      <div className="mt-doc-body">
        <Passages topic={t} />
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

/** ESV text with its verse numbers raised. */
function EsvText({ text }: { text: string }) {
  const parts = text.split(/\[(\d+)\]\s*/)
  return (
    <blockquote className="mt-esv">
      {parts.map((part, i) =>
        i % 2 ? (
          <sup key={i} className="mt-vn">
            {part}
          </sup>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </blockquote>
  )
}

/** Fetches ESV text for any passage that hasn't got it yet (once per reference per visit). */
function useEsvText(t: MinistryTopic, paused: boolean) {
  const key = useEsvKey()
  const update = useStore((s) => s.updatePassage)
  const tried = useRef(new Set<string>())
  const running = useRef(false)
  const mounted = useRef(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<EsvError | null>(null)
  const [round, setRound] = useState(0)
  const missing = t.passages.filter((p) => p.ref.trim() && (!p.text || p.textRef !== p.ref))
  const todo = missing.filter((p) => !tried.current.has(`${p.id}|${p.ref}`))
  const pending = todo.map((p) => `${p.id}|${p.ref}`).join(',')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!key || paused || running.current || !todo.length) return
    running.current = true
    setBusy(true)
    setError(null)
    void (async () => {
      for (const p of todo) {
        tried.current.add(`${p.id}|${p.ref}`)
        try {
          const text = await fetchEsv(p.ref, key)
          update(t.id, p.id, { text, textRef: p.ref })
        } catch (e) {
          if (mounted.current) setError(e instanceof EsvError ? e : new EsvError(String(e)))
          break
        }
      }
      running.current = false
      if (mounted.current) setBusy(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, paused, pending, busy, round])

  const retry = () => {
    tried.current.clear()
    setError(null)
    setRound((r) => r + 1)
  }
  return { key, busy, error, missing: missing.length, retry }
}

function EsvKeyForm({ onSaved }: { onSaved?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <form
      className="mt-esv-key"
      onSubmit={(e) => {
        e.preventDefault()
        if (!value.trim()) return
        setEsvKey(value)
        setValue('')
        onSaved?.()
      }}
    >
      <p className="mt-esv-key-text">
        To show the ESV text here, add your ESV API key (free from{' '}
        <a href="https://api.esv.org/account/create-application/" target="_blank" rel="noopener noreferrer">
          api.esv.org
        </a>
        ). It stays on this device; the text is saved with your topics and syncs to your other devices.
      </p>
      <div className="mt-esv-key-row">
        <input className="field-input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="ESV API key" aria-label="ESV API key" autoComplete="off" spellCheck={false} />
        <Button type="submit" variant="primary" disabled={!value.trim()}>
          Save
        </Button>
      </div>
    </form>
  )
}

function Passages({ topic: t }: { topic: MinistryTopic }) {
  const addPassage = useStore((s) => s.addPassage)
  const [ref, setRef] = useState('')
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [changeKey, setChangeKey] = useState(false)
  const esv = useEsvText(t, editing !== null)
  const add = () => {
    if (!ref.trim()) return
    addPassage(t.id, ref, note)
    setRef('')
    setNote('')
  }
  const anyText = t.passages.some((p) => p.text)

  return (
    <section className="mt-passages" aria-label="Bible passages">
      <h2 className="mt-h">
        Key passages <span className="mt-h-count">ESV</span>
      </h2>
      <ol className="mt-pass-list">
        {t.passages.map((p, i) =>
          editing === p.id ? (
            <PassageEdit key={p.id} topicId={t.id} p={p} index={i} last={i === t.passages.length - 1} onDone={() => setEditing(null)} />
          ) : (
            <li key={p.id} className="mt-pass">
              <a className="mt-ref" href={bibleUrl(p.ref)} target="_blank" rel="noopener noreferrer" title={`Open ${p.ref} in the ESV`}>
                {p.ref}
                <IconExternal size={14} />
              </a>
              {p.note && <p className="mt-pass-note">{p.note}</p>}
              {p.text && p.textRef === p.ref ? <EsvText text={p.text} /> : esv.busy && esv.key ? <p className="mt-esv-wait">Loading the ESV text…</p> : null}
              <IconButton label={`Edit ${p.ref}`} icon={IconEdit} className="mt-pass-edit" onClick={() => setEditing(p.id)} />
            </li>
          ),
        )}
      </ol>
      {!t.passages.length && <p className="list-note">No passages yet.</p>}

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

      {t.passages.length < MAX_PASSAGES && (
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
      )}

      {anyText && (
        <p className="mt-esv-copy">
          {ESV_COPYRIGHT}
          {esv.key && !changeKey && (
            <>
              {' '}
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

function PassageEdit({ topicId, p, index, last, onDone }: { topicId: string; p: TopicPassage; index: number; last: boolean; onDone: () => void }) {
  const update = useStore((s) => s.updatePassage)
  const remove = useStore((s) => s.removePassage)
  const move = useStore((s) => s.movePassage)
  return (
    <li className="mt-pass is-editing">
      <input className="field-input" value={p.ref} onChange={(e) => update(topicId, p.id, { ref: e.target.value })} aria-label="Reference" autoFocus />
      <AutoTextarea className="field-input mt-pass-note-input" value={p.note} onChange={(e) => update(topicId, p.id, { note: e.target.value })} aria-label="Note" placeholder="What it says about this" />
      <AutoTextarea
        className="field-input mt-pass-note-input"
        value={p.textRef === p.ref ? (p.text ?? '') : ''}
        onChange={(e) => update(topicId, p.id, { text: e.target.value, textRef: p.ref })}
        aria-label="ESV text"
        placeholder="ESV text (filled in for you when your ESV key is saved)"
      />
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
