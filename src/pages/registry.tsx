import type { ComponentType } from 'react'
import { Empty, PageHeader } from '../components/ui'
import { IconGym, IconHabits, IconPeople, IconStories, IconTasks, type Icon } from '../icons'
import type { PageId } from '../store'
import { HabitsPage } from './Habits'
import { PeoplePage } from './People'
import { TodoPage } from './todo/TodoPage'

function comingSoon(title: string, icon: Icon, text: string) {
  return function ComingSoon() {
    return (
      <div className="page">
        <PageHeader title={title} />
        <Empty icon={icon} title="Coming in the next build" text={text} />
      </div>
    )
  }
}

export interface PageDef {
  label: string
  icon: Icon
  Component: ComponentType
}

export const PAGES: Record<PageId, PageDef> = {
  todo: { label: 'To-do', icon: IconTasks, Component: TodoPage },
  habits: { label: 'Habits', icon: IconHabits, Component: HabitsPage },
  stories: {
    label: 'Stories',
    icon: IconStories,
    Component: comingSoon('Story Bank', IconStories, 'Your archive of stories, each with who, what, where and when.'),
  },
  gym: {
    label: 'Gym',
    icon: IconGym,
    Component: comingSoon('Gym', IconGym, 'Pick Legs, Push or Pull and log 4 sets per exercise, with last time shown.'),
  },
  people: { label: 'Church', icon: IconPeople, Component: PeoplePage },
}

/** How many pages fit on the bar before the rest move under More. */
export const BAR_SLOTS = 5
