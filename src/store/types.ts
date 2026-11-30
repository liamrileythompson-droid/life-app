export type PageId = 'todo' | 'habits' | 'stories' | 'gym' | 'people'

export interface Habit {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

/* ---------- To-do ---------- */

export type ListId = 'personal' | 'ministry' | 'work' | 'longterm'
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

export interface Prayer {
  id: string
  person: string
  request: string
  answered: { date: string; note: string } | null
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
  sets: Record<string, SetEntry[]> // exerciseId -> 4 sets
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
  longTermEnabled: boolean
  habits: Habit[]
  /** date (YYYY-MM-DD) -> ids of habits ticked that day */
  habitLog: Record<string, string[]>
  tasks: Task[]
  prayers: Prayer[]
  stories: Story[]
  workouts: Workout[]
  gymSessions: GymSession[]
  people: Person[]
}
