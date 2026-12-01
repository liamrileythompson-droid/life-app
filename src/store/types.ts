export type PageId = 'todo' | 'prayer' | 'habits' | 'stories' | 'reading' | 'gym' | 'people'

export interface Habit {
  id: string
  name: string
  /** Archived habits are hidden and don't count towards streaks or scores; their history is kept. */
  archived?: boolean
  createdAt: number
  updatedAt: number
}

/* ---------- To-do ---------- */

/** Built-in lists use 'personal', 'ministry', 'work', 'longterm'; lists you add get generated ids. */
export type ListId = string

export interface TodoList {
  id: ListId
  name: string
  hidden: boolean
  updatedAt?: number
}
export type Repeat = 'daily' | 'weekly' | 'monthly'

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: string
  list: ListId
  title: string
  notes: string
  due: string | null // YYYY-MM-DD
  repeat: Repeat | null
  subtasks: Subtask[]
  done: boolean
  doneAt: number | null
  order: number // lower = higher in its list
  createdAt: number
  updatedAt: number
}

export interface PrayerCategory {
  id: string
  name: string
  updatedAt?: number
}

export type BookStatus = 'reading' | 'finished' | 'want'

export interface Book {
  id: string
  title: string
  author: string
  pages: number | null
  status: BookStatus
  currentPage: number | null
  started: string | null // YYYY-MM-DD
  finished: string | null // YYYY-MM-DD
  rating: number | null // 1-5
  notes: string
  createdAt: number
  updatedAt: number
}

export interface Prayer {
  id: string
  categoryId: string // 'general' unless moved
  person: string
  request: string
  answered: { date: string; note: string } | null
  /** Days it was ticked as prayed for (YYYY-MM-DD), newest last. */
  prayedOn?: string[]
  createdAt: number
  updatedAt: number
}

/* ---------- Later builds: shapes reserved now so backups stay compatible. ---------- */

export interface Story {
  id: string
  title: string
  who: string[]
  what: string[]
  where: string[]
  when: { month: string | null; note: string } // month = YYYY-MM
  createdAt: number
  updatedAt: number
}

export interface Exercise {
  id: string
  name: string
}

export interface Workout {
  id: string
  name: string
  exercises: Exercise[]
  updatedAt: number
}

export interface SetEntry {
  weight: number | null // kg
  reps: number | null
}

export interface GymSession {
  id: string
  workoutId: string
  date: string // YYYY-MM-DD
  sets: Record<string, SetEntry[]> // exerciseId (or one-off id) -> sets
  /** Workout exercises skipped in this session. */
  skipped?: string[]
  /** One-off exercises added to this session only; linked across sessions by name. */
  extras?: Exercise[]
  createdAt: number
  updatedAt: number
}

/* ---------- Church ---------- */

export type PersonStatus = 'Member' | 'Regular' | 'New'

export interface Person {
  id: string
  number: number | null // number from the original church list, if any
  status: PersonStatus
  nickname: string
  firstName: string
  lastName: string
  notes: string
  createdAt: number
  updatedAt: number
}

export interface Data {
  schema: 1
  tabOrder: PageId[]
  hiddenPages: PageId[]
  /** Phone tab bar: which pages sit on it (up to 5). null = the first 5 in order. Per device. */
  barPages: PageId[] | null
  lists: TodoList[]
  /** Show the Today tab (overdue, today and the week ahead) on To-do. */
  showToday: boolean
  prayerCategories: PrayerCategory[]
  habits: Habit[]
  /** date (YYYY-MM-DD) -> ids of habits ticked that day */
  habitLog: Record<string, string[]>
  tasks: Task[]
  prayers: Prayer[]
  stories: Story[]
  workouts: Workout[]
  gymSessions: GymSession[]
  books: Book[]
  /** id -> when it was deleted, so other devices remove it too. */
  deleted: Record<string, number>
  /** Sync timestamps: 'day:YYYY-MM-DD' for habit ticks, 'order:<collection>' for reordering. */
  stamps: Record<string, number>
  /** How many sets each exercise starts with in a workout (more can be added on the day). */
  gymDefaultSets: number
  people: Person[]
}
