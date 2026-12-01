import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'

/*
 * Microsoft To Do connection state. Kept on this device only, separate from
 * your Life data (it isn't in backups, and another phone never sees it).
 */

/** Life list ids that sync with Microsoft To Do. */
export const SYNCED_LISTS = ['personal', 'ministry', 'work', 'longterm']

export interface Link {
  remoteId: string
  remoteListId: string
  /** Life task's updatedAt at the last sync. */
  localUpdated: number
  /** Microsoft's lastModifiedDateTime at the last sync. */
  remoteModified: string
  /** Subtasks (title + done) at the last sync, to spot changes. */
  subHash: string
  /** Life subtask id -> Microsoft checklist item id. */
  checklist: Record<string, string>
}

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'signin' | 'error'

interface SyncState {
  connected: boolean
  account: string | null
  /** Life list id -> Microsoft To Do list id. */
  lists: Record<string, string>
  /** Life task id -> link. */
  links: Record<string, Link>
  lastSync: number | null
  /** This device has merged with the OneDrive file at least once. */
  docSynced: boolean
  lastDocSync: number | null
  status: SyncStatus
  error: string | null
}

const storage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: (name) => del(name),
}

export const emptySync = (): SyncState => ({
  connected: false,
  account: null,
  lists: {},
  links: {},
  lastSync: null,
  docSynced: false,
  lastDocSync: null,
  status: 'off',
  error: null,
})

export const useSync = create<SyncState>()(
  persist(() => emptySync(), {
    name: 'life-sync',
    storage: createJSONStorage(() => storage),
    partialize: (s) => ({ ...s, status: s.connected ? 'idle' : 'off', error: null }),
  }),
)

/** True when the page was opened by Microsoft sign-in coming back with a result. */
export const hasAuthResponse = () => /[#&](code|error)=/.test(location.hash) && /[#&]state=/.test(location.hash)
