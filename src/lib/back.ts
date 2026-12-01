import { useEffect, useRef } from 'react'

/*
 * Android back gesture support. Every open overlay (sheet or screen) pushes one
 * history entry; the back gesture pops it and closes the top-most overlay.
 * Closing overlays from the UI removes their entries again (batched into one
 * history.go so closing two at once doesn't close a third).
 */
const closers: Array<() => void> = []
let ignorePops = 0
let pendingBack = 0

window.addEventListener('popstate', () => {
  if (ignorePops > 0) {
    ignorePops--
    return
  }
  closers.pop()?.()
})

// Desktop: Escape closes the top-most sheet or panel, like the back gesture.
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && closers.length && !e.defaultPrevented) history.back()
})

function removeEntries() {
  pendingBack++
  if (pendingBack > 1) return
  queueMicrotask(() => {
    const n = pendingBack
    pendingBack = 0
    ignorePops++
    history.go(-n)
  })
}

export function useBackHandler(active: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  })

  useEffect(() => {
    if (!active) return
    let closedByBack = false
    const closer = () => {
      closedByBack = true
      onBackRef.current()
    }
    closers.push(closer)
    history.pushState({ overlay: closers.length }, '')
    return () => {
      const i = closers.indexOf(closer)
      if (i >= 0) closers.splice(i, 1)
      if (!closedByBack) removeEntries()
    }
  }, [active])
}
