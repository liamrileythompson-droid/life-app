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
