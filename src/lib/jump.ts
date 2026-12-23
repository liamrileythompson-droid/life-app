import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import type { PageId } from '../store'

/*
 * Jump to an item from Search: the app switches to the page, then the page opens the item.
 * A page calls useJump with its own "open this id" function.
 */

interface JumpState {
  target: { page: PageId; id: string; n: number } | null
  jump: (page: PageId, id: string) => void
  clear: () => void
}

let n = 0
export const useJumpStore = create<JumpState>()((set) => ({
  target: null,
  jump: (page, id) => set({ target: { page, id, n: ++n } }),
  clear: () => set({ target: null }),
}))

/** Opens the item Search asked for on this page, once the page is showing. */
export function useJump(page: PageId, open: (id: string) => void) {
  const target = useJumpStore((s) => s.target)
  const openRef = useRef(open)
  openRef.current = open
  useEffect(() => {
    if (!target || target.page !== page) return
    useJumpStore.getState().clear()
    openRef.current(target.id)
  }, [target, page])
}
