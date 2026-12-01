import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'
import { addDays, dateKey, nextRepeat, startOfDay } from '../lib/date'
import { uid } from '../lib/util'
import type { Book, Data, Exercise, Habit, ListId, PageId, Person, Prayer, PrayerCategory, SetEntry, Story, Subtask, Task, TodoList, Workout } from './types'

export type * from './types'

export const ALL_PAGES: PageId[] = ['todo', 'prayer', 'habits', 'stories', 'reading', 'gym', 'people']
/** Pages added in later versions: appended to an existing bar rather than inserted. */
const LATER_PAGES: PageId[] = ['reading']

export const DEFAULT_LISTS: TodoList[] = [
  { id: 'personal', name: 'Personal', hidden: false },
  { id: 'ministry', name: 'Ministry', hidden: false },
  { id: 'work', name: 'Work', hidden: false },
  { id: 'longterm', name: 'Long term', hidden: false },
]

export const GENERAL: PrayerCategory = { id: 'general', name: 'General' }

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
    hiddenPages: [],
    barPages: null,
    lists: DEFAULT_LISTS.map((l) => ({ ...l })),
    showToday: true,
    prayerCategories: [{ ...GENERAL }],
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
    gymDefaultSets: DEFAULT_SETS,
    people: [],
    books: [],
    deleted: {},
    stamps: {},
  }
}

type TaskPatch = Partial<Pick<Task, 'title' | 'notes' | 'due' | 'repeat' | 'list'>>
type PersonInput = Pick<Person, 'status' | 'nickname' | 'firstName' | 'lastName' | 'notes'>
export type StoryInput = Pick<Story, 'title' | 'who' | 'what' | 'where' | 'when'>
export type BookInput = Omit<Book, 'id' | 'createdAt' | 'updatedAt'>

/** Sets each exercise starts with, unless changed in Settings → Gym workouts. */
export const DEFAULT_SETS = 3
export const MAX_SETS = 8

interface Actions {
  setTabOrder: (order: PageId[]) => void
  setPageHidden: (page: PageId, hidden: boolean) => void
  setBarPages: (pages: PageId[] | null) => void

  addList: (name: string) => string
  renameList: (id: ListId, name: string) => void
  setListHidden: (id: ListId, hidden: boolean) => void
  setShowToday: (show: boolean) => void
  reorderLists: (ids: ListId[]) => void
  /** Deletes a list and every task in it. */
  deleteList: (id: ListId) => void

  addPrayerCategory: (name: string) => string
  renamePrayerCategory: (id: string, name: string) => void
  reorderPrayerCategories: (ids: string[]) => void
  /** Deletes a category; its prayers move to General. */
  deletePrayerCategory: (id: string) => void

  addHabit: (name: string) => void
  renameHabit: (id: string, name: string) => void
  deleteHabit: (id: string) => void
  reorderHabits: (ids: string[]) => void
  setHabitArchived: (id: string, archived: boolean) => void

  addBook: (b: BookInput) => string
  updateBook: (id: string, b: Partial<BookInput>) => void
  deleteBook: (id: string) => void
  restoreBook: (b: Book) => void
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

  addPrayer: (input: { categoryId: string; person: string; request: string; answered?: { date: string; note: string } | null }) => void
  togglePrayed: (id: string, date: string) => void
  setAnswer: (id: string, answered: { date: string; note: string } | null) => void
  updatePrayer: (id: string, patch: Partial<Pick<Prayer, 'person' | 'request' | 'categoryId'>>) => void
  answerPrayer: (id: string, note?: string) => void
  setAnswerNote: (id: string, note: string) => void
  unanswerPrayer: (id: string) => void
  deletePrayer: (id: string) => void
  restorePrayer: (p: Prayer) => void

  addStory: (s: StoryInput) => string
  updateStory: (id: string, s: StoryInput) => void
  deleteStory: (id: string) => void
  restoreStory: (s: Story) => void

  /** Creates a logging session for a workout on a date and returns its id. */
  startSession: (workoutId: string, date: string) => string
  setEntry: (sessionId: string, exerciseId: string, index: number, patch: Partial<SetEntry>) => void
  /** Adds an empty set row to an exercise in a session (up to MAX_SETS). */
  addSet: (sessionId: string, exerciseId: string, rows: number) => void
  /** Removes one set row from an exercise in a session. */
  removeSet: (sessionId: string, exerciseId: string, index: number) => void
  setGymDefaultSets: (n: number) => void
  deleteSession: (id: string) => void
  toggleSkip: (sessionId: string, exerciseId: string) => void
  addExtra: (sessionId: string, name: string) => string
  removeExtra: (sessionId: string, extraId: string) => void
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
  /** Saves the people list in this order (ids not given keep their place). */
  setPeopleOrder: (ids: string[]) => void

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
      setBarPages: (pages) => setState({ barPages: pages }),
      setPageHidden: (page, hidden) =>
        setState((s) => ({
          hiddenPages: hidden ? [...new Set([...s.hiddenPages, page])] : s.hiddenPages.filter((p) => p !== page),
        })),

      /* ---------- To-do lists ---------- */

      addList: (name) => {
        const id = uid()
        setState((s) => ({ lists: [...s.lists, { id, name: name.trim(), hidden: false }] }))
        return id
      },
      renameList: (id, name) => setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, name } : l)) })),
      setListHidden: (id, hidden) => setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, hidden } : l)) })),
      setShowToday: (show) => setState({ showToday: show }),
      reorderLists: (ids) =>
        setState((s) => ({ lists: ids.map((id) => s.lists.find((l) => l.id === id)).filter((l): l is TodoList => !!l) })),
      deleteList: (id) =>
        setState((s) => ({ lists: s.lists.filter((l) => l.id !== id), tasks: s.tasks.filter((t) => t.list !== id) })),

      /* ---------- Prayer categories ---------- */

      addPrayerCategory: (name) => {
        const id = uid()
        setState((s) => ({ prayerCategories: [...s.prayerCategories, { id, name: name.trim() }] }))
        return id
      },
      renamePrayerCategory: (id, name) =>
        setState((s) => ({ prayerCategories: s.prayerCategories.map((c) => (c.id === id ? { ...c, name } : c)) })),
      reorderPrayerCategories: (ids) =>
        setState((s) => ({
          prayerCategories: ids.map((id) => s.prayerCategories.find((c) => c.id === id)).filter((c): c is PrayerCategory => !!c),
        })),
      deletePrayerCategory: (id) =>
        setState((s) =>
          id === GENERAL.id
            ? {}
            : {
                prayerCategories: s.prayerCategories.filter((c) => c.id !== id),
                prayers: s.prayers.map((p) => (p.categoryId === id ? { ...p, categoryId: GENERAL.id, updatedAt: now() } : p)),
              },
        ),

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

      setHabitArchived: (id, archived) =>
        setState((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, archived, updatedAt: now() } : h)) })),

      /* ---------- Reading ---------- */

      addBook: (b) => {
        const id = uid()
        setState((s) => ({ books: [{ ...b, id, createdAt: now(), updatedAt: now() }, ...s.books] }))
        return id
      },
      updateBook: (id, b) => setState((s) => ({ books: s.books.map((x) => (x.id === id ? { ...x, ...b, updatedAt: now() } : x)) })),
      deleteBook: (id) => setState((s) => ({ books: s.books.filter((x) => x.id !== id) })),
      restoreBook: (b) => setState((s) => ({ books: [b, ...s.books.filter((x) => x.id !== b.id)] })),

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

      addPrayer: ({ categoryId, person, request, answered = null }) =>
        setState((s) => ({
          prayers: [
            {
              id: uid(),
              categoryId,
              person: person.trim(),
              request: request.trim(),
              answered: answered ? { date: answered.date, note: answered.note.trim() } : null,
              prayedOn: [],
              createdAt: now(),
              updatedAt: now(),
            },
            ...s.prayers,
          ],
        })),

      updatePrayer: (id, patch) =>
        setState((s) => ({ prayers: s.prayers.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)) })),

      answerPrayer: (id, note = '') =>
        setState((s) => ({
          prayers: s.prayers.map((p) =>
            p.id === id ? { ...p, answered: { date: dateKey(new Date()), note: note.trim() }, updatedAt: now() } : p,
          ),
        })),

      togglePrayed: (id, date) =>
        setState((s) => ({
          prayers: s.prayers.map((p) => {
            if (p.id !== id) return p
            const days = p.prayedOn ?? []
            const prayedOn = days.includes(date) ? days.filter((d) => d !== date) : [...days, date].slice(-366)
            return { ...p, prayedOn, updatedAt: now() }
          }),
        })),

      setAnswer: (id, answered) =>
        setState((s) => ({ prayers: s.prayers.map((p) => (p.id === id ? { ...p, answered, updatedAt: now() } : p)) })),

      setAnswerNote: (id, note) =>
        setState((s) => ({
          prayers: s.prayers.map((p) =>
            p.id === id && p.answered ? { ...p, answered: { ...p.answered, note }, updatedAt: now() } : p,
          ),
        })),

      unanswerPrayer: (id) =>
        setState((s) => ({ prayers: s.prayers.map((p) => (p.id === id ? { ...p, answered: null, updatedAt: now() } : p)) })),

      deletePrayer: (id) => setState((s) => ({ prayers: s.prayers.filter((p) => p.id !== id) })),

      restorePrayer: (prayer) => setState((s) => ({ prayers: [prayer, ...s.prayers.filter((p) => p.id !== prayer.id)] })),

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
            const have = g.sets[exerciseId] ?? []
            const sets = Array.from({ length: Math.max(have.length, index + 1) }, (_, i) => have[i] ?? { weight: null, reps: null })
            sets[index] = { ...sets[index], ...patch }
            return { ...g, sets: { ...g.sets, [exerciseId]: sets }, updatedAt: now() }
          }),
        })),

      addSet: (sessionId, exerciseId, rows) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) => {
            if (g.id !== sessionId) return g
            const have = g.sets[exerciseId] ?? []
            // Pad to the rows on screen, then one more.
            const length = Math.min(MAX_SETS, Math.max(have.length, rows) + 1)
            const sets = Array.from({ length }, (_, i) => have[i] ?? { weight: null, reps: null })
            return { ...g, sets: { ...g.sets, [exerciseId]: sets }, updatedAt: now() }
          }),
        })),

      removeSet: (sessionId, exerciseId, index) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) => {
            if (g.id !== sessionId) return g
            const sets = (g.sets[exerciseId] ?? []).filter((_, i) => i !== index)
            return { ...g, sets: { ...g.sets, [exerciseId]: sets }, updatedAt: now() }
          }),
        })),

      setGymDefaultSets: (n) => setState({ gymDefaultSets: Math.min(MAX_SETS, Math.max(1, Math.round(n))) }),

      deleteSession: (id) => setState((s) => ({ gymSessions: s.gymSessions.filter((g) => g.id !== id) })),

      toggleSkip: (sessionId, exerciseId) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) => {
            if (g.id !== sessionId) return g
            const skipped = g.skipped ?? []
            return {
              ...g,
              skipped: skipped.includes(exerciseId) ? skipped.filter((x) => x !== exerciseId) : [...skipped, exerciseId],
              updatedAt: now(),
            }
          }),
        })),

      addExtra: (sessionId, name) => {
        const id = uid()
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) =>
            g.id === sessionId ? { ...g, extras: [...(g.extras ?? []), { id, name: name.trim() }], updatedAt: now() } : g,
          ),
        }))
        return id
      },

      removeExtra: (sessionId, extraId) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) => {
            if (g.id !== sessionId) return g
            const { [extraId]: _gone, ...sets } = g.sets
            return { ...g, sets, extras: (g.extras ?? []).filter((x) => x.id !== extraId), updatedAt: now() }
          }),
        })),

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

      setPeopleOrder: (ids) =>
        setState((s) => {
          const byId = new Map(s.people.map((p) => [p.id, p]))
          const ordered = ids.map((id) => byId.get(id)).filter((p): p is Person => !!p)
          return { people: [...ordered, ...s.people.filter((p) => !ids.includes(p.id))] }
        }),

      /* ---------- Whole data ---------- */

      replaceAll: (data) => setState(normalize(data)),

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
          // Fill in anything the imported records need (lists they belong to, prayer categories).
          return normalize({ ...pickData(s), ...next })
        })
        return counts
      },
    }),
    {
      name: 'life-app',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => pickData(s),
      merge: (persisted, current) => ({ ...current, ...normalize((persisted ?? {}) as Partial<Data>) }),
    },
  ),
)

/**
 * Brings saved data, backups and import files from any earlier version up to the current shape.
 * Safe to run on data that is already current.
 */
export function normalize(raw: Partial<Data> & { longTermEnabled?: boolean }): Data {
  const base = defaultData()
  const d = { ...base } as Data
  for (const k of DATA_KEYS) if (raw[k] !== undefined) (d as unknown as Record<string, unknown>)[k] = raw[k]

  // Pages: keep the saved order, slot in pages added since, in their natural place.
  const order = (Array.isArray(d.tabOrder) ? d.tabOrder : []).filter((p) => ALL_PAGES.includes(p))
  // Pages added after someone started using the app go at the end, so their bar doesn't shuffle.
  const hadOrder = order.length > 0
  ALL_PAGES.forEach((p, i) => {
    if (order.includes(p)) return
    if (hadOrder && LATER_PAGES.includes(p)) {
      order.push(p)
      return
    }
    const before = ALL_PAGES.slice(0, i).reverse().find((x) => order.includes(x))
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, p)
  })
  d.tabOrder = order
  d.hiddenPages = (Array.isArray(d.hiddenPages) ? d.hiddenPages : []).filter((p) => ALL_PAGES.includes(p))
  d.barPages = Array.isArray(d.barPages) ? d.barPages.filter((p) => ALL_PAGES.includes(p)).slice(0, 5) : null

  // To-do lists: the old "Long term" switch becomes that list's hidden flag.
  if (!Array.isArray(raw.lists) || raw.lists.length === 0) {
    d.lists = DEFAULT_LISTS.map((l) => ({ ...l, hidden: l.id === 'longterm' ? raw.longTermEnabled === false : false }))
  }
  const known = new Set(d.lists.map((l) => l.id))
  for (const t of d.tasks) {
    if (!known.has(t.list)) {
      d.lists.push({ id: t.list, name: t.list.charAt(0).toUpperCase() + t.list.slice(1), hidden: false })
      known.add(t.list)
    }
  }

  // Prayer: always a General category; anything without a valid category goes there.
  if (!Array.isArray(d.prayerCategories)) d.prayerCategories = []
  if (!d.prayerCategories.some((c) => c.id === GENERAL.id)) d.prayerCategories = [{ ...GENERAL }, ...d.prayerCategories]
  const cats = new Set(d.prayerCategories.map((c) => c.id))
  d.prayers = d.prayers.map((p) => (p.categoryId && cats.has(p.categoryId) ? p : { ...p, categoryId: GENERAL.id }))

  d.showToday = d.showToday !== false
  if (!Array.isArray(d.books)) d.books = []
  if (!d.deleted || typeof d.deleted !== 'object') d.deleted = {}
  if (!d.stamps || typeof d.stamps !== 'object') d.stamps = {}

  // Gym: a sensible default set count, and no empty padding rows left over from
  // the old fixed-4-sets layout (so a logged 3-set exercise shows 3 rows).
  const n = Number(d.gymDefaultSets)
  d.gymDefaultSets = Number.isFinite(n) && n >= 1 ? Math.min(MAX_SETS, Math.round(n)) : DEFAULT_SETS
  const isEmpty = (e: SetEntry | undefined) => !e || (e.weight == null && e.reps == null)
  d.gymSessions = d.gymSessions.map((g) => {
    const sets: Record<string, SetEntry[]> = {}
    for (const [ex, list] of Object.entries(g.sets ?? {})) {
      let end = list.length
      while (end > 0 && isEmpty(list[end - 1])) end--
      sets[ex] = list.slice(0, end)
    }
    return { ...g, sets, skipped: Array.isArray(g.skipped) ? g.skipped : [], extras: Array.isArray(g.extras) ? g.extras : [] }
  })
  d.schema = 1
  return d
}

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

/* ===================== Change stamps (for syncing between devices) ===================== */

/** Collections synced between devices by record id (tasks sync through Microsoft To Do instead). */
export const SYNCED_COLLECTIONS = ['habits', 'prayers', 'stories', 'people', 'gymSessions', 'workouts', 'prayerCategories', 'lists', 'books'] as const
type Rec = { id: string; updatedAt?: number }

let stamping = false

/**
 * Watches every change and keeps sync bookkeeping right without each action
 * having to: bumps updatedAt on edited records, records deletions, and notes
 * when a day's habit ticks or a collection's order changed.
 */
let stampsStarted = false
export function startChangeStamps() {
  if (stampsStarted) return
  stampsStarted = true
  useStore.subscribe((s, prev) => {
    if (stamping) return
    const t = Date.now()
    const patch: Partial<Data> = {}
    let deleted = s.deleted
    let stamps = s.stamps
    for (const key of SYNCED_COLLECTIONS) {
      const cur = s[key] as unknown as Rec[]
      const old = prev[key] as unknown as Rec[]
      if (cur === old) continue
      const oldById = new Map(old.map((r) => [r.id, r]))
      let touched = false
      const next = cur.map((r) => {
        const o = oldById.get(r.id)
        oldById.delete(r.id)
        if (o === r) return r
        if (o ? (r.updatedAt ?? 0) > (o.updatedAt ?? 0) : r.updatedAt) return r
        touched = true
        return { ...r, updatedAt: Math.max(t, (o?.updatedAt ?? 0) + 1) }
      })
      if (touched) (patch as Record<string, unknown>)[key] = next
      if (oldById.size) {
        deleted = { ...deleted }
        for (const id of oldById.keys()) deleted[id] = t
      }
      const order = (xs: Rec[]) => xs.map((r) => r.id).join('|')
      const kept = new Set(cur.map((r) => r.id))
      if (order(old.filter((r) => kept.has(r.id))) !== order(cur.filter((r) => old.some((o) => o.id === r.id)))) {
        stamps = { ...stamps, [`order:${key}`]: t }
      }
    }
    if (s.habitLog !== prev.habitLog) {
      for (const d of new Set([...Object.keys(s.habitLog), ...Object.keys(prev.habitLog)])) {
        if (s.habitLog[d] !== prev.habitLog[d]) stamps = { ...stamps, [`day:${d}`]: t }
      }
    }
    if (deleted !== s.deleted) patch.deleted = deleted
    if (stamps !== s.stamps) patch.stamps = stamps
    if (Object.keys(patch).length) {
      stamping = true
      useStore.setState(patch)
      stamping = false
    }
  })
}

/** Apply changes that came from another device without re-stamping them as local edits. */
export function applySynced(patch: Partial<Data>) {
  stamping = true
  try {
    useStore.setState(patch)
  } finally {
    stamping = false
  }
}

/** The phone's tab bar: chosen pages (in page order) or the first 5 shown pages. */
export function barPagesOf(s: Pick<Data, 'tabOrder' | 'hiddenPages' | 'barPages'>): PageId[] {
  const shown = s.tabOrder.filter((p) => !s.hiddenPages.includes(p))
  if (!s.barPages) return shown.slice(0, 5)
  return shown.filter((p) => s.barPages!.includes(p)).slice(0, 5)
}
