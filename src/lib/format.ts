import { create } from 'zustand'

/*
 * The formatting row (bullets, checkboxes, indents, send to To-do) is hidden
 * unless you open it with the Aa button, and stays how you left it.
 */
const KEY = 'life.formatBar'
const read = () => {
  try {
    return localStorage.getItem(KEY) === 'open'
  } catch {
    return false
  }
}

export const useFormatBar = create<{ open: boolean; toggle: () => void }>((set, get) => ({
  open: read(),
  toggle: () => {
    const open = !get().open
    try {
      localStorage.setItem(KEY, open ? 'open' : 'closed')
    } catch {
      /* private mode */
    }
    set({ open })
  },
}))
