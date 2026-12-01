import { useMemo, useState } from 'react'
import { AutoTextarea, Fab, SearchField, Segmented } from '../components/controls'
import { Confirm, Sheet } from '../components/overlays'
import { Button, Empty, PageHeader, TextField } from '../components/ui'
import { IconBook, IconStar } from '../icons'
import { dateKey, fmtShortDate, parseKey } from '../lib/date'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'
import { useStore, type Book, type BookInput, type BookStatus } from '../store'

const STATUS_LABEL: Record<BookStatus, string> = { reading: 'Reading', finished: 'Finished', want: 'Want to read' }

const pct = (b: Book) => (b.pages && b.currentPage ? Math.min(100, Math.round((b.currentPage / b.pages) * 100)) : 0)

export function ReadingPage() {
  const books = useStore((s) => s.books)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Book | 'new' | null>(null)

  const q = query.trim().toLowerCase()
  const shown = books.filter((b) => !q || `${b.title} ${b.author} ${b.notes}`.toLowerCase().includes(q))
  const reading = shown.filter((b) => b.status === 'reading').sort((a, b) => b.updatedAt - a.updatedAt)
  const want = shown.filter((b) => b.status === 'want').sort((a, b) => b.createdAt - a.createdAt)
  const finished = shown
    .filter((b) => b.status === 'finished')
    .sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? '') || b.updatedAt - a.updatedAt)

  const year = String(new Date().getFullYear())
  const stats = useMemo(() => {
    const thisYear = books.filter((b) => b.status === 'finished' && (b.finished ?? '').startsWith(year))
    return { count: thisYear.length, pages: thisYear.reduce((n, b) => n + (b.pages ?? 0), 0) }
  }, [books, year])

  const byYear = useMemo(() => {
    const out: Array<{ year: string; items: Book[] }> = []
    for (const b of finished) {
      const y = b.finished?.slice(0, 4) ?? 'Undated'
      const last = out[out.length - 1]
      if (last && last.year === y) last.items.push(b)
      else out.push({ year: y, items: [b] })
    }
    return out
  }, [finished])

  return (
    <div className="page page-fab">
      <PageHeader
        title="Reading"
        subtitle={books.length ? `${stats.count} finished in ${year}${stats.pages ? ` · ${stats.pages.toLocaleString('en-AU')} pages` : ''}` : undefined}
      />

      {books.length === 0 ? (
        <Empty icon={IconBook} title="No books yet" text="Add what you're reading, what you've finished and what's next." />
      ) : (
        <>
          {books.length > 6 && <SearchField value={query} onChange={setQuery} placeholder="Search titles, authors, notes" />}

          {reading.length > 0 && (
            <section className="group">
              <h2 className="group-title">Reading now</h2>
              <div className="books-now">
                {reading.map((b) => (
                  <button key={b.id} type="button" className="book-now" onClick={() => setEditing(b)}>
                    <span className="book-title">{b.title}</span>
                    {b.author && <span className="book-author">{b.author}</span>}
                    <span className="book-progress" aria-hidden="true">
                      <span style={{ width: `${pct(b)}%` }} />
                    </span>
                    <span className="book-meta num">
                      {b.pages ? `Page ${b.currentPage ?? 0} of ${b.pages} · ${pct(b)}%` : b.currentPage ? `Page ${b.currentPage}` : 'Tap to set your page'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {want.length > 0 && <BookList title="Want to read" books={want} onOpen={setEditing} />}

          {byYear.map((g) => (
            <BookList key={g.year} title={`Finished · ${g.year} · ${g.items.length}`} books={g.items} onOpen={setEditing} />
          ))}

          {q && !shown.length && <p className="list-note">No books match “{query}”.</p>}
        </>
      )}

      <Fab label="Add book" onClick={() => setEditing('new')} />
      <BookSheet target={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function BookList({ title, books, onOpen }: { title: string; books: Book[]; onOpen: (b: Book) => void }) {
  return (
    <section className="group">
      <h2 className="group-title">{title}</h2>
      <div className="group-card">
        {books.map((b) => (
          <button key={b.id} type="button" className="book-row" onClick={() => onOpen(b)}>
            <span className="book-text">
              <span className="book-title">{b.title}</span>
              <span className="book-author">{[b.author, b.pages ? `${b.pages} pages` : ''].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="book-side">
              {b.rating ? <Stars value={b.rating} small /> : null}
              {b.status === 'finished' && b.finished && <span className="book-date">{fmtShortDate(parseKey(b.finished))}</span>}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function Stars({ value, onChange, small }: { value: number; onChange?: (v: number | null) => void; small?: boolean }) {
  return (
    <span className={cx('stars', small && 'stars-sm')} role={onChange ? 'radiogroup' : undefined} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className={cx('star', n <= value && 'is-on')}
            onClick={() => onChange(value === n ? null : n)}
          >
            <IconStar size={26} />
          </button>
        ) : (
          <span key={n} className={cx('star', n <= value && 'is-on')}>
            <IconStar size={13} />
          </span>
        ),
      )}
    </span>
  )
}

const blank = (): BookInput => ({
  title: '',
  author: '',
  pages: null,
  status: 'reading',
  currentPage: null,
  started: dateKey(new Date()),
  finished: null,
  rating: null,
  notes: '',
})

const num = (v: string) => {
  const n = parseInt(v.replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : null
}

function BookSheet({ target, onClose }: { target: Book | 'new' | null; onClose: () => void }) {
  const add = useStore((s) => s.addBook)
  const update = useStore((s) => s.updateBook)
  const remove = useStore((s) => s.deleteBook)
  const restore = useStore((s) => s.restoreBook)
  const [form, setForm] = useState<BookInput>(blank)
  const [seen, setSeen] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  const key = target === null ? null : target === 'new' ? 'new' : target.id
  if (key !== seen) {
    setSeen(key)
    if (target === 'new') setForm(blank())
    else if (target) {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = target
      setForm(rest)
    }
  }
  const existing = target && target !== 'new' ? target : null
  const set = (p: Partial<BookInput>) => setForm((f) => ({ ...f, ...p }))

  const setStatus = (status: BookStatus) => {
    const today = dateKey(new Date())
    if (status === 'finished') set({ status, finished: form.finished ?? today, currentPage: form.pages ?? form.currentPage })
    else if (status === 'reading') set({ status, started: form.started ?? today, finished: null })
    else set({ status, finished: null })
  }

  const save = () => {
    if (!form.title.trim()) return
    const clean = { ...form, title: form.title.trim(), author: form.author.trim(), notes: form.notes.trim() }
    if (existing) update(existing.id, clean)
    else {
      add(clean)
      toast(`Added ${clean.title}`)
    }
    onClose()
  }

  return (
    <>
      <Sheet
        open={target !== null}
        onClose={onClose}
        title={existing ? 'Book' : 'New book'}
        footer={
          <div className="btn-pair">
            {existing ? (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Delete
              </Button>
            ) : (
              <Button onClick={onClose}>Cancel</Button>
            )}
            <Button variant="primary" onClick={save} disabled={!form.title.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <div className="stack">
          <TextField label="Title" value={form.title} onChange={(e) => set({ title: e.target.value })} autoFocus={!existing} />
          <div className="field-pair">
            <TextField label="Author" value={form.author} onChange={(e) => set({ author: e.target.value })} />
            <TextField
              label="Pages"
              inputMode="numeric"
              value={form.pages ?? ''}
              onChange={(e) => set({ pages: num(e.target.value) })}
            />
          </div>
          <div>
            <span className="mini-label">Status</span>
            <Segmented<BookStatus>
              label="Status"
              value={form.status}
              onChange={setStatus}
              options={(['reading', 'finished', 'want'] as BookStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            />
          </div>
          {form.status === 'reading' && (
            <div className="field-pair">
              <TextField
                label="Current page"
                inputMode="numeric"
                value={form.currentPage ?? ''}
                onChange={(e) => set({ currentPage: num(e.target.value) })}
              />
              <label className="field">
                <span className="field-label">Started</span>
                <input type="date" className="field-input date-field-input" value={form.started ?? ''} onChange={(e) => set({ started: e.target.value || null })} />
              </label>
            </div>
          )}
          {form.status === 'finished' && (
            <>
              <div className="field-pair">
                <label className="field">
                  <span className="field-label">Started</span>
                  <input type="date" className="field-input date-field-input" value={form.started ?? ''} onChange={(e) => set({ started: e.target.value || null })} />
                </label>
                <label className="field">
                  <span className="field-label">Finished</span>
                  <input type="date" className="field-input date-field-input" value={form.finished ?? ''} onChange={(e) => set({ finished: e.target.value || null })} />
                </label>
              </div>
              <div>
                <span className="mini-label">Rating</span>
                <Stars value={form.rating ?? 0} onChange={(rating) => set({ rating })} />
              </div>
            </>
          )}
          <label className="field">
            <span className="field-label">Notes</span>
            <AutoTextarea
              className="field-input field-area"
              value={form.notes}
              onChange={(e) => set({ notes: e.target.value })}
              placeholder="Quotes, takeaways, who recommended it…"
            />
          </label>
        </div>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete book?"
        message={existing ? `"${existing.title}" will be removed from your reading list.` : ''}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!existing) return
          const copy = existing
          remove(copy.id)
          onClose()
          toast('Book deleted', { label: 'Undo', run: () => restore(copy) })
        }}
      />
    </>
  )
}
