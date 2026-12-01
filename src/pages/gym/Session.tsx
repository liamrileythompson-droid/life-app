import { useMemo, useState } from 'react'
import { Confirm, Screen } from '../../components/overlays'
import { IconButton } from '../../components/ui'
import { IconMinus, IconPlus, IconTrash } from '../../icons'
import { dateKey, fmtDayShort, fmtLongDate, parseKey } from '../../lib/date'
import { toast } from '../../lib/toast'
import { cx, haptic } from '../../lib/util'
import { MAX_SETS, useStore, type GymSession, type SetEntry } from '../../store'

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
  const setEntry = useStore((s) => s.setEntry)
  const deleteSession = useStore((s) => s.deleteSession)
  const addSet = useStore((s) => s.addSet)
  const removeSet = useStore((s) => s.removeSet)
  const defaultSets = useStore((s) => s.gymDefaultSets)

  // The session id is created on the first number typed, so opening a workout never leaves an empty log.
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [lastTarget, setLastTarget] = useState(target)
  const [confirm, setConfirm] = useState(false)
  if (target && target !== lastTarget) {
    setLastTarget(target)
    setCreatedId(null)
  }
  const t = target ?? lastTarget
  const sessionId = t?.sessionId ?? createdId
  const session = sessions.find((s) => s.id === sessionId)
  const workout = workouts.find((w) => w.id === t?.workoutId)

  /** For each exercise, the most recent earlier session that logged it. */
  const previous = useMemo(() => {
    const out: Record<string, { sets: SetEntry[]; date: string }> = {}
    if (!t || !workout) return out
    const earlier = sessions
      .filter((s) => s.workoutId === t.workoutId && s.id !== sessionId && s.date <= t.date)
      .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt))
    for (const ex of workout.exercises) {
      const hit = earlier.find((s) => s.sets[ex.id]?.some((e) => e.weight != null || e.reps != null))
      if (hit) out[ex.id] = { sets: hit.sets[ex.id], date: hit.date }
    }
    return out
  }, [sessions, sessionId, t, workout])

  if (!t || !workout) return null

  const ensureSession = () => {
    if (sessionId) return sessionId
    const id = start(t.workoutId, t.date)
    setCreatedId(id)
    return id
  }

  const write = (exId: string, i: number, patch: Partial<SetEntry>) => setEntry(ensureSession(), exId, i, patch)

  const close = (finished: boolean) => {
    const s = useStore.getState().gymSessions.find((x) => x.id === sessionId)
    if (s && !hasValues(s)) deleteSession(s.id)
    else if (finished && s) toast('Workout saved')
    onClose()
  }

  const isToday = t.date === dateKey(new Date())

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
        {workout.exercises.map((ex) => {
          const prev = previous[ex.id]
          const cur = session?.sets[ex.id]
          const rows = Math.max(defaultSets, cur?.length ?? 0)
          /* kg carried over: last time's weight for this set, else the set above (this session), else last time's final set. */
          const carried: Array<number | null> = []
          for (let i = 0; i < rows; i++) {
            const own = cur?.[i]?.weight
            carried.push(
              own ?? prev?.sets[i]?.weight ?? (i > 0 ? carried[i - 1] : null) ?? [...(prev?.sets ?? [])].reverse().find((e) => e.weight != null)?.weight ?? null,
            )
          }
          return (
            <section key={ex.id} className="card exercise">
              <div className="exercise-head">
                <h2 className="card-title">{ex.name}</h2>
                {prev && <span className="exercise-last">Last {fmtShort(prev.date)}</span>}
              </div>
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
                          write(ex.id, i, { weight: p.weight, reps: p.reps })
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
                        onCommit={(v) => write(ex.id, i, { weight: v })}
                      />
                      <NumCell
                        value={c?.reps}
                        placeholder={fmtNum(p?.reps)}
                        label={`${ex.name} set ${i + 1} reps`}
                        // Entering reps confirms the carried-over kg for this set.
                        onCommit={(v) => write(ex.id, i, kgIsCarried && v != null ? { reps: v, weight: kg } : { reps: v })}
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
                {rows > defaultSets && sessionId && (
                  <button
                    type="button"
                    className="set-action set-action-quiet"
                    onClick={() => {
                      const last = cur?.[rows - 1]
                      removeSet(sessionId, ex.id, rows - 1)
                      if (last && (last.weight != null || last.reps != null)) {
                        toast(`Set ${rows} removed`, { label: 'Undo', run: () => setEntry(sessionId, ex.id, rows - 1, last) })
                      }
                    }}
                  >
                    <IconMinus size={18} />
                    Remove set
                  </button>
                )}
              </div>
            </section>
          )
        })}
        {workout.exercises.length === 0 && <p className="list-note">This workout has no exercises yet. Add some in Settings → Gym workouts.</p>}
        <p className="list-hint">kg starts at what you lifted last time; type over it to change it. Tap a “Last time” value to copy the whole set.</p>
      </div>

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
