import { useEffect, useRef, useState } from 'react'
import { AutoTextarea, Chip, ChipRow, CircleCheck, Disclosure, Fab } from '../../components/controls'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Confirm, Sheet } from '../../components/overlays'
import { Button, Empty, IconButton, PageHeader, TextField } from '../../components/ui'
import { IconEdit, IconPrayer } from '../../icons'
import { fmtShortDate, parseKey } from '../../lib/date'
import { useSwipe } from '../../lib/swipe'
import { toast } from '../../lib/toast'
import { cx } from '../../lib/util'
import { GENERAL, useStore, type Prayer } from '../../store'

type View = 'all' | string
const VIEW_KEY = 'life.prayerView'

const readView = (): View => {
  try {
    return localStorage.getItem(VIEW_KEY) || 'all'
  } catch {
    return 'all'
  }
}

export function PrayerPage() {
  const prayers = useStore((s) => s.prayers)
  const categories = useStore((s) => s.prayerCategories)
  const answer = useStore((s) => s.answerPrayer)
  const unanswer = useStore((s) => s.unanswerPrayer)

  const views: View[] = ['all', ...categories.map((c) => c.id)]
  const [viewPref, setViewPref] = useState<View>(readView)
  const view = views.includes(viewPref) ? viewPref : 'all'
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const [editing, setEditing] = useState<Prayer | 'new' | null>(null)
  const [showAnswered, setShowAnswered] = useState(false)
  const [editingCats, setEditingCats] = useState(false)
  const [ticking, setTicking] = useState<string[]>([])
  const chipsRef = useRef<HTMLDivElement>(null)

  const choose = (v: View, d?: 'next' | 'prev') => {
    setDir(d ?? (views.indexOf(v) > views.indexOf(view) ? 'next' : 'prev'))
    setViewPref(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }
  const step = (delta: 1 | -1) => {
    const i = views.indexOf(view) + delta
    if (i >= 0 && i < views.length) choose(views[i], delta > 0 ? 'next' : 'prev')
  }
  const swipe = useSwipe(
    () => step(1),
    () => step(-1),
  )

  useEffect(() => {
    const row = chipsRef.current
    const chip = row?.querySelector<HTMLElement>('.chip.is-on')
    if (!row || !chip) return
    row.scrollTo({ left: Math.max(0, chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2), behavior: 'smooth' })
  }, [view])

  const inView = prayers.filter((p) => view === 'all' || p.categoryId === view)
  const praying = inView.filter((p) => !p.answered).sort((a, b) => b.createdAt - a.createdAt)
  const answered = inView.filter((p) => p.answered).sort((a, b) => (b.answered!.date > a.answered!.date ? 1 : -1))
  const openCount = (catId: string) => prayers.filter((p) => !p.answered && p.categoryId === catId).length
  const totalOpen = prayers.filter((p) => !p.answered).length
  const totalAnswered = prayers.length - totalOpen
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? GENERAL.name

  const tick = (p: Prayer) => {
    setTicking((t) => [...t, p.id])
    window.setTimeout(() => {
      answer(p.id)
      setTicking((t) => t.filter((x) => x !== p.id))
      toast('Marked as answered', { label: 'Undo', run: () => unanswer(p.id) })
    }, 320)
  }

  const addCategory = view === 'all' ? GENERAL.id : view

  return (
    <div className="page page-fab">
      <PageHeader
        title="Prayer"
        subtitle={`${totalOpen} to pray for${totalAnswered ? ` · ${totalAnswered} answered` : ''}`}
        actions={<IconButton label="Edit categories" icon={IconEdit} onClick={() => setEditingCats(true)} />}
      />

      <div className="chip-row chip-row-scroll" ref={chipsRef}>
        <Chip selected={view === 'all'} onClick={() => choose('all')} count={totalOpen}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} selected={view === c.id} onClick={() => choose(c.id)} count={openCount(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="swipe-area" {...swipe}>
        <div key={view} className={cx('swipe-pane', 'stack', dir && `slide-${dir}`)}>
          {praying.length === 0 && answered.length === 0 ? (
            <Empty
              icon={IconPrayer}
              title="Nothing here yet"
              text="Tap + to add someone or something to pray for. Tick it off when it's answered."
            />
          ) : praying.length === 0 ? (
            <p className="list-note">Nothing waiting here right now.</p>
          ) : (
            <div className="group-card">
              {praying.map((p) => (
                <div key={p.id} className={cx('prayer-row', ticking.includes(p.id) && 'is-completing')}>
                  <CircleCheck checked={ticking.includes(p.id)} onChange={() => tick(p)} label={`Answered: ${p.person || p.request}`} />
                  <button type="button" className="prayer" onClick={() => setEditing(p)}>
                    <PrayerText p={p} />
                    <span className="prayer-date">
                      {view === 'all' && p.categoryId !== GENERAL.id ? `${catName(p.categoryId)} · ` : ''}
                      Since {fmtShortDate(new Date(p.createdAt))}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {answered.length > 0 && (
            <>
              <Disclosure open={showAnswered} onToggle={() => setShowAnswered((v) => !v)}>
                Answered ({answered.length})
              </Disclosure>
              {showAnswered && (
                <div className="group-card">
                  {answered.map((p) => (
                    <div key={p.id} className="prayer-row is-answered">
                      <CircleCheck checked onChange={() => unanswer(p.id)} label={`Move back to praying: ${p.person || p.request}`} />
                      <button type="button" className="prayer" onClick={() => setEditing(p)}>
                        <PrayerText p={p} />
                        <span className="prayer-answer">
                          <span className="prayer-answer-date">Answered {fmtShortDate(parseKey(p.answered!.date))}</span>
                          {p.answered!.note && <span>{p.answered!.note}</span>}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Fab label="Add prayer" onClick={() => setEditing('new')} />
      <PrayerSheet target={editing} defaultCategory={addCategory} onClose={() => setEditing(null)} />
      <CategoriesEditor open={editingCats} onClose={() => setEditingCats(false)} />
    </div>
  )
}

function PrayerText({ p }: { p: Prayer }) {
  return p.person ? (
    <>
      <span className="prayer-person">{p.person}</span>
      {p.request && <span className="prayer-request">{p.request}</span>}
    </>
  ) : (
    <span className="prayer-person">{p.request}</span>
  )
}

/* ---------- Add / edit ---------- */

function PrayerSheet({ target, defaultCategory, onClose }: { target: Prayer | 'new' | null; defaultCategory: string; onClose: () => void }) {
  const categories = useStore((s) => s.prayerCategories)
  const live = useStore((s) => (target && target !== 'new' ? s.prayers.find((p) => p.id === target.id) : undefined))
  const add = useStore((s) => s.addPrayer)
  const update = useStore((s) => s.updatePrayer)
  const remove = useStore((s) => s.deletePrayer)
  const restore = useStore((s) => s.restorePrayer)
  const answer = useStore((s) => s.answerPrayer)
  const unanswer = useStore((s) => s.unanswerPrayer)
  const setNote = useStore((s) => s.setAnswerNote)

  const [person, setPerson] = useState('')
  const [request, setRequest] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [note, setNoteText] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [seenFor, setSeenFor] = useState<string | null>(null)

  const key = target === null ? null : target === 'new' ? 'new' : target.id
  if (key !== seenFor) {
    setSeenFor(key)
    if (target === 'new') {
      setPerson('')
      setRequest('')
      setCategory(defaultCategory)
    } else if (target) {
      setPerson(target.person)
      setRequest(target.request)
      setCategory(target.categoryId)
      setNoteText(target.answered?.note ?? '')
    }
  }

  const existing = live
  const valid = !!(person.trim() || request.trim())

  const save = () => {
    if (!valid) return
    if (existing) {
      update(existing.id, { person: person.trim(), request: request.trim(), categoryId: category })
      if (existing.answered && note !== existing.answered.note) setNote(existing.id, note.trim())
    } else add({ categoryId: category, person, request })
    onClose()
  }

  return (
    <>
      <Sheet
        open={target !== null}
        onClose={onClose}
        title={existing ? (existing.answered ? 'Answered prayer' : 'Prayer') : 'New prayer'}
        footer={
          <div className="btn-pair">
            {existing ? (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Delete
              </Button>
            ) : (
              <Button onClick={onClose}>Cancel</Button>
            )}
            <Button variant="primary" onClick={save} disabled={!valid}>
              Save
            </Button>
          </div>
        }
      >
        <div className="stack">
          <TextField label="For (optional)" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Who is it for?" />
          <label className="field">
            <span className="field-label">Prayer</span>
            <AutoTextarea
              className="field-input field-area"
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="What to pray for"
              autoFocus={!existing}
            />
          </label>
          {categories.length > 1 && (
            <div>
              <span className="mini-label">Category</span>
              <ChipRow>
                {categories.map((c) => (
                  <Chip key={c.id} selected={category === c.id} onClick={() => setCategory(c.id)}>
                    {c.name}
                  </Chip>
                ))}
              </ChipRow>
            </div>
          )}
          {existing?.answered && (
            <label className="field">
              <span className="field-label">Answered {fmtShortDate(parseKey(existing.answered.date))}: how?</span>
              <AutoTextarea
                className="field-input field-area"
                value={note}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="What happened (optional)"
              />
            </label>
          )}
          {existing &&
            (existing.answered ? (
              <Button
                block
                onClick={() => {
                  unanswer(existing.id)
                  onClose()
                  toast('Moved back to praying')
                }}
              >
                Move back to praying
              </Button>
            ) : (
              <Button
                block
                onClick={() => {
                  update(existing.id, { person: person.trim(), request: request.trim(), categoryId: category })
                  answer(existing.id)
                  onClose()
                  toast('Marked as answered')
                }}
              >
                Mark as answered
              </Button>
            ))}
        </div>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete prayer?"
        message="This prayer and any answer note will be deleted."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!existing) return
          const copy = existing
          remove(copy.id)
          onClose()
          toast('Prayer deleted', { label: 'Undo', run: () => restore(copy) })
        }}
      />
    </>
  )
}

/* ---------- Categories ---------- */

export function CategoriesEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const categories = useStore((s) => s.prayerCategories)
  const prayers = useStore((s) => s.prayers)
  const add = useStore((s) => s.addPrayerCategory)
  const rename = useStore((s) => s.renamePrayerCategory)
  const reorder = useStore((s) => s.reorderPrayerCategories)
  const remove = useStore((s) => s.deletePrayerCategory)
  return (
    <NamedListEditor
      open={open}
      onClose={onClose}
      title="Prayer categories"
      noun="category"
      hint="Drag to change the order. Tap a name to rename or delete it. Prayers in a deleted category move to General."
      items={categories}
      onReorder={reorder}
      onRename={rename}
      onAdd={add}
      onDelete={remove}
      deleteBlocked={(c) => (c.id === GENERAL.id ? "General can't be deleted, but you can rename it" : null)}
      deleteMessage={(c) => {
        const n = prayers.filter((p) => p.categoryId === c.id).length
        return n ? `"${c.name}" will be deleted and its ${n} prayer${n === 1 ? '' : 's'} moved to General.` : `"${c.name}" will be deleted.`
      }}
    />
  )
}
