import { useEffect, useMemo, useState } from 'react'
import { AutoTextarea, Fab, SearchField } from '../../components/controls'
import { DocText, plainText, wordCount } from '../../components/DocText'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { SidePanel } from '../../components/SidePanel'
import { SwipeTabs } from '../../components/SwipeTabs'
import { Button, Empty, IconButton, PageHeader, TextField } from '../../components/ui'
import { IconBack, IconCheck, IconChevron, IconDots, IconEdit, IconFormat, IconImport, IconNotes, IconPin, IconPlus, IconTrash } from '../../icons'
import { fmtShortDate } from '../../lib/date'
import { useIsDesktop } from '../../lib/desktop'
import { useFormatBar } from '../../lib/format'
import { toast } from '../../lib/toast'
import { cx } from '../../lib/util'
import { NOTE_TRASH_DAYS, useStore, type Note, type NoteSection } from '../../store'
import { OneNoteImport } from './OneNoteImport'

/*
 * Notes, filed like OneNote: notebooks (Personal, Work, Ministry) hold sections,
 * and sections hold pages. A notebook can also have loose pages of its own.
 */

/** Where we are: a notebook, and a section in it (null = its loose pages). */
interface Place {
  categoryId: string
  sectionId: string | null
}

const PLACE_KEY = 'life.notesPlace'
const OPEN_KEY = 'life.notesOpenSections'
const readJSON = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const writeJSON = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* private mode */
  }
}

/** A page's heading: its title, else its first line. */
export const noteTitle = (n: Note) =>
  n.title.trim() ||
  plainText(n.body)
    .split('\n')
    .find((l) => l.trim())
    ?.trim() ||
  'Untitled page'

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
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
  return fmtShortDate(d) + (d.getFullYear() !== today.getFullYear() ? ` ${d.getFullYear()}` : '')
}

const byRecent = (a: Note, b: Note) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt

function usePlaceName() {
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  return (n: Pick<Note, 'categoryId' | 'sectionId'>) => {
    const cat = categories.find((c) => c.id === n.categoryId)?.name ?? 'Notes'
    const sec = n.sectionId ? sections.find((x) => x.id === n.sectionId)?.name : null
    return sec ? `${cat} › ${sec}` : cat
  }
}

/* ===================== Page ===================== */

export function NotesPage() {
  const desktop = useIsDesktop()
  const purge = useStore((s) => s.purgeOldNotes)
  useEffect(() => purge(), [purge])
  return desktop ? <NotesDesk /> : <NotesPhone />
}

function PageRows({ notes, onOpen, showPlace, selectedId }: { notes: Note[]; onOpen: (id: string) => void; showPlace?: boolean; selectedId?: string | null }) {
  const placeName = usePlaceName()
  return (
    <>
      {notes.map((n) => (
        <button key={n.id} type="button" data-nav className={cx('note-row', n.id === selectedId && 'is-current')} onClick={() => onOpen(n.id)}>
          <span className="note-row-top">
            <span className="note-title">{noteTitle(n)}</span>
            {n.pinned && <IconPin size={16} className="note-pin" />}
          </span>
          {snippet(n) && <span className="note-snippet">{snippet(n)}</span>}
          <span className="note-meta">
            {showPlace ? `${placeName(n)} · ` : ''}
            {edited(n.updatedAt)}
          </span>
        </button>
      ))}
    </>
  )
}

function useSearch(query: string) {
  const notes = useStore((s) => s.notes)
  const q = query.trim().toLowerCase()
  return useMemo(() => (q ? notes.filter((n) => !n.trashedAt && `${n.title}\n${plainText(n.body)}`.toLowerCase().includes(q)).sort(byRecent) : []), [q, notes])
}

/* ---------- Phone: notebook tabs, sections that open to show their pages ---------- */

function NotesPhone() {
  const notes = useStore((s) => s.notes)
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const addNote = useStore((s) => s.addNote)
  const [place, setPlace] = useState<Place>(() => readJSON(PLACE_KEY, { categoryId: 'personal', sectionId: null }))
  const [openSecs, setOpenSecs] = useState<string[]>(() => readJSON(OPEN_KEY, []))
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<{ id: string; fresh: boolean } | null>(null)
  const [editingBooks, setEditingBooks] = useState(false)
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [menu, setMenu] = useState<NoteSection | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const results = useSearch(query)

  const shown = categories.filter((c) => !c.hidden)
  const active = shown.some((c) => c.id === place.categoryId) ? place.categoryId : shown[0]?.id ?? categories[0].id
  const live = notes.filter((n) => !n.trashedAt)
  const trashCount = notes.filter((n) => n.trashedAt).length

  const toggleSec = (id: string) => {
    const next = openSecs.includes(id) ? openSecs.filter((x) => x !== id) : [...openSecs, id]
    setOpenSecs(next)
    writeJSON(OPEN_KEY, next)
  }
  const choose = (categoryId: string) => {
    const p = { categoryId, sectionId: null }
    setPlace(p)
    writeJSON(PLACE_KEY, p)
  }
  const newPage = (categoryId: string, sectionId: string | null) => {
    if (sectionId && !openSecs.includes(sectionId)) toggleSec(sectionId)
    setOpen({ id: addNote(categoryId, { sectionId }), fresh: true })
  }

  return (
    <div className="page page-fill">
      <PageHeader
        title="Notes"
        subtitle={`${live.length} page${live.length === 1 ? '' : 's'}`}
        actions={
          <>
            <IconButton label="Import from OneNote" icon={IconImport} onClick={() => setImporting(true)} />
            <IconButton label={`Recently deleted (${trashCount})`} icon={IconTrash} onClick={() => setTrashOpen(true)} />
            <IconButton label="Edit notebooks" icon={IconEdit} onClick={() => setEditingBooks(true)} />
          </>
        }
      />
      <SearchField value={query} onChange={setQuery} placeholder="Search all notes" />

      {query.trim() ? (
        <div className="stack notes-results">
          {results.length ? (
            <div className="group-card note-list">
              <PageRows notes={results} onOpen={(id) => setOpen({ id, fresh: false })} showPlace />
            </div>
          ) : (
            <p className="list-note">No pages match “{query}”.</p>
          )}
        </div>
      ) : (
        <SwipeTabs
          label="Notebooks"
          active={active}
          onChange={choose}
          tabs={shown.map((c) => ({ id: c.id, label: c.name, count: live.filter((n) => n.categoryId === c.id).length }))}
          renderPane={(catId) => {
            const inBook = live.filter((n) => n.categoryId === catId)
            const loose = inBook.filter((n) => !n.sectionId).sort(byRecent)
            const secs = sections.filter((x) => x.categoryId === catId)
            return (
              <div className="stack">
                {secs.map((sec) => {
                  const pages = inBook.filter((n) => n.sectionId === sec.id).sort(byRecent)
                  const isOpen = openSecs.includes(sec.id)
                  return (
                    <div key={sec.id} className={cx('group-card nb-section', isOpen && 'is-open')}>
                      <div className="nb-section-head">
                        <button type="button" className="nb-section-btn" aria-expanded={isOpen} onClick={() => toggleSec(sec.id)}>
                          <IconChevron size={18} className="nb-caret" />
                          <span className="nb-section-name">{sec.name}</span>
                          <span className="nb-count num">{pages.length}</span>
                        </button>
                        <IconButton label={`Options for ${sec.name}`} icon={IconDots} onClick={() => setMenu(sec)} />
                      </div>
                      {isOpen && (
                        <div className="nb-pages">
                          <PageRows notes={pages} onOpen={(id) => setOpen({ id, fresh: false })} />
                          <button type="button" className="nb-add-page" onClick={() => newPage(catId, sec.id)}>
                            <IconPlus size={18} />
                            Add page
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
                {loose.length > 0 && (
                  <section className="group">
                    {secs.length > 0 && <h2 className="group-title">Pages</h2>}
                    <div className="group-card note-list">
                      <PageRows notes={loose} onOpen={(id) => setOpen({ id, fresh: false })} />
                    </div>
                  </section>
                )}
                {!secs.length && !loose.length && (
                  <Empty icon={IconNotes} title="Nothing here yet" text="Add a section (like a OneNote section), then pages inside it. Or tap + for a quick page." />
                )}
                <Button icon={IconPlus} className="nb-add-section" onClick={() => setAddingTo(catId)}>
                  Add section
                </Button>
              </div>
            )
          }}
        />
      )}

      <Fab label="New page" onClick={() => newPage(active, null)} />
      <Screen open={!!open} onClose={() => setOpen(null)} title="Page" bare>
        {open && <NoteDoc id={open.id} fresh={open.fresh} onBack={() => setOpen(null)} onGone={() => setOpen(null)} />}
      </Screen>
      <SectionSheets addingTo={addingTo} onAdded={(id) => (setAddingTo(null), toggleSec(id))} onCancel={() => setAddingTo(null)} menu={menu} onMenuClose={() => setMenu(null)} />
      <NotebooksEditor open={editingBooks} onClose={() => setEditingBooks(false)} />
      <TrashSheet open={trashOpen} onClose={() => setTrashOpen(false)} />
      <OneNoteImport open={importing} onClose={() => setImporting(false)} />
    </div>
  )
}

/* ---------- Computer: notebooks and sections | pages | the page ---------- */

function NotesDesk() {
  const notes = useStore((s) => s.notes)
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const addNote = useStore((s) => s.addNote)
  const [place, setPlaceState] = useState<Place>(() => readJSON(PLACE_KEY, { categoryId: 'personal', sectionId: null }))
  const [selected, setSelected] = useState<{ id: string; fresh: boolean } | null>(null)
  const [query, setQuery] = useState('')
  const [trashView, setTrashView] = useState(false)
  const [editingBooks, setEditingBooks] = useState(false)
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [menu, setMenu] = useState<NoteSection | null>(null)
  const [importing, setImporting] = useState(false)
  const results = useSearch(query)
  const placeName = usePlaceName()

  const live = notes.filter((n) => !n.trashedAt)
  const trash = notes.filter((n) => n.trashedAt)
  const shown = categories.filter((c) => !c.hidden)
  const setPlace = (p: Place) => {
    setPlaceState(p)
    setTrashView(false)
    setQuery('')
    writeJSON(PLACE_KEY, p)
  }
  const pages = live.filter((n) => n.categoryId === place.categoryId && (n.sectionId ?? null) === place.sectionId).sort(byRecent)
  const current = selected && notes.some((n) => n.id === selected.id && !n.trashedAt) ? selected : pages[0] ? { id: pages[0].id, fresh: false } : null

  return (
    <div className="notes-desk">
      <SidePanel id="notes-nav" label="Notebooks" width={250} min={190} max={420} className="notes-nav">
        <div className="notes-nav-head">
          <h1>Notes</h1>
          <span className="notes-nav-actions">
            <IconButton label="Import from OneNote" icon={IconImport} onClick={() => setImporting(true)} />
            <IconButton label="Edit notebooks" icon={IconEdit} onClick={() => setEditingBooks(true)} />
          </span>
        </div>
        <SearchField value={query} onChange={setQuery} placeholder="Search all notes" />
        {shown.map((c) => {
          const secs = sections.filter((x) => x.categoryId === c.id)
          const loose = live.filter((n) => n.categoryId === c.id && !n.sectionId).length
          return (
            <div key={c.id} className="nb">
              <div className="nb-head">
                <span className="nb-name">{c.name}</span>
                <IconButton label={`Add a section to ${c.name}`} icon={IconPlus} onClick={() => setAddingTo(c.id)} />
              </div>
              {(loose > 0 || !secs.length) && (
                <button
                  type="button"
                  data-nav
                  className={cx('nb-item', !trashView && !query && place.categoryId === c.id && place.sectionId === null && 'is-current')}
                  onClick={() => setPlace({ categoryId: c.id, sectionId: null })}
                >
                  <span>Pages</span>
                  <span className="nb-count num">{loose}</span>
                </button>
              )}
              {secs.map((sec) => (
                <div key={sec.id} className={cx('nb-item-row', !trashView && !query && place.sectionId === sec.id && 'is-current')}>
                  <button type="button" data-nav className="nb-item" onClick={() => setPlace({ categoryId: c.id, sectionId: sec.id })}>
                    <span>{sec.name}</span>
                    <span className="nb-count num">{live.filter((n) => n.sectionId === sec.id).length}</span>
                  </button>
                  <IconButton label={`Options for ${sec.name}`} icon={IconDots} onClick={() => setMenu(sec)} />
                </div>
              ))}
            </div>
          )
        })}
        <button type="button" data-nav className={cx('nb-item nb-trash', trashView && 'is-current')} onClick={() => (setTrashView(true), setQuery(''))}>
          <span>Recently deleted</span>
          <span className="nb-count num">{trash.length}</span>
        </button>
      </SidePanel>

      <SidePanel id="notes-pages" label="Pages" width={300} min={220} max={560} className="notes-pages">
        {query.trim() ? (
          <>
            <div className="notes-pages-head">
              <h2>Search</h2>
            </div>
            <div className="note-list">
              {results.length ? (
                <PageRows notes={results} onOpen={(id) => setSelected({ id, fresh: false })} showPlace selectedId={current?.id} />
              ) : (
                <p className="list-note">No pages match “{query}”.</p>
              )}
            </div>
          </>
        ) : trashView ? (
          <>
            <div className="notes-pages-head">
              <h2>Recently deleted</h2>
            </div>
            <TrashList />
          </>
        ) : (
          <>
            <div className="notes-pages-head">
              <h2 title={placeName(place)}>{placeName(place)}</h2>
              <Button variant="primary" icon={IconPlus} className="btn-sm" onClick={() => setSelected({ id: addNote(place.categoryId, { sectionId: place.sectionId }), fresh: true })}>
                Page
              </Button>
            </div>
            <div className="note-list">
              {pages.length ? <PageRows notes={pages} onOpen={(id) => setSelected({ id, fresh: false })} selectedId={current?.id} /> : <p className="list-note">No pages yet. Tap Page to add one.</p>}
            </div>
          </>
        )}
      </SidePanel>

      <main className="notes-main">
        {current && !trashView ? (
          <NoteDoc key={current.id} id={current.id} fresh={current.fresh} onGone={() => setSelected(null)} />
        ) : (
          <div className="reviews-none">
            <Empty icon={IconNotes} title="No page open" text="Pick a page, or add one." />
          </div>
        )}
      </main>

      <SectionSheets
        addingTo={addingTo}
        onAdded={(id) => {
          const sec = useStore.getState().noteSections.find((x) => x.id === id)
          setAddingTo(null)
          if (sec) setPlace({ categoryId: sec.categoryId, sectionId: id })
        }}
        onCancel={() => setAddingTo(null)}
        menu={menu}
        onMenuClose={() => setMenu(null)}
      />
      <NotebooksEditor open={editingBooks} onClose={() => setEditingBooks(false)} />
      <OneNoteImport open={importing} onClose={() => setImporting(false)} />
    </div>
  )
}

/* ===================== One page ===================== */

function NoteDoc({ id, fresh, onBack, onGone }: { id: string; fresh: boolean; onBack?: () => void; onGone: () => void }) {
  const note = useStore((s) => s.notes.find((n) => n.id === id))
  const update = useStore((s) => s.updateNote)
  const trash = useStore((s) => s.trashNote)
  const restore = useStore((s) => s.restoreNote)
  const remove = useStore((s) => s.deleteNote)
  const addTask = useStore((s) => s.addTask)
  const lists = useStore((s) => s.lists)
  const formatOpen = useFormatBar((f) => f.open)
  const toggleFormat = useFormatBar((f) => f.toggle)
  const placeName = usePlaceName()
  const [bodyKey, setBodyKey] = useState(0)
  const [moving, setMoving] = useState(false)

  // A page left empty isn't kept.
  useEffect(
    () => () => {
      const n = useStore.getState().notes.find((x) => x.id === id)
      if (n && !n.trashedAt && !n.title.trim() && !n.body.trim()) useStore.getState().deleteNote(id)
    },
    [id],
  )

  if (!note) return null
  const toTodo = (text: string) => {
    const list = lists.find((l) => !l.hidden) ?? lists[0]
    addTask({ list: list.id, title: text })
    toast(`Added to To-do · ${list.name}`)
  }
  const words = wordCount(`${note.title}\n${note.body}`)

  return (
    <>
      <div className={cx('doc-bar', onBack && 'is-header')}>
        {onBack && <IconButton label="Back to notes" icon={IconBack} onClick={onBack} />}
        <button type="button" className="title-chip" onClick={() => setMoving(true)} aria-label={`In ${placeName(note)}. Move`}>
          <span>{placeName(note)}</span>
          <IconChevron size={16} className="title-chip-caret" />
        </button>
        <span className="doc-bar-gap" />
        <IconButton label="Formatting" icon={IconFormat} className={cx(formatOpen && 'is-on')} aria-pressed={formatOpen} onClick={toggleFormat} />
        <IconButton label={note.pinned ? 'Unpin' : 'Pin to top'} icon={IconPin} className={cx(note.pinned && 'is-on')} onClick={() => update(note.id, { pinned: !note.pinned })} />
        <IconButton
          label="Delete page"
          icon={IconTrash}
          onClick={() => {
            if (!note.title.trim() && !note.body.trim()) remove(id)
            else {
              trash(id)
              toast('Page deleted', { label: 'Undo', run: () => restore(id) })
            }
            onGone()
          }}
        />
      </div>
      <div className="detail note-detail">
        <AutoTextarea
          className="detail-title"
          value={note.title}
          placeholder="Title"
          aria-label="Title"
          enterKeyHint="next"
          autoFocus={fresh}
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
          label="Page"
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
      <MoveSheet open={moving} onClose={() => setMoving(false)} note={note} />
    </>
  )
}

/** Choose a notebook and section for a page. */
function MoveSheet({ open, onClose, note }: { open: boolean; onClose: () => void; note: Note }) {
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const update = useStore((s) => s.updateNote)
  const go = (categoryId: string, sectionId: string | null) => {
    update(note.id, { categoryId, sectionId })
    onClose()
  }
  const row = (key: string, label: string, on: boolean, run: () => void, child = false) => (
    <button key={key} type="button" className={cx('row', on && 'is-current', child && 'move-child')} onClick={run}>
      <span className="row-label">{label}</span>
      {on && <IconCheck size={20} className="review-pick-on" />}
    </button>
  )
  return (
    <Sheet open={open} onClose={onClose} title="Move page to">
      <div className="stack">
        {categories.map((c) => (
          <div key={c.id}>
            <span className="mini-label">{c.name}</span>
            <div className="group-card">
              {row(`${c.id}-loose`, 'Pages (no section)', note.categoryId === c.id && !note.sectionId, () => go(c.id, null))}
              {sections.filter((x) => x.categoryId === c.id).map((x) => row(x.id, x.name, note.sectionId === x.id, () => go(c.id, x.id), true))}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/* ===================== Sections, notebooks, deleted pages ===================== */

function SectionSheets({
  addingTo,
  onAdded,
  onCancel,
  menu,
  onMenuClose,
}: {
  addingTo: string | null
  onAdded: (id: string) => void
  onCancel: () => void
  menu: NoteSection | null
  onMenuClose: () => void
}) {
  const add = useStore((s) => s.addNoteSection)
  const rename = useStore((s) => s.renameNoteSection)
  const move = useStore((s) => s.moveNoteSection)
  const remove = useStore((s) => s.deleteNoteSection)
  const pageCount = useStore((s) => (menu ? s.notes.filter((n) => n.sectionId === menu.id && !n.trashedAt).length : 0))
  const categories = useStore((s) => s.noteCategories)
  const [name, setName] = useState('')
  const [seen, setSeen] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const key = addingTo ? `add:${addingTo}` : menu ? `menu:${menu.id}` : null
  if (key !== seen) {
    setSeen(key)
    setName(menu ? menu.name : '')
  }
  const save = () => {
    const n = name.trim()
    if (!n) return
    if (addingTo) onAdded(add(addingTo, n))
    else if (menu) {
      rename(menu.id, n)
      onMenuClose()
    }
  }
  return (
    <>
      <Sheet
        open={!!addingTo}
        onClose={onCancel}
        title={`New section in ${categories.find((c) => c.id === addingTo)?.name ?? ''}`}
        footer={
          <div className="btn-pair">
            <Button onClick={onCancel}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={!name.trim()}>
              Add
            </Button>
          </div>
        }
      >
        <TextField label="Section name" value={name} autoFocus onChange={(e) => setName(e.target.value)} placeholder="e.g. Sermons, Meetings, Ideas" onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Sheet>
      <Sheet
        open={!!menu && !confirm}
        onClose={onMenuClose}
        title="Section"
        footer={
          <div className="btn-pair">
            <Button onClick={onMenuClose}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={!name.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <div className="stack">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          {menu && (
            <div className="group-card">
              <button type="button" className="row" onClick={() => (move(menu.id, -1), onMenuClose())}>
                <span className="row-label">Move up</span>
              </button>
              <button type="button" className="row" onClick={() => (move(menu.id, 1), onMenuClose())}>
                <span className="row-label">Move down</span>
              </button>
              <button type="button" className="row" onClick={() => setConfirm(true)}>
                <span className="row-label">Delete section</span>
              </button>
            </div>
          )}
        </div>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${menu?.name ?? 'section'}?`}
        message={pageCount ? `Its ${pageCount} page${pageCount === 1 ? '' : 's'} go to Recently deleted for ${NOTE_TRASH_DAYS} days, so you can restore them.` : 'This section is empty.'}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (menu) remove(menu.id)
          onMenuClose()
        }}
      />
    </>
  )
}

function NotebooksEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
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
      title="Notebooks"
      noun="notebook"
      hint="Drag to change the order. Switch one off to hide it (its pages stay searchable). Tap a name to rename or delete it."
      items={categories}
      onReorder={reorder}
      onRename={rename}
      onAdd={add}
      onDelete={remove}
      onToggleHidden={setHidden}
      deleteBlocked={() => (categories.length <= 1 ? 'Keep at least one notebook' : null)}
      deleteMessage={(c) => {
        const n = notes.filter((x) => x.categoryId === c.id).length
        const to = categories.find((x) => x.id !== c.id)?.name
        return n ? `"${c.name}" will be deleted and its sections and ${n} page${n === 1 ? '' : 's'} moved to ${to}.` : `"${c.name}" will be deleted.`
      }}
    />
  )
}

function TrashList() {
  const notes = useStore((s) => s.notes)
  const restore = useStore((s) => s.restoreNote)
  const remove = useStore((s) => s.deleteNote)
  const trash = notes.filter((n) => n.trashedAt).sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0))
  const daysLeft = (n: Note) => Math.max(0, NOTE_TRASH_DAYS - Math.floor((Date.now() - (n.trashedAt ?? 0)) / 86_400_000))
  if (!trash.length) return <p className="list-note">Nothing deleted recently.</p>
  return (
    <>
      <div className="group-card">
        {trash.map((n) => (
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
      <p className="list-hint">Deleted pages are kept for {NOTE_TRASH_DAYS} days, then removed.</p>
    </>
  )
}

function TrashSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Recently deleted">
      <TrashList />
    </Sheet>
  )
}
