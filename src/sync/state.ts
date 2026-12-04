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

/** The family review file, shared between two Microsoft accounts. */
export interface FamilyLink {
  driveId: string
  itemId: string
  /** owner: the file is in this account's OneDrive. member: it was shared with this account. */
  role: 'owner' | 'member'
  /** The other person (email or name), when known. */
  with: string | null
}

export type FamilyStatus = 'off' | 'idle' | 'syncing' | 'consent' | 'error'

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
  family: FamilyLink | null
  familyStatus: FamilyStatus
  familyError: string | null
  lastFamilySync: number | null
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
  family: null,
  familyStatus: 'off',
  familyError: null,
  lastFamilySync: null,
})

export const useSync = create<SyncState>()(
  persist(() => emptySync(), {
    name: 'life-sync',
    storage: createJSONStorage(() => storage),
    partialize: (s) => ({
      ...s,
      status: s.connected ? 'idle' : 'off',
      error: null,
      familyStatus: s.family ? (s.familyStatus === 'consent' ? 'consent' : 'idle') : 'off',
      familyError: null,
    }),
    merge: (saved, current) => ({ ...current, ...(saved as Partial<SyncState>) }),
  }),
)

/** True when the page was opened by Microsoft sign-in coming back with a result. */
export const hasAuthResponse = () => /[#&](code|error)=/.test(location.hash) && /[#&]state=/.test(location.hash)

/** What the last automatic Microsoft renewal did (shown in Settings, so a failure has a reason). */
export interface AutoSignInLog {
  at: number
  result: 'trying' | 'renewed' | 'refused' | 'error'
  detail?: string
}
export const AUTO_LOG = 'life.autoSignInLog'
export function readAutoLog(): AutoSignInLog | null {
  try {
    return JSON.parse(localStorage.getItem(AUTO_LOG) ?? 'null') as AutoSignInLog | null
  } catch {
    return null
  }
}
export function writeAutoLog(log: AutoSignInLog) {
  try {
    localStorage.setItem(AUTO_LOG, JSON.stringify(log))
  } catch {
    /* private mode */
  }
}
