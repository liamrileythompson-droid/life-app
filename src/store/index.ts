import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'
import { uid } from '../lib/util'
import type { Data, Habit, PageId, Workout } from './types'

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
    habits: [
      'Morning water',
      'Morning sunlight',
      'Exercise',
      'Bible reading (1\u00a0chapter)',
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

interface Actions {
  setTabOrder: (order: PageId[]) => void
  addHabit: (name: string) => void
  renameHabit: (id: string, name: string) => void
  deleteHabit: (id: string) => void
  reorderHabits: (ids: string[]) => void
  toggleHabit: (date: string, id: string) => void
  replaceAll: (data: Data) => void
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

export const useStore = create<Store>()(
  persist(
    (setState) => ({
      ...defaultData(),

      setTabOrder: (order) => setState({ tabOrder: order }),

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

      replaceAll: (data) => setState({ ...defaultData(), ...data }),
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
