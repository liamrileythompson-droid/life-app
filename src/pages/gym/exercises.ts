import type { GymCondition, GymSession, SetEntry, Workout } from '../../store'

/** Exercises are linked across workouts and one-offs by name (case and spacing ignored). */
export const exKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * Assisted exercises (e.g. assisted pull-ups): the weight is the counterweight
 * helping you up, not weight lifted. Less is better, and it never counts as
 * weight lifted, volume or 1RM. Recognised by name.
 */
export const isAssisted = (name: string) => /assist/i.test(name)

export const hasSet = (e: SetEntry) => e.weight != null || e.reps != null

/** Every exercise done in a session: the workout's own (unless skipped) and its one-offs. */
export function sessionExercises(s: GymSession, workouts: Workout[]): Array<{ id: string; name: string; oneOff: boolean }> {
  const w = workouts.find((x) => x.id === s.workoutId)
  const own = (w?.exercises ?? []).map((e) => ({ id: e.id, name: e.name, oneOff: false }))
  const extras = (s.extras ?? []).map((e) => ({ id: e.id, name: e.name, oneOff: true }))
  return [...own, ...extras]
}

/** Sets logged for an exercise name in a session, wherever it appears (workout or one-off). */
export function setsByName(s: GymSession, workouts: Workout[], key: string): SetEntry[] {
  const out: SetEntry[] = []
  for (const ex of sessionExercises(s, workouts)) {
    if (exKey(ex.name) !== key) continue
    out.push(...(s.sets[ex.id] ?? []).filter(hasSet))
  }
  return out
}

/** Names done before, most recent first, for picking a one-off so it links in statistics. */
export function knownExerciseNames(sessions: GymSession[], workouts: Workout[]): string[] {
  const seen = new Map<string, { name: string; last: string }>()
  const note = (name: string, date: string) => {
    const k = exKey(name)
    if (!k) return
    const had = seen.get(k)
    if (!had || date > had.last) seen.set(k, { name: had?.name ?? name.trim(), last: date })
  }
  for (const w of workouts) for (const e of w.exercises) note(e.name, '')
  for (const s of sessions) for (const ex of sessionExercises(s, workouts)) if ((s.sets[ex.id] ?? []).some(hasSet)) note(ex.name, s.date)
  return [...seen.values()].sort((a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : a.name.localeCompare(b.name))).map((x) => x.name)
}

export const CONDITION_LABEL: Record<GymCondition, string> = { sick: 'Sick', injured: 'Injured' }

/** "Sick", "Injured · sore shoulder" or ''. */
export const conditionText = (s: Pick<GymSession, 'condition' | 'conditionNote'> | undefined, withNote = true) =>
  s?.condition ? [CONDITION_LABEL[s.condition], withNote ? s.conditionNote?.trim() : ''].filter(Boolean).join(' · ') : ''
