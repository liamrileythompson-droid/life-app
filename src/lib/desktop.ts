import { useEffect, useState } from 'react'

/** Wide screens (laptop/desktop) get the sidebar layout and the To-do board. */
const QUERY = '(min-width: 700px)'

export function useIsDesktop() {
  const [wide, setWide] = useState(() => window.matchMedia(QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** True while the window is at least `px` wide (e.g. room for the To-do board). */
export function useMinWidth(px: number) {
  const q = `(min-width: ${px}px)`
  const [wide, setWide] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return wide
}
