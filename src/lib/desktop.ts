import { useEffect, useState } from 'react'

/** Wide screens (laptop/desktop) get the sidebar layout and the To-do board. */
const QUERY = '(min-width: 900px)'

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
