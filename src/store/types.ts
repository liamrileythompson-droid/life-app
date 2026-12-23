export type PageId = 'todo' | 'prayer' | 'habits' | 'stories' | 'reading' | 'gym' | 'people' | 'notes' | 'reviews' | 'home' | 'topics' | 'bible'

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
  /** false = one-off (done once prayed for). Missing on older prayers, which were all daily. */
  recurring?: boolean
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
  /** Usually done one arm at a time (1) or both arms (2, the default). Sessions can switch it. */
  arms?: 1 | 2
  /** Weighed in pounds ('lb') or kilograms ('kg', the default). Sessions can switch it. */
  unit?: WeightUnit
}

export type WeightUnit = 'kg' | 'lb'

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
  /**
   * Done one arm at a time (1) or both arms together (2), by exercise id. Missing = both arms.
   * One-arm weights are per arm; Statistics doubles them so both ways track as one exercise.
   */
  arms?: Record<string, 1 | 2>
  /** Weights entered in pounds ('lb') or kilograms ('kg'), by exercise id. Missing = the exercise's usual unit. */
  units?: Record<string, WeightUnit>
  /** One-off exercises added to this session only; linked across sessions by name. */
  extras?: Exercise[]
  /** Trained (or tried to) while sick or injured: left out of Statistics unless asked for. */
  condition?: GymCondition | null
  /** What was wrong, e.g. "sore shoulder". */
  conditionNote?: string
  createdAt: number
  updatedAt: number
}

export type GymCondition = 'sick' | 'injured'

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

/* ---------- Notes ---------- */

export interface NoteCategory {
  id: string
  name: string
  hidden?: boolean
  updatedAt?: number
}

/** A section inside a notebook (like a OneNote section), holding pages. */
export interface NoteSection {
  id: string
  categoryId: string
  name: string
  updatedAt?: number
}

export interface Note {
  id: string
  categoryId: string
  /** The section it's filed in, or null for the notebook's loose pages. */
  sectionId: string | null
  /** A subpage: the page it belongs under (one level, like OneNote). */
  parentId?: string | null
  title: string
  /** Plain text with light markup: "# " heading, "- " bullet, "[ ] " / "[x] " checklist, two spaces per indent. */
  body: string
  pinned: boolean
  /** In Recently deleted since this time (kept 30 days). */
  trashedAt: number | null
  createdAt: number
  updatedAt: number
}

/* ---------- Quarterly and annual reviews ---------- */

export type ReviewKind = 'personal' | 'family'
export type ReviewPeriod = 'quarter' | 'year'

export interface ReviewSection {
  /** Kept the same from one review to the next, so last quarter's notes line up. */
  id: string
  title: string
  group: string
  /** A person or topic under a role (e.g. Mum under Son). */
  parentId: string | null
}

export interface Review {
  id: string
  kind: ReviewKind
  period: ReviewPeriod
  year: number
  quarter: number | null
  groups: string[]
  sections: ReviewSection[]
  createdAt: number
  updatedAt: number
}

/** One section's writing; its own record so two people can edit different sections at once. */
export interface ReviewEntry {
  id: string // `${reviewId}:${sectionId}`
  reviewId: string
  sectionId: string
  text: string
  updatedAt: number
}

/* ---------- Dream Home (a floor plan, imported privately) ---------- */

/** [x0, y0, x1, y1] in metres. */
export type Rect = [number, number, number, number]
export type Pt = [number, number]

export interface PlanRoom {
  id: string
  /** Name, and a shorter one for tight spots. */
  n?: string
  s?: string
  r?: Rect
  poly?: Pt[]
  /** Bounding box for a polygon without r. */
  bb?: Rect
  /** Label position. */
  lp?: Pt
  /** Fill type: live, bed, wet, serv, gar, circ, out, grass, soil, none. */
  t: string
  /** 0 = no walls (a zone). */
  w?: number
  /** No label / not selectable / outdoor / dashed suggestion. */
  nl?: number
  ns?: number
  out?: number
  dash?: number
  /** Taps select this room instead. */
  ref?: string
  /** Custom label and size text. */
  lab?: string
  sz?: string
  note?: string
}

export interface PlanDoor {
  k?: 'slide' | 'open' | 'roller'
  a?: Pt
  b?: Pt
  h?: Pt
  ax?: 'x' | 'y'
  w?: number
  d?: number
  s?: number
}

/** Extra linework drawn in plan coordinates (stairs, trees, garden beds, screens…). */
export interface PlanMark {
  k: 'rect' | 'poly' | 'line' | 'circle' | 'dot' | 'square' | 'arrow' | 'curve' | 'text'
  r?: Rect
  pts?: Pt[]
  a?: Pt
  b?: Pt
  c?: Pt
  /** Radius in metres (circle) or pixels (dot). */
  rad?: number
  cls?: string
  fill?: string
  stroke?: string
  sw?: number
  /** Stroke width in metres (scaled). */
  swm?: number
  dash?: string
  opacity?: number
  t?: string
  anchor?: string
  /** Text: where to put it when the drawing is turned for a phone, and its anchor then. */
  rotAt?: Pt
  rotAnchor?: string
  /** Text: offset in pixels (normally, and when turned for a phone). */
  dx?: number
  dy?: number
  rdx?: number
  rdy?: number
  /** Text: turned 90° with the drawing on a phone. */
  turn?: number
  /** When it's drawn: with the ground (default), after the site's boundary, or over the furniture. */
  layer?: 'under' | 'boundary' | 'over'
}

export interface PlanSheet {
  title: string
  sum: string
  note: string
  /** Drawing bounds [x0, y0, x1, y1] in metres. */
  b: Rect
  outline?: Pt[]
  rooms: PlanRoom[]
  doors?: PlanDoor[]
  wins?: Array<{ a: Pt; b: Pt; k?: string }>
  furn?: Array<[string, ...number[]]>
  dims?: Array<{ a: Pt; b: Pt; t: string }>
  labels?: Array<{ x: number; y: number; t: string; c: string; a?: string; dx?: number; dy?: number; sub?: string; rp?: Pt }>
  marks?: PlanMark[]
  /** Scale bar length in metres. */
  scale?: number
  /** Site sheets: plain labels (no sizes). */
  site?: number
}

export interface ScheduleRow {
  id: string
  sheet: string
  label: string
  size?: string
  area?: number
}

export interface HomePlan {
  id: string
  title: string
  intro: string
  figures: Array<{ value: string; label: string }>
  sheets: Record<string, PlanSheet>
  /** Sheet order, e.g. site, ground, first. */
  order: string[]
  start: string
  footnote: string
  key: Array<{ t: string; label: string }>
  schedule: Array<{ title: string; rows: ScheduleRow[]; totalLabel: string; extra?: ScheduleRow[]; extraTitle?: string; grandLabel?: string }>
  brief: { title: string; lead: string; items: Array<{ b: string; t: string }> }
  recs: { title: string; lead: string; items: Array<{ h: string; p: string[] }> }
  next: { title: string; lead: string; items: Array<{ b: string; t: string }> }
  updatedAt: number
}

/* ---------- Ministry topics ---------- */

export type TopicStatus = 'new' | 'learning' | 'memorised'

export interface TopicPassage {
  id: string
  /** e.g. "Revelation 20:1–10" */
  ref: string
  /** What it says about the topic, in a line. */
  note: string
  /** The passage's ESV text, fetched once with your ESV API key ([n] marks verse numbers). */
  text?: string
  /** The reference `text` was fetched for (so an edited reference fetches afresh). */
  textRef?: string
}

/** Bible Overview: one per book you've touched. id is "bible-<book id>". */
export interface BibleProgress {
  id: string
  /** null reads as New. */
  status: TopicStatus | null
  /** Your own notes on the book, in the same light markup as Notes. */
  notes: string
  /** ESV text of the key verses, by reference ([n] marks verse numbers). */
  verses: Record<string, string>
  createdAt: number
  updatedAt: number
}

export interface MinistryTopic {
  id: string
  name: string
  category: string
  summary: string
  passages: TopicPassage[]
  /** Background notes (main views, key terms…), in the same light markup as Notes. */
  notes: string
  /** null reads as New. */
  status: TopicStatus | null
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
  /** Rest timer after each set, in seconds (0 = off). */
  gymRestSeconds: number
  people: Person[]
  notes: Note[]
  noteCategories: NoteCategory[]
  noteSections: NoteSection[]
  /** Personal reviews: synced with your own OneDrive like everything else. */
  reviews: Review[]
  reviewEntries: ReviewEntry[]
  /** Family reviews: synced through one file shared between your two Microsoft accounts. */
  familyReviews: Review[]
  familyEntries: ReviewEntry[]
  familyDeleted: Record<string, number>
  /** Dream Home floor plan(s), from a private import file. */
  homePlans: HomePlan[]
  ministryTopics: MinistryTopic[]
  /** Your progress on each book of the Bible (the overview itself is built in). */
  bibleBooks: BibleProgress[]
}
