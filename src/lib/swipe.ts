import { useRef, type TouchEvent } from 'react'

/**
 * Horizontal swipe to move between tabs of content. Ignores vertical scrolls,
 * slow drags (press-and-hold reordering) and touches that start at the screen
 * edges, where Android's back gesture lives.
 */
export function useSwipe(onNext: () => void, onPrev: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null)
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0]
      const edge = 28
      if (e.touches.length > 1 || t.clientX < edge || t.clientX > window.innerWidth - edge) {
        start.current = null
        return
      }
      start.current = { x: t.clientX, y: t.clientY, t: Date.now() }
    },
    onTouchCancel: () => {
      start.current = null
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current
      start.current = null
      if (!s) return
      const t = e.changedTouches[0]
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      if (Date.now() - s.t > 600) return
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.8) return
      if (dx < 0) onNext()
      else onPrev()
    },
  }
}
