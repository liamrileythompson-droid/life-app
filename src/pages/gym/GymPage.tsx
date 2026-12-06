import { useMemo, useState } from 'react'
import { Disclosure } from '../../components/controls'
import { Empty, IconButton, PageHeader } from '../../components/ui'
import { IconChevron, IconEdit, IconGym, IconStats } from '../../icons'
import { dateKey, fmtDue, parseKey, useToday } from '../../lib/date'
import { useStore, type GymSession } from '../../store'
import { CONDITION_LABEL } from './exercises'
import { GymStats } from './GymStats'
import { SessionScreen, type SessionTarget } from './Session'
import { WorkoutsEditor } from './WorkoutsEditor'

const setsLogged = (s: GymSession) => Object.values(s.sets).reduce((n, sets) => n + sets.filter((e) => e.reps != null).length, 0)

const ago = (key: string, today: Date) => {
  const days = Math.round((today.getTime() - parseKey(key).getTime()) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.round(days / 7)} weeks ago`
  return `${Math.round(days / 30)} months ago`
}

export function GymPage() {
  const workouts = useStore((s) => s.workouts)
  const sessions = useStore((s) => s.gymSessions)
  const today = useToday()
  const todayK = dateKey(today)
  const [target, setTarget] = useState<SessionTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)

  const logged = useMemo(
    () =>
      sessions
        .filter((s) => setsLogged(s) > 0 || Object.keys(s.sets).length > 0 || !!s.condition)
        .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt)),
    [sessions],
  )

  const lastFor = (workoutId: string) => logged.find((s) => s.workoutId === workoutId)
  const latest = logged[0]
  const latestName = latest && workouts.find((w) => w.id === latest.workoutId)?.name

  const open = (workoutId: string) => {
    // Carry on with today's log for this workout if there is one.
    const todays = sessions.find((s) => s.workoutId === workoutId && s.date === todayK)
    setTarget({ workoutId, date: todayK, sessionId: todays?.id ?? null })
  }

  const history = showAll ? logged : logged.slice(0, 8)

  return (
    <div className="page">
      <PageHeader
        title="Gym"
        subtitle={latest ? `Last: ${latestName ?? 'Workout'}, ${ago(latest.date, today)}` : 'Pick a workout to start'}
        actions={<IconButton label="Edit workouts" icon={IconEdit} onClick={() => setEditing(true)} />}
      />

      {workouts.length === 0 ? (
        <Empty icon={IconGym} title="No workouts" text="Tap the pencil to add a workout and its exercises." />
      ) : (
        <section className="group">
          <h2 className="group-title">Start a workout</h2>
          <div className="workouts">
            {workouts.map((w) => {
              const last = lastFor(w.id)
              return (
                <button key={w.id} type="button" className="workout" onClick={() => open(w.id)}>
                  <span className="workout-mark">
                    <IconGym size={24} />
                  </span>
                  <span className="workout-text">
                    <span className="workout-name">{w.name}</span>
                    <span className="workout-sub">
                      {w.exercises.length} exercises{last ? ` · last ${ago(last.date, today)}` : ''}
                    </span>
                  </span>
                  <IconChevron size={20} className="row-chevron" />
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section className="group">
        <h2 className="group-title">Progress</h2>
        <button type="button" className="workout stats-entry" onClick={() => setStatsOpen(true)}>
          <span className="workout-mark">
            <IconStats size={24} />
          </span>
          <span className="workout-text">
            <span className="workout-name">Statistics</span>
            <span className="workout-sub">Weights, reps and volume over time, per exercise</span>
          </span>
          <IconChevron size={20} className="row-chevron" />
        </button>
      </section>

      {logged.length > 0 && (
        <section className="group">
          <h2 className="group-title">History</h2>
          <div className="group-card">
            {history.map((s) => {
              const w = workouts.find((x) => x.id === s.workoutId)
              return (
                <button
                  key={s.id}
                  type="button"
                  className="row"
                  disabled={!w}
                  onClick={() => w && setTarget({ workoutId: s.workoutId, date: s.date, sessionId: s.id })}
                >
                  <span className="row-label">
                    <span className="row-title-line">
                      {w?.name ?? 'Deleted workout'}
                      {s.condition && <span className="tag tag-accent cond-tag">{CONDITION_LABEL[s.condition]}</span>}
                    </span>
                    <span className="row-sub">
                      {fmtDue(s.date, today)}
                      {s.conditionNote?.trim() ? ` · ${s.conditionNote.trim()}` : ''}
                    </span>
                  </span>
                  <span className="row-detail num">{setsLogged(s)} {setsLogged(s) === 1 ? 'set' : 'sets'}</span>
                  {w && <IconChevron size={20} className="row-chevron" />}
                </button>
              )
            })}
          </div>
          {logged.length > 8 && (
            <Disclosure open={showAll} onToggle={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${logged.length}`}
            </Disclosure>
          )}
        </section>
      )}

      <SessionScreen target={target} onClose={() => setTarget(null)} />
      <WorkoutsEditor open={editing} onClose={() => setEditing(false)} />
      <GymStats open={statsOpen} onClose={() => setStatsOpen(false)} />
    </div>
  )
}
