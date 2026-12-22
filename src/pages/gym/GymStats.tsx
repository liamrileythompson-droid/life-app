import { useMemo, useState } from 'react'
import { Disclosure, Segmented, Switch } from '../../components/controls'
import { LineChart } from '../../components/LineChart'
import { Screen } from '../../components/overlays'
import { fmtDayShort, parseKey } from '../../lib/date'
import { useStore, type GymCondition, type GymSession, type SetEntry, type Workout } from '../../store'
import { fmtSet } from './Session'
import { CONDITION_LABEL, conditionText, exKey, isAssisted, sessionExercises, setsByName, totalSets, armsByName, unitByName } from './exercises'

const ONE_OFF = '__oneoff'
const byDate = (a: GymSession, b: GymSession) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt)

type Metric = 'top' | 'e1rm' | 'volume'
const METRIC_LABEL: Record<Metric, string> = { top: 'Top weight', e1rm: 'Est. 1RM', volume: 'Volume' }

const logged = (sets: SetEntry[] | undefined) => (sets ?? []).filter((e) => e.weight != null || e.reps != null)
/** Estimated one-rep max (Epley): weight × (1 + reps / 30). */
const e1rm = (e: SetEntry) => (e.weight != null && e.reps ? e.weight * (1 + e.reps / 30) : e.weight ?? 0)
const round1 = (n: number) => Math.round(n * 10) / 10
const short = (k: string) => fmtDayShort(parseKey(k)).replace(/^\S+ /, '') // "27 Nov"

interface Row {
  date: string
  sets: SetEntry[]
  top: number
  e1rm: number
  volume: number
  reps: number
  condition: GymCondition | null
  /** Done one arm at a time: weights shown are doubled (both arms). */
  oneArm: boolean
  /** Entered in pounds: weights shown are converted to kilograms. */
  lb: boolean
}

/**
 * Every session that logged this exercise, in any workout or as a one-off (matched by name).
 * For an assisted exercise, `top` is the least help used (lower is better) and e1RM and
 * volume stay 0: the counterweight isn't weight lifted.
 */
function exerciseRows(sessions: GymSession[], workouts: Workout[], name: string): Row[] {
  const key = exKey(name)
  const assisted = isAssisted(name)
  return sessions
    .map((s) => {
      const sets = setsByName(s, workouts, key)
      if (!sets.length) return null
      const help = sets.filter((e) => e.weight != null).map((e) => e.weight!)
      return {
        date: s.date,
        sets,
        top: assisted ? (help.length ? Math.min(...help) : 0) : Math.max(0, ...sets.map((e) => e.weight ?? 0)),
        e1rm: assisted ? 0 : round1(Math.max(0, ...sets.map(e1rm))),
        volume: assisted ? 0 : Math.round(sets.reduce((n, e) => n + (e.weight ?? 0) * (e.reps ?? 0), 0)),
        reps: sets.reduce((n, e) => n + (e.reps ?? 0), 0),
        condition: s.condition ?? null,
        oneArm: armsByName(s, workouts, key) === 1,
        lb: unitByName(s, workouts, key) === 'lb',
      }
    })
    .filter((r): r is Row => !!r)
}

export function GymStats({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workouts = useStore((s) => s.workouts)
  const stored = useStore((s) => s.gymSessions)
  const [pick, setPick] = useState<string | null>(null)
  const [metric, setMetric] = useState<Metric>('top')
  const [includeUnwell, setIncludeUnwell] = useState(false)
  const workout: Workout | undefined = pick === ONE_OFF ? undefined : workouts.find((w) => w.id === pick) ?? workouts[0]
  // Sick and injured sessions are left out unless you ask for them.
  const allSessions = useMemo(() => (includeUnwell ? stored : stored.filter((s) => !s.condition)), [stored, includeUnwell])
  const everything = useMemo(() => [...allSessions].sort(byDate), [allSessions])
  const unwell = useMemo(() => stored.filter((s) => s.condition).sort((a, b) => -byDate(a, b)), [stored])

  /** One-off exercises that aren't part of any workout, linked by name. */
  const oneOffs = useMemo(() => {
    const regular = new Set(workouts.flatMap((w) => w.exercises.map((e) => exKey(e.name))))
    const names = new Map<string, string>()
    for (const s of everything) for (const x of s.extras ?? []) if (!regular.has(exKey(x.name)) && logged(s.sets[x.id]).length) names.set(exKey(x.name), x.name)
    return [...names.values()].sort((a, b) => a.localeCompare(b))
  }, [everything, workouts])
  const showOneOffs = pick === ONE_OFF && oneOffs.length > 0

  const sessions = useMemo(
    () =>
      allSessions
        .filter((s) => s.workoutId === workout?.id && Object.values(s.sets).some((x) => logged(x).length))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt)),
    [allSessions, workout],
  )

  const summary = useMemo(() => {
    // Assisted exercises' weight is help, not weight lifted, so it's left out of volume.
    const vol = (s: GymSession) =>
      sessionExercises(s, workouts)
        .filter((ex) => !isAssisted(ex.name))
        .reduce((n, ex) => n + totalSets(s, ex, workouts).reduce((m, e) => m + (e.weight ?? 0) * (e.reps ?? 0), 0), 0)
    const last = sessions[sessions.length - 1]
    const prev = sessions[sessions.length - 2]
    const eightWeeks = new Date()
    eightWeeks.setDate(eightWeeks.getDate() - 56)
    const recent = sessions.filter((s) => parseKey(s.date) >= eightWeeks).length
    return {
      count: sessions.length,
      last: last ? fmtDayShort(parseKey(last.date)) : '–',
      perWeek: round1(recent / 8),
      lastVol: last ? Math.round(vol(last)) : 0,
      volChange: last && prev && vol(prev) ? Math.round(((vol(last) - vol(prev)) / vol(prev)) * 100) : null,
    }
  }, [sessions, workouts])

  return (
    <Screen open={open} onClose={onClose} title="Statistics" wide>
      <div className="stack stats">
        {unwell.length > 0 && <UnwellCard sessions={unwell} workouts={workouts} include={includeUnwell} onInclude={setIncludeUnwell} />}
        {(workouts.length > 1 || oneOffs.length > 0) && (
          <Segmented<string>
            label="Workout"
            value={showOneOffs ? ONE_OFF : workout?.id ?? ''}
            onChange={setPick}
            options={[...workouts.map((w) => ({ value: w.id, label: w.name })), ...(oneOffs.length ? [{ value: ONE_OFF, label: 'One-offs' }] : [])]}
          />
        )}

        {showOneOffs ? (
          <>
            <p className="stats-note">Exercises added to a session as a one-off, from any workout, joined up by name.</p>
            <Segmented<Metric>
              label="Chart"
              value={metric}
              onChange={setMetric}
              options={(['top', 'e1rm', 'volume'] as Metric[]).map((m) => ({ value: m, label: METRIC_LABEL[m] }))}
            />
            {oneOffs.map((name) => (
              <ExerciseCard key={name} name={name} rows={exerciseRows(everything, workouts, name)} metric={metric} />
            ))}
          </>
        ) : !workout || sessions.length === 0 ? (
          <p className="list-note">No {workout?.name ?? ''} sessions logged yet. Finish a workout and its numbers will show here.</p>
        ) : (
          <>
            <div className="tiles">
              <Tile label="Sessions" value={String(summary.count)} />
              <Tile label="Last" value={summary.last} />
              <Tile label="Per week" value={String(summary.perWeek)} hint="last 8 weeks" />
              <Tile
                label="Volume"
                value={`${summary.lastVol.toLocaleString('en-AU')} kg`}
                hint={summary.volChange === null ? 'last session' : `${summary.volChange >= 0 ? '+' : ''}${summary.volChange}% vs before`}
              />
            </div>

            <Segmented<Metric>
              label="Chart"
              value={metric}
              onChange={setMetric}
              options={(['top', 'e1rm', 'volume'] as Metric[]).map((m) => ({ value: m, label: METRIC_LABEL[m] }))}
            />
            <p className="stats-note">
              {metric === 'top'
                ? 'Heaviest weight lifted for each exercise, per session.'
                : metric === 'e1rm'
                  ? 'Estimated one-rep max from your best set (weight × (1 + reps ÷ 30)). Rises when you add weight or reps.'
                  : 'Total kg moved per session: weight × reps, added across sets.'}
              {' '}One-arm sessions count double (the weight for both arms), so they track with two-arm sessions. Weights entered in pounds are converted to kilograms.
              {workout.exercises.some((e) => isAssisted(e.name)) && ' Assisted exercises show the help you used instead (less is better) and aren’t counted as weight lifted.'}
            </p>

            {workout.exercises.map((ex) => (
              <ExerciseCard key={ex.id} name={ex.name} rows={exerciseRows(everything, workouts, ex.name)} metric={metric} />
            ))}
          </>
        )}
      </div>
    </Screen>
  )
}

/** How often you trained (or tried to) while sick or injured, and whether those sessions count in the charts. */
function UnwellCard({
  sessions,
  workouts,
  include,
  onInclude,
}: {
  sessions: GymSession[]
  workouts: Workout[]
  include: boolean
  onInclude: (v: boolean) => void
}) {
  const [showList, setShowList] = useState(false)
  // Count days, so being sick for two workouts on the same day counts once.
  const days = (c: GymCondition, from?: Date) =>
    new Set(sessions.filter((s) => s.condition === c && (!from || parseKey(s.date) >= from)).map((s) => s.date)).size
  const yearAgo = new Date()
  yearAgo.setFullYear(yearAgo.getFullYear() - 1)
  const lastOf = (c: GymCondition) => sessions.find((s) => s.condition === c)
  const hint = (c: GymCondition) => {
    const last = lastOf(c)
    return last ? `last ${short(last.date)} · ${days(c, yearAgo)} in 12 months` : 'none logged'
  }
  return (
    <section className="card unwell">
      <h2 className="card-title">Sick &amp; injured</h2>
      <div className="tiles">
        <Tile label="Sick" value={String(days('sick'))} hint={hint('sick')} />
        <Tile label="Injured" value={String(days('injured'))} hint={hint('injured')} />
      </div>
      <label className="unwell-switch">
        <span>
          Include these sessions in the charts
          <span className="row-sub">{include ? 'Counted below, marked in tables and charts' : 'Left out below so they don’t drag your numbers down'}</span>
        </span>
        <Switch checked={include} onChange={onInclude} label="Include sick and injured sessions" />
      </label>
      <Disclosure open={showList} onToggle={() => setShowList((v) => !v)}>
        {showList ? 'Hide list' : `Show all ${sessions.length}`}
      </Disclosure>
      {showList && (
        <table className="stats-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Workout</th>
              <th>What</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id}>
                <td>{short(s.date)}</td>
                <td>{workouts.find((w) => w.id === s.workoutId)?.name ?? 'Deleted workout'}</td>
                <td>{conditionText(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="tile">
      <span className="eyebrow">{label}</span>
      <span className="tile-value num">{value}</span>
      {hint && <span className="tile-hint">{hint}</span>}
    </div>
  )
}

function ExerciseCard({ name, rows, metric }: { name: string; rows: Row[]; metric: Metric }) {
  const [showTable, setShowTable] = useState(false)
  if (!rows.length) {
    return (
      <section className="card ex-stats">
        <h2 className="card-title">{name}</h2>
        <p className="list-note">Not logged yet.</p>
      </section>
    )
  }
  if (isAssisted(name)) return <AssistedCard name={name} rows={rows} metric={metric} showTable={showTable} onToggle={() => setShowTable((v) => !v)} />
  const first = rows[0]
  const last = rows[rows.length - 1]
  const bestSet = rows
    .flatMap((r) => r.sets)
    .reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) || ((b.weight ?? 0) === (a.weight ?? 0) && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a))
  const bestE1rm = Math.max(...rows.map((r) => r.e1rm))
  const change = round1(last[metric] - first[metric])
  const unit = ' kg'

  return (
    <section className="card ex-stats">
      <div className="ex-stats-head">
        <h2 className="card-title">{name}</h2>
        {rows.length > 1 && (
          <span className={change > 0 ? 'delta is-up' : change < 0 ? 'delta is-down' : 'delta'}>
            {change > 0 ? '▲ ' : change < 0 ? '▼ ' : ''}
            {change > 0 ? '+' : ''}
            {change.toLocaleString('en-AU')}
            {unit} since {short(first.date)}
          </span>
        )}
      </div>
      <div className="ex-facts">
        <span>
          Best set <strong className="num">{fmtSet(bestSet)}</strong>
        </span>
        <span>
          Best est. 1RM <strong className="num">{bestE1rm} kg</strong>
        </span>
        <span>
          Sessions <strong className="num">{rows.length}</strong>
        </span>
      </div>
      {rows.length > 1 ? (
        <LineChart
          label={`${name} ${METRIC_LABEL[metric]}`}
          unit={unit}
          points={rows.map((r) => ({
            x: short(r.date),
            y: r[metric],
            detail: r.sets.map((e) => fmtSet(e)).join(', ') + (r.oneArm ? ' · one arm (×2)' : '') + (r.lb ? ' · entered in lb' : '') + (r.condition ? ` · ${CONDITION_LABEL[r.condition]}` : ''),
          }))}
        />
      ) : (
        <p className="list-note">One session so far. The trend appears after your next one.</p>
      )}
      <Disclosure open={showTable} onToggle={() => setShowTable((v) => !v)}>
        All sessions
      </Disclosure>
      {showTable && (
        <table className="stats-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Sets (kg × reps)</th>
              <th className="r">Volume</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r, i) => (
              <tr key={i}>
                <td>
                  {short(r.date)}
                  {r.condition && <span className="tag tag-accent cond-tag">{CONDITION_LABEL[r.condition]}</span>}
                </td>
                <td className="num">
                  {r.sets.map((e) => fmtSet(e)).join(', ')}
                  {r.oneArm && <span className="tag cond-tag">One arm ×2</span>}
                  {r.lb && <span className="tag cond-tag">From lb</span>}
                </td>
                <td className="r num">{r.volume.toLocaleString('en-AU')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

/**
 * An assisted exercise: the weight is the counterweight helping you, so the
 * story is less help and more reps. Top weight / est. 1RM chart the least help
 * used; Volume charts total reps.
 */
function AssistedCard({ name, rows, metric, showTable, onToggle }: { name: string; rows: Row[]; metric: Metric; showTable: boolean; onToggle: () => void }) {
  const byReps = metric === 'volume'
  const value = (r: Row) => (byReps ? r.reps : r.top)
  const first = rows[0]
  const last = rows[rows.length - 1]
  const change = round1(value(last) - value(first))
  // Less help is progress; more reps is progress.
  const better = byReps ? change > 0 : change < 0
  const worse = byReps ? change < 0 : change > 0
  const withHelp = rows.flatMap((r) => r.sets).filter((e) => e.weight != null)
  const leastHelp = withHelp.length
    ? withHelp.reduce((a, b) => ((b.weight ?? 0) < (a.weight ?? 0) || ((b.weight ?? 0) === (a.weight ?? 0) && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a))
    : null
  const mostReps = Math.max(0, ...rows.flatMap((r) => r.sets.map((e) => e.reps ?? 0)))
  const unit = byReps ? ' reps' : ' kg'
  const deltaText = byReps
    ? `${change > 0 ? '+' : ''}${change} reps since ${short(first.date)}`
    : `${Math.abs(change)} kg ${change < 0 ? 'less' : 'more'} help since ${short(first.date)}`

  return (
    <section className="card ex-stats">
      <div className="ex-stats-head">
        <h2 className="card-title">
          {name}
          <span className="tag exercise-tag">Assisted</span>
        </h2>
        {rows.length > 1 && change !== 0 && (
          <span className={better ? 'delta is-up' : worse ? 'delta is-down' : 'delta'}>
            {better ? '▲ ' : '▼ '}
            {deltaText}
          </span>
        )}
      </div>
      <p className="stats-note ex-assist-note">The weight is the counterweight helping you up, so less is better. It isn’t counted as weight lifted, volume or 1RM.</p>
      <div className="ex-facts">
        <span>
          Least help <strong className="num">{leastHelp ? fmtSet(leastHelp) : '–'}</strong>
        </span>
        <span>
          Most reps in a set <strong className="num">{mostReps}</strong>
        </span>
        <span>
          Sessions <strong className="num">{rows.length}</strong>
        </span>
      </div>
      {rows.length > 1 ? (
        <LineChart
          label={`${name} ${byReps ? 'total reps' : 'assistance (lower is better)'}`}
          unit={unit}
          points={rows.map((r) => ({
            x: short(r.date),
            y: value(r),
            detail: r.sets.map((e) => fmtSet(e)).join(', ') + (r.oneArm ? ' · one arm (×2)' : '') + (r.lb ? ' · entered in lb' : '') + (r.condition ? ` · ${CONDITION_LABEL[r.condition]}` : ''),
          }))}
        />
      ) : (
        <p className="list-note">One session so far. The trend appears after your next one.</p>
      )}
      <p className="stats-note">{byReps ? 'Total reps per session.' : 'Least help used per session. Going down means you’re lifting more of yourself.'}</p>
      <Disclosure open={showTable} onToggle={onToggle}>
        All sessions
      </Disclosure>
      {showTable && (
        <table className="stats-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Sets (help kg × reps)</th>
              <th className="r">Reps</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r, i) => (
              <tr key={i}>
                <td>
                  {short(r.date)}
                  {r.condition && <span className="tag tag-accent cond-tag">{CONDITION_LABEL[r.condition]}</span>}
                </td>
                <td className="num">
                  {r.sets.map((e) => fmtSet(e)).join(', ')}
                  {r.oneArm && <span className="tag cond-tag">One arm ×2</span>}
                  {r.lb && <span className="tag cond-tag">From lb</span>}
                </td>
                <td className="r num">{r.reps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
