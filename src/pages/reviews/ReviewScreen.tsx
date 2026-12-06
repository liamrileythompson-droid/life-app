import { useEffect, useMemo, useRef, useState } from 'react'
import { Disclosure } from '../../components/controls'
import { DocText, DocView, parseLine } from '../../components/DocText'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { Button, IconButton, TextField } from '../../components/ui'
import { IconBack, IconCheck, IconChevron, IconContents, IconDots, IconFormat, IconPlus } from '../../icons'
import { addDays, dateKey, parseKey } from '../../lib/date'
import { useFormatBar } from '../../lib/format'
import { toast } from '../../lib/toast'
import { cx, uid } from '../../lib/util'
import { entryId, GENERAL, useStore, type Data, type Review, type ReviewKind, type ReviewSection } from '../../store'
import { COMMITMENTS_ID, GROUPS, reviewOrder, reviewTitle } from '../../store/reviewTemplates'

/* ---------- Dates and the quarter at a glance ---------- */

export function periodRange(r: Pick<Review, 'period' | 'year' | 'quarter'>): [string, string] {
  if (r.period === 'year') return [`${r.year}-01-01`, `${r.year}-12-31`]
  const m0 = ((r.quarter ?? 1) - 1) * 3
  const start = new Date(r.year, m0, 1)
  const end = new Date(r.year, m0 + 3, 0)
  return [dateKey(start), dateKey(end)]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const periodLabel = (r: Pick<Review, 'period' | 'year' | 'quarter'>) =>
  r.period === 'year' ? `January – December ${r.year}` : `${MONTHS[((r.quarter ?? 1) - 1) * 3]} – ${MONTHS[((r.quarter ?? 1) - 1) * 3 + 2]} ${r.year}`

/** Days from `from` to `to` (inclusive), stopping at today. */
function daysIn(from: string, to: string) {
  const today = dateKey(new Date())
  const end = to < today ? to : today
  const out: string[] = []
  for (let d = parseKey(from); dateKey(d) <= end; d = addDays(d, 1)) out.push(dateKey(d))
  return out
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function glance(s: Data, from: string, to: string) {
  const days = daysIn(from, to)
  const active = s.habits.filter((h) => !h.archived)
  const ids = new Set(active.map((h) => h.id))
  const ticks = days.reduce((n, d) => n + (s.habitLog[d] ?? []).filter((id) => ids.has(id)).length, 0)
  const possible = days.length * active.length
  const inRange = (k: string | null | undefined) => !!k && k >= from && k <= to
  const fromMs = parseKey(from).getTime()
  const toMs = addDays(parseKey(to), 1).getTime()
  return {
    days: days.length,
    habits: possible ? Math.round((ticks / possible) * 100) : null,
    gym: s.gymSessions.filter((g) => inRange(g.date) && !g.condition && Object.values(g.sets).some((l) => l.some((e) => e.reps != null || e.weight != null))).length,
    books: s.books.filter((b) => b.status === 'finished' && inRange(b.finished)).length,
    answered: s.prayers.filter((p) => inRange(p.answered?.date)).length,
    prayed: s.prayers.reduce((n, p) => n + (p.prayedOn ?? []).filter(inRange).length, 0),
    tasks: s.tasks.filter((t) => t.done && t.doneAt && t.doneAt >= fromMs && t.doneAt < toMs).length,
  }
}

/* ---------- The document ---------- */

/** A review on a phone: full screen. On a computer the document is the main view instead. */
export function ReviewScreen({
  kind,
  id,
  onClose,
  onOpen,
}: {
  kind: ReviewKind
  id: string | null
  onClose: () => void
  onOpen: (id: string) => void
}) {
  const [last, setLast] = useState(id)
  if (id && id !== last) setLast(id)
  const rid = id ?? last
  return (
    <Screen open={!!id} onClose={onClose} title={kind === 'family' ? 'Family review' : 'Review'} bare>
      {rid && <ReviewDoc kind={kind} id={rid} onOpen={onOpen} onDeleted={onClose} onBack={onClose} />}
    </Screen>
  )
}

export function ReviewDoc({
  kind,
  id: rid,
  onOpen,
  onDeleted,
  onBack,
}: {
  kind: ReviewKind
  id: string
  onOpen: (id: string) => void
  onDeleted: () => void
  /** Phone: the bar is the screen's header, so it has the way back. */
  onBack?: () => void
}) {
  const reviews = useStore((s) => (kind === 'family' ? s.familyReviews : s.reviews))
  const entries = useStore((s) => (kind === 'family' ? s.familyEntries : s.reviewEntries))
  const setText = useStore((s) => s.setReviewText)
  const setSections = useStore((s) => s.setReviewSections)
  const deleteReview = useStore((s) => s.deleteReview)
  const addTask = useStore((s) => s.addTask)
  const addPrayer = useStore((s) => s.addPrayer)
  const addHabit = useStore((s) => s.addHabit)
  const lists = useStore((s) => s.lists)
  const state = useStore()
  const [contents, setContents] = useState(false)
  const [menu, setMenu] = useState<{ mode: 'section'; section: ReviewSection } | { mode: 'add'; group: string; parentId: string | null } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [picking, setPicking] = useState(false)
  const [allLast, setAllLast] = useState(false)
  const formatOpen = useFormatBar((f) => f.open)
  const toggleFormat = useFormatBar((f) => f.toggle)
  const top = useRef<HTMLDivElement>(null)

  const review = reviews.find((r) => r.id === rid)
  // A different review: start at its top.
  useEffect(() => {
    top.current?.closest('.screen-body, .reviews-main')?.scrollTo(0, 0)
  }, [rid])
  const textOf = (reviewId: string, sectionId: string) => entries.find((e) => e.id === entryId(reviewId, sectionId))?.text ?? ''

  /** The review before this one (same kind and period), for "last time" notes. */
  const prev = useMemo(() => {
    if (!review) return undefined
    return reviews
      .filter((r) => r.period === review.period && reviewOrder(r) < reviewOrder(review))
      .sort((a, b) => reviewOrder(b) - reviewOrder(a))[0]
  }, [reviews, review])

  if (!review) return null
  const [from, to] = periodRange(review)
  const prevSectionFor = (sec: ReviewSection) => {
    if (!prev) return undefined
    const parentTitle = (r: Review, s: ReviewSection) => (s.parentId ? r.sections.find((x) => x.id === s.parentId)?.title ?? '' : '')
    return (
      prev.sections.find((x) => x.id === sec.id) ??
      prev.sections.find((x) => norm(x.title) === norm(sec.title) && norm(parentTitle(prev, x)) === norm(parentTitle(review, sec)))
    )
  }

  const toTodo = (text: string) => {
    const list = lists.find((l) => !l.hidden) ?? lists[0]
    addTask({ list: list.id, title: text })
    toast(`Added to To-do · ${list.name}`)
  }
  const toPrayer = (text: string) => {
    addPrayer({ categoryId: GENERAL.id, person: '', request: text })
    toast('Added to Prayer')
  }
  const toHabit = (text: string) => {
    if (state.habits.some((h) => norm(h.name) === norm(text))) return toast(`"${text}" is already a habit`)
    addHabit(text)
    toast(`Added "${text}" to Habits`)
  }

  const jump = (sectionId: string) => {
    setContents(false)
    window.setTimeout(() => document.getElementById(`sec-${sectionId}`)?.scrollIntoView({ block: 'start' }), 320)
  }

  const groups = review.groups
  const topLevel = (g: string) => review.sections.filter((s) => s.group === g && !s.parentId)
  const children = (p: string) => review.sections.filter((s) => s.parentId === p)
  const written = review.sections.filter((s) => textOf(review.id, s.id).trim()).length

  const moveSection = (sec: ReviewSection, dir: -1 | 1) => {
    const sibs = review.sections.filter((s) => s.group === sec.group && s.parentId === sec.parentId)
    const i = sibs.findIndex((s) => s.id === sec.id)
    const other = sibs[i + dir]
    if (!other) return
    const list = [...review.sections]
    const a = list.findIndex((s) => s.id === sec.id)
    const b = list.findIndex((s) => s.id === other.id)
    ;[list[a], list[b]] = [list[b], list[a]]
    setSections(kind, review.id, list)
  }

  const addLabel = (g: string) => (g === GROUPS.roles ? 'Add role' : g === GROUPS.areas ? 'Add area' : 'Add question')

  const section = (sec: ReviewSection, depth: number) => {
    const p = prevSectionFor(sec)
    const prevText = p && prev ? textOf(prev.id, p.id) : ''
    const actions = [
      { label: 'To-do', run: toTodo },
      { label: 'Prayer', run: toPrayer },
      ...(sec.group === GROUPS.implementation || sec.id === COMMITMENTS_ID ? [{ label: 'Habit', run: toHabit }] : []),
    ]
    return (
      <section key={sec.id} id={`sec-${sec.id}`} className={depth ? 'review-sec is-child' : 'review-sec'}>
        <div className="review-sec-head">
          <h3 className={depth ? 'review-sec-title is-child' : 'review-sec-title'}>{sec.title}</h3>
          <IconButton label={`Options for ${sec.title}`} icon={IconDots} onClick={() => setMenu({ mode: 'section', section: sec })} />
        </div>
        {prevText.trim() && <LastTime label={prev ? reviewTitle(prev) : ''} text={prevText} all={allLast} />}
        <DocText
          value={textOf(review.id, sec.id)}
          onChange={(t) => setText(kind, review.id, sec.id, t)}
          label={sec.title}
          placeholder="Tap to write"
          actions={actions}
        />
        {children(sec.id).map((c) => section(c, depth + 1))}
      </section>
    )
  }

  const ordered = [...reviews].sort((a, b) => reviewOrder(a) - reviewOrder(b))
  const at = ordered.findIndex((r) => r.id === review.id)
  const older = ordered[at - 1]
  const newer = ordered[at + 1]
  // An empty review made before older ones were imported: offer to start it from the latest earlier one.
  const base = written === 0 && prev && prev.sections.some((x) => !review.sections.some((y) => y.id === x.id)) ? prev : undefined

  return (
    <>
      <div className={cx('doc-bar', onBack && 'is-header')} ref={top}>
        {onBack && <IconButton label="Back to reviews" icon={IconBack} onClick={onBack} />}
        <button type="button" className="doc-bar-title" onClick={() => setPicking(true)} aria-label={`${reviewTitle(review)}: choose another review`}>
          <span>{kind === 'family' ? `Family · ${reviewTitle(review)}` : reviewTitle(review)}</span>
          <IconChevron size={16} className="doc-bar-caret" />
        </button>
        <span className="doc-bar-gap" />
        {prev && (
          <button type="button" className={cx('doc-bar-toggle', allLast && 'is-on')} aria-pressed={allLast} onClick={() => setAllLast((v) => !v)}>
            Last time
          </button>
        )}
        <span className="doc-bar-pager">
          <IconButton label={older ? `Open ${reviewTitle(older)}` : 'No earlier review'} icon={IconBack} disabled={!older} onClick={() => older && onOpen(older.id)} />
          <IconButton label={newer ? `Open ${reviewTitle(newer)}` : 'No later review'} icon={IconChevron} disabled={!newer} onClick={() => newer && onOpen(newer.id)} />
        </span>
        <IconButton label="Formatting" icon={IconFormat} className={cx(formatOpen && 'is-on')} aria-pressed={formatOpen} onClick={toggleFormat} />
        <IconButton label="Contents" icon={IconContents} onClick={() => setContents(true)} />
      </div>
      <div className="review-doc">
        {base && (
          <div className="card rebase">
            <p className="family-text">
              This review is still empty. Start it from your {reviewTitle(base)} review instead: the same roles, people and questions, with what you wrote then beside
              each one.
            </p>
            <Button variant="primary" onClick={() => setSections(kind, review.id, base.sections.map((x) => ({ ...x })), [...base.groups])}>
              Use {reviewTitle(base)}
            </Button>
          </div>
        )}
        <p className="review-sub">
          {review.period === 'year' ? 'Annual review' : 'Quarterly review'} · {periodLabel(review)} · {written} of {review.sections.length} written
        </p>

        {kind === 'personal' && <Glance g={glance(state, from, to)} period={review.period} />}
        {kind === 'personal' && review.period === 'quarter' && prev && <Commitments prevText={textOf(prev.id, COMMITMENTS_ID)} prevTitle={reviewTitle(prev)} from={from} to={to} onHabit={toHabit} />}
        {review.period === 'year' && <YearQuarters kind={kind} year={review.year} onOpen={onOpen} />}

        {groups.map((g) => (
          <div key={g} className="review-group" id={`grp-${g}`}>
            <h2 className="review-group-title">{g}</h2>
            {topLevel(g).map((s) => section(s, 0))}
            <Button icon={IconPlus} className="review-add" onClick={() => setMenu({ mode: 'add', group: g, parentId: null })}>
              {addLabel(g)}
            </Button>
          </div>
        ))}

        <Button variant="ghost" className="review-delete" onClick={() => setConfirmDelete(true)}>
          Delete this review
        </Button>
      </div>

      <Sheet open={contents} onClose={() => setContents(false)} title="Contents">
        <div className="contents">
          {groups.map((g) => (
            <div key={g} className="contents-group">
              <span className="mini-label">{g}</span>
              {topLevel(g).map((s) => (
                <div key={s.id}>
                  <button type="button" className="contents-row" onClick={() => jump(s.id)}>
                    <span>{s.title}</span>
                    {textOf(review.id, s.id).trim() ? <span className="contents-dot" aria-label="written" /> : null}
                  </button>
                  {children(s.id).map((c) => (
                    <button key={c.id} type="button" className="contents-row is-child" onClick={() => jump(c.id)}>
                      <span>{c.title}</span>
                      {textOf(review.id, c.id).trim() ? <span className="contents-dot" aria-label="written" /> : null}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </Sheet>

      <SectionSheet
        target={menu}
        onClose={() => setMenu(null)}
        onRename={(sec, title) => setSections(kind, review.id, review.sections.map((s) => (s.id === sec.id ? { ...s, title } : s)))}
        onAdd={(group, parentId, title) => {
          const s: ReviewSection = { id: uid(), title, group, parentId }
          // Under a parent: after its last child. Otherwise: at the end of the group.
          const list = [...review.sections]
          const anchor = parentId ? [...list].reverse().find((x) => x.parentId === parentId || x.id === parentId) : [...list].reverse().find((x) => x.group === group)
          const at = anchor ? list.indexOf(anchor) + 1 : list.length
          list.splice(at, 0, s)
          setSections(kind, review.id, list)
          jump(s.id)
        }}
        onMove={moveSection}
        onDelete={(sec) => setSections(kind, review.id, review.sections.filter((s) => s.id !== sec.id && s.parentId !== sec.id))}
        canAddUnder={(sec) => !sec.parentId && sec.group === GROUPS.roles}
      />

      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this review?"
        message={`${reviewTitle(review)} and everything written in it will be deleted${kind === 'family' ? ' for both of you' : ''}.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          deleteReview(kind, review.id)
          onDeleted()
        }}
      />

      <Sheet open={picking} onClose={() => setPicking(false)} title={kind === 'family' ? 'Family reviews' : 'Your reviews'}>
        <div className="group-card review-pick">
          {[...ordered].reverse().map((r) => (
            <button
              key={r.id}
              type="button"
              className={cx('row', r.id === review.id && 'is-current')}
              onClick={() => {
                setPicking(false)
                if (r.id !== review.id) onOpen(r.id)
              }}
            >
              <span className="row-label">
                {reviewTitle(r)}
                <span className="row-sub">{periodLabel(r)}</span>
              </span>
              {r.id === review.id && <IconCheck size={20} className="review-pick-on" />}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
}

function LastTime({ label, text, all }: { label: string; text: string; all: boolean }) {
  const [own, setOpen] = useState(false)
  const [lastAll, setLastAll] = useState(all)
  if (all !== lastAll) {
    // The "Last time" switch opens or closes them all.
    setLastAll(all)
    setOpen(all)
  }
  const open = own
  return (
    <div className="last-time">
      <Disclosure open={open} onToggle={() => setOpen((v) => !v)}>
        Last time{label ? ` · ${label}` : ''}
      </Disclosure>
      {open && (
        <div className="last-time-body">
          <DocView text={text} />
        </div>
      )}
    </div>
  )
}

function Glance({ g, period }: { g: ReturnType<typeof glance>; period: Review['period'] }) {
  // Nothing recorded in Life for this period (e.g. a review from before you used it).
  if (!g.days || !(g.habits || g.gym || g.books || g.answered || g.prayed || g.tasks)) return null
  const tile = (label: string, value: string) => (
    <div className="glance-tile">
      <span className="tile-value num">{value}</span>
      <span className="glance-label">{label}</span>
    </div>
  )
  return (
    <section className="card glance">
      <h2 className="card-title">{period === 'year' ? 'The year at a glance' : 'The quarter at a glance'}</h2>
      <div className="glance-grid">
        {tile('habits done', g.habits === null ? '–' : `${g.habits}%`)}
        {tile('gym sessions', String(g.gym))}
        {tile('books finished', String(g.books))}
        {tile('prayers answered', String(g.answered))}
        {tile('times prayed for', String(g.prayed))}
        {tile('tasks done', String(g.tasks))}
      </div>
      <p className="fine-print">From Life, {g.days} day{g.days === 1 ? '' : 's'} so far.</p>
    </section>
  )
}

function Commitments({ prevText, prevTitle, from, to, onHabit }: { prevText: string; prevTitle: string; from: string; to: string; onHabit: (name: string) => void }) {
  const habits = useStore((s) => s.habits)
  const log = useStore((s) => s.habitLog)
  const items = prevText
    .split('\n')
    .map(parseLine)
    .filter((l) => l.indent === 0 && l.kind !== 'h' && l.text.trim().replace(/^[\s.:-]+$/, ''))
    .map((l) => l.text.replace(/\*\*/g, '').replace(/:\s*$/, '').trim())
    .filter((t) => t.length > 1)
  if (!items.length) return null
  const days = daysIn(from, to)
  const match = (name: string) => {
    const n = norm(name)
    // Same name, or one starts with the other ("Exercise daily" ↔ "Exercise"), but not a word in the middle.
    return habits.find((h) => norm(h.name) === n) ?? habits.find((h) => n.startsWith(norm(h.name) + ' ') || norm(h.name).startsWith(n + ' '))
  }
  return (
    <section className="card commitments">
      <h2 className="card-title">Your commitments from {prevTitle}</h2>
      <div className="commit-list">
        {items.map((name) => {
          const h = match(name)
          const done = h ? days.filter((d) => (log[d] ?? []).includes(h.id)).length : 0
          const pct = h && days.length ? Math.round((done / days.length) * 100) : null
          return (
            <div key={name} className="commit-row">
              <span className="commit-name">{name}</span>
              {h ? (
                <span className="commit-stat num">
                  {pct}% <span className="commit-sub">{done} of {days.length} days</span>
                </span>
              ) : (
                <button type="button" className="set-action" onClick={() => onHabit(name)}>
                  <IconPlus size={16} />
                  Track
                </button>
              )}
            </div>
          )
        })}
      </div>
      <p className="fine-print">Commitments you track as habits show how often you kept them this quarter.</p>
    </section>
  )
}

function YearQuarters({ kind, year, onOpen }: { kind: ReviewKind; year: number; onOpen: (id: string) => void }) {
  const reviews = useStore((s) => (kind === 'family' ? s.familyReviews : s.reviews))
  const entries = useStore((s) => (kind === 'family' ? s.familyEntries : s.reviewEntries))
  const quarters = reviews.filter((r) => r.period === 'quarter' && r.year === year).sort((a, b) => (a.quarter ?? 0) - (b.quarter ?? 0))
  const [open, setOpen] = useState<string | null>(null)
  if (!quarters.length) return null
  const KEY = kind === 'personal' ? ['thankful', 'trials', 'observations', 'excited'] : null
  return (
    <section className="card year-quarters">
      <h2 className="card-title">This year's quarterly reviews</h2>
      {quarters.map((q) => {
        const secs = KEY ? q.sections.filter((s) => KEY.includes(s.id)) : q.sections
        return (
          <div key={q.id} className="yq">
            <div className="yq-head">
              <Disclosure open={open === q.id} onToggle={() => setOpen(open === q.id ? null : q.id)}>
                Q{q.quarter}
              </Disclosure>
              <button type="button" className="set-action" onClick={() => onOpen(q.id)}>
                Open
              </button>
            </div>
            {open === q.id &&
              secs.map((s) => {
                const t = entries.find((e) => e.id === entryId(q.id, s.id))?.text ?? ''
                return t.trim() ? (
                  <div key={s.id} className="yq-sec">
                    <span className="mini-label">{s.title}</span>
                    <DocView text={t} />
                  </div>
                ) : null
              })}
          </div>
        )
      })}
    </section>
  )
}

function SectionSheet({
  target,
  onClose,
  onRename,
  onAdd,
  onMove,
  onDelete,
  canAddUnder,
}: {
  target: { mode: 'section'; section: ReviewSection } | { mode: 'add'; group: string; parentId: string | null } | null
  onClose: () => void
  onRename: (s: ReviewSection, title: string) => void
  onAdd: (group: string, parentId: string | null, title: string) => void
  onMove: (s: ReviewSection, dir: -1 | 1) => void
  onDelete: (s: ReviewSection) => void
  canAddUnder: (s: ReviewSection) => boolean
}) {
  const [name, setName] = useState('')
  const [adding, setAdding] = useState<{ group: string; parentId: string | null } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [seen, setSeen] = useState(target)
  if (target !== seen) {
    setSeen(target)
    setConfirm(false)
    if (target?.mode === 'add') {
      setAdding({ group: target.group, parentId: target.parentId })
      setName('')
    } else {
      setAdding(null)
      setName(target?.mode === 'section' ? target.section.title : '')
    }
  }
  const sec = target?.mode === 'section' ? target.section : null

  const save = () => {
    const t = name.trim()
    if (!t) return
    if (adding) onAdd(adding.group, adding.parentId, t)
    else if (sec) onRename(sec, t)
    onClose()
  }

  return (
    <>
      <Sheet
        open={!!target && !confirm}
        onClose={onClose}
        title={adding ? (adding.parentId ? 'Add under this role' : 'Add a section') : 'Section'}
        footer={
          <div className="btn-pair">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={!name.trim()}>
              {adding ? 'Add' : 'Save'}
            </Button>
          </div>
        }
      >
        <div className="stack">
          <TextField
            label={adding ? 'Name' : 'Title'}
            value={name}
            autoFocus={!!adding}
            onChange={(e) => setName(e.target.value)}
            placeholder={adding?.parentId ? 'A person or topic' : 'e.g. Grandson, or a new question'}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
          {sec && (
            <div className="group-card">
              {canAddUnder(sec) && (
                <button type="button" className="row" onClick={() => (setAdding({ group: sec.group, parentId: sec.id }), setName(''))}>
                  <span className="row-label">Add a person or topic under {sec.title}</span>
                </button>
              )}
              <button type="button" className="row" onClick={() => (onMove(sec, -1), onClose())}>
                <span className="row-label">Move up</span>
              </button>
              <button type="button" className="row" onClick={() => (onMove(sec, 1), onClose())}>
                <span className="row-label">Move down</span>
              </button>
              <button type="button" className="row" onClick={() => setConfirm(true)}>
                <span className="row-label">Remove from this review</span>
              </button>
            </div>
          )}
          {sec && <p className="fine-print">Changes here carry into your next review, which starts from this one.</p>}
        </div>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Remove ${sec?.title ?? ''}?`}
        message="It's removed from this review (and anything under it). Earlier reviews keep theirs."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (sec) onDelete(sec)
          onClose()
        }}
      />
    </>
  )
}
