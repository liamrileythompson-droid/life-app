import { useEffect, useMemo, useState } from 'react'
import { AutoTextarea, Disclosure, Fab, SearchField } from '../../components/controls'
import { DocText, plainText, wordCount } from '../../components/DocText'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Screen, Sheet } from '../../components/overlays'
import { SwipeTabs } from '../../components/SwipeTabs'
import { Button, Empty, IconButton, PageHeader } from '../../components/ui'
import { IconCheck, IconChevron, IconEdit, IconFormat, IconNotes, IconPin, IconTrash } from '../../icons'
import { fmtShortDate } from '../../lib/date'
import { useFormatBar } from '../../lib/format'
import { toast } from '../../lib/toast'
import { cx } from '../../lib/util'
import { NOTE_TRASH_DAYS, useStore, type Note } from '../../store'

const ALL = 'all'
const VIEW_KEY = 'life.notesView'

const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) || ALL
  } catch {
    return ALL
  }
}

/** A note's heading: its title, else its first line. */
export const noteTitle = (n: Note) =>
  n.title.trim() ||
  plainText(n.body)
    .split('\n')
    .find((l) => l.trim())
    ?.trim() ||
  'Untitled note'

function snippet(n: Note) {
  const lines = plainText(n.body)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (!n.title.trim()) lines.shift()
  return lines.join(' · ').slice(0, 160)
}

const edited = (t: number) => {
  const d = new Date(t)
  const today = new Date()
  if (d.toDateString() === today.toDateString())
    return d.toLocaleTimeString('en-AU', {
      hour: 'numeric',
      minute: '2-digit',
    })
  return fmtShortDate(d) + (d.getFullYear() !== today.getFullYear() ? ` ${d.getFullYear()}` : '')
}

const byRecent = (a: Note, b: Note) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt

export function NotesPage() {
  const notes = useStore((s) => s.notes)
  const categories = useStore((s) => s.noteCategories)
  const addNote = useStore((s) => s.addNote)
  const purge = useStore((s) => s.purgeOldNotes)
  const [viewPref, setViewPref] = useState(readView)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<{ id: string; fresh: boolean } | null>(null)
  const [editingCats, setEditingCats] = useState(false)
  const [showTrash, setShowTrash] = useState(false)

  useEffect(() => purge(), [purge])

  const shownCats = categories.filter((c) => !c.hidden)
  const views = [ALL, ...shownCats.map((c) => c.id)]
  const view = views.includes(viewPref) ? viewPref : ALL
  const choose = (v: string) => {
    setViewPref(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }

  const live = notes.filter((n) => !n.trashedAt)
  const trash = notes.filter((n) => n.trashedAt).sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0))
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? ''

  const q = query.trim().toLowerCase()
  const results = useMemo(() => (q ? live.filter((n) => `${n.title}\n${plainText(n.body)}`.toLowerCase().includes(q)).sort(byRecent) : []), [q, live])

  const create = () => {
    const cat = view === ALL ? (shownCats[0]?.id ?? categories[0].id) : view
    setOpen({ id: addNote(cat), fresh: true })
  }

  const list = (items: Note[], showCat: boolean) => (
    <div className="group-card note-list">
      {items.map((n) => (
        <button key={n.id} type="button" className="note-row" onClick={() => setOpen({ id: n.id, fresh: false })}>
          <span className="note-row-top">
            <span className="note-title">{noteTitle(n)}</span>
            {n.pinned && <IconPin size={16} className="note-pin" />}
          </span>
          {snippet(n) && <span className="note-snippet">{snippet(n)}</span>}
          <span className="note-meta">
            {showCat ? `${catName(n.categoryId)} · ` : ''}
            {edited(n.updatedAt)}
          </span>
        </button>
      ))}
    </div>
  )

  return (
    <div className="page page-fill">
      <PageHeader
        title="Notes"
        subtitle={`${live.length} note${live.length === 1 ? '' : 's'}`}
        actions={<IconButton label="Edit categories" icon={IconEdit} onClick={() => setEditingCats(true)} />}
      />
      <SearchField value={query} onChange={setQuery} placeholder="Search all notes" />

      {q ? (
        <div className="stack notes-results">{results.length ? list(results, true) : <p className="list-note">No notes match “{query}”.</p>}</div>
      ) : (
        <SwipeTabs
          label="Note categories"
          active={view}
          onChange={choose}
          tabs={[
            { id: ALL, label: 'All', count: live.length },
            ...shownCats.map((c) => ({
              id: c.id,
              label: c.name,
              count: live.filter((n) => n.categoryId === c.id).length,
            })),
          ]}
          renderPane={(paneId) => {
            const items = live.filter((n) => paneId === ALL || n.categoryId === paneId).sort(byRecent)
            return (
              <div className="stack">
                {items.length ? (
                  list(items, paneId === ALL)
                ) : (
                  <Empty icon={IconNotes} title="No notes yet" text="Tap + for a quick note or a long one. Notes save as you type." />
                )}
                {paneId === ALL && trash.length > 0 && (
                  <>
                    <Disclosure open={showTrash} onToggle={() => setShowTrash((v) => !v)}>
                      Recently deleted ({trash.length})
                    </Disclosure>
                    {showTrash && <TrashList notes={trash} />}
                  </>
                )}
              </div>
            )
          }}
        />
      )}

      <Fab label="New note" onClick={create} />
      <NoteScreen target={open} onClose={() => setOpen(null)} />
      <NoteCategoriesEditor open={editingCats} onClose={() => setEditingCats(false)} />
    </div>
  )
}

function TrashList({ notes }: { notes: Note[] }) {
  const restore = useStore((s) => s.restoreNote)
  const remove = useStore((s) => s.deleteNote)
  const daysLeft = (n: Note) => Math.max(0, NOTE_TRASH_DAYS - Math.floor((Date.now() - (n.trashedAt ?? 0)) / 86_400_000))
  return (
    <>
      <div className="group-card">
        {notes.map((n) => (
          <div key={n.id} className="row trash-row">
            <span className="row-label">
              {noteTitle(n)}
              <span className="row-sub">Deleted for good in {daysLeft(n)} days</span>
            </span>
            <Button className="btn-sm" onClick={() => restore(n.id)}>
              Restore
            </Button>
            <IconButton label={`Delete ${noteTitle(n)} now`} icon={IconTrash} onClick={() => remove(n.id)} />
          </div>
        ))}
      </div>
      <p className="list-hint">Deleted notes are kept for {NOTE_TRASH_DAYS} days, then removed.</p>
    </>
  )
}

/* ---------- One note ---------- */

function NoteScreen({ target, onClose }: { target: { id: string; fresh: boolean } | null; onClose: () => void }) {
  const [last, setLast] = useState(target)
  if (target && target !== last) setLast(target)
  const t = target ?? last
  const note = useStore((s) => s.notes.find((n) => n.id === t?.id))
  const categories = useStore((s) => s.noteCategories)
  const update = useStore((s) => s.updateNote)
  const trash = useStore((s) => s.trashNote)
  const restore = useStore((s) => s.restoreNote)
  const remove = useStore((s) => s.deleteNote)
  const addTask = useStore((s) => s.addTask)
  const lists = useStore((s) => s.lists)
  const [bodyKey, setBodyKey] = useState(0)
  const [picking, setPicking] = useState(false)
  const formatOpen = useFormatBar((f) => f.open)
  const toggleFormat = useFormatBar((f) => f.toggle)

  if (!t || !note) return null
  const catName = categories.find((c) => c.id === note.categoryId)?.name ?? 'Note'

  const close = () => {
    // A note left empty isn't kept.
    if (!note.title.trim() && !note.body.trim()) remove(note.id)
    onClose()
  }
  const toTodo = (text: string) => {
    const list = lists.find((l) => !l.hidden) ?? lists[0]
    addTask({ list: list.id, title: text })
    toast(`Added to To-do · ${list.name}`)
  }
  const words = wordCount(`${note.title}\n${note.body}`)

  return (
    <Screen
      open={!!target}
      onClose={close}
      wide
      title={catName}
      heading={
        <button type="button" className="title-chip" onClick={() => setPicking(true)} aria-label={`Category: ${catName}. Change`}>
          <span>{catName}</span>
          <IconChevron size={16} className="title-chip-caret" />
        </button>
      }
      actions={
        <>
          <IconButton label="Formatting" icon={IconFormat} className={cx(formatOpen && 'is-on')} aria-pressed={formatOpen} onClick={toggleFormat} />
          <IconButton
            label={note.pinned ? 'Unpin' : 'Pin to top'}
            icon={IconPin}
            className={cx(note.pinned && 'is-on')}
            onClick={() => update(note.id, { pinned: !note.pinned })}
          />
          <IconButton
            label="Delete note"
            icon={IconTrash}
            onClick={() => {
              const id = note.id
              if (!note.title.trim() && !note.body.trim()) remove(id)
              else {
                trash(id)
                toast('Note deleted', {
                  label: 'Undo',
                  run: () => restore(id),
                })
              }
              onClose()
            }}
          />
        </>
      }
    >
      <div className="detail note-detail">
        <AutoTextarea
          className="detail-title"
          value={note.title}
          placeholder="Title"
          aria-label="Title"
          enterKeyHint="next"
          autoFocus={t.fresh}
          onChange={(e) => update(note.id, { title: e.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              setBodyKey((k) => k + 1)
            }
          }}
        />
        <DocText
          key={bodyKey}
          value={note.body}
          onChange={(body) => update(note.id, { body })}
          label="Note"
          placeholder="Tap to write"
          startEditing={bodyKey > 0}
          headings
          actions={[{ label: 'To-do', run: toTodo }]}
          className="note-body"
        />
        <p className="fine-print note-foot">
          Edited {edited(note.updatedAt)} · {words} word{words === 1 ? '' : 's'} · Created {fmtShortDate(new Date(note.createdAt))}
        </p>
      </div>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Category">
        <div className="group-card">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={cx('row', c.id === note.categoryId && 'is-current')}
              onClick={() => {
                update(note.id, { categoryId: c.id })
                setPicking(false)
              }}
            >
              <span className="row-label">{c.name}</span>
              {c.id === note.categoryId && <IconCheck size={20} className="review-pick-on" />}
            </button>
          ))}
        </div>
      </Sheet>
    </Screen>
  )
}

function NoteCategoriesEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const categories = useStore((s) => s.noteCategories)
  const notes = useStore((s) => s.notes)
  const add = useStore((s) => s.addNoteCategory)
  const rename = useStore((s) => s.renameNoteCategory)
  const reorder = useStore((s) => s.reorderNoteCategories)
  const remove = useStore((s) => s.deleteNoteCategory)
  const setHidden = useStore((s) => s.setNoteCategoryHidden)
  return (
    <NamedListEditor
      open={open}
      onClose={onClose}
      title="Note categories"
      noun="category"
      hint="Drag to change the order. Switch off a category to hide its tab (its notes stay in All). Tap a name to rename or delete it."
      items={categories}
      onReorder={reorder}
      onRename={rename}
      onAdd={add}
      onDelete={remove}
      onToggleHidden={setHidden}
      deleteBlocked={() => (categories.length <= 1 ? 'Keep at least one category' : null)}
      deleteMessage={(c) => {
        const n = notes.filter((x) => x.categoryId === c.id).length
        const to = categories.find((x) => x.id !== c.id)?.name
        return n ? `"${c.name}" will be deleted and its ${n} note${n === 1 ? '' : 's'} moved to ${to}.` : `"${c.name}" will be deleted.`
      }}
    />
  )
}
