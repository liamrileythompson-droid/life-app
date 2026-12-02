import { uid } from '../lib/util'
import type { Review, ReviewKind, ReviewPeriod, ReviewSection } from './types'

/** Section ids for built-in questions are fixed, so every review's answers line up. */
const sec = (group: string, id: string, title: string, parentId: string | null = null): ReviewSection => ({ id, title, group, parentId })

export const GROUPS = {
  roles: 'Role reflection',
  topics: 'Life topics',
  implementation: 'Implementation',
  areas: 'Family life',
  back: 'Looking back',
  ahead: 'Looking ahead',
} as const

/** Where commitments for next quarter are written (followed up in the next review). */
export const COMMITMENTS_ID = 'commitments'

function personalQuarter(): { groups: string[]; sections: ReviewSection[] } {
  const r = GROUPS.roles
  return {
    groups: [GROUPS.roles, GROUPS.topics, GROUPS.implementation],
    sections: [
      sec(r, uid(), 'Child of God'),
      sec(r, uid(), 'Husband'),
      sec(r, uid(), 'Son'),
      sec(r, uid(), 'Brother'),
      sec(r, uid(), 'Friend'),
      sec(r, uid(), 'Creature'),
      ...topicSections(),
      sec(GROUPS.implementation, COMMITMENTS_ID, 'Commitments for next quarter'),
    ],
  }
}

export function topicSections(): ReviewSection[] {
  const t = GROUPS.topics
  return [
    sec(t, 'leisure', 'Leisure activities'),
    sec(t, 'observations', 'Observations about self'),
    sec(t, 'thankful', 'What are you thankful for this quarter?'),
    sec(t, 'trials', 'What were the major trials of this quarter?'),
    sec(t, 'anxious', 'What are you nervous or anxious about for next quarter?'),
    sec(t, 'excited', 'What are you excited about for next quarter?'),
  ]
}

const FAMILY_AREAS = [
  'Communication / Conflict',
  'Date nights',
  'Family planning',
  'Generosity',
  'Finances',
  'Hospitality',
  'Household',
  'Ministry',
  'Projects',
  'Relationships',
  'Sex',
  'Sleep',
  'Spiritual',
]

export const familyAreaId = (name: string) => 'area-' + name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')

function familyQuarter() {
  return { groups: [GROUPS.areas], sections: FAMILY_AREAS.map((a) => sec(GROUPS.areas, familyAreaId(a), a)) }
}

function personalYear() {
  const b = GROUPS.back
  const a = GROUPS.ahead
  return {
    groups: [b, a],
    sections: [
      sec(b, 'y-highlights', 'Highlights of the year'),
      sec(b, 'y-taught', 'What has God taught me this year?'),
      sec(b, 'y-thankful', 'What am I most thankful for?'),
      sec(b, 'y-hard', 'The hardest moments, and how the Lord sustained me'),
      sec(b, 'y-grown', 'How have I grown in each role?'),
      sec(a, 'y-theme', 'A theme or verse for next year'),
      sec(a, 'y-hopes', 'Hopes for each role next year'),
      sec(a, 'y-ssc', 'Start, stop, continue'),
      sec(a, 'y-commit', 'Commitments for next year'),
    ],
  }
}

function familyYear() {
  const b = GROUPS.back
  const a = GROUPS.ahead
  return {
    groups: [b, a],
    sections: [
      sec(b, 'fy-highlights', 'Highlights as a family'),
      sec(b, 'fy-done', 'What God has done in our family this year'),
      sec(b, 'fy-hard', 'The hardest moments'),
      sec(a, 'fy-hopes', 'Hopes and prayers for next year'),
      sec(a, 'fy-plans', 'Big decisions and plans'),
      sec(a, 'fy-rhythms', 'Rhythms to keep or start'),
    ],
  }
}

export function templateFor(kind: ReviewKind, period: ReviewPeriod) {
  if (period === 'year') return kind === 'family' ? familyYear() : personalYear()
  return kind === 'family' ? familyQuarter() : personalQuarter()
}

/** Order reviews oldest to newest (an annual review comes after that year's Q4). */
export const reviewOrder = (r: Pick<Review, 'year' | 'quarter' | 'period'>) => r.year * 10 + (r.period === 'year' ? 5 : (r.quarter ?? 0))

export const reviewTitle = (r: Pick<Review, 'year' | 'quarter' | 'period'>) => (r.period === 'year' ? `${r.year} annual review` : `${r.year} Q${r.quarter}`)
