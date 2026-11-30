import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'
import { addDays, dateKey, nextRepeat, startOfDay } from '../lib/date'
import { uid } from '../lib/util'
import type { Data, Exercise, Habit, ListId, PageId, Person, Prayer, SetEntry, Story, Subtask, Task, Workout } from './types'

export type * from './types'

export const ALL_PAGES: PageId[] = ['todo', 'habits', 'stories', 'gym', 'people']

const now = () => Date.now()

const habit = (name: string): Habit => ({ id: uid(), name, createdAt: now(), updatedAt: now() })

const workout = (name: string, exercises: string[]): Workout => ({
  id: uid(),
  name,
  exercises: exercises.map((n) => ({ id: uid(), name: n })),
  updatedAt: now(),
})

export function defaultData(): Data {
  return {
    schema: 1,
    tabOrder: [...ALL_PAGES],
    longTermEnabled: true,
    habits: [
      'Morning water',
      'Morning sunlight',
      'Exercise',
      'Bible reading (1 chapter)',
      'Bible verse memorisation',
      'Prayer',
    ].map(habit),
    habitLog: {},
    tasks: [],
    prayers: [],
    stories: [],
    workouts: [
      workout('Legs', ['Squats', 'Leg Press', 'Leg Curls', 'Leg Extensions', 'Calf Raises']),
      workout('Push', ['Bench Press', 'Incline Dumbbell Press', 'Shoulder Press', 'Lateral Raises', 'Tricep Pushdowns']),
      workout('Pull', ['Lat Pulldown', 'Seated Row', 'Bent-over Row', 'Face Pulls', 'Bicep Curls']),
    ],
    gymSessions: [],
    people: [],
  }
}

type TaskPatch = Partial<Pick<Task, 'title' | 'notes' | 'due' | 'repeat' | 'list'>>
type PersonInput = Pick<Person, 'status' | 'nickname' | 'firstName' | 'lastName' | 'notes'>
export type StoryInput = Pick<Story, 'title' | 'who' | 'what' | 'where' | 'when'>

/** Every exercise always has four sets. */
export const SETS = 4

interface Actions {
  setTabOrder: (order: PageId[]) => void
  setLongTermEnabled: (on: boolean) => void

  addHabit: (name: string) => void
  renameHabit: (id: string, name: string) => void
  deleteHabit: (id: string) => void
  reorderHabits: (ids: string[]) => void
  toggleHabit: (date: string, id: string) => void

  addTask: (input: { list: ListId; title: string; due?: string | null }) => string
  updateTask: (id: string, patch: TaskPatch) => void
  /** Completes a task. For a repeating task, returns the id of the next one it created. */
  completeTask: (id: string) => string | null
  /** Re-opens a completed task, removing the follow-up a repeat created, if given. */
  reopenTask: (id: string, spawnedId?: string | null) => void
  deleteTask: (id: string) => void
  restoreTask: (task: Task) => void
  reorderTasks: (ids: string[]) => void
  clearCompleted: (list: ListId) => void
  addSubtask: (taskId: string, title: string) => void
  updateSubtask: (taskId: string, subId: string, patch: Partial<Omit<Subtask, 'id'>>) => void
  deleteSubtask: (taskId: string, subId: string) => void
  reorderSubtasks: (taskId: string, ids: string[]) => void

  addPrayer: (person: string, request: string) => void
  updatePrayer: (id: string, patch: Partial<Pick<Prayer, 'person' | 'request'>>) => void
  answerPrayer: (id: string, note: string) => void
  unanswerPrayer: (id: string) => void
  deletePrayer: (id: string) => void

  addStory: (s: StoryInput) => string
  updateStory: (id: string, s: StoryInput) => void
  deleteStory: (id: string) => void
  restoreStory: (s: Story) => void

  /** Creates a logging session for a workout on a date and returns its id. */
  startSession: (workoutId: string, date: string) => string
  setEntry: (sessionId: string, exerciseId: string, index: number, patch: Partial<SetEntry>) => void
  deleteSession: (id: string) => void
  addWorkout: (name: string) => string
  renameWorkout: (id: string, name: string) => void
  deleteWorkout: (id: string) => void
  addExercise: (workoutId: string, name: string) => void
  renameExercise: (workoutId: string, exerciseId: string, name: string) => void
  removeExercise: (workoutId: string, exerciseId: string) => void
  reorderExercises: (workoutId: string, ids: string[]) => void

  addPerson: (p: PersonInput) => void
  updatePerson: (id: string, p: PersonInput) => void
  deletePerson: (id: string) => void

  replaceAll: (data: Data) => void
  /** Adds records from an import file, skipping any whose id is already here. Returns counts added. */
  importRecords: (data: Partial<Data>) => Record<'tasks' | 'prayers' | 'stories' | 'people', number>
}

export type Store = Data & Actions

const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: (name) => del(name),
}

const DATA_KEYS = Object.keys(defaultData()) as Array<keyof Data>

export const pickData = (s: Store | Data): Data =>
  Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as Data

const mapTask = (tasks: Task[], id: string, fn: (t: Task) => Task) => tasks.map((t) => (t.id === id ? fn(t) : t))

export const useStore = create<Store>()(
  persist(
    (setState, getState) => ({
      ...defaultData(),

      setTabOrder: (order) => setState({ tabOrder: order }),
      setLongTermEnabled: (on) => setState({ longTermEnabled: on }),

      /* ---------- Habits ---------- */

      addHabit: (name) => setState((s) => ({ habits: [...s.habits, habit(name.trim())] })),

      renameHabit: (id, name) =>
        setState((s) => ({
          habits: s.habits.map((h) => (h.id === id ? { ...h, name: name.trim(), updatedAt: now() } : h)),
        })),

      deleteHabit: (id) => setState((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),

      reorderHabits: (ids) =>
        setState((s) => ({
          habits: ids.map((id) => s.habits.find((h) => h.id === id)).filter((h): h is Habit => !!h),
        })),

      toggleHabit: (date, id) =>
        setState((s) => {
          const day = s.habitLog[date] ?? []
          const next = day.includes(id) ? day.filter((x) => x !== id) : [...day, id]
          const habitLog = { ...s.habitLog }
          if (next.length) habitLog[date] = next
          else delete habitLog[date]
          return { habitLog }
        }),

      /* ---------- Tasks ---------- */

      addTask: ({ list, title, due = null }) => {
        const id = uid()
        setState((s) => {
          const top = Math.min(0, ...s.tasks.filter((t) => t.list === list && !t.done).map((t) => t.order))
          const task: Task = {
            id,
            list,
            title: title.trim(),
            notes: '',
            due,
            repeat: null,
            subtasks: [],
            done: false,
            doneAt: null,
            order: top - 1,
            createdAt: now(),
            updatedAt: now(),
          }
          return { tasks: [task, ...s.tasks] }
        })
        return id
      },

      updateTask: (id, patch) =>
        setState((s) => ({
          tasks: mapTask(s.tasks, id, (t) => {
            const next = { ...t, ...patch, updatedAt: now() }
            // A repeat needs a date to repeat from.
            if (next.repeat && !next.due) next.due = dateKey(new Date())
            return next
          }),
        })),

      completeTask: (id) => {
        const task = getState().tasks.find((t) => t.id === id)
        if (!task || task.done) return null
        let spawned: Task | null = null
        if (task.repeat) {
          const today = dateKey(startOfDay(new Date()))
          let due = nextRepeat(task.due ?? today, task.repeat)
          while (due <= today) due = nextRepeat(due, task.repeat)
          spawned = {
            ...task,
            id: uid(),
            due,
            subtasks: task.subtasks.map((st) => ({ ...st, id: uid(), done: false })),
            createdAt: now(),
            updatedAt: now(),
          }
        }
        setState((s) => ({
          tasks: [
            ...(spawned ? [spawned] : []),
            ...mapTask(s.tasks, id, (t) => ({ ...t, done: true, doneAt: now(), updatedAt: now() })),
          ],
        }))
        return spawned?.id ?? null
      },

      reopenTask: (id, spawnedId) =>
        setState((s) => ({
          tasks: mapTask(
            s.tasks.filter((t) => t.id !== spawnedId),
            id,
            (t) => ({ ...t, done: false, doneAt: null, updatedAt: now() }),
          ),
        })),

      deleteTask: (id) => setState((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      restoreTask: (task) => setState((s) => ({ tasks: [task, ...s.tasks.filter((t) => t.id !== task.id)] })),

      reorderTasks: (ids) =>
        setState((s) => {
          const rank = new Map(ids.map((id, i) => [id, i]))
          return { tasks: s.tasks.map((t) => (rank.has(t.id) ? { ...t, order: rank.get(t.id)! } : t)) }
        }),

      clearCompleted: (list) => setState((s) => ({ tasks: s.tasks.filter((t) => !(t.list === list && t.done)) })),

      addSubtask: (taskId, title) =>
        setState((s) => ({
          tasks: mapTask(s.tasks, taskId, (t) => ({
            ...t,
            subtasks: [...t.subtasks, { id: uid(), title: title.trim(), done: false }],
            updatedAt: now(),
          })),
        })),

      updateSubtask: (taskId, subId, patch) =>
        setState((s) => ({
          tasks: mapTask(s.tasks, taskId, (t) => ({
            ...t,
            subtasks: t.subtasks.map((st) => (st.id === subId ? { ...st, ...patch } : st)),
            updatedAt: now(),
          })),
        })),

      deleteSubtask: (taskId, subId) =>
        setState((s) => ({
          tasks: mapTask(s.tasks, taskId, (t) => ({
            ...t,
            subtasks: t.subtasks.filter((st) => st.id !== subId),
            updatedAt: now(),
          })),
        })),

      reorderSubtasks: (taskId, ids) =>
        setState((s) => ({
          tasks: mapTask(s.tasks, taskId, (t) => ({
            ...t,
            subtasks: ids.map((id) => t.subtasks.find((st) => st.id === id)).filter((st): st is Subtask => !!st),
            updatedAt: now(),
          })),
        })),

      /* ---------- Prayer ---------- */

      addPrayer: (person, request) =>
        setState((s) => ({
          prayers: [
            {
              id: uid(),
              person: person.trim(),
              request: request.trim(),
              answered: null,
              createdAt: now(),
              updatedAt: now(),
            },
            ...s.prayers,
          ],
        })),

      updatePrayer: (id, patch) =>
        setState((s) => ({ prayers: s.prayers.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)) })),

      answerPrayer: (id, note) =>
        setState((s) => ({
          prayers: s.prayers.map((p) =>
            p.id === id ? { ...p, answered: { date: dateKey(new Date()), note: note.trim() }, updatedAt: now() } : p,
          ),
        })),

      unanswerPrayer: (id) =>
        setState((s) => ({ prayers: s.prayers.map((p) => (p.id === id ? { ...p, answered: null, updatedAt: now() } : p)) })),

      deletePrayer: (id) => setState((s) => ({ prayers: s.prayers.filter((p) => p.id !== id) })),

      /* ---------- Stories ---------- */

      addStory: (input) => {
        const id = uid()
        setState((s) => ({ stories: [{ ...cleanStory(input), id, createdAt: now(), updatedAt: now() }, ...s.stories] }))
        return id
      },

      updateStory: (id, input) =>
        setState((s) => ({
          stories: s.stories.map((x) => (x.id === id ? { ...x, ...cleanStory(input), updatedAt: now() } : x)),
        })),

      deleteStory: (id) => setState((s) => ({ stories: s.stories.filter((x) => x.id !== id) })),

      restoreStory: (story) => setState((s) => ({ stories: [story, ...s.stories.filter((x) => x.id !== story.id)] })),

      /* ---------- Gym ---------- */

      startSession: (workoutId, date) => {
        const id = uid()
        setState((s) => ({
          gymSessions: [{ id, workoutId, date, sets: {}, createdAt: now(), updatedAt: now() }, ...s.gymSessions],
        }))
        return id
      },

      setEntry: (sessionId, exerciseId, index, patch) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) => {
            if (g.id !== sessionId) return g
            const sets = Array.from({ length: SETS }, (_, i) => g.sets[exerciseId]?.[i] ?? { weight: null, reps: null })
            sets[index] = { ...sets[index], ...patch }
            return { ...g, sets: { ...g.sets, [exerciseId]: sets }, updatedAt: now() }
          }),
        })),

      deleteSession: (id) => setState((s) => ({ gymSessions: s.gymSessions.filter((g) => g.id !== id) })),

      addWorkout: (name) => {
        const w = workout(name.trim(), [])
        setState((s) => ({ workouts: [...s.workouts, w] }))
        return w.id
      },

      renameWorkout: (id, name) => setState((s) => ({ workouts: mapWorkout(s.workouts, id, (w) => ({ ...w, name: name.trim() })) })),

      deleteWorkout: (id) => setState((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),

      addExercise: (workoutId, name) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: [...w.exercises, { id: uid(), name: name.trim() }],
          })),
        })),

      renameExercise: (workoutId, exerciseId, name) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: w.exercises.map((e) => (e.id === exerciseId ? { ...e, name } : e)),
          })),
        })),

      removeExercise: (workoutId, exerciseId) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: w.exercises.filter((e) => e.id !== exerciseId),
          })),
        })),

      reorderExercises: (workoutId, ids) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: ids.map((id) => w.exercises.find((e) => e.id === id)).filter((e): e is Exercise => !!e),
          })),
        })),

      /* ---------- People ---------- */

      addPerson: (p) =>
        setState((s) => ({
          people: [...s.people, { ...trimPerson(p), id: uid(), number: null, createdAt: now(), updatedAt: now() }],
        })),

      updatePerson: (id, p) =>
        setState((s) => ({
          people: s.people.map((x) => (x.id === id ? { ...x, ...trimPerson(p), updatedAt: now() } : x)),
        })),

      deletePerson: (id) => setState((s) => ({ people: s.people.filter((p) => p.id !== id) })),

      /* ---------- Whole data ---------- */

      replaceAll: (data) => setState({ ...defaultData(), ...data }),

      importRecords: (data) => {
        const counts = { tasks: 0, prayers: 0, stories: 0, people: 0 }
        setState((s) => {
          const next: Partial<Data> = {}
          for (const key of Object.keys(counts) as Array<keyof typeof counts>) {
            const incoming = (data[key] ?? []) as Array<{ id: string }>
            const have = new Set((s[key] as Array<{ id: string }>).map((r) => r.id))
            const fresh = incoming.filter((r) => r && typeof r.id === 'string' && !have.has(r.id))
            counts[key] = fresh.length
            ;(next as Record<string, unknown>)[key] = [...(s[key] as unknown[]), ...fresh]
          }
          return next
        })
        return counts
      },
    }),
    {
      name: 'life-app',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => pickData(s),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Data>
        const merged = { ...current, ...saved }
        // Pages added in later versions get appended to the bar order.
        const order = (merged.tabOrder ?? []).filter((p) => ALL_PAGES.includes(p))
        merged.tabOrder = [...order, ...ALL_PAGES.filter((p) => !order.includes(p))]
        return merged
      },
    },
  ),
)

function cleanStory(s: StoryInput): StoryInput {
  const lines = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean)
  return {
    title: s.title.trim(),
    who: lines(s.who),
    what: lines(s.what),
    where: lines(s.where),
    when: { month: s.when.month || null, note: s.when.note.trim() },
  }
}

function mapWorkout(list: Workout[], id: string, fn: (w: Workout) => Workout) {
  return list.map((w) => (w.id === id ? { ...fn(w), updatedAt: now() } : w))
}

function trimPerson(p: PersonInput): PersonInput {
  return {
    status: p.status,
    nickname: p.nickname.trim(),
    firstName: p.firstName.trim(),
    lastName: p.lastName.trim(),
    notes: p.notes.trim(),
  }
}

/** Used by Today view: is a due date within the next week? */
export const withinDays = (due: string, days: number) => due <= dateKey(addDays(new Date(), days))
