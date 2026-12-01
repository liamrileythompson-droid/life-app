import type { ReactNode } from 'react'

/*
 * Life icon set. One grid (24), one stroke (1.75), rounded joins.
 * Drawn for this app; no third-party icon font.
 */
export interface IconProps {
  size?: number
  className?: string
}

function Svg({ size = 24, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export type Icon = (p: IconProps) => ReactNode

/* ---------- Tabs ---------- */

/** Two stacked cards, the front one ticked. */
export const IconTasks: Icon = (p) => (
  <Svg {...p}>
    <path d="M8 3.5h8.5a4 4 0 0 1 4 4V16" />
    <rect x="3.5" y="7" width="13.5" height="13.5" rx="3.6" />
    <path d="m7.2 13.9 2.3 2.3 4.2-4.4" />
  </Svg>
)

/** An open ring closed by a tick that breaks out of it. */
export const IconHabits: Icon = (p) => (
  <Svg {...p}>
    <path d="M19.6 10.2A8 8 0 1 1 15.4 4.7" />
    <path d="m8.4 11.6 3.1 3.1 8.7-9.3" />
  </Svg>
)

/** A speech card with two lines of story. */
export const IconStories: Icon = (p) => (
  <Svg {...p}>
    <path d="M6.5 4h11A3.5 3.5 0 0 1 21 7.5v6a3.5 3.5 0 0 1-3.5 3.5H12l-4.6 3.4V17h-.9A3.5 3.5 0 0 1 3 13.5v-6A3.5 3.5 0 0 1 6.5 4Z" />
    <path d="M7.5 9h9" />
    <path d="M7.5 12.4h5.5" />
  </Svg>
)

/** Dumbbell with stepped plates. */
export const IconGym: Icon = (p) => (
  <Svg {...p}>
    <path d="M9 12h6" />
    <rect x="5.5" y="6.5" width="3.5" height="11" rx="1.4" />
    <rect x="15" y="6.5" width="3.5" height="11" rx="1.4" />
    <path d="M3 9.5v5" />
    <path d="M21 9.5v5" />
  </Svg>
)

/** Two people, one in front. */
export const IconPeople: Icon = (p) => (
  <Svg {...p}>
    <circle cx="9.5" cy="8.5" r="3.4" />
    <path d="M3.5 19.5c.7-3.3 3.1-5.2 6-5.2s5.3 1.9 6 5.2" />
    <path d="M15.6 5.4a3.4 3.4 0 0 1 0 6.3" />
    <path d="M17.6 14.6c1.6.6 2.6 2.2 3 4.9" />
  </Svg>
)

/** Two sliders, not a gear. */
export const IconSettings: Icon = (p) => (
  <Svg {...p}>
    <path d="M4 7.5h8.5" />
    <path d="M18.5 7.5H20" />
    <circle cx="15.5" cy="7.5" r="2.5" />
    <path d="M4 16.5h1.5" />
    <path d="M11.5 16.5H20" />
    <circle cx="8.5" cy="16.5" r="2.5" />
  </Svg>
)

export const IconMore: Icon = (p) => (
  <Svg {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" />
  </Svg>
)

/* ---------- Interface ---------- */

export const IconPlus: Icon = (p) => (
  <Svg {...p}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Svg>
)

export const IconMinus: Icon = (p) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
)

export const IconCheck: Icon = (p) => (
  <Svg {...p}>
    <path d="m5.5 12.5 4.2 4.2 8.8-9.4" />
  </Svg>
)

export const IconBack: Icon = (p) => (
  <Svg {...p}>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </Svg>
)

export const IconChevron: Icon = (p) => (
  <Svg {...p}>
    <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
  </Svg>
)

export const IconClose: Icon = (p) => (
  <Svg {...p}>
    <path d="m6.5 6.5 11 11" />
    <path d="m17.5 6.5-11 11" />
  </Svg>
)

export const IconGrip: Icon = (p) => (
  <Svg {...p}>
    <path d="M5 9h14" />
    <path d="M5 15h14" />
  </Svg>
)

export const IconTrash: Icon = (p) => (
  <Svg {...p}>
    <path d="M4.5 7h15" />
    <path d="M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7" />
    <path d="M6.5 7l.8 11.3A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.7L17.5 7" />
  </Svg>
)

export const IconEdit: Icon = (p) => (
  <Svg {...p}>
    <path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10v4Z" />
    <path d="m13 7 4 4" />
  </Svg>
)

export const IconCloud: Icon = (p) => (
  <Svg {...p}>
    <path d="M7 18.5h10a4 4 0 0 0 .6-8 6 6 0 0 0-11.5 1.6A3.3 3.3 0 0 0 7 18.5Z" />
  </Svg>
)

export const IconExport: Icon = (p) => (
  <Svg {...p}>
    <path d="M12 14.5V4" />
    <path d="m8 7.8 4-3.8 4 3.8" />
    <path d="M5 13v4.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V13" />
  </Svg>
)

export const IconImport: Icon = (p) => (
  <Svg {...p}>
    <path d="M12 4v10.5" />
    <path d="m8 10.7 4 3.8 4-3.8" />
    <path d="M5 13v4.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V13" />
  </Svg>
)

export const IconCalendar: Icon = (p) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
    <path d="M3.5 10h17" />
    <path d="M8 3v4" />
    <path d="M16 3v4" />
  </Svg>
)

export const IconRepeat: Icon = (p) => (
  <Svg {...p}>
    <path d="M4.5 11.5V10a4 4 0 0 1 4-4h11" />
    <path d="m16.5 3 3 3-3 3" />
    <path d="M19.5 12.5V14a4 4 0 0 1-4 4h-11" />
    <path d="m7.5 21-3-3 3-3" />
  </Svg>
)

/** A parent line with two indented children. */
export const IconSubtasks: Icon = (p) => (
  <Svg {...p}>
    <path d="M4 5.5h10" />
    <path d="M7 5.5v11a2 2 0 0 0 2 2h1" />
    <path d="M7 11.5h3" />
    <circle cx="15" cy="11.5" r="2.5" />
    <circle cx="15" cy="18.5" r="2.5" />
  </Svg>
)

export const IconSearch: Icon = (p) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Svg>
)

/** A candle: the prayer list. */
export const IconPrayer: Icon = (p) => (
  <Svg {...p}>
    <path d="M12 3.2c1.7 1.9 2.4 3.2 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.2.7-2.5 2.4-4.4Z" />
    <rect x="8.5" y="12" width="7" height="8.8" rx="1.6" />
    <path d="M12 10v2" />
  </Svg>
)

export const IconNote: Icon = (p) => (
  <Svg {...p}>
    <path d="M5 6.5h14" />
    <path d="M5 11.5h14" />
    <path d="M5 16.5h8" />
  </Svg>
)

/** An open book. */
export const IconBook: Icon = (p) => (
  <Svg {...p}>
    <path d="M12 6.5c-1.8-1.3-4.3-2-7.5-2v13c3.2 0 5.7.7 7.5 2 1.8-1.3 4.3-2 7.5-2v-13c-3.2 0-5.7.7-7.5 2Z" />
    <path d="M12 6.5v13" />
  </Svg>
)

export const IconStar: Icon = (p) => (
  <Svg {...p}>
    <path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8L12 3.8Z" />
  </Svg>
)

/** A rising line with a dot: statistics. */
export const IconStats: Icon = (p) => (
  <Svg {...p}>
    <path d="M4 19.5h16" />
    <path d="m5 15 4.5-4.5 3.5 3 6-6.5" />
    <circle cx="19" cy="7" r="1.2" />
  </Svg>
)

/** Sidebar toggle. */
export const IconSidebar: Icon = (p) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M9.5 4.5v15" />
  </Svg>
)
