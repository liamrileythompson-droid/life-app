import type { ComponentType } from 'react'
import { IconBook, IconGym, IconHabits, IconHome, IconNotes, IconPeople, IconPrayer, IconReview, IconStories, IconScroll, IconTasks, IconTopics, type Icon } from '../icons'
import type { PageId } from '../store'
import { BiblePage } from './bible/BiblePage'
import { GymPage } from './gym/GymPage'
import { HabitsPage } from './Habits'
import { HomePage } from './home/HomePage'
import { NotesPage } from './notes/NotesPage'
import { ReviewsPage } from './reviews/ReviewsPage'
import { PeoplePage } from './People'
import { PrayerPage } from './prayer/PrayerPage'
import { ReadingPage } from './Reading'
import { StoriesPage } from './Stories'
import { TodoPage } from './todo/TodoPage'
import { TopicsPage } from './topics/TopicsPage'

export interface PageDef {
  label: string
  icon: Icon
  Component: ComponentType
}

export const PAGES: Record<PageId, PageDef> = {
  todo: { label: 'To-do', icon: IconTasks, Component: TodoPage },
  prayer: { label: 'Prayer', icon: IconPrayer, Component: PrayerPage },
  habits: { label: 'Habits', icon: IconHabits, Component: HabitsPage },
  stories: { label: 'Stories', icon: IconStories, Component: StoriesPage },
  reading: { label: 'Reading', icon: IconBook, Component: ReadingPage },
  gym: { label: 'Gym', icon: IconGym, Component: GymPage },
  people: { label: 'Church', icon: IconPeople, Component: PeoplePage },
  notes: { label: 'Notes', icon: IconNotes, Component: NotesPage },
  reviews: { label: 'Reviews', icon: IconReview, Component: ReviewsPage },
  home: { label: 'Dream Home', icon: IconHome, Component: HomePage },
  topics: { label: 'Ministry Topics', icon: IconTopics, Component: TopicsPage },
  bible: { label: 'Bible Overview', icon: IconScroll, Component: BiblePage },
}

/** How many pages fit on the bar before the rest move under More. */
export const BAR_SLOTS = 5
