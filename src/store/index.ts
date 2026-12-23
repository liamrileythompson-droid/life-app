import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'
import { addDays, dateKey, nextRepeat, startOfDay } from '../lib/date'
import { moveItem, uid } from '../lib/util'
import type { BibleProgress, Book, Data, Exercise, GymCondition, Habit, ListId, MinistryTopic, TopicPassage, TopicStatus, Note, NoteCategory, NoteSection, PageId, Person, Prayer, PrayerCategory, Review, ReviewEntry, ReviewKind, ReviewPeriod, ReviewSection, SetEntry, Story, Subtask, Task, TodoList, WeightUnit, Workout } from './types'
import { COMMITMENTS_ID, reviewOrder, templateFor, topicSections } from './reviewTemplates'

export type * from './types'

export const ALL_PAGES: PageId[] = ['todo', 'prayer', 'habits', 'stories', 'reading', 'gym', 'people', 'notes', 'reviews', 'home', 'topics', 'bible']
/** Pages added in later versions: appended to an existing bar rather than inserted. */
const LATER_PAGES: PageId[] = ['reading', 'notes', 'reviews', 'home', 'topics', 'bible']

export const DEFAULT_LISTS: TodoList[] = [
  { id: 'personal', name: 'Personal', hidden: false },
  { id: 'ministry', name: 'Ministry', hidden: false },
  { id: 'work', name: 'Work', hidden: false },
  { id: 'longterm', name: 'Long term', hidden: false },
]

export const GENERAL: PrayerCategory = { id: 'general', name: 'General' }

/** Notebooks. Fixed ids, so the same ones on two devices are the same records. */
export const DEFAULT_NOTE_CATEGORIES: NoteCategory[] = [
  { id: 'personal', name: 'Personal' },
  { id: 'work', name: 'Business' },
  { id: 'ministry', name: 'Ministry' },
]
/** The first version's categories, moved into notebooks with sections by migrateNotebooks. */
const OLD_NOTE_CATEGORIES = [
  ['quick', 'Quick'],
  ['personal', 'Personal'],
  ['ministry', 'Ministry'],
  ['work', 'Work'],
  ['longterm', 'Long term'],
]

/** Notes in Recently deleted are removed for good after this many days. */
export const NOTE_TRASH_DAYS = 30

const reviewKeys = (kind: ReviewKind) => (kind === 'family' ? (['familyReviews', 'familyEntries'] as const) : (['reviews', 'reviewEntries'] as const))
export const entryId = (reviewId: string, sectionId: string) => `${reviewId}:${sectionId}`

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
    gymRestSeconds: 90,
    people: [],
    notes: [],
    noteCategories: DEFAULT_NOTE_CATEGORIES.map((c) => ({ ...c })),
    noteSections: [],
    reviews: [],
    reviewEntries: [],
    familyReviews: [],
    familyEntries: [],
    familyDeleted: {},
    homePlans: [],
    ministryTopics: [],
    bibleBooks: [],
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
  /**
   * Rebuilds a list's open tasks from a dragged outline: each node is an existing task or subtask id,
   * with the (open) subtasks under it. Tasks dropped under another become subtasks; subtasks dropped
   * at the top level become tasks. Done subtasks stay with their task.
   */
  arrangeTasks: (list: ListId, tree: Array<{ id: string; subs: string[] }>) => void
  /** Puts back tasks exactly as they were (undo for arrangeTasks). */
  putTasks: (tasks: Task[]) => void

  addPrayer: (input: { categoryId: string; person: string; request: string; recurring?: boolean; answered?: { date: string; note: string } | null }) => void
  togglePrayed: (id: string, date: string) => void
  setAnswer: (id: string, answered: { date: string; note: string } | null) => void
  updatePrayer: (id: string, patch: Partial<Pick<Prayer, 'person' | 'request' | 'categoryId' | 'recurring'>>) => void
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
  setGymRestSeconds: (n: number) => void
  deleteSession: (id: string) => void
  toggleSkip: (sessionId: string, exerciseId: string) => void
  /** One arm at a time (1) or both arms (2) for an exercise in a session. */
  setArms: (sessionId: string, exerciseId: string, arms: 1 | 2) => void
  /** Pounds or kilograms for an exercise in a session. */
  setUnit: (sessionId: string, exerciseId: string, unit: WeightUnit) => void
  /** Marks a session as sick or injured (null = normal), with an optional note. */
  setSessionCondition: (sessionId: string, condition: GymCondition | null, note?: string) => void
  addExtra: (sessionId: string, name: string) => string
  removeExtra: (sessionId: string, extraId: string) => void
  addWorkout: (name: string) => string
  renameWorkout: (id: string, name: string) => void
  deleteWorkout: (id: string) => void
  addExercise: (workoutId: string, name: string) => void
  renameExercise: (workoutId: string, exerciseId: string, name: string) => void
  removeExercise: (workoutId: string, exerciseId: string) => void
  setExerciseArms: (workoutId: string, exerciseId: string, arms: 1 | 2) => void
  setExerciseUnit: (workoutId: string, exerciseId: string, unit: WeightUnit) => void
  reorderExercises: (workoutId: string, ids: string[]) => void

  addPerson: (p: PersonInput) => void
  updatePerson: (id: string, p: PersonInput) => void
  deletePerson: (id: string) => void
  /** Saves the people list in this order (ids not given keep their place). */
  setPeopleOrder: (ids: string[]) => void

  addNote: (categoryId: string, init?: { title?: string; body?: string; sectionId?: string | null; parentId?: string | null }) => string
  /** Moves a page (and its subpages) to another notebook and section. */
  moveNote: (id: string, categoryId: string, sectionId: string | null) => void
  updateNote: (id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'pinned' | 'categoryId' | 'sectionId'>>) => void
  addNoteSection: (categoryId: string, name: string) => string
  renameNoteSection: (id: string, name: string) => void
  moveNoteSection: (id: string, dir: -1 | 1) => void
  /** New order for one notebook's sections (other notebooks' sections keep their places). */
  reorderNoteSections: (categoryId: string, ids: string[]) => void

  /** Adds the starter topics once (ids are fixed, so devices don't double up; edits always win). */
  /** Starter topics the first time; later, the second starter set over untouched first-set topics. */
  seedTopics: (topics: MinistryTopic[], upgrade: (list: MinistryTopic[]) => MinistryTopic[]) => void
  addTopic: (name: string, category: string) => string
  updateTopic: (id: string, patch: Partial<Omit<MinistryTopic, 'id' | 'createdAt' | 'updatedAt'>>) => void
  deleteTopic: (id: string) => void
  addPassage: (topicId: string, ref: string, note: string) => void
  updatePassage: (topicId: string, passageId: string, patch: Partial<Omit<TopicPassage, 'id'>>) => void
  removePassage: (topicId: string, passageId: string) => void
  movePassage: (topicId: string, from: number, to: number) => void
  /** Status, notes or saved verse text for a book (created the first time). */
  updateBibleBook: (bookId: string, patch: Partial<Pick<BibleProgress, 'status' | 'notes' | 'verses'>>) => void
  /** Removes the section; its pages go to Recently deleted. */
  deleteNoteSection: (id: string) => void
  trashNote: (id: string) => void
  restoreNote: (id: string) => void
  deleteNote: (id: string) => void
  purgeOldNotes: () => void
  addNoteCategory: (name: string) => string
  renameNoteCategory: (id: string, name: string) => void
  reorderNoteCategories: (ids: string[]) => void
  setNoteCategoryHidden: (id: string, hidden: boolean) => void
  deleteNoteCategory: (id: string) => void

  createReview: (kind: ReviewKind, period: ReviewPeriod, year: number, quarter: number | null) => string
  deleteReview: (kind: ReviewKind, id: string) => void
  setReviewText: (kind: ReviewKind, reviewId: string, sectionId: string, text: string) => void
  setReviewSections: (kind: ReviewKind, reviewId: string, sections: ReviewSection[], groups?: string[]) => void

  replaceAll: (data: Data) => void
  /** Adds records from an import file, skipping any whose id is already here. Returns counts added. */
  importRecords: (data: Partial<Data>) => Record<ImportKey, number>
}

export const IMPORT_KEYS = ['tasks', 'prayers', 'stories', 'people', 'notes', 'noteSections', 'reviews', 'reviewEntries', 'familyReviews', 'familyEntries', 'homePlans', 'ministryTopics', 'bibleBooks'] as const
export type ImportKey = (typeof IMPORT_KEYS)[number]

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

      arrangeTasks: (list, tree) =>
        setState((s) => {
          const inList = s.tasks.filter((t) => t.list === list)
          const taskById = new Map(inList.map((t) => [t.id, t]))
          const subById = new Map<string, Subtask>()
          for (const t of inList) for (const st of t.subtasks) subById.set(st.id, st)
          const used = new Set<string>()
          const made: Task[] = []
          const order = new Map<string, number>()
          tree.forEach((node, i) => {
            const subs: Subtask[] = node.subs.map((id) => {
              used.add(id)
              const st = subById.get(id)
              if (st) return st
              const t = taskById.get(id)!
              return { id: t.id, title: t.title, done: false }
            })
            const base = taskById.get(node.id)
            if (base) {
              used.add(base.id)
              order.set(base.id, i)
              const subIds = subs.map((x) => x.id)
              const keepDone = base.subtasks.filter((x) => x.done && !subIds.includes(x.id))
              const next = [...subs, ...keepDone]
              const same = next.length === base.subtasks.length && next.every((x, j) => x.id === base.subtasks[j].id)
              taskById.set(base.id, same ? { ...base, order: i } : { ...base, order: i, subtasks: next, updatedAt: now() })
            } else {
              // A subtask moved to the top level becomes a task.
              const st = subById.get(node.id)
              if (!st) return
              used.add(st.id)
              made.push({ id: uid(), list, title: st.title, notes: '', due: null, repeat: null, subtasks: subs, done: false, doneAt: null, order: i, createdAt: now(), updatedAt: now() })
            }
          })
          // Drop moved subtasks from their old tasks, and tasks that became subtasks.
          const became = new Set(tree.flatMap((n) => n.subs).filter((id) => taskById.has(id) && !order.has(id)))
          const tasks = s.tasks
            .filter((t) => !became.has(t.id))
            .map((t) => {
              if (t.list !== list) return t
              const cur = taskById.get(t.id)!
              if (order.has(t.id)) return cur
              const left = cur.subtasks.filter((x) => x.done || !used.has(x.id))
              return left.length === cur.subtasks.length ? cur : { ...cur, subtasks: left, updatedAt: now() }
            })
          return { tasks: [...tasks, ...made] }
        }),

      putTasks: (tasks) => setState({ tasks }),

      /* ---------- Prayer ---------- */

      addPrayer: ({ categoryId, person, request, recurring = false, answered = null }) =>
        setState((s) => ({
          prayers: [
            {
              id: uid(),
              categoryId,
              person: person.trim(),
              request: request.trim(),
              answered: answered ? { date: answered.date, note: answered.note.trim() } : null,
              prayedOn: [],
              recurring,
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

      setGymRestSeconds: (n) => setState({ gymRestSeconds: Math.min(600, Math.max(0, Math.round(n))) }),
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

      setArms: (sessionId, exerciseId, arms) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) =>
            g.id !== sessionId || g.arms?.[exerciseId] === arms ? g : { ...g, arms: { ...(g.arms ?? {}), [exerciseId]: arms }, updatedAt: now() },
          ),
        })),

      setUnit: (sessionId, exerciseId, unit) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) =>
            g.id !== sessionId || g.units?.[exerciseId] === unit ? g : { ...g, units: { ...(g.units ?? {}), [exerciseId]: unit }, updatedAt: now() },
          ),
        })),

      setSessionCondition: (sessionId, condition, note) =>
        setState((s) => ({
          gymSessions: s.gymSessions.map((g) =>
            g.id === sessionId
              ? { ...g, condition, conditionNote: condition ? (note ?? g.conditionNote ?? '') : '', updatedAt: now() }
              : g,
          ),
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

      setExerciseArms: (workoutId, exerciseId, arms) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: w.exercises.map((e) => (e.id === exerciseId ? { ...e, arms } : e)),
          })),
        })),

      setExerciseUnit: (workoutId, exerciseId, unit) =>
        setState((s) => ({
          workouts: mapWorkout(s.workouts, workoutId, (w) => ({
            ...w,
            exercises: w.exercises.map((e) => (e.id === exerciseId ? { ...e, unit } : e)),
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

      /* ---------- Notes ---------- */

      addNote: (categoryId, init) => {
        const id = uid()
        const t = now()
        setState((s) => ({
          notes: [
            {
              id,
              categoryId,
              sectionId: init?.sectionId ?? null,
              parentId: init?.parentId ?? null,
              title: init?.title ?? '',
              body: init?.body ?? '',
              pinned: false,
              trashedAt: null,
              createdAt: t,
              updatedAt: t,
            },
            ...s.notes,
          ],
        }))
        return id
      },
      updateNote: (id, patch) => setState((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now() } : n)) })),
      // A page's subpages go with it to Recently deleted, and come back with it.
      trashNote: (id) => {
        const t = now()
        setState((s) => ({ notes: s.notes.map((n) => (n.id === id || (n.parentId === id && !n.trashedAt) ? { ...n, trashedAt: t, pinned: false, updatedAt: t } : n)) }))
      },
      restoreNote: (id) =>
        setState((s) => {
          const me = s.notes.find((n) => n.id === id)
          const parentGone = me?.parentId && !s.notes.some((n) => n.id === me.parentId && !n.trashedAt)
          return {
            notes: s.notes.map((n) =>
              n.id === id
                ? { ...n, trashedAt: null, parentId: parentGone ? null : n.parentId, updatedAt: now() }
                : n.parentId === id && n.trashedAt && n.trashedAt === me?.trashedAt
                  ? { ...n, trashedAt: null, updatedAt: now() }
                  : n,
            ),
          }
        }),
      deleteNote: (id) => setState((s) => ({ notes: s.notes.filter((n) => n.id !== id && !(n.parentId === id && n.trashedAt)) })),
      moveNote: (id, categoryId, sectionId) =>
        setState((s) => ({
          notes: s.notes.map((n) =>
            n.id === id ? { ...n, categoryId, sectionId, parentId: null, updatedAt: now() } : n.parentId === id ? { ...n, categoryId, sectionId, updatedAt: now() } : n,
          ),
        })),
      purgeOldNotes: () => {
        const cutoff = now() - NOTE_TRASH_DAYS * 86_400_000
        if (getState().notes.some((n) => n.trashedAt && n.trashedAt < cutoff)) {
          setState((s) => ({ notes: s.notes.filter((n) => !n.trashedAt || n.trashedAt >= cutoff) }))
        }
      },
      addNoteSection: (categoryId, name) => {
        const id = uid()
        setState((s) => ({ noteSections: [...s.noteSections, { id, categoryId, name: name.trim(), updatedAt: now() }] }))
        return id
      },
      renameNoteSection: (id, name) =>
        setState((s) => ({ noteSections: s.noteSections.map((x) => (x.id === id ? { ...x, name: name.trim(), updatedAt: now() } : x)) })),
      moveNoteSection: (id, dir) =>
        setState((s) => {
          const me = s.noteSections.find((x) => x.id === id)
          if (!me) return {}
          const sibs = s.noteSections.filter((x) => x.categoryId === me.categoryId)
          const other = sibs[sibs.indexOf(me) + dir]
          if (!other) return {}
          const list = [...s.noteSections]
          const a = list.indexOf(me)
          const b = list.indexOf(other)
          ;[list[a], list[b]] = [list[b], list[a]]
          return { noteSections: list }
        }),
      reorderNoteSections: (categoryId, ids) =>
        setState((s) => {
          const byId = new Map(s.noteSections.map((x) => [x.id, x]))
          const queue = ids.map((id) => byId.get(id)).filter((x): x is NoteSection => !!x && x.categoryId === categoryId)
          // Anything not in the list (e.g. added on another device meanwhile) keeps its place after them.
          const rest = s.noteSections.filter((x) => x.categoryId === categoryId && !ids.includes(x.id))
          const fill = [...queue, ...rest]
          let i = 0
          return { noteSections: s.noteSections.map((x) => (x.categoryId === categoryId ? fill[i++] : x)) }
        }),
      seedTopics: (topics, upgrade) =>
        setState((s) => {
          const stamps = { ...s.stamps }
          let list = s.ministryTopics
          if (!stamps['seed:topics']) {
            const have = new Set(list.map((t) => t.id))
            list = [...list, ...topics.filter((t) => !have.has(t.id) && s.deleted[t.id] === undefined)]
            stamps['seed:topics'] = now()
          } else if (!stamps['seed:topics2']) list = upgrade(list)
          stamps['seed:topics2'] = stamps['seed:topics2'] ?? now()
          return { ministryTopics: list, stamps }
        }),
      addTopic: (name, category) => {
        const id = uid()
        const t: MinistryTopic = { id, name: name.trim(), category: category.trim(), summary: '', passages: [], notes: '', status: null, createdAt: now(), updatedAt: now() }
        setState((s) => ({ ministryTopics: [...s.ministryTopics, t] }))
        return id
      },
      updateTopic: (id, patch) =>
        setState((s) => ({ ministryTopics: s.ministryTopics.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)) })),
      deleteTopic: (id) => setState((s) => ({ ministryTopics: s.ministryTopics.filter((t) => t.id !== id) })),
      addPassage: (topicId, ref, note) =>
        setState((s) => ({
          ministryTopics: s.ministryTopics.map((t) =>
            t.id === topicId ? { ...t, passages: [...t.passages, { id: uid(), ref: ref.trim(), note: note.trim() }], updatedAt: now() } : t,
          ),
        })),
      updatePassage: (topicId, passageId, patch) =>
        setState((s) => ({
          ministryTopics: s.ministryTopics.map((t) =>
            t.id === topicId ? { ...t, passages: t.passages.map((p) => (p.id === passageId ? { ...p, ...patch } : p)), updatedAt: now() } : t,
          ),
        })),
      removePassage: (topicId, passageId) =>
        setState((s) => ({
          ministryTopics: s.ministryTopics.map((t) => (t.id === topicId ? { ...t, passages: t.passages.filter((p) => p.id !== passageId), updatedAt: now() } : t)),
        })),
      updateBibleBook: (bookId, patch) =>
        setState((s) => {
          const id = `bible-${bookId}`
          const have = s.bibleBooks.find((b) => b.id === id)
          if (have) return { bibleBooks: s.bibleBooks.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now() } : b)) }
          const fresh: BibleProgress = { id, status: null, notes: '', verses: {}, createdAt: now(), updatedAt: now(), ...patch }
          return { bibleBooks: [...s.bibleBooks, fresh] }
        }),
      movePassage: (topicId, from, to) =>
        setState((s) => ({
          ministryTopics: s.ministryTopics.map((t) => (t.id === topicId ? { ...t, passages: moveItem(t.passages, from, to), updatedAt: now() } : t)),
        })),

      deleteNoteSection: (id) =>
        setState((s) => ({
          noteSections: s.noteSections.filter((x) => x.id !== id),
          notes: s.notes.map((n) => (n.sectionId === id ? { ...n, sectionId: null, trashedAt: n.trashedAt ?? now(), pinned: false, updatedAt: now() } : n)),
        })),

      addNoteCategory: (name) => {
        const id = uid()
        setState((s) => ({ noteCategories: [...s.noteCategories, { id, name: name.trim(), updatedAt: now() }] }))
        return id
      },
      renameNoteCategory: (id, name) =>
        setState((s) => ({ noteCategories: s.noteCategories.map((c) => (c.id === id ? { ...c, name: name.trim(), updatedAt: now() } : c)) })),
      reorderNoteCategories: (ids) =>
        setState((s) => ({ noteCategories: ids.map((id) => s.noteCategories.find((c) => c.id === id)).filter((c): c is NoteCategory => !!c) })),
      setNoteCategoryHidden: (id, hidden) =>
        setState((s) => ({ noteCategories: s.noteCategories.map((c) => (c.id === id ? { ...c, hidden, updatedAt: now() } : c)) })),
      deleteNoteCategory: (id) =>
        setState((s) => {
          const rest = s.noteCategories.filter((c) => c.id !== id)
          const to = rest[0]?.id ?? 'quick'
          return {
            noteCategories: rest.length ? rest : DEFAULT_NOTE_CATEGORIES.slice(0, 1).map((c) => ({ ...c })),
            notes: s.notes.map((n) => (n.categoryId === id ? { ...n, categoryId: to, updatedAt: now() } : n)),
            noteSections: s.noteSections.map((x) => (x.categoryId === id ? { ...x, categoryId: to, updatedAt: now() } : x)),
          }
        }),

      /* ---------- Reviews ---------- */

      createReview: (kind, period, year, quarter) => {
        const [rk] = reviewKeys(kind)
        const id = uid()
        const order = reviewOrder({ year, quarter, period })
        // Start from the most recent review of the same kind: same roles, people and questions.
        const earlier = (getState()[rk] as Review[])
          .filter((r) => r.period === period && reviewOrder(r) < order)
          .sort((a, b) => reviewOrder(b) - reviewOrder(a))[0]
        const base = earlier ? { groups: [...earlier.groups], sections: earlier.sections.map((x) => ({ ...x })) } : templateFor(kind, period)
        if (kind === 'personal' && period === 'quarter') {
          // Older reviews might lack the standard questions; make sure they're there.
          for (const t of topicSections()) if (!base.sections.some((x) => x.id === t.id)) base.sections.push(t)
          if (!base.sections.some((x) => x.id === COMMITMENTS_ID)) base.sections.push(templateFor('personal', 'quarter').sections.find((x) => x.id === COMMITMENTS_ID)!)
          for (const g of templateFor('personal', 'quarter').groups) if (!base.groups.includes(g)) base.groups.push(g)
        }
        const t = now()
        const review: Review = { id, kind, period, year, quarter: period === 'year' ? null : quarter, ...base, createdAt: t, updatedAt: t }
        setState((s) => ({ [rk]: [...(s[rk] as Review[]), review] }) as Partial<Data>)
        return id
      },
      deleteReview: (kind, id) => {
        const [rk, ek] = reviewKeys(kind)
        setState((s) => ({ [rk]: (s[rk] as Review[]).filter((r) => r.id !== id), [ek]: (s[ek] as ReviewEntry[]).filter((e) => e.reviewId !== id) }) as Partial<Data>)
      },
      setReviewText: (kind, reviewId, sectionId, text) => {
        const [, ek] = reviewKeys(kind)
        const id = entryId(reviewId, sectionId)
        setState((s) => {
          const list = s[ek] as ReviewEntry[]
          const have = list.find((e) => e.id === id)
          if (have?.text === text) return {}
          const next: ReviewEntry = { id, reviewId, sectionId, text, updatedAt: now() }
          return { [ek]: have ? list.map((e) => (e.id === id ? next : e)) : [...list, next] } as Partial<Data>
        })
      },
      setReviewSections: (kind, reviewId, sections, groups) => {
        const [rk] = reviewKeys(kind)
        setState((s) => ({ [rk]: (s[rk] as Review[]).map((r) => (r.id === reviewId ? { ...r, sections, ...(groups ? { groups } : {}), updatedAt: now() } : r)) }) as Partial<Data>)
      },

      setPeopleOrder: (ids) =>
        setState((s) => {
          const byId = new Map(s.people.map((p) => [p.id, p]))
          const ordered = ids.map((id) => byId.get(id)).filter((p): p is Person => !!p)
          return { people: [...ordered, ...s.people.filter((p) => !ids.includes(p.id))] }
        }),

      /* ---------- Whole data ---------- */

      replaceAll: (data) => setState(normalize(data)),

      importRecords: (data) => {
        const counts = Object.fromEntries(IMPORT_KEYS.map((k) => [k, 0])) as Record<ImportKey, number>
        setState((s) => {
          const next: Partial<Data> = {}
          for (const key of Object.keys(counts) as Array<keyof typeof counts>) {
            const incoming = (data[key] ?? []) as Array<{ id: string; updatedAt?: number }>
            if (key === 'homePlans') {
              // A revised plan replaces the one it updates.
              const newer = incoming.filter((r) => r && typeof r.id === 'string' && (s.homePlans.find((h) => h.id === r.id)?.updatedAt ?? -1) < (r.updatedAt ?? 0))
              counts[key] = newer.length
              next.homePlans = [...s.homePlans.filter((h) => !newer.some((r) => r.id === h.id)), ...(newer as unknown as Data['homePlans'])]
              continue
            }
            if (key === 'tasks') {
              // An import names a list by id (e.g. 'longterm'). If that list is hidden or missing but a shown
              // list has the same name (e.g. a self-made "Long Term"), the tasks go to the shown one.
              const squash = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '')
              const target = (listId: string) => {
                const own = s.lists.find((l) => l.id === listId)
                if (own && !own.hidden) return listId
                const names = [squash(listId), own ? squash(own.name) : '']
                return s.lists.find((l) => !l.hidden && names.includes(squash(l.name)))?.id ?? listId
              }
              const byId = new Map(incoming.filter((r) => r && typeof r.id === 'string').map((r) => [r.id, r as unknown as Task]))
              let moved = 0
              const tasks = s.tasks.map((t) => {
                const r = byId.get(t.id)
                // Untouched since an earlier import put it in a hidden list: move it to the shown one.
                if (!r || t.updatedAt !== r.updatedAt || t.list !== r.list) return t
                const to = target(t.list)
                if (to === t.list) return t
                moved++
                return { ...t, list: to, updatedAt: now() }
              })
              const have = new Set(s.tasks.map((t) => t.id))
              const fresh = [...byId.values()].filter((r) => !have.has(r.id)).map((r) => ({ ...r, list: target(r.list) }))
              counts.tasks = fresh.length + moved
              next.tasks = [...tasks, ...fresh]
              continue
            }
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
  d.prayers = d.prayers.map((p) => {
    const q = p.categoryId && cats.has(p.categoryId) ? p : { ...p, categoryId: GENERAL.id }
    return q.recurring === undefined || typeof q.recurring === 'boolean' ? q : { ...q, recurring: undefined }
  })

  // Notes and reviews (added in 0.15)
  if (!Array.isArray(d.noteCategories) || d.noteCategories.length === 0) d.noteCategories = DEFAULT_NOTE_CATEGORIES.map((c) => ({ ...c }))
  if (!Array.isArray(d.notes)) d.notes = []
  const noteCats = new Set(d.noteCategories.map((c) => c.id))
  if (!Array.isArray(d.noteSections)) d.noteSections = []
  d.noteSections = d.noteSections.map((x) => (noteCats.has(x.categoryId) ? x : { ...x, categoryId: d.noteCategories[0].id }))
  const noteSecs = new Map(d.noteSections.map((x) => [x.id, x.categoryId]))
  d.notes = d.notes.map((n) => ({
    ...n,
    title: n.title ?? '',
    body: n.body ?? '',
    pinned: !!n.pinned,
    trashedAt: n.trashedAt ?? null,
    categoryId: noteCats.has(n.categoryId) ? n.categoryId : d.noteCategories[0].id,
    sectionId: n.sectionId && noteSecs.has(n.sectionId) ? n.sectionId : null,
    parentId: n.parentId ?? null,
  }))
  // Subpages are one level deep and live in their page's notebook and section.
  const pages = new Map(d.notes.map((n) => [n.id, n]))
  d.notes = d.notes.map((n) => {
    const parent = n.parentId ? pages.get(n.parentId) : undefined
    if (!n.parentId) return n
    if (!parent || parent.parentId) return { ...n, parentId: parent?.parentId ?? null }
    return parent.categoryId === n.categoryId && parent.sectionId === n.sectionId ? n : { ...n, categoryId: parent.categoryId, sectionId: parent.sectionId }
  })
  // A page in a section belongs to that section's notebook.
  d.notes = d.notes.map((n) => (n.sectionId && noteSecs.get(n.sectionId) !== n.categoryId ? { ...n, categoryId: noteSecs.get(n.sectionId)! } : n))
  for (const k of ['reviews', 'reviewEntries', 'familyReviews', 'familyEntries'] as const) if (!Array.isArray(d[k])) (d as unknown as Record<string, unknown>)[k] = []
  if (!d.familyDeleted || typeof d.familyDeleted !== 'object') d.familyDeleted = {}
  if (!Array.isArray(d.homePlans)) d.homePlans = []
  // Earlier statuses map onto New / Learning / Memorised.
  const STATUS_MAP: Record<string, TopicStatus> = { new: 'new', learning: 'learning', memorised: 'memorised', idea: 'new', studying: 'learning', ready: 'learning', taught: 'memorised' }
  d.ministryTopics = (Array.isArray(d.ministryTopics) ? d.ministryTopics : [])
    .filter((t) => t && typeof t.id === 'string')
    // "Last taught" was dropped in 0.25.
    .map(({ lastTaught: _dropped, ...t }: MinistryTopic & { lastTaught?: unknown }) => t)
    .map((t) => ({
      ...t,
      name: typeof t.name === 'string' ? t.name : '',
      category: typeof t.category === 'string' ? t.category : '',
      summary: typeof t.summary === 'string' ? t.summary : '',
      notes: typeof t.notes === 'string' ? t.notes : '',
      passages: Array.isArray(t.passages)
        ? t.passages
            .filter((p) => p && typeof p.id === 'string')
            .map((p) => ({
              id: p.id,
              ref: String(p.ref ?? ''),
              note: String(p.note ?? ''),
              ...(typeof p.text === 'string' && p.text ? { text: p.text, textRef: String(p.textRef ?? p.ref ?? '') } : {}),
            }))
        : [],
      status: STATUS_MAP[t.status as string] ?? null,
      createdAt: Number(t.createdAt) || 0,
      updatedAt: Number(t.updatedAt) || 0,
    }))

  d.bibleBooks = (Array.isArray(d.bibleBooks) ? d.bibleBooks : [])
    .filter((b) => b && typeof b.id === 'string' && b.id.startsWith('bible-'))
    .map((b) => ({
      id: b.id,
      status: STATUS_MAP[b.status as string] ?? null,
      notes: typeof b.notes === 'string' ? b.notes : '',
      verses: b.verses && typeof b.verses === 'object' ? Object.fromEntries(Object.entries(b.verses).filter(([, v]) => typeof v === 'string')) : {},
      createdAt: Number(b.createdAt) || 0,
      updatedAt: Number(b.updatedAt) || 0,
    }))

  d.showToday = d.showToday !== false
  if (!Array.isArray(d.books)) d.books = []
  if (!d.deleted || typeof d.deleted !== 'object') d.deleted = {}
  if (!d.stamps || typeof d.stamps !== 'object') d.stamps = {}

  // Gym: a sensible default set count, and no empty padding rows left over from
  // the old fixed-4-sets layout (so a logged 3-set exercise shows 3 rows).
  const n = Number(d.gymDefaultSets)
  d.gymDefaultSets = Number.isFinite(n) && n >= 1 ? Math.min(MAX_SETS, Math.round(n)) : DEFAULT_SETS
  const rest = Number(d.gymRestSeconds)
  d.gymRestSeconds = Number.isFinite(rest) && rest >= 0 ? Math.min(600, Math.round(rest)) : 90
  const isEmpty = (e: SetEntry | undefined) => !e || (e.weight == null && e.reps == null)
  d.gymSessions = d.gymSessions.map((g) => {
    const sets: Record<string, SetEntry[]> = {}
    for (const [ex, list] of Object.entries(g.sets ?? {})) {
      let end = list.length
      while (end > 0 && isEmpty(list[end - 1])) end--
      sets[ex] = list.slice(0, end)
    }
    const condition = g.condition === 'sick' || g.condition === 'injured' ? g.condition : null
    return {
      ...g,
      sets,
      skipped: Array.isArray(g.skipped) ? g.skipped : [],
      extras: Array.isArray(g.extras) ? g.extras : [],
      condition,
      conditionNote: condition && typeof g.conditionNote === 'string' ? g.conditionNote : '',
    }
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
export const SYNCED_COLLECTIONS = [
  'habits',
  'prayers',
  'stories',
  'people',
  'gymSessions',
  'workouts',
  'prayerCategories',
  'lists',
  'books',
  'notes',
  'noteCategories',
  'noteSections',
  'reviews',
  'reviewEntries',
  'homePlans',
  'ministryTopics',
  'bibleBooks',
] as const
/** Shared between two Microsoft accounts through the family file, not your own OneDrive file. */
export const FAMILY_COLLECTIONS = ['familyReviews', 'familyEntries'] as const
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
    let familyDeleted = s.familyDeleted
    let stamps = s.stamps
    for (const key of [...SYNCED_COLLECTIONS, ...FAMILY_COLLECTIONS]) {
      const family = (FAMILY_COLLECTIONS as readonly string[]).includes(key)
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
        if (family) {
          familyDeleted = { ...familyDeleted }
          for (const id of oldById.keys()) familyDeleted[id] = t
        } else {
          deleted = { ...deleted }
          for (const id of oldById.keys()) deleted[id] = t
        }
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
    if (familyDeleted !== s.familyDeleted) patch.familyDeleted = familyDeleted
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

/**
 * Notes started with five flat categories (Quick, Personal, Ministry, Work, Long
 * term). They are now three notebooks with sections: Personal, Work, Ministry.
 * Notes in Quick and Long term become sections in Personal. Runs once, as an
 * ordinary change so other devices pick it up through sync; only if the
 * categories were never customised.
 */
export function migrateNotebooks() {
  const s = useStore.getState()
  const cats = s.noteCategories
  const untouched =
    cats.length === OLD_NOTE_CATEGORIES.length && OLD_NOTE_CATEGORIES.every(([id, name]) => cats.some((c) => c.id === id && c.name === name && !c.hidden))
  if (!untouched) return
  const t = Date.now()
  const sections: NoteSection[] = [...s.noteSections]
  const moveTo = (from: string, secId: string, name: string) => {
    if (!s.notes.some((n) => n.categoryId === from)) return null
    if (!sections.some((x) => x.id === secId)) sections.push({ id: secId, categoryId: 'personal', name, updatedAt: t })
    return secId
  }
  const quick = moveTo('quick', 'sec-quick', 'Quick notes')
  const later = moveTo('longterm', 'sec-longterm', 'Long term')
  useStore.setState({
    noteCategories: DEFAULT_NOTE_CATEGORIES.map((c) => ({ ...c, updatedAt: t })),
    noteSections: sections,
    notes: s.notes.map((n) =>
      n.categoryId === 'quick' ? { ...n, categoryId: 'personal', sectionId: quick, updatedAt: t } : n.categoryId === 'longterm' ? { ...n, categoryId: 'personal', sectionId: later, updatedAt: t } : n,
    ),
  })
}

/**
 * Adds or refreshes pages copied from OneNote (ids start "on-", so importing
 * again updates them instead of adding copies). A page you've edited in Life
 * since is left alone unless OneNote's copy is newer.
 */
export function upsertImportedNotes(sections: NoteSection[], notes: Note[]) {
  const s = useStore.getState()
  const secIds = new Set(s.noteSections.map((x) => x.id))
  const byId = new Map(s.notes.map((n) => [n.id, n]))
  let added = 0
  let updated = 0
  const nextNotes = [...s.notes]
  for (const n of notes) {
    const have = byId.get(n.id)
    if (!have) {
      nextNotes.unshift(n)
      added++
    } else if (n.updatedAt > have.updatedAt && !have.trashedAt) {
      nextNotes[nextNotes.indexOf(have)] = { ...have, title: n.title, body: n.body, updatedAt: n.updatedAt }
      updated++
    }
  }
  useStore.setState({ noteSections: [...s.noteSections, ...sections.filter((x) => !secIds.has(x.id))], notes: nextNotes })
  return { added, updated }
}
