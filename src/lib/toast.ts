import { create } from 'zustand'

interface ToastAction {
  label: string
  run: () => void
}

interface ToastState {
  id: number
  msg: string | null
  action: ToastAction | null
  hide: () => void
}

export const useToast = create<ToastState>((set) => ({
  id: 0,
  msg: null,
  action: null,
  hide: () => set({ msg: null, action: null }),
}))

/** Show a short message at the bottom, optionally with one action such as Undo. */
export const toast = (msg: string, action?: ToastAction) =>
  useToast.setState((s) => ({ id: s.id + 1, msg, action: action ?? null }))
