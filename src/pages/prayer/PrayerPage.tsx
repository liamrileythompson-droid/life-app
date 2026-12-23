import { useState } from 'react'
import { AutoTextarea, CircleCheck, Disclosure, Fab, Picker, Segmented } from '../../components/controls'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Confirm, Sheet, useNoPullToRefresh } from '../../components/overlays'
import { SwipeTabs } from '../../components/SwipeTabs'
import { Button, Empty, IconButton, PageHeader, TextField } from '../../components/ui'
import { IconEdit, IconPrayer } from '../../icons'
import { dateKey, fmtShortDate, parseKey, useToday } from '../../lib/date'
import { toast } from '../../lib/toast'
import { cx, haptic } from '../../lib/util'
import { GENERAL, useStore, type Prayer } from '../../store'
import { useJump } from '../../lib/jump'

/*
 * Prayer: ticking a prayer means "prayed for today" (it resets each day).
 * Answered prayers live in their own tab, kept as a record for encouragement.
 * One-off prayers are done once prayed for; recurring ones come back each day.
 */

/** Older prayers have no flag and were all daily, so they stay recurring. */
export const isRecurring = (p: Prayer) => p.recurring !== false
/** Prayed for: today for a recurring prayer, ever for a one-off. */
const isDone = (p: Prayer, todayK: string) => (isRecurring(p) ? !!p.prayedOn?.includes(todayK) : (p.prayedOn?.length ?? 0) > 0)

const ANSWERED = '__answered'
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
  // Scrolling up through prayers must never reload the page.
  useNoPullToRefresh(true)
  const prayers = useStore((s) => s.prayers)
  const categories = useStore((s) => s.prayerCategories)
  const togglePrayed = useStore((s) => s.togglePrayed)
  const today = useToday()
  const todayK = dateKey(today)

  const views: View[] = ['all', ...categories.map((c) => c.id), ANSWERED]
  const [viewPref, setViewPref] = useState<View>(readView)
  const view = views.includes(viewPref) ? viewPref : 'all'
  const [editing, setEditing] = useState<Prayer | 'new' | 'new-answered' | null>(null)
  const [editingCats, setEditingCats] = useState(false)
  useJump('prayer', (id) => {
    const p = useStore.getState().prayers.find((x) => x.id === id)
    if (p) setEditing(p)
  })
  const [showPrayed, setShowPrayed] = useState(false)

  const choose = (v: View) => {
    setViewPref(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }

  const open = prayers.filter((p) => !p.answered)
  const answered = prayers.filter((p) => p.answered).sort((a, b) => (b.answered!.date > a.answered!.date ? 1 : b.answered!.date < a.answered!.date ? -1 : b.updatedAt - a.updatedAt))
  const prayedToday = open.filter((p) => p.prayedOn?.includes(todayK)).length
  const active = open.filter((p) => isRecurring(p) || !isDone(p, todayK) || p.prayedOn?.includes(todayK))
  const openCount = (catId: string) => active.filter((p) => p.categoryId === catId).length
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? GENERAL.name

  const onAdd = () => setEditing(view === ANSWERED ? 'new-answered' : 'new')
  const addCategory = view === 'all' || view === ANSWERED ? GENERAL.id : view

  return (
    <div className="page page-fill">
      <PageHeader
        title="Prayer"
        subtitle={`${active.length} to pray for${active.length ? ` · ${prayedToday} prayed for today` : ''}`}
        actions={<IconButton label="Edit categories" icon={IconEdit} onClick={() => setEditingCats(true)} />}
      />

      <SwipeTabs
        label="Prayer categories"
        active={view}
        onChange={choose}
        tabs={[
          { id: 'all', label: 'All', count: active.length },
          ...categories.map((c) => ({ id: c.id, label: c.name, count: openCount(c.id) })),
          { id: ANSWERED, label: 'Answered', count: answered.length },
        ]}
        renderPane={(paneId) => {
          if (paneId === ANSWERED) return <AnsweredList answered={answered} catName={catName} onOpen={setEditing} />
          const items = open
            .filter((p) => paneId === 'all' || p.categoryId === paneId)
            .sort((a, b) => b.createdAt - a.createdAt)
          if (!items.length) {
            return (
              <Empty
                icon={IconPrayer}
                title="Nothing here yet"
                text="Tap + to add a prayer point. A one-off is done once you tick it; a recurring one comes back each day. When God answers, mark it answered and it moves to Answered."
              />
            )
          }
          const todo = items.filter((p) => !isDone(p, todayK))
          const prayed = items.filter((p) => isDone(p, todayK))
          const row = (p: Prayer) => {
            const done = isDone(p, todayK)
            const once = !isRecurring(p)
            const times = p.prayedOn?.length ?? 0
            const last = p.prayedOn?.filter((d) => d !== todayK).slice(-1)[0]
            return (
              <div key={p.id} className={cx('prayer-row', done && 'is-prayed')}>
                <CircleCheck
                  checked={done}
                  onChange={() => {
                    if (done && once) {
                      // Unticking a one-off clears every day it was ticked, so it goes back to the list.
                      for (const d of p.prayedOn ?? []) togglePrayed(p.id, d)
                      return
                    }
                    togglePrayed(p.id, todayK)
                    if (!done) {
                      haptic()
                      toast(once ? 'Prayed for' : 'Prayed for today', { label: 'Undo', run: () => togglePrayed(p.id, todayK) })
                    }
                  }}
                  label={`${once ? 'Prayed for' : 'Prayed for today'}: ${p.person || p.request}`}
                />
                <button type="button" className="prayer" onClick={() => setEditing(p)}>
                  <PrayerText p={p} />
                  <span className="prayer-date">
                    {paneId === 'all' && p.categoryId !== GENERAL.id ? `${catName(p.categoryId)} · ` : ''}
                    {once
                      ? done
                        ? `One-off · prayed ${p.prayedOn!.includes(todayK) ? 'today' : fmtShortDate(parseKey(p.prayedOn![p.prayedOn!.length - 1]))}`
                        : `One-off · added ${fmtShortDate(new Date(p.createdAt))}`
                      : done
                        ? 'Prayed for today'
                        : last
                          ? `Last prayed ${fmtShortDate(parseKey(last))}`
                          : `Added ${fmtShortDate(new Date(p.createdAt))}`}
                    {!once && times > 1 ? ` · ${times} times` : ''}
                  </span>
                </button>
              </div>
            )
          }
          return (
            <div className="stack">
              {todo.length > 0 ? (
                <>
                  <div className="group-card">{todo.map(row)}</div>
                </>
              ) : (
                <p className="list-note">All prayed for today.</p>
              )}
              {prayed.length > 0 && (
                <>
                  <Disclosure open={showPrayed} onToggle={() => setShowPrayed((v) => !v)}>
                    Prayed for ({prayed.length})
                  </Disclosure>
                  {showPrayed && <div className="group-card">{prayed.map(row)}</div>}
                </>
              )}
            </div>
          )
        }}
      />

      <Fab label={view === ANSWERED ? 'Add answered prayer' : 'Add prayer'} onClick={onAdd} />
      <PrayerSheet target={editing} defaultCategory={addCategory} onClose={() => setEditing(null)} />
      <CategoriesEditor open={editingCats} onClose={() => setEditingCats(false)} />
    </div>
  )
}

function AnsweredList({ answered, catName, onOpen }: { answered: Prayer[]; catName: (id: string) => string; onOpen: (p: Prayer) => void }) {
  if (!answered.length) {
    return (
      <Empty
        icon={IconPrayer}
        title="No answered prayers yet"
        text="When God answers a prayer, open it and mark it answered, or tap + to record one. They're kept here to look back on."
      />
    )
  }
  const thisYear = String(new Date().getFullYear())
  const yearCount = answered.filter((p) => p.answered!.date.startsWith(thisYear)).length
  return (
    <div className="stack">
      <div className="answered-hero">
        <span className="answered-num num">{answered.length}</span>
        <span>
          answered prayer{answered.length === 1 ? '' : 's'}
          {yearCount ? ` · ${yearCount} this year` : ''}
        </span>
      </div>
      <div className="group-card">
        {answered.map((p) => (
          <button key={p.id} type="button" className="prayer answered-item" onClick={() => onOpen(p)}>
            <span className="prayer-answer-date">
              {fmtShortDate(parseKey(p.answered!.date))} {p.answered!.date.slice(0, 4)}
              {p.categoryId !== GENERAL.id ? ` · ${catName(p.categoryId)}` : ''}
            </span>
            <PrayerText p={p} />
            {p.answered!.note && <span className="answered-note">{p.answered!.note}</span>}
          </button>
        ))}
      </div>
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

type Kind = 'point' | 'answered'
type Repeat = 'once' | 'daily'

function PrayerSheet({
  target,
  defaultCategory,
  onClose,
}: {
  target: Prayer | 'new' | 'new-answered' | null
  defaultCategory: string
  onClose: () => void
}) {
  const categories = useStore((s) => s.prayerCategories)
  const live = useStore((s) => (target && typeof target === 'object' ? s.prayers.find((p) => p.id === target.id) : undefined))
  const add = useStore((s) => s.addPrayer)
  const update = useStore((s) => s.updatePrayer)
  const setAnswer = useStore((s) => s.setAnswer)
  const remove = useStore((s) => s.deletePrayer)
  const restore = useStore((s) => s.restorePrayer)

  const [person, setPerson] = useState('')
  const [request, setRequest] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [kind, setKind] = useState<Kind>('point')
  const [repeat, setRepeat] = useState<Repeat>('once')
  const [answeredOn, setAnsweredOn] = useState(dateKey(new Date()))
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [seenFor, setSeenFor] = useState<string | null>(null)

  const key = target === null ? null : typeof target === 'string' ? target : target.id
  if (key !== seenFor) {
    setSeenFor(key)
    if (target === 'new' || target === 'new-answered') {
      setPerson('')
      setRequest('')
      setCategory(defaultCategory)
      setKind(target === 'new-answered' ? 'answered' : 'point')
      setRepeat('once')
      setAnsweredOn(dateKey(new Date()))
      setNote('')
    } else if (target) {
      setPerson(target.person)
      setRequest(target.request)
      setCategory(target.categoryId)
      setKind(target.answered ? 'answered' : 'point')
      setRepeat(isRecurring(target) ? 'daily' : 'once')
      setAnsweredOn(target.answered?.date ?? dateKey(new Date()))
      setNote(target.answered?.note ?? '')
    }
  }

  const existing = live
  const valid = !!(person.trim() || request.trim())
  const answer = kind === 'answered' ? { date: answeredOn || dateKey(new Date()), note: note.trim() } : null

  const save = () => {
    if (!valid) return
    if (existing) {
      update(existing.id, { person: person.trim(), request: request.trim(), categoryId: category, recurring: repeat === 'daily' })
      const was = existing.answered
      if (JSON.stringify(was) !== JSON.stringify(answer)) setAnswer(existing.id, answer)
      if (!was && answer) toast('Moved to Answered. Praise God!')
      else if (was && !answer) toast('Moved back to praying')
    } else {
      add({ categoryId: category, person, request, recurring: repeat === 'daily', answered: answer })
      toast(answer ? 'Added to Answered' : 'Prayer added')
    }
    onClose()
  }

  return (
    <>
      <Sheet
        open={target !== null}
        onClose={onClose}
        title={existing ? (existing.answered ? 'Answered prayer' : 'Prayer') : kind === 'answered' ? 'New answered prayer' : 'New prayer'}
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
          <Segmented<Kind>
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'point', label: 'Prayer point' },
              { value: 'answered', label: 'Answered prayer' },
            ]}
          />
          {kind === 'point' && (
            <Segmented<Repeat>
              label="Repeat"
              value={repeat}
              onChange={setRepeat}
              options={[
                { value: 'once', label: 'One off' },
                { value: 'daily', label: 'Recurring' },
              ]}
            />
          )}
          {categories.length > 1 && (
            <Picker<string>
              label="Category"
              value={category}
              onChange={setCategory}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          )}
          {existing?.person && <TextField label="For" value={person} onChange={(e) => setPerson(e.target.value)} />}
          <label className="field">
            <span className="field-label">{kind === 'answered' ? 'What was prayed for' : 'Pray for'}</span>
            <AutoTextarea
              className="field-input field-area"
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder={kind === 'answered' ? 'The request' : 'What to pray for'}
              autoFocus={!existing}
            />
          </label>
          {kind === 'answered' && (
            <>
              <label className="field">
                <span className="field-label">Answered on</span>
                <input type="date" className="field-input date-field-input" value={answeredOn} onChange={(e) => setAnsweredOn(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">How God answered (optional)</span>
                <AutoTextarea className="field-input field-area" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened" />
              </label>
            </>
          )}
          {existing && !existing.answered && kind === 'point' && (
            <Button block onClick={() => setKind('answered')}>
              Mark as answered
            </Button>
          )}
          {existing && (existing.prayedOn?.length ?? 0) > 0 && (
            <p className="fine-print">
              Prayed for {existing.prayedOn!.length} time{existing.prayedOn!.length === 1 ? '' : 's'}, most recently{' '}
              {fmtShortDate(parseKey(existing.prayedOn![existing.prayedOn!.length - 1]))}.
            </p>
          )}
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
      hint="Drag to change the order. Tap a name to rename or delete it. Prayers in a deleted category move to General. Answered always stays last."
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
