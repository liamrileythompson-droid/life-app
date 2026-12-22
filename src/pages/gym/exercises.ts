import type { GymCondition, GymSession, SetEntry, WeightUnit, Workout } from '../../store'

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

/** The usual way an exercise is done, from its settings in any workout (matched by name). */
export function defaultArms(workouts: Workout[], name: string): 1 | 2 {
  const key = exKey(name)
  return workouts.some((w) => w.exercises.some((e) => e.arms === 1 && exKey(e.name) === key)) ? 1 : 2
}

/**
 * 1 = one arm at a time (weights are per arm), 2 = both arms. What the session recorded, else the
 * exercise's usual way (so older sessions of an always one-arm exercise count as one arm).
 */
export const armsOf = (s: GymSession | undefined, ex: { id: string; name: string }, workouts: Workout[]): 1 | 2 =>
  s?.arms?.[ex.id] ?? defaultArms(workouts, ex.name)

export const KG_PER_LB = 0.45359237
const round2 = (n: number) => Math.round(n * 100) / 100
/** Converts a weight between pounds and kilograms (rounded to 0.01). */
export const convertWeight = (w: number, from: WeightUnit, to: WeightUnit) => (from === to ? w : round2(from === 'lb' ? w * KG_PER_LB : w / KG_PER_LB))

/** The usual unit for an exercise, from its settings in any workout (matched by name). */
export function defaultUnit(workouts: Workout[], name: string): WeightUnit {
  const key = exKey(name)
  return workouts.some((w) => w.exercises.some((e) => e.unit === 'lb' && exKey(e.name) === key)) ? 'lb' : 'kg'
}

/** The unit a session's weights for an exercise were entered in: what it recorded, else the exercise's usual unit. */
export const unitOf = (s: GymSession | undefined, ex: { id: string; name: string }, workouts: Workout[]): WeightUnit =>
  s?.units?.[ex.id] ?? defaultUnit(workouts, ex.name)

/**
 * A session's sets for one exercise in kilograms and as both-arms weight: pounds are converted and one-arm weights are doubled, so one-arm and
 * both-arm sessions compare directly. Assisted exercises (counterweight help) are left as they are.
 */
export function totalSets(s: GymSession, ex: { id: string; name: string }, workouts: Workout[]): SetEntry[] {
  // Always in kilograms: pounds are converted, so a pound session tracks with kilogram ones.
  const unit = unitOf(s, ex, workouts)
  const factor = isAssisted(ex.name) || armsOf(s, ex, workouts) === 2 ? 1 : 2
  return (s.sets[ex.id] ?? [])
    .filter(hasSet)
    .map((e) => (e.weight == null || (unit === 'kg' && factor === 1) ? e : { ...e, weight: round2(convertWeight(e.weight, unit, 'kg') * factor) }))
}

/** The unit an exercise (by name) was entered in during a session, or null if it wasn't logged there. */
export function unitByName(s: GymSession, workouts: Workout[], key: string): WeightUnit | null {
  for (const ex of sessionExercises(s, workouts)) if (exKey(ex.name) === key && (s.sets[ex.id] ?? []).some(hasSet)) return unitOf(s, ex, workouts)
  return null
}

/** Sets logged for an exercise name in a session, wherever it appears (workout or one-off), as both-arms weight. */
export function setsByName(s: GymSession, workouts: Workout[], key: string): SetEntry[] {
  const out: SetEntry[] = []
  for (const ex of sessionExercises(s, workouts)) {
    if (exKey(ex.name) !== key) continue
    out.push(...totalSets(s, ex, workouts))
  }
  return out
}

/** The arms setting an exercise (by name) used in a session, or null if it wasn't logged there. */
export function armsByName(s: GymSession, workouts: Workout[], key: string): 1 | 2 | null {
  for (const ex of sessionExercises(s, workouts)) if (exKey(ex.name) === key && (s.sets[ex.id] ?? []).some(hasSet)) return armsOf(s, ex, workouts)
  return null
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
