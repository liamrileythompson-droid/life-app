import { useMemo, useState } from 'react'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { Button, IconButton } from '../../components/ui'
import { IconMinus, IconPlus, IconTrash } from '../../icons'
import { dateKey, fmtDayShort, fmtLongDate, parseKey } from '../../lib/date'
import { toast } from '../../lib/toast'
import { cx, haptic } from '../../lib/util'
import { MAX_SETS, useStore, type GymSession, type SetEntry } from '../../store'
import { exKey, knownExerciseNames, setsByName } from './exercises'

export interface SessionTarget {
  workoutId: string
  date: string
  sessionId: string | null
}

const hasValues = (s: GymSession | undefined) =>
  !!s && Object.values(s.sets).some((sets) => sets.some((e) => e.weight != null || e.reps != null))

const fmtNum = (n: number | null | undefined) => (n == null ? '' : String(n))

/** "60 × 8", "60 kg", "× 8" or an empty string. */
export const fmtSet = (e: SetEntry | undefined) => {
  if (!e || (e.weight == null && e.reps == null)) return ''
  if (e.weight != null && e.reps != null) return `${e.weight} × ${e.reps}`
  return e.weight != null ? `${e.weight} kg` : `× ${e.reps}`
}

export function SessionScreen({ target, onClose }: { target: SessionTarget | null; onClose: () => void }) {
  const workouts = useStore((s) => s.workouts)
  const sessions = useStore((s) => s.gymSessions)
  const start = useStore((s) => s.startSession)
  const deleteSession = useStore((s) => s.deleteSession)
  const addExtra = useStore((s) => s.addExtra)

  // The session id is created on the first change, so opening a workout never leaves an empty log.
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [lastTarget, setLastTarget] = useState(target)
  const [confirm, setConfirm] = useState(false)
  const [adding, setAdding] = useState(false)
  if (target && target !== lastTarget) {
    setLastTarget(target)
    setCreatedId(null)
  }
  const t = target ?? lastTarget
  const sessionId = t?.sessionId ?? createdId
  const session = sessions.find((s) => s.id === sessionId)
  const workout = workouts.find((w) => w.id === t?.workoutId)

  const items = useMemo(
    () => [
      ...(workout?.exercises ?? []).map((e) => ({ id: e.id, name: e.name, oneOff: false })),
      ...(session?.extras ?? []).map((e) => ({ id: e.id, name: e.name, oneOff: true })),
    ],
    [workout, session],
  )

  /** For each exercise, the most recent earlier session that logged it, in any workout (matched by name). */
  const previous = useMemo(() => {
    const out: Record<string, { sets: SetEntry[]; date: string }> = {}
    if (!t) return out
    const earlier = sessions
      .filter((s) => s.id !== sessionId && s.date <= t.date)
      .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt))
    for (const ex of items) {
      const key = exKey(ex.name)
      for (const s of earlier) {
        const sets = setsByName(s, workouts, key)
        if (sets.length) {
          out[ex.id] = { sets, date: s.date }
          break
        }
      }
    }
    return out
  }, [sessions, sessionId, t, items, workouts])

  if (!t || !workout) return null

  const ensureSession = () => {
    if (sessionId) return sessionId
    const id = start(t.workoutId, t.date)
    setCreatedId(id)
    return id
  }

  const close = (finished: boolean) => {
    const s = useStore.getState().gymSessions.find((x) => x.id === sessionId)
    if (s && !hasValues(s)) deleteSession(s.id)
    else if (finished && s) toast('Workout saved')
    onClose()
  }

  const isToday = t.date === dateKey(new Date())
  const inSession = new Set(items.map((i) => exKey(i.name)))

  return (
    <Screen
      open={!!target}
      onClose={() => close(true)}
      title={workout.name}
      actions={
        hasValues(session) ? <IconButton label="Delete this workout log" icon={IconTrash} onClick={() => setConfirm(true)} /> : undefined
      }
    >
      <p className="session-date">{isToday ? `Today · ${fmtLongDate(parseKey(t.date))}` : fmtLongDate(parseKey(t.date))}</p>

      <div className="stack">
        {items.map((ex) => (
          <ExerciseBlock
            key={ex.id}
            ex={ex}
            session={session}
            prev={previous[ex.id]}
            skipped={!!session?.skipped?.includes(ex.id)}
            ensureSession={ensureSession}
          />
        ))}
        {items.length === 0 && <p className="list-note">This workout has no exercises yet. Add a one-off below, or add exercises in Settings → Gym workouts.</p>}
        <Button icon={IconPlus} block onClick={() => setAdding(true)}>
          Add exercise
        </Button>
        <p className="list-hint">kg starts at what you lifted last time; type over it to change it. Tap a “Last time” value to copy the whole set. Skip greys out an exercise for this session only.</p>
      </div>

      <AddExerciseSheet
        open={adding}
        onClose={() => setAdding(false)}
        exclude={inSession}
        onAdd={(name) => {
          addExtra(ensureSession(), name)
          haptic()
          setAdding(false)
        }}
      />

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this log?"
        message={`Everything logged for ${workout.name} on ${fmtLongDate(parseKey(t.date))} will be deleted.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (sessionId) deleteSession(sessionId)
          onClose()
        }}
      />
    </Screen>
  )
}

function ExerciseBlock({
  ex,
  session,
  prev,
  skipped,
  ensureSession,
}: {
  ex: { id: string; name: string; oneOff: boolean }
  session: GymSession | undefined
  prev: { sets: SetEntry[]; date: string } | undefined
  skipped: boolean
  ensureSession: () => string
}) {
  const setEntry = useStore((s) => s.setEntry)
  const addSet = useStore((s) => s.addSet)
  const removeSet = useStore((s) => s.removeSet)
  const toggleSkip = useStore((s) => s.toggleSkip)
  const removeExtra = useStore((s) => s.removeExtra)
  const defaultSets = useStore((s) => s.gymDefaultSets)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const write = (i: number, patch: Partial<SetEntry>) => setEntry(ensureSession(), ex.id, i, patch)
  const cur = session?.sets[ex.id]
  const logged = (cur ?? []).some((e) => e.weight != null || e.reps != null)
  const rows = Math.max(defaultSets, cur?.length ?? 0)
  /* kg carried over: last time's weight for this set, else the set above (this session), else last time's final set. */
  const carried: Array<number | null> = []
  for (let i = 0; i < rows; i++) {
    const own = cur?.[i]?.weight
    carried.push(
      own ?? prev?.sets[i]?.weight ?? (i > 0 ? carried[i - 1] : null) ?? [...(prev?.sets ?? [])].reverse().find((e) => e.weight != null)?.weight ?? null,
    )
  }

  const head = (
    <div className="exercise-head">
      <h2 className="card-title">
        {ex.name}
        {ex.oneOff && <span className="tag exercise-tag">One-off</span>}
      </h2>
      {skipped ? <span className="exercise-last">Skipped</span> : prev && <span className="exercise-last">Last {fmtShort(prev.date)}</span>}
    </div>
  )

  if (skipped) {
    return (
      <section className="card exercise is-skipped">
        {head}
        <div className="set-actions">
          <span className="exercise-skip-note">Not done this session</span>
          <button type="button" className="set-action set-action-quiet" onClick={() => toggleSkip(ensureSession(), ex.id)}>
            Undo skip
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="card exercise">
      {head}
      <div className="set-grid" role="table" aria-label={`${ex.name} sets`}>
        <div className="set-row set-row-head" role="row">
          <span role="columnheader">Set</span>
          <span role="columnheader">Last time</span>
          <span role="columnheader">kg</span>
          <span role="columnheader">Reps</span>
        </div>
        {Array.from({ length: rows }, (_, i) => {
          const p = prev?.sets[i]
          const c = cur?.[i]
          const done = c?.reps != null
          const kg = carried[i]
          const kgIsCarried = c?.weight == null && kg != null
          return (
            <div key={i} className={cx('set-row', done && 'is-done')} role="row">
              <span className="set-num num" role="cell">
                {i + 1}
              </span>
              <button
                type="button"
                role="cell"
                className="set-prev num"
                disabled={!fmtSet(p)}
                onClick={() => {
                  if (!p) return
                  write(i, { weight: p.weight, reps: p.reps })
                  haptic()
                }}
                aria-label={fmtSet(p) ? `Copy last time: ${fmtSet(p)}` : 'No previous set'}
              >
                {fmtSet(p) || '–'}
              </button>
              <NumCell
                value={kg}
                carried={kgIsCarried}
                placeholder=""
                decimal
                label={`${ex.name} set ${i + 1} weight in kg`}
                onCommit={(v) => write(i, { weight: v })}
              />
              <NumCell
                value={c?.reps}
                placeholder={fmtNum(p?.reps)}
                label={`${ex.name} set ${i + 1} reps`}
                // Entering reps confirms the carried-over kg for this set.
                onCommit={(v) => write(i, kgIsCarried && v != null ? { reps: v, weight: kg } : { reps: v })}
              />
            </div>
          )
        })}
      </div>
      <div className="set-actions">
        <button
          type="button"
          className="set-action"
          disabled={rows >= MAX_SETS}
          onClick={() => {
            addSet(ensureSession(), ex.id, rows)
            haptic()
          }}
        >
          <IconPlus size={18} />
          Add set
        </button>
        {rows > defaultSets && session && (
          <button
            type="button"
            className="set-action set-action-mid"
            onClick={() => {
              const last = cur?.[rows - 1]
              removeSet(session.id, ex.id, rows - 1)
              if (last && (last.weight != null || last.reps != null)) {
                toast(`Set ${rows} removed`, { label: 'Undo', run: () => setEntry(session.id, ex.id, rows - 1, last) })
              }
            }}
          >
            <IconMinus size={18} />
            Remove set
          </button>
        )}
        {ex.oneOff ? (
          <button
            type="button"
            className="set-action set-action-quiet"
            onClick={() => (logged ? setConfirmRemove(true) : session && removeExtra(session.id, ex.id))}
          >
            Remove
          </button>
        ) : (
          <button type="button" className="set-action set-action-quiet" onClick={() => toggleSkip(ensureSession(), ex.id)}>
            Skip
          </button>
        )}
      </div>
      <Confirm
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={`Remove ${ex.name}?`}
        message="This one-off exercise and the sets logged for it today will be removed."
        confirmLabel="Remove"
        destructive
        onConfirm={() => session && removeExtra(session.id, ex.id)}
      />
    </section>
  )
}

/* ---------- Add a one-off exercise ---------- */

function AddExerciseSheet({
  open,
  onClose,
  exclude,
  onAdd,
}: {
  open: boolean
  onClose: () => void
  exclude: Set<string>
  onAdd: (name: string) => void
}) {
  const sessions = useStore((s) => s.gymSessions)
  const workouts = useStore((s) => s.workouts)
  const [query, setQuery] = useState('')
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setQuery('')
  }
  const known = useMemo(() => knownExerciseNames(sessions, workouts), [sessions, workouts])
  const q = exKey(query)
  const matches = known.filter((n) => !exclude.has(exKey(n)) && (!q || exKey(n).includes(q))).slice(0, 12)
  const exact = known.find((n) => exKey(n) === q)
  const add = (name: string) => {
    if (!exKey(name) || exclude.has(exKey(name))) return
    onAdd(name)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <div className="stack">
        <input
          className="field-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search or type a new exercise"
          aria-label="Exercise name"
          enterKeyHint="done"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(exact ?? query)
            }
          }}
        />
        <div className="group-card pick-list">
          {q && !exact && (
            <button type="button" className="row pick-row is-new" onClick={() => add(query)}>
              <span className="row-icon">
                <IconPlus size={20} />
              </span>
              <span className="row-label">Add “{query.trim()}” as a new exercise</span>
            </button>
          )}
          {matches.map((n) => (
            <button key={n} type="button" className="row pick-row" onClick={() => add(n)}>
              <span className="row-label">{n}</span>
            </button>
          ))}
          {!matches.length && !q && <p className="list-note pick-empty">Type the exercise name.</p>}
          {!matches.length && q && exact && <p className="list-note pick-empty">{exact} is already in this session.</p>}
        </div>
        <p className="fine-print">Pick a name you've used before so its numbers join up in Statistics.</p>
      </div>
    </Sheet>
  )
}

const fmtShort = (k: string) => fmtDayShort(parseKey(k))

/** Numeric input that keeps what you type (e.g. "62.") and saves the parsed number. */
function NumCell({
  value,
  carried,
  placeholder,
  decimal,
  label,
  onCommit,
}: {
  value: number | null | undefined
  /** Shown value is carried over from last time and not saved yet. */
  carried?: boolean
  placeholder: string
  decimal?: boolean
  label: string
  onCommit: (v: number | null) => void
}) {
  const [text, setText] = useState(fmtNum(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? text : fmtNum(value)

  return (
    <input
      className={cx('set-input num', carried && 'is-carried')}
      role="cell"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="next"
      value={shown}
      placeholder={placeholder}
      aria-label={label}
      onFocus={(e) => {
        setText(fmtNum(value))
        setFocused(true)
        e.target.select()
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const raw = e.target.value.replace(',', '.')
        if (!(decimal ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,3}$/).test(raw)) return
        setText(raw)
        const n = raw === '' || raw === '.' ? null : Number(raw)
        onCommit(n != null && Number.isFinite(n) ? n : null)
      }}
    />
  )
}
