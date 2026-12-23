import { useEffect, useMemo, useRef, useState } from 'react'
import { AutoTextarea, Fab, SearchField } from '../components/controls'
import { Confirm, Screen } from '../components/overlays'
import { Button, Empty, IconButton, PageHeader, TextField } from '../components/ui'
import { IconClose, IconEdit, IconPlus, IconStories, IconTrash } from '../icons'
import { toast } from '../lib/toast'
import { useStore, type Story, type StoryInput } from '../store'
import { useJump } from '../lib/jump'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const fmtMonth = (m: string | null, short = false) => {
  if (!m) return ''
  const [y, mo] = m.split('-').map(Number)
  const name = MONTHS[mo - 1] ?? ''
  return `${short ? name.slice(0, 3) : name} ${y}`
}

const yearOf = (s: Story) => (s.when.month ? s.when.month.slice(0, 4) : '')

const byWhen = (a: Story, b: Story) => {
  const am = a.when.month ?? ''
  const bm = b.when.month ?? ''
  if (am !== bm) return am < bm ? 1 : -1 // newest first, undated last
  return b.createdAt - a.createdAt
}

export function StoriesPage() {
  const stories = useStore((s) => s.stories)
  const [query, setQuery] = useState('')
  const [viewId, setViewId] = useState<string | null>(null)
  useJump('stories', setViewId)
  const [editing, setEditing] = useState<string | 'new' | null>(null)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return stories
      .filter(
        (s) =>
          !q ||
          [s.title, ...s.who, ...s.what, ...s.where, s.when.note, fmtMonth(s.when.month)].some((f) => f.toLowerCase().includes(q)),
      )
      .sort(byWhen)
  }, [stories, query])

  const groups = useMemo(() => {
    const out: Array<{ year: string; items: Story[] }> = []
    for (const s of shown) {
      const y = yearOf(s)
      const last = out[out.length - 1]
      if (last && last.year === y) last.items.push(s)
      else out.push({ year: y, items: [s] })
    }
    return out
  }, [shown])

  return (
    <div className="page page-fab">
      <PageHeader title="Story Bank" subtitle={`${stories.length} ${stories.length === 1 ? 'story' : 'stories'}`} />

      {stories.length === 0 ? (
        <Empty
          icon={IconStories}
          title="No stories yet"
          text="Keep the moments worth retelling: who was there, what happened, where and when."
        />
      ) : (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Search people, places, moments" />
          {shown.length === 0 && <p className="list-note">No stories match “{query}”.</p>}
          {groups.map((g) => (
            <section key={g.year || 'undated'} className="group">
              <h2 className="group-title">{g.year || 'No date'}</h2>
              <div className="group-card">
                {g.items.map((s) => (
                  <button key={s.id} type="button" className="story" onClick={() => setViewId(s.id)}>
                    <span className="story-title">{s.title || 'Untitled story'}</span>
                    <span className="story-meta">
                      {[fmtMonth(s.when.month, true), s.where[0]].filter(Boolean).join(' · ')}
                    </span>
                    {s.what[0] && <span className="story-snippet">{s.what[0]}</span>}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      <Fab label="Add story" onClick={() => setEditing('new')} />
      <StoryView id={viewId} onClose={() => setViewId(null)} onEdit={(id) => setEditing(id)} />
      <StoryEditor
        target={editing}
        onClose={(savedId) => {
          setEditing(null)
          if (savedId) setViewId(savedId)
        }}
        onDeleted={() => {
          setEditing(null)
          setViewId(null)
        }}
      />
    </div>
  )
}

/* ---------- Read a story ---------- */

function StoryView({ id, onClose, onEdit }: { id: string | null; onClose: () => void; onEdit: (id: string) => void }) {
  const live = useStore((s) => s.stories.find((x) => x.id === id))
  const [last, setLast] = useState(live)
  if (live && live !== last) setLast(live)
  const story = live ?? last
  if (!story) return null

  const when = [fmtMonth(story.when.month), story.when.note].filter(Boolean)

  return (
    <Screen
      open={!!id && !!live}
      onClose={onClose}
      title="Story"
      actions={<IconButton label="Edit story" icon={IconEdit} onClick={() => onEdit(story.id)} />}
    >
      <article className="story-view">
        <h2 className="story-view-title">{story.title || 'Untitled story'}</h2>

        {story.who.length > 0 && (
          <section className="story-part">
            <h3 className="eyebrow">Who</h3>
            <div className="who-chips">
              {story.who.map((w, i) => (
                <span key={i} className="who-chip">
                  {w}
                </span>
              ))}
            </div>
          </section>
        )}

        {story.what.length > 0 && (
          <section className="story-part">
            <h3 className="eyebrow">What</h3>
            <ul className="story-list story-list-what">
              {story.what.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </section>
        )}

        {story.where.length > 0 && (
          <section className="story-part">
            <h3 className="eyebrow">Where</h3>
            <ul className="story-list">
              {story.where.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </section>
        )}

        {when.length > 0 && (
          <section className="story-part">
            <h3 className="eyebrow">When</h3>
            <ul className="story-list">
              {when.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </Screen>
  )
}

/* ---------- Write or edit a story ---------- */

const emptyStory = (): StoryInput => ({ title: '', who: [''], what: [''], where: [''], when: { month: null, note: '' } })

const hasContent = (s: StoryInput) =>
  !!(s.title.trim() || [...s.who, ...s.what, ...s.where].some((x) => x.trim()) || s.when.month || s.when.note.trim())

function StoryEditor({
  target,
  onClose,
  onDeleted,
}: {
  target: string | 'new' | null
  onClose: (savedId?: string) => void
  onDeleted: () => void
}) {
  const stories = useStore((s) => s.stories)
  const add = useStore((s) => s.addStory)
  const update = useStore((s) => s.updateStory)
  const remove = useStore((s) => s.deleteStory)
  const restore = useStore((s) => s.restoreStory)
  const [draft, setDraft] = useState<StoryInput>(emptyStory)
  const [seenFor, setSeenFor] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  const existing = target && target !== 'new' ? stories.find((s) => s.id === target) : undefined

  if (target !== seenFor) {
    setSeenFor(target)
    if (target === 'new') setDraft(emptyStory())
    else if (existing) {
      const withBlank = (xs: string[]) => (xs.length ? xs : [''])
      setDraft({
        title: existing.title,
        who: withBlank(existing.who),
        what: withBlank(existing.what),
        where: withBlank(existing.where),
        when: { ...existing.when },
      })
    }
  }

  /** Back or Save both keep what's written; an empty new story is dropped. */
  const commit = () => {
    if (existing) {
      update(existing.id, draft)
      onClose()
      return
    }
    if (hasContent(draft)) {
      const id = add(draft)
      toast('Story saved')
      onClose(id)
    } else onClose()
  }

  const set = (patch: Partial<StoryInput>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <Screen
      open={target !== null}
      onClose={commit}
      title={existing ? 'Edit story' : 'New story'}
      actions={existing && <IconButton label="Delete story" icon={IconTrash} onClick={() => setConfirm(true)} />}
      footer={
        <Button variant="primary" block onClick={commit}>
          Save
        </Button>
      }
    >
      <div className="stack">
        <TextField label="Title" value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="A short name to find it by" />
        <LineList label="Who" values={draft.who} onChange={(who) => set({ who })} placeholder="Person" />
        <LineList label="What" values={draft.what} onChange={(what) => set({ what })} placeholder="What happened" multiline />
        <LineList label="Where" values={draft.where} onChange={(where) => set({ where })} placeholder="Place" />
        <div className="field">
          <span className="field-label">When</span>
          <div className="field-pair">
            <span className="month-field">
              <input
                type="month"
                className={draft.when.month ? 'field-input' : 'field-input is-empty'}
                value={draft.when.month ?? ''}
                onChange={(e) => set({ when: { ...draft.when, month: e.target.value || null } })}
                aria-label="Month and year"
              />
              {!draft.when.month && <span className="month-placeholder">Month</span>}
            </span>
            <input
              className="field-input"
              value={draft.when.note}
              onChange={(e) => set({ when: { ...draft.when, note: e.target.value } })}
              placeholder="Note, e.g. first year"
              aria-label="When note"
            />
          </div>
        </div>
      </div>

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete story?"
        message={`"${existing?.title || 'This story'}" will be deleted.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!existing) return
          const copy = existing
          remove(copy.id)
          onDeleted()
          toast('Story deleted', { label: 'Undo', run: () => restore(copy) })
        }}
      />
    </Screen>
  )
}

/** A list of short lines (bullets) with add and remove. */
function LineList({
  label,
  values,
  onChange,
  placeholder,
  multiline,
}: {
  label: string
  values: string[]
  onChange: (v: string[]) => void
  placeholder: string
  multiline?: boolean
}) {
  const refs = useRef<Array<HTMLInputElement | HTMLTextAreaElement | null>>([])
  const [focusAt, setFocusAt] = useState<number | null>(null)

  useEffect(() => {
    if (focusAt !== null) {
      refs.current[focusAt]?.focus()
      setFocusAt(null)
    }
  }, [focusAt, values.length])

  const setAt = (i: number, v: string) => onChange(values.map((x, j) => (j === i ? v : x)))
  const addAfter = (i: number) => {
    onChange([...values.slice(0, i + 1), '', ...values.slice(i + 1)])
    setFocusAt(i + 1)
  }
  const removeAt = (i: number) => {
    const next = values.filter((_, j) => j !== i)
    onChange(next.length ? next : [''])
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="lines">
        {values.map((v, i) => (
          <div key={i} className="line">
            <span className="line-dot" aria-hidden="true" />
            {multiline ? (
              <AutoTextarea
                ref={(el) => {
                  refs.current[i] = el
                }}
                className="line-input"
                value={v}
                onChange={(e) => setAt(i, e.target.value)}
                placeholder={placeholder}
                aria-label={`${label} ${i + 1}`}
              />
            ) : (
              <input
                ref={(el) => {
                  refs.current[i] = el
                }}
                className="line-input"
                value={v}
                onChange={(e) => setAt(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addAfter(i)
                  }
                }}
                placeholder={placeholder}
                enterKeyHint="next"
                aria-label={`${label} ${i + 1}`}
              />
            )}
            {(values.length > 1 || v) && (
              <button type="button" className="line-remove" aria-label={`Remove ${label.toLowerCase()} line`} onClick={() => removeAt(i)}>
                <IconClose size={18} />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="line-add" onClick={() => addAfter(values.length - 1)}>
          <IconPlus size={18} />
          Add {label.toLowerCase()}
        </button>
      </div>
    </div>
  )
}
