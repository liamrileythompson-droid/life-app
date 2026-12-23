import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AutoTextarea, Fab, SearchField } from '../../components/controls'
import { DocText, plainText, wordCount } from '../../components/DocText'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { SidePanel } from '../../components/SidePanel'
import { Button, Empty, IconButton, PageHeader, TextField } from '../../components/ui'
import { IconBack, IconCheck, IconChevron, IconDots, IconEdit, IconFormat, IconImport, IconNotes, IconPin, IconPlus, IconTrash } from '../../icons'
import { fmtShortDate } from '../../lib/date'
import { useIsDesktop } from '../../lib/desktop'
import { useFormatBar } from '../../lib/format'
import { toast } from '../../lib/toast'
import { cx, haptic, moveItem } from '../../lib/util'
import { NOTE_TRASH_DAYS, useStore, type Note, type NoteSection } from '../../store'
import { OneNoteImport } from './OneNoteImport'
import { useJump } from '../../lib/jump'

/*
 * Notes, filed like OneNote: notebooks (Personal, Business, Ministry) hold sections,
 * sections hold pages, and a page can have subpages under it. A notebook can
 * also keep loose pages that aren't in a section.
 *  - Computer: sections | pages | the open page, in slim columns.
 *  - Phone: sections, then a section's pages, then the page.
 */

/** A section, or a notebook's loose pages (sectionId null). */
interface Place {
  categoryId: string
  sectionId: string | null
}

const PLACE_KEY = 'life.notesPlace'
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

const fullDate = (t: number) => {
  const d = new Date(t)
  return `${d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}`
}

const edited = (t: number) => {
  const d = new Date(t)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
  return fmtShortDate(d) + (d.getFullYear() !== today.getFullYear() ? ` ${d.getFullYear()}` : '')
}

/**
 * Pages in order: pinned first, then newest first, each followed by its
 * subpages (oldest first, as they were added).
 */
function ordered(notes: Note[]): Array<{ note: Note; sub: boolean }> {
  const ids = new Set(notes.map((n) => n.id))
  const tops = notes.filter((n) => !n.parentId || !ids.has(n.parentId)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
  const out: Array<{ note: Note; sub: boolean }> = []
  for (const t of tops) {
    out.push({ note: t, sub: false })
    for (const c of notes.filter((n) => n.parentId === t.id).sort((a, b) => a.createdAt - b.createdAt)) out.push({ note: c, sub: true })
  }
  return out
}

function usePlaceName() {
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  return (n: Pick<Note, 'categoryId' | 'sectionId'>) => {
    const cat = categories.find((c) => c.id === n.categoryId)?.name ?? 'Notes'
    const sec = n.sectionId ? sections.find((x) => x.id === n.sectionId)?.name : null
    return sec ? `${cat} › ${sec}` : cat
  }
}

/** The notebook and section you were last in (remembered on this device). */
function usePlace() {
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const [place, setPlaceState] = useState<Place>(() => readJSON(PLACE_KEY, { categoryId: 'personal', sectionId: null }))
  const shown = categories.filter((c) => !c.hidden)
  const categoryId = shown.some((c) => c.id === place.categoryId) ? place.categoryId : shown[0]?.id ?? categories[0].id
  const sectionId = place.sectionId && sections.some((x) => x.id === place.sectionId && x.categoryId === categoryId) ? place.sectionId : null
  const setPlace = (p: Place) => {
    setPlaceState(p)
    writeJSON(PLACE_KEY, p)
  }
  return { place: { categoryId, sectionId }, setPlace }
}

function useSearch(query: string) {
  const notes = useStore((s) => s.notes)
  const q = query.trim().toLowerCase()
  return useMemo(
    () =>
      q
        ? notes
            .filter((n) => !n.trashedAt && `${n.title}\n${plainText(n.body)}`.toLowerCase().includes(q))
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((note) => ({ note, sub: false }))
        : [],
    [q, notes],
  )
}

/* ===================== Shared pieces ===================== */

/** Notebooks as tabs across the top: Personal | Business | Ministry. */
function NotebookTabs({ categoryId, onPick }: { categoryId: string; onPick: (id: string) => void }) {
  const categories = useStore((s) => s.noteCategories)
  const shown = categories.filter((c) => !c.hidden || c.id === categoryId)
  return (
    <div className="nb-tabs" role="tablist" aria-label="Notebooks">
      {shown.map((c) => (
        <button
          key={c.id}
          type="button"
          role="tab"
          aria-selected={c.id === categoryId}
          className={cx('nb-tab', c.id === categoryId && 'is-on')}
          onClick={() => c.id !== categoryId && onPick(c.id)}
        >
          {c.name}
        </button>
      ))}
    </div>
  )
}

/** Slim section rows, like OneNote's section list. */
function SectionList({ categoryId, current, onOpen, onAdd, onMenu }: { categoryId: string; current: string | null | undefined; onOpen: (sectionId: string | null) => void; onAdd: () => void; onMenu: (s: NoteSection) => void }) {
  const sections = useStore((s) => s.noteSections)
  const notes = useStore((s) => s.notes)
  const live = notes.filter((n) => !n.trashedAt && n.categoryId === categoryId)
  const secs = sections.filter((x) => x.categoryId === categoryId)
  const loose = live.filter((n) => !n.sectionId).length
  const reorder = useStore((s) => s.reorderNoteSections)
  // Drag with the mouse; on a phone, press and hold a section, then drag.
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 320, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
  )
  const ids = secs.map((x) => x.id)
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    reorder(categoryId, moveItem(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
    haptic()
  }
  const row = (name: string, count: number, sectionId: string | null, sec?: NoteSection) => (
    <>
      <button type="button" data-nav className="sec-btn" onClick={() => onOpen(sectionId)}>
        <span className="sec-tab" aria-hidden="true" />
        <span className="sec-name">{name}</span>
        <span className="sec-count num">{count}</span>
      </button>
      {sec && <IconButton label={`Options for ${name}`} icon={IconDots} className="sec-more" onClick={() => onMenu(sec)} />}
    </>
  )
  return (
    <div className="sec-list">
      <button type="button" className="list-add" onClick={onAdd}>
        <IconPlus size={18} />
        Add section
      </button>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        autoScroll={{ threshold: { x: 0, y: 0.2 } }}
        onDragStart={() => haptic(12)}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="sec-sortable">
            {secs.map((x) => (
              <SectionDrag key={x.id} id={x.id} current={current === x.id}>
                {row(x.name, live.filter((n) => n.sectionId === x.id).length, x.id, x)}
              </SectionDrag>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {(loose > 0 || !secs.length) && <div className={cx('sec-row', current === null && 'is-current')}>{row('Pages', loose, null)}</div>}
    </div>
  )
}

function SectionDrag({ id, current, children }: { id: string; current: boolean; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      className={cx('sec-row', current && 'is-current', isDragging && 'is-dragging')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      role="listitem"
      tabIndex={-1}
      title="Drag to reorder"
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>
  )
}

/** Slim page rows; subpages sit indented under their page. */
function PageList({ items, current, onOpen, onAdd, showPlace }: { items: Array<{ note: Note; sub: boolean }>; current?: string | null; onOpen: (id: string) => void; onAdd?: () => void; showPlace?: boolean }) {
  const placeName = usePlaceName()
  return (
    <div className="pg-list">
      {onAdd && (
        <button type="button" className="list-add" onClick={onAdd}>
          <IconPlus size={18} />
          Add page
        </button>
      )}
      {items.map(({ note: n, sub }) => (
        <button key={n.id} type="button" data-nav className={cx('pg-row', sub && 'is-sub', n.id === current && 'is-current')} onClick={() => onOpen(n.id)}>
          <span className="pg-title">{noteTitle(n)}</span>
          {n.pinned && <IconPin size={14} className="note-pin" />}
          {showPlace && <span className="pg-place">{placeName(n)}</span>}
        </button>
      ))}
    </div>
  )
}

/* ===================== Page ===================== */

export function NotesPage() {
  const desktop = useIsDesktop()
  const purge = useStore((s) => s.purgeOldNotes)
  useEffect(() => purge(), [purge])
  return desktop ? <NotesColumns /> : <NotesPhone />
}

/* ---------- Computer: sections | pages | the page ---------- */

function NotesColumns() {
  const notes = useStore((s) => s.notes)
  const sections = useStore((s) => s.noteSections)
  const addNote = useStore((s) => s.addNote)
  const { place, setPlace } = usePlace()
  const [selected, setSelected] = useState<{ id: string; fresh: boolean } | null>(null)
  const [query, setQuery] = useState('')
  const [trashView, setTrashView] = useState(false)
  const [editingBooks, setEditingBooks] = useState(false)
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [menu, setMenu] = useState<NoteSection | null>(null)
  const [importing, setImporting] = useState(false)
  const results = useSearch(query)
  useJump('notes', (id) => {
    const n = useStore.getState().notes.find((x) => x.id === id && !x.trashedAt)
    if (!n) return
    setPlace({ categoryId: n.categoryId, sectionId: n.sectionId ?? null })
    setTrashView(false)
    setQuery('')
    setSelected({ id, fresh: false })
  })

  const go = (p: Place) => {
    setPlace(p)
    setTrashView(false)
    setQuery('')
    setSelected(null)
  }
  const live = notes.filter((n) => !n.trashedAt)
  const here = live.filter((n) => n.categoryId === place.categoryId && (n.sectionId ?? null) === place.sectionId)
  const items = ordered(here)
  const current = selected && notes.some((n) => n.id === selected.id && !n.trashedAt) ? selected : items[0] ? { id: items[0].note.id, fresh: false } : null
  const secName = place.sectionId ? sections.find((x) => x.id === place.sectionId)?.name ?? 'Section' : 'Pages'
  const trashCount = notes.filter((n) => n.trashedAt).length

  return (
    <div className="notes-desk">
      <SidePanel id="notes-nav" label="Sections" width={220} min={170} max={380} className="notes-nav">
        <div className="notes-nav-head">
          <NotebookTabs categoryId={place.categoryId} onPick={(id) => go({ categoryId: id, sectionId: null })} />
        </div>
        <SearchField value={query} onChange={setQuery} placeholder="Search notes" />
        <SectionList categoryId={place.categoryId} current={trashView || query ? undefined : place.sectionId} onOpen={(sectionId) => go({ categoryId: place.categoryId, sectionId })} onAdd={() => setAddingTo(place.categoryId)} onMenu={setMenu} />
        <div className="sec-foot">
          <button type="button" data-nav className={cx('sec-row sec-trash', trashView && 'is-current')} onClick={() => (setTrashView(true), setQuery(''))}>
            <span className="sec-btn">
              <IconTrash size={16} />
              <span className="sec-name">Recently deleted</span>
              <span className="sec-count num">{trashCount}</span>
            </span>
          </button>
          <span className="sec-foot-tools">
            <button type="button" className="sec-tool" onClick={() => setEditingBooks(true)}>
              <IconEdit size={15} />
              Notebooks
            </button>
            <button type="button" className="sec-tool" onClick={() => setImporting(true)}>
              <IconImport size={15} />
              OneNote import
            </button>
          </span>
        </div>
      </SidePanel>

      <SidePanel id="notes-pages" label="Pages" width={250} min={180} max={480} className="notes-pages">
        <div className="notes-pages-head">
          <h2 title={query ? 'Search' : trashView ? 'Recently deleted' : secName}>{query ? 'Search' : trashView ? 'Recently deleted' : secName}</h2>
        </div>
        {query.trim() ? (
          results.length ? <PageList items={results} current={current?.id} onOpen={(id) => setSelected({ id, fresh: false })} showPlace /> : <p className="list-note pg-note">No pages match “{query}”.</p>
        ) : trashView ? (
          <div className="pg-trash">
            <TrashList />
          </div>
        ) : (
          <>
            <PageList
              items={items}
              current={current?.id}
              onOpen={(id) => setSelected({ id, fresh: false })}
              onAdd={() => setSelected({ id: addNote(place.categoryId, { sectionId: place.sectionId }), fresh: true })}
            />
            {!items.length && <p className="list-note pg-note">No pages yet.</p>}
          </>
        )}
      </SidePanel>

      <main className="notes-main">
        {current && !trashView ? (
          <NoteDoc key={current.id} id={current.id} fresh={current.fresh} onGone={() => setSelected(null)} onOpen={(id) => setSelected({ id, fresh: true })} />
        ) : (
          <div className="reviews-none">
            <Empty icon={IconNotes} title="No page open" text="Pick a page, or add one." />
          </div>
        )}
      </main>

      <SectionSheets
        addingTo={addingTo}
        onAdded={(id) => {
          setAddingTo(null)
          go({ categoryId: place.categoryId, sectionId: id })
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

/* ---------- Phone: sections, then a section's pages, then the page ---------- */

function NotesPhone() {
  const notes = useStore((s) => s.notes)
  const sections = useStore((s) => s.noteSections)
  const addNote = useStore((s) => s.addNote)
  const { place, setPlace } = usePlace()
  const [query, setQuery] = useState('')
  const [sectionOpen, setSectionOpen] = useState<Place | null>(null)
  const [page, setPage] = useState<{ id: string; fresh: boolean } | null>(null)
  const [editingBooks, setEditingBooks] = useState(false)
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [menu, setMenu] = useState<NoteSection | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const results = useSearch(query)
  useJump('notes', (id) => {
    const n = useStore.getState().notes.find((x) => x.id === id && !x.trashedAt)
    if (!n) return
    setPlace({ categoryId: n.categoryId, sectionId: n.sectionId ?? null })
    setPage({ id, fresh: false })
  })
  const live = notes.filter((n) => !n.trashedAt)
  const trashCount = notes.filter((n) => n.trashedAt).length

  const openSection = (sectionId: string | null) => {
    const p = { categoryId: place.categoryId, sectionId }
    setPlace(p)
    setSectionOpen(p)
  }
  const sec = sectionOpen
  const secPages = sec ? ordered(live.filter((n) => n.categoryId === sec.categoryId && (n.sectionId ?? null) === sec.sectionId)) : []
  const secName = sec?.sectionId ? sections.find((x) => x.id === sec.sectionId)?.name ?? 'Section' : 'Pages'

  return (
    <div className="page page-fab notes-phone">
      <PageHeader
        title="Notes"
        subtitle={`${live.length} page${live.length === 1 ? '' : 's'}`}
        actions={
          <>
            <IconButton label="Edit notebooks" icon={IconEdit} onClick={() => setEditingBooks(true)} />
            <IconButton label="Import from OneNote" icon={IconImport} onClick={() => setImporting(true)} />
            <IconButton label={`Recently deleted (${trashCount})`} icon={IconTrash} onClick={() => setTrashOpen(true)} />
          </>
        }
      />
      <NotebookTabs categoryId={place.categoryId} onPick={(id) => setPlace({ categoryId: id, sectionId: null })} />
      <SearchField value={query} onChange={setQuery} placeholder="Search all notes" />

      {query.trim() ? (
        results.length ? (
          <div className="group-card">
            <PageList items={results} onOpen={(id) => setPage({ id, fresh: false })} showPlace />
          </div>
        ) : (
          <p className="list-note">No pages match “{query}”.</p>
        )
      ) : (
        <>
          <div className="group-card">
            <SectionList categoryId={place.categoryId} current={undefined} onOpen={openSection} onAdd={() => setAddingTo(place.categoryId)} onMenu={setMenu} />
          </div>
        </>
      )}

      <Fab label="New page" onClick={() => setPage({ id: addNote(place.categoryId, { sectionId: null }), fresh: true })} />

      <Screen
        open={!!sectionOpen}
        onClose={() => setSectionOpen(null)}
        title={secName}
        actions={
          sec && (
            <IconButton label="Add page" icon={IconPlus} onClick={() => setPage({ id: addNote(sec.categoryId, { sectionId: sec.sectionId }), fresh: true })} />
          )
        }
      >
        <div className="group-card">
          <PageList items={secPages} onOpen={(id) => setPage({ id, fresh: false })} onAdd={() => sec && setPage({ id: addNote(sec.categoryId, { sectionId: sec.sectionId }), fresh: true })} />
        </div>
        {!secPages.length && <p className="list-note">No pages yet.</p>}
      </Screen>

      <Screen open={!!page} onClose={() => setPage(null)} title="Page" bare>
        {page && <NoteDoc key={page.id} id={page.id} fresh={page.fresh} onBack={() => setPage(null)} onGone={() => setPage(null)} onOpen={(id) => setPage({ id, fresh: true })} />}
      </Screen>

      <SectionSheets addingTo={addingTo} onAdded={(id) => (setAddingTo(null), openSection(id))} onCancel={() => setAddingTo(null)} menu={menu} onMenuClose={() => setMenu(null)} />
      <NotebooksEditor open={editingBooks} onClose={() => setEditingBooks(false)} />
      <TrashSheet open={trashOpen} onClose={() => setTrashOpen(false)} />
      <OneNoteImport open={importing} onClose={() => setImporting(false)} />
    </div>
  )
}

/* ===================== One page ===================== */

function NoteDoc({ id, fresh, onBack, onGone, onOpen }: { id: string; fresh: boolean; onBack?: () => void; onGone: () => void; onOpen: (id: string) => void }) {
  const note = useStore((s) => s.notes.find((n) => n.id === id))
  const parent = useStore((s) => (note?.parentId ? s.notes.find((n) => n.id === note.parentId) : undefined))
  const subCount = useStore((s) => s.notes.filter((n) => n.parentId === id && !n.trashedAt).length)
  const update = useStore((s) => s.updateNote)
  const addNote = useStore((s) => s.addNote)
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
      const hasSubs = useStore.getState().notes.some((x) => x.parentId === id && !x.trashedAt)
      if (n && !n.trashedAt && !hasSubs && !n.title.trim() && !n.body.trim()) useStore.getState().deleteNote(id)
    },
    [id],
  )

  if (!note) return null
  const toTodo = (text: string) => {
    const list = lists.find((l) => !l.hidden) ?? lists[0]
    addTask({ list: list.id, title: text })
    toast(`Added to To-do · ${list.name}`)
  }
  const addSubpage = () => {
    const top = note.parentId ?? note.id
    onOpen(addNote(note.categoryId, { sectionId: note.sectionId, parentId: top }))
  }
  const words = wordCount(`${note.title}\n${note.body}`)

  return (
    <>
      <div className={cx('doc-bar', onBack && 'is-header')}>
        {onBack && <IconButton label="Back to notes" icon={IconBack} onClick={onBack} />}
        <button type="button" className="title-chip" onClick={() => setMoving(true)} title={placeName(note)} aria-label={`In ${placeName(note)}. Move`}>
          <span>{placeName(note).split(' › ').pop()}</span>
          <IconChevron size={16} className="title-chip-caret" />
        </button>
        <span className="doc-bar-gap" />
        <IconButton label="Add page to this note" icon={IconPlus} onClick={addSubpage} />
        <IconButton label="Formatting" icon={IconFormat} className={cx(formatOpen && 'is-on')} aria-pressed={formatOpen} onClick={toggleFormat} />
        <IconButton label={note.pinned ? 'Unpin' : 'Pin to top'} icon={IconPin} className={cx(note.pinned && 'is-on')} onClick={() => update(note.id, { pinned: !note.pinned })} />
        <IconButton
          label="Delete page"
          icon={IconTrash}
          onClick={() => {
            if (!note.title.trim() && !note.body.trim() && !subCount) remove(id)
            else {
              trash(id)
              toast(subCount ? `Page and ${subCount} subpage${subCount === 1 ? '' : 's'} deleted` : 'Page deleted', { label: 'Undo', run: () => restore(id) })
            }
            onGone()
          }}
        />
      </div>
      <div className="detail note-detail">
        {parent && (
          <button type="button" className="note-parent" onClick={() => onOpen(parent.id)}>
            <IconBack size={14} />
            {noteTitle(parent)}
          </button>
        )}
        <AutoTextarea
          className="detail-title"
          value={note.title}
          placeholder={parent ? 'Subpage title' : 'Title'}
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
        <p className="note-date">{fullDate(note.createdAt)}</p>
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
          Edited {edited(note.updatedAt)} · {words} word{words === 1 ? '' : 's'}
          {subCount ? ` · ${subCount} subpage${subCount === 1 ? '' : 's'}` : ''}
        </p>
      </div>
      <MoveSheet open={moving} onClose={() => setMoving(false)} note={note} />
    </>
  )
}

/** Choose a notebook and section for a page (its subpages come too). */
function MoveSheet({ open, onClose, note }: { open: boolean; onClose: () => void; note: Note }) {
  const categories = useStore((s) => s.noteCategories)
  const sections = useStore((s) => s.noteSections)
  const move = useStore((s) => s.moveNote)
  const go = (categoryId: string, sectionId: string | null) => {
    move(note.parentId ?? note.id, categoryId, sectionId)
    onClose()
  }
  const row = (key: string, label: string, on: boolean, run: () => void, child = false) => (
    <button key={key} type="button" className={cx('row', on && 'is-current', child && 'move-child')} onClick={run}>
      <span className="row-label">{label}</span>
      {on && <IconCheck size={20} className="review-pick-on" />}
    </button>
  )
  return (
    <Sheet open={open} onClose={onClose} title={note.parentId ? 'Move this note (with its pages) to' : 'Move page to'}>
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
  // Subpages deleted along with their page come back with it, so only the page is listed.
  const trash = notes
    .filter((n) => n.trashedAt && !(n.parentId && notes.some((p) => p.id === n.parentId && p.trashedAt === n.trashedAt)))
    .sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0))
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
