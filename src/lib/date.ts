import { useEffect, useState } from 'react'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (never UTC, so late-night ticks land on the right day). */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (d: Date, n: number) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

export const sameDay = (a: Date, b: Date) => dateKey(a) === dateKey(b)

const LOCALE = 'en-AU'
export const fmtWeekdayShort = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'short' })
export const fmtLongDate = (d: Date) =>
  d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtMonthYear = (d: Date) => d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })

export const fmtShortDate = (d: Date) => d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })

/** Next date for a repeating task. Monthly keeps the day, clamped to short months. */
export function nextRepeat(key: string, repeat: 'daily' | 'weekly' | 'monthly') {
  const d = parseKey(key)
  if (repeat === 'daily') return dateKey(addDays(d, 1))
  if (repeat === 'weekly') return dateKey(addDays(d, 7))
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  const last = new Date(y, m + 1, 0).getDate()
  return dateKey(new Date(y, m, Math.min(d.getDate(), last)))
}

/** "Today", "Tomorrow", "Yesterday", a weekday within the week, otherwise "2 Dec". */
export function fmtDue(key: string, today: Date) {
  const diff = Math.round((parseKey(key).getTime() - startOfDay(today).getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  const d = parseKey(key)
  if (diff > 1 && diff < 7) return d.toLocaleDateString(LOCALE, { weekday: 'long' })
  return fmtDayShort(d, d.getFullYear() !== today.getFullYear())
}

/** "Fri 27 Nov" (no comma), with the year when asked. */
export function fmtDayShort(d: Date, withYear = false) {
  const wd = d.toLocaleDateString(LOCALE, { weekday: 'short' })
  const mon = d.toLocaleDateString(LOCALE, { month: 'short' })
  return `${wd} ${d.getDate()} ${mon}${withYear ? ` ${d.getFullYear()}` : ''}`
}

/** Today's date, refreshed when the app comes back to the foreground or midnight passes. */
export function useToday() {
  const [today, setToday] = useState(() => startOfDay(new Date()))
  useEffect(() => {
    const check = () => {
      const now = startOfDay(new Date())
      setToday((prev) => (sameDay(prev, now) ? prev : now))
    }
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
