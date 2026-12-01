import { useMemo, useState } from 'react'
import { Sheet } from '../components/overlays'
import { Empty, IconButton, PageHeader, Tick } from '../components/ui'
import { IconBack, IconChevron, IconEdit, IconHabits } from '../icons'
import {
  addDays,
  dateKey,
  fmtLongDate,
  fmtMonthYear,
  fmtWeekdayShort,
  parseKey,
  useToday,
} from '../lib/date'
import { cx } from '../lib/util'
import { useStore, type Habit } from '../store'

/** Habits that aren't archived (archived ones keep their history but don't show or count). */
function useActiveHabits() {
  const all = useStore((s) => s.habits)
  return useMemo(() => all.filter((h) => !h.archived), [all])
}
import { HabitsEditor } from './HabitsEditor'

type Log = Record<string, string[]>

const isDone = (log: Log, d: Date, id: string) => log[dateKey(d)]?.includes(id) ?? false

/** Consecutive days ticked, counting back from today (or yesterday, if today isn't ticked yet). */
function streakOf(log: Log, id: string, today: Date) {
  let d = isDone(log, today, id) ? today : addDays(today, -1)
  let n = 0
  while (isDone(log, d, id)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

function doneCount(log: Log, habits: Habit[], d: Date) {
  const ids = log[dateKey(d)] ?? []
  return habits.filter((h) => ids.includes(h.id)).length
}

export function HabitsPage() {
  const habits = useActiveHabits()
  const log = useStore((s) => s.habitLog)
  const toggle = useStore((s) => s.toggleHabit)
  const today = useToday()
  const [pickedDay, setPickedDay] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [shift, setShift] = useState(0) // days the 3-day window is moved back

  const end = addDays(today, -shift)
  const days = [addDays(end, -2), addDays(end, -1), end]
  const todayCol = days.findIndex((d) => dateKey(d) === dateKey(today))
  const doneToday = doneCount(log, habits, today)

  const week = useMemo(() => {
    if (!habits.length) return 0
    let sum = 0
    for (let i = 0; i < 7; i++) sum += doneCount(log, habits, addDays(today, -i))
    return Math.round((sum / (habits.length * 7)) * 100)
  }, [log, habits, today])

  const header = (
    <PageHeader
      title="Habits"
      subtitle={fmtLongDate(today)}
      actions={<IconButton label="Edit habits" icon={IconEdit} onClick={() => setEditing(true)} />}
    />
  )

  if (!habits.length) {
    return (
      <div className="page">
        {header}
        <Empty icon={IconHabits} title="No habits yet" text="Add the habits you want to tick off each day." />
        <HabitsEditor open={editing} onClose={() => setEditing(false)} />
      </div>
    )
  }

  return (
    <div className="page">
      {header}

      <section className="card today-card" aria-label="Today's progress">
        <div className="today-card-top">
          <div>
            <div className="eyebrow">Today</div>
            <div className="today-count">
              <span className="num">{doneToday}</span>
              <span className="of">of {habits.length} done</span>
            </div>
          </div>
          <div className="today-week">
            <div className="eyebrow">Last 7 days</div>
            <div className="today-week-num num">{week}%</div>
          </div>
        </div>
        <div className="segments" aria-hidden="true">
          {habits.map((h, i) => (
            <span key={h.id} className={cx('segment', i < doneToday && 'is-on')} />
          ))}
        </div>
      </section>

      <section className={cx('card habit-grid', todayCol >= 0 && 'has-today')} aria-label="Habit check-off by day">
        {todayCol >= 0 && (
          <div
            className="habit-today-col"
            style={{ right: `calc(8px + ${2 - todayCol} * var(--day-col))` }}
            aria-hidden="true"
          />
        )}
        <div className="habit-row habit-head">
          <div className="habit-nav">
            <IconButton label="Earlier days" icon={IconBack} onClick={() => setShift((n) => n + 1)} />
            <IconButton
              label="Later days"
              icon={IconChevron}
              onClick={() => setShift((n) => Math.max(0, n - 1))}
              disabled={shift === 0}
            />
            {shift > 2 && (
              <button type="button" className="habit-nav-today" onClick={() => setShift(0)}>
                Today
              </button>
            )}
          </div>
          {days.map((d, i) => (
            <span key={dateKey(d)} className={cx('habit-day', i === todayCol && 'is-today')}>
              <span className="habit-day-name">{i === todayCol ? 'Today' : fmtWeekdayShort(d)}</span>
              <span className="habit-day-num num">{d.getDate()}</span>
            </span>
          ))}
        </div>
        {habits.map((h) => {
          const streak = streakOf(log, h.id, today)
          return (
            <div key={h.id} className="habit-row">
              <div className="habit-name">
                <span className="habit-title">{h.name}</span>
                <span className={cx('habit-streak', streak > 0 && 'is-live')}>
                  {streak > 0 ? `${streak} day streak` : 'No streak yet'}
                </span>
              </div>
              {days.map((d, i) => (
                <span key={dateKey(d)} className="habit-cell">
                  <Tick
                    checked={isDone(log, d, h.id)}
                    onChange={() => toggle(dateKey(d), h.id)}
                    label={`${h.name}, ${i === todayCol ? 'today' : fmtLongDate(d)}`}
                    muted={i !== todayCol}
                  />
                </span>
              ))}
            </div>
          )
        })}
      </section>

      <MonthView habits={habits} log={log} today={today} onPick={setPickedDay} />

      <DaySheet dayKey={pickedDay} onClose={() => setPickedDay(null)} />
      <HabitsEditor open={editing} onClose={() => setEditing(false)} />
    </div>
  )
}

/* ---------- Month heat map ---------- */

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function MonthView({ habits, log, today, onPick }: { habits: Habit[]; log: Log; today: Date; onPick: (k: string) => void }) {
  const [offset, setOffset] = useState(0) // months back from the current one
  const month = new Date(today.getFullYear(), today.getMonth() - offset, 1)
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const lead = (month.getDay() + 6) % 7 // Monday-first
  const todayK = dateKey(today)

  const cells: Array<Date | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ]

  return (
    <section className="card month" aria-label="Monthly history">
      <div className="month-head">
        <h2 className="card-title">{fmtMonthYear(month)}</h2>
        <div className="month-nav">
          <IconButton label="Previous month" icon={IconBack} onClick={() => setOffset((o) => o + 1)} />
          <IconButton label="Next month" icon={IconChevron} onClick={() => setOffset((o) => o - 1)} disabled={offset === 0} />
        </div>
      </div>
      <div className="month-grid">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="month-wd">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />
          const k = dateKey(d)
          const future = k > todayK
          const frac = habits.length ? doneCount(log, habits, d) / habits.length : 0
          const level = frac === 0 ? 0 : frac < 0.34 ? 1 : frac < 0.67 ? 2 : frac < 1 ? 3 : 4
          return (
            <button
              key={k}
              type="button"
              className={cx('month-day', `lvl-${level}`, k === todayK && 'is-today', future && 'is-future')}
              disabled={future}
              onClick={() => onPick(k)}
              aria-label={`${fmtLongDate(d)}: ${Math.round(frac * 100)}% done`}
            >
              <span className="num">{d.getDate()}</span>
            </button>
          )
        })}
      </div>
      <div className="month-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={cx('legend-swatch', `lvl-${l}`)} />
        ))}
        <span>All done</span>
      </div>
    </section>
  )
}

/* ---------- One day, editable ---------- */

function DaySheet({ dayKey, onClose }: { dayKey: string | null; onClose: () => void }) {
  const habits = useActiveHabits()
  const log = useStore((s) => s.habitLog)
  const toggle = useStore((s) => s.toggleHabit)
  const [lastKey, setLastKey] = useState(dayKey)
  if (dayKey && dayKey !== lastKey) setLastKey(dayKey)
  const k = dayKey ?? lastKey
  const d = k ? parseKey(k) : null
  const done = d ? doneCount(log, habits, d) : 0

  return (
    <Sheet open={!!dayKey} onClose={onClose} title={d ? fmtLongDate(d) : ''}>
      <p className="sheet-sub">
        {done} of {habits.length} done
      </p>
      <div className="day-list">
        {d &&
          habits.map((h) => (
            <div key={h.id} className="day-item">
              <span>{h.name}</span>
              <Tick checked={isDone(log, d, h.id)} onChange={() => toggle(k!, h.id)} label={h.name} />
            </div>
          ))}
      </div>
    </Sheet>
  )
}
