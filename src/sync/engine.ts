import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from '@azure/msal-browser'
import { dateKey } from '../lib/date'
import { uid } from '../lib/util'
import { FAMILY_COLLECTIONS, SYNCED_COLLECTIONS, applySynced, useStore, type Data, type Subtask, type Task } from '../store'
import { AUTO_LOG, SYNCED_LISTS, emptySync, hasAuthResponse, readAutoLog, useSync, writeAutoLog, type Link } from './state'

/*
 * Two-way sync between Life's Personal, Ministry and Work lists and matching
 * lists in Microsoft To Do (so its home-screen widget can add and tick tasks).
 *
 * Synced: title, done, due date, notes, subtasks (as To Do "steps").
 * Not synced: repeat rules (Life handles repeats; each new occurrence syncs as a task) and order.
 * Conflicts: whichever side changed most recently wins.
 */

const CLIENT_ID = 'a6be2721-6cd7-4c90-bac2-5b64a96e7cb2'
// Tasks for Microsoft To Do; the app's own OneDrive folder for everything else (it can't see your other files).
const SCOPES = ['Tasks.ReadWrite', 'Files.ReadWrite.AppFolder']
const GRAPH = 'https://graph.microsoft.com/v1.0'

/* ===================== Sign-in ===================== */

class NeedsSignIn extends Error {}
/** The family file needs one extra permission (files shared between your accounts). */
class NeedsConsent extends Error {}

/** Local test runs can supply a token instead of signing in (never on the real site). */
const testToken = () => (location.hostname === 'localhost' ? localStorage.getItem('life.testToken') : null)

/*
 * Keeping the sign-in across restarts. Microsoft's sign-in library locks its saved
 * sign-in with a key kept in a browser-session cookie, so closing the browser (or
 * the phone closing the app in the background) throws the key away, and with it
 * the sign-in: the Sign in prompt every time you came back. Life keeps that key:
 * the cookie is made long-lived, and a copy stays on this device to put it back if
 * the cookie is cleared anyway. It never leaves the device.
 */
const KEY_COOKIE = 'msal.cache.encryption'
const KEY_COPY = 'life.msalKey'

function readKeyCookie(): string | null {
  for (const part of document.cookie.split(';')) {
    const c = part.trim()
    if (c.startsWith(`${KEY_COOKIE}=`)) return c.slice(KEY_COOKIE.length + 1) || null
  }
  return null
}

function writeKeyCookie(raw: string) {
  const expires = new Date(Date.now() + 400 * 86_400_000).toUTCString()
  document.cookie = `${KEY_COOKIE}=${raw};path=/;SameSite=None;expires=${expires};Secure`
}

function restoreKey() {
  try {
    if (readKeyCookie()) return
    const copy = localStorage.getItem(KEY_COPY)
    if (copy) writeKeyCookie(copy)
  } catch {
    /* cookies or storage blocked: Microsoft's own behaviour applies */
  }
}

function keepKey() {
  try {
    const raw = readKeyCookie()
    if (!raw) return
    localStorage.setItem(KEY_COPY, raw)
    writeKeyCookie(raw)
  } catch {
    /* as above */
  }
}

let pca: Promise<PublicClientApplication> | null = null
function msal() {
  pca ??= (async () => {
    restoreKey()
    const app = new PublicClientApplication({
      auth: {
        clientId: CLIENT_ID,
        authority: 'https://login.microsoftonline.com/consumers',
        redirectUri: new URL(import.meta.env.BASE_URL, location.origin).href,
      },
      cache: { cacheLocation: 'localStorage' },
    })
    await app.initialize()
    keepKey()
    return app
  })()
  return pca
}

function currentAccount(app: PublicClientApplication): AccountInfo | null {
  return app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null
}

/*
 * Staying signed in. Microsoft only lets a web app keep its sign-in for 24 hours
 * at a time. After that, instead of asking for a tap, Life hops to Microsoft and
 * straight back (prompt=none): if Microsoft still remembers you, which it does
 * when "Stay signed in" was ticked, no screen or click is needed. Only if that
 * fails (signed out of Microsoft, password changed) does the Sign in button show.
 */
const AUTO_KEY = 'life.autoSignInAt'
const AUTO_GAP = 15 * 60 * 1000

/** Typing somewhere (a focused button after a tap doesn't count). */
function typing() {
  const el = document.activeElement as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

/** True when sending the app off to Microsoft for a moment won't interrupt anything. */
const idle = () =>
  document.visibilityState === 'visible' &&
  navigator.onLine !== false &&
  !typing() &&
  !document.querySelector('.sheet-layer, .screen')

/** After Microsoft has said no, don't keep flashing to it: try again in a few hours. */
const REFUSED_GAP = 6 * 60 * 60 * 1000

function triedRecently() {
  try {
    const last = Number(localStorage.getItem(AUTO_KEY) || 0)
    const gap = readAutoLog()?.result === 'refused' ? REFUSED_GAP : AUTO_GAP
    return Date.now() - last < gap
  } catch {
    return true
  }
}

async function autoSignIn() {
  if (testToken() || triedRecently() || !idle()) return
  const app = await msal()
  const account = currentAccount(app)
  // The saved sign-in can be gone entirely (older versions lost it on every restart):
  // the account name this device remembers is enough for Microsoft to recognise you.
  const hint = account?.username ?? useSync.getState().account
  if (!hint) return
  try {
    localStorage.setItem(AUTO_KEY, String(Date.now()))
  } catch {
    return // can't remember the attempt, so don't risk a loop
  }
  // Let the last change finish saving before leaving the page for a moment.
  await new Promise((r) => setTimeout(r, 400))
  if (!idle()) return
  writeAutoLog({ at: Date.now(), result: 'trying' })
  try {
    // A sign-in step left half-finished (e.g. the app was closed mid-way) would block this one.
    await app.handleRedirectPromise().catch(() => null)
    await app.acquireTokenRedirect({ scopes: SCOPES, ...(account ? { account } : {}), loginHint: hint, prompt: 'none' })
  } catch (e) {
    writeAutoLog({ at: Date.now(), result: 'error', detail: e instanceof Error ? `${(e as { errorCode?: string }).errorCode ?? ''} ${e.message}`.trim() : String(e) })
  }
}

const isInteractionError = (e: unknown) =>
  e instanceof InteractionRequiredAuthError ||
  /interaction_required|login_required|consent_required|no_account/i.test(e instanceof Error ? `${(e as { errorCode?: string }).errorCode ?? ''} ${e.message}` : String(e))

export async function signIn() {
  if (testToken()) {
    useSync.setState({ connected: true, account: 'test@example.com', status: 'idle', error: null })
    listen()
    await runSync()
    return
  }
  const app = await msal()
  const account = currentAccount(app)
  try {
    localStorage.removeItem(AUTO_KEY)
    localStorage.removeItem(AUTO_LOG)
  } catch {
    /* private mode */
  }
  // Already known: go straight to that account instead of the account picker.
  await app.loginRedirect(account ? { scopes: SCOPES, loginHint: account.username } : { scopes: SCOPES, prompt: 'select_account' })
}

/*
 * The saved sign-in is missing but this device knows who you are: ask Microsoft
 * quietly in the background (no page change). Works wherever the browser lets
 * Microsoft see its own "Stay signed in" cookie from inside the app; elsewhere it
 * fails fast and the quick hop to Microsoft (autoSignIn) takes over.
 */
let quiet: Promise<AccountInfo | null> | null = null
let quietAt = 0
function quietRestore(app: PublicClientApplication): Promise<AccountInfo | null> {
  const hint = useSync.getState().account
  if (!hint || hint === 'test@example.com') return Promise.resolve(null)
  if (quiet) return quiet
  if (Date.now() - quietAt < AUTO_GAP) return Promise.resolve(null)
  quietAt = Date.now()
  quiet = app
    .ssoSilent({ scopes: SCOPES, loginHint: hint })
    .then((r) => {
      app.setActiveAccount(r.account)
      keepKey()
      writeAutoLog({ at: Date.now(), result: 'renewed', detail: 'background' })
      return r.account
    })
    .catch(() => null)
    .finally(() => {
      quiet = null
    })
  return quiet
}

async function getToken(scopes: string[] = SCOPES): Promise<string> {
  const t = testToken()
  if (t) return t
  const app = await msal()
  const account = currentAccount(app) ?? (await quietRestore(app))
  if (!account) throw new NeedsSignIn()
  try {
    const r = await app.acquireTokenSilent({ scopes, account })
    return r.accessToken
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      // Extra permission never granted, versus the everyday sign-in running out.
      if (scopes !== SCOPES && /consent|AADSTS65001/i.test(`${e.errorCode} ${e.message}`)) throw new NeedsConsent()
      throw scopes === SCOPES ? new NeedsSignIn() : new NeedsConsent()
    }
    throw e
  }
}

export async function disconnect() {
  useSync.setState(emptySync())
  if (!testToken()) {
    const app = await msal()
    await app.clearCache().catch(() => {})
  }
}

/* ===================== Microsoft Graph ===================== */

class GraphError extends Error {
  status: number
  constructor(status: number, body: string) {
    super(`Microsoft To Do error ${status}${body ? `: ${body.slice(0, 160)}` : ''}`)
    this.status = status
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function graph<T>(method: string, path: string, body?: unknown, extraHeaders?: Record<string, string>, scopes: string[] = SCOPES): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const token = await getToken(scopes)
    const res = await fetch(path.startsWith('http') ? path : GRAPH + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...extraHeaders },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      const wait = Number(res.headers.get('Retry-After')) || 2 ** attempt
      await sleep(Math.min(wait, 10) * 1000)
      continue
    }
    if (res.status === 401) throw new NeedsSignIn()
    if (res.status === 204) return undefined as T
    if (!res.ok) throw new GraphError(res.status, await res.text().catch(() => ''))
    return (await res.json()) as T
  }
}

/** Delete, treating "already gone" as done. */
async function graphDelete(path: string) {
  try {
    await graph('DELETE', path)
  } catch (e) {
    if (!(e instanceof GraphError) || e.status !== 404) throw e
  }
}

async function graphAll<T>(path: string, scopes: string[] = SCOPES): Promise<T[]> {
  const out: T[] = []
  let next: string | undefined = path
  while (next) {
    const page: { value: T[]; '@odata.nextLink'?: string } = await graph('GET', next, undefined, undefined, scopes)
    out.push(...page.value)
    next = page['@odata.nextLink']
  }
  return out
}

interface RList {
  id: string
  displayName: string
}

interface RItem {
  id: string
  displayName: string
  isChecked: boolean
}

interface RTask {
  id: string
  title: string
  status: string
  body?: { content: string; contentType: string }
  dueDateTime?: { dateTime: string; timeZone: string } | null
  lastModifiedDateTime: string
  createdDateTime?: string
  checklistItems?: RItem[]
}

/* ===================== Field mapping ===================== */

/** A Life due date (local calendar day) as Microsoft stores it: that day's local midnight, in UTC. */
function dueToRemote(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return { dateTime: new Date(y, m - 1, d).toISOString().replace('Z', ''), timeZone: 'UTC' }
}

function dueFromRemote(dt: RTask['dueDateTime']): string | null {
  if (!dt?.dateTime) return null
  if (/^utc$/i.test(dt.timeZone)) {
    const iso = dt.dateTime.replace(/(\.\d{3})\d*$/, '$1')
    const d = new Date(/z$/i.test(iso) ? iso : `${iso}Z`)
    if (!Number.isNaN(d.getTime())) return dateKey(d)
  }
  return dt.dateTime.slice(0, 10)
}

function notesFromRemote(body: RTask['body']): string {
  if (!body?.content) return ''
  if (body.contentType?.toLowerCase() !== 'html') return body.content.trim()
  const text = body.content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
  const el = document.createElement('textarea')
  el.innerHTML = text
  return el.value.replace(/\n{3,}/g, '\n\n').trim()
}

function payload(t: Task, forCreate = false) {
  const p: Record<string, unknown> = {
    title: t.title.trim() || 'Untitled task',
    status: t.done ? 'completed' : 'notStarted',
    body: { content: t.notes, contentType: 'text' },
  }
  if (t.due) p.dueDateTime = dueToRemote(t.due)
  else if (!forCreate) p.dueDateTime = null
  return p
}

const hashSubs = (subs: Array<{ title: string; done: boolean }>) =>
  JSON.stringify(subs.map((s) => [s.title.trim(), !!s.done]).sort())
const hashItems = (items: RItem[]) => hashSubs(items.map((i) => ({ title: i.displayName, done: i.isChecked })))

/* ===================== Sync ===================== */

const tasksPath = (listId: string) => `/me/todo/lists/${listId}/tasks`
const taskPath = (listId: string, taskId: string) => `${tasksPath(listId)}/${taskId}`
const itemsPath = (listId: string, taskId: string) => `${taskPath(listId, taskId)}/checklistItems`

let expandSupported = true

function setLink(localId: string, link: Link) {
  useSync.setState((s) => ({ links: { ...s.links, [localId]: link } }))
}
function dropLink(localId: string) {
  useSync.setState((s) => {
    const links = { ...s.links }
    delete links[localId]
    return { links }
  })
}
const findTask = (id: string) => useStore.getState().tasks.find((t) => t.id === id)

async function fetchRemoteTasks(listId: string): Promise<RTask[]> {
  if (expandSupported) {
    try {
      return await graphAll<RTask>(`${tasksPath(listId)}?$top=100&$expand=checklistItems`)
    } catch (e) {
      if (!(e instanceof GraphError) || e.status !== 400) throw e
      expandSupported = false
    }
  }
  return graphAll<RTask>(`${tasksPath(listId)}?$top=100`)
}

async function remoteItems(listId: string, r: RTask): Promise<RItem[]> {
  return r.checklistItems ?? graphAll<RItem>(itemsPath(listId, r.id))
}

/** Make Microsoft's steps match a Life task's subtasks. */
async function pushSubtasks(listId: string, remoteId: string, t: Task, link: Link): Promise<Record<string, string>> {
  const items = await graphAll<RItem>(itemsPath(listId, remoteId))
  const byId = new Map(items.map((i) => [i.id, i]))
  const known = new Set(Object.values(link.checklist))
  const map: Record<string, string> = {}
  for (const sub of t.subtasks) {
    let item = link.checklist[sub.id] ? byId.get(link.checklist[sub.id]) : undefined
    // First link: pair with an unmatched step of the same name rather than duplicate it.
    item ??= items.find((i) => byId.has(i.id) && !known.has(i.id) && i.displayName.trim() === sub.title.trim())
    if (item) {
      byId.delete(item.id)
      if (item.displayName !== sub.title || item.isChecked !== sub.done) {
        await graph('PATCH', `${itemsPath(listId, remoteId)}/${item.id}`, { displayName: sub.title, isChecked: sub.done })
      }
      map[sub.id] = item.id
    } else {
      const made = await graph<RItem>('POST', itemsPath(listId, remoteId), { displayName: sub.title, isChecked: sub.done })
      map[sub.id] = made.id
    }
  }
  // Steps that were synced before but are gone from Life were deleted here: delete them there too.
  for (const leftover of byId.values()) {
    if (known.has(leftover.id)) await graphDelete(`${itemsPath(listId, remoteId)}/${leftover.id}`)
  }
  return map
}

/** Send a Life task's current state to Microsoft. */
async function pushTask(listId: string, remoteId: string, t: Task, link: Link) {
  await graph('PATCH', taskPath(listId, remoteId), payload(t))
  const checklist = hashSubs(t.subtasks) !== link.subHash ? await pushSubtasks(listId, remoteId, t, link) : link.checklist
  const fresh = await graph<RTask>('GET', taskPath(listId, remoteId))
  setLink(t.id, {
    remoteId,
    remoteListId: listId,
    localUpdated: findTask(t.id)?.updatedAt ?? t.updatedAt,
    remoteModified: fresh.lastModifiedDateTime,
    subHash: hashSubs(t.subtasks),
    checklist,
  })
}

/** Bring a Microsoft task's changes into Life. */
async function pullTask(listId: string, r: RTask, t: Task, link: Link, remote: RTask[]) {
  const store = useStore.getState()
  const title = r.title
  const notes = notesFromRemote(r.body)
  const due = dueFromRemote(r.dueDateTime)
  const patch: Partial<Pick<Task, 'title' | 'notes' | 'due'>> = {}
  if (title !== t.title) patch.title = title
  if (notes !== t.notes) patch.notes = notes
  if (due !== t.due) patch.due = due
  if (Object.keys(patch).length) store.updateTask(t.id, patch)

  // Steps
  const items = await remoteItems(listId, r)
  const checklist: Record<string, string> = {}
  const byRemote = new Map(Object.entries(link.checklist).map(([local, remote]) => [remote, local]))
  const subs: Subtask[] = items.map((i) => {
    const id = byRemote.get(i.id) ?? uid()
    checklist[id] = i.id
    return { id, title: i.displayName, done: i.isChecked }
  })
  if (hashSubs(subs) !== hashSubs(t.subtasks)) {
    useStore.setState((s) => ({ tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, subtasks: subs, updatedAt: Date.now() } : x)) }))
  }

  // Done / not done (completing runs Life's repeat logic, which may add the next occurrence)
  const remoteDone = r.status === 'completed'
  const now = findTask(t.id)
  if (now && remoteDone && !now.done) {
    // A repeating task ticked off elsewhere: if another device already added the
    // next one to Microsoft, just mark this done (it'll arrive as a new task).
    const nextExists =
      now.repeat &&
      remote.some((x) => x.id !== r.id && x.status !== 'completed' && x.title.trim().toLowerCase() === now.title.trim().toLowerCase())
    if (nextExists) {
      useStore.setState((s) => ({
        tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, done: true, doneAt: Date.now(), updatedAt: Date.now() } : x)),
      }))
    } else useStore.getState().completeTask(t.id)
  }
  if (now && !remoteDone && now.done) useStore.getState().reopenTask(t.id)

  setLink(t.id, {
    remoteId: r.id,
    remoteListId: listId,
    localUpdated: findTask(t.id)?.updatedAt ?? Date.now(),
    remoteModified: r.lastModifiedDateTime,
    subHash: hashSubs(subs),
    checklist,
  })
}

/** Create a Microsoft task for a Life task. */
async function createRemote(listId: string, t: Task) {
  const made = await graph<RTask>('POST', tasksPath(listId), payload(t, true))
  const base: Link = { remoteId: made.id, remoteListId: listId, localUpdated: 0, remoteModified: made.lastModifiedDateTime, subHash: '[]', checklist: {} }
  setLink(t.id, base) // saved straight away so a crash can't create it twice
  await pushTask(listId, made.id, t, base)
}

/** Create a Life task for a Microsoft task. */
async function createLocal(lifeListId: string, listId: string, r: RTask) {
  const items = await remoteItems(listId, r)
  const checklist: Record<string, string> = {}
  const subtasks: Subtask[] = items.map((i) => {
    const id = uid()
    checklist[id] = i.id
    return { id, title: i.displayName, done: i.isChecked }
  })
  const id = uid()
  const now = Date.now()
  const done = r.status === 'completed'
  useStore.setState((s) => {
    const top = Math.min(0, ...s.tasks.filter((x) => x.list === lifeListId && !x.done).map((x) => x.order))
    const task: Task = {
      id,
      list: lifeListId,
      title: r.title,
      notes: notesFromRemote(r.body),
      due: dueFromRemote(r.dueDateTime),
      repeat: null,
      subtasks,
      done,
      doneAt: done ? now : null,
      order: top - 1,
      createdAt: Date.parse(r.createdDateTime ?? '') || now,
      updatedAt: now,
    }
    return { tasks: [task, ...s.tasks] }
  })
  setLink(id, { remoteId: r.id, remoteListId: listId, localUpdated: now, remoteModified: r.lastModifiedDateTime, subHash: hashSubs(subtasks), checklist })
}

async function syncList(lifeListId: string, listId: string) {
  const remote = await fetchRemoteTasks(listId)
  const remoteById = new Map(remote.map((r) => [r.id, r]))
  const seen = new Set<string>()

  // 1. Pairs we already know about
  for (const [localId, link] of Object.entries(useSync.getState().links)) {
    if (link.remoteListId !== listId) continue
    const t = findTask(localId)
    const r = remoteById.get(link.remoteId)
    if (r) seen.add(r.id)

    if (!t || t.list !== lifeListId) {
      // Deleted in Life, or moved to another list: remove it here (its new list will re-add it if synced).
      if (r) await graphDelete(taskPath(listId, r.id))
      dropLink(localId)
      continue
    }
    if (!r) {
      // Deleted in Microsoft To Do
      useStore.getState().deleteTask(localId)
      dropLink(localId)
      continue
    }

    const localChanged = t.updatedAt > link.localUpdated || hashSubs(t.subtasks) !== link.subHash
    const remoteTime = Date.parse(r.lastModifiedDateTime)
    const remoteChanged =
      remoteTime > Date.parse(link.remoteModified) || (r.checklistItems !== undefined && hashItems(r.checklistItems) !== link.subHash)

    if (remoteChanged && (!localChanged || remoteTime >= t.updatedAt)) await pullTask(listId, r, t, link, remote)
    else if (localChanged) await pushTask(listId, r.id, t, link)
  }

  // 2. New in Microsoft To Do
  const linkedRemote = new Set(Object.values(useSync.getState().links).map((l) => l.remoteId))
  for (const r of remote) {
    if (seen.has(r.id) || linkedRemote.has(r.id)) continue
    const twin = useStore
      .getState()
      .tasks.find(
        (t) =>
          t.list === lifeListId &&
          !useSync.getState().links[t.id] &&
          t.title.trim().toLowerCase() === r.title.trim().toLowerCase() &&
          t.done === (r.status === 'completed'),
      )
    if (twin) {
      // Same task already in Life (first connect): pair them up instead of duplicating.
      const link: Link = { remoteId: r.id, remoteListId: listId, localUpdated: 0, remoteModified: r.lastModifiedDateTime, subHash: '', checklist: {} }
      setLink(twin.id, link)
      await pushTask(listId, r.id, twin, link)
    } else {
      await createLocal(lifeListId, listId, r)
    }
  }

  // 3. New in Life (including the next occurrence of a repeating task), or moved here from another synced list
  for (const t of useStore.getState().tasks) {
    if (t.list !== lifeListId) continue
    const link = useSync.getState().links[t.id]
    if (link && link.remoteListId === listId) continue
    if (link) {
      await graphDelete(taskPath(link.remoteListId, link.remoteId))
      dropLink(t.id)
    }
    await createRemote(listId, t)
  }
}

async function syncAll() {
  const lists = useStore.getState().lists
  const remoteLists = await graphAll<RList>('/me/todo/lists')
  for (const lifeId of SYNCED_LISTS) {
    const lifeList = lists.find((l) => l.id === lifeId)
    if (!lifeList) continue
    let listId: string | undefined = useSync.getState().lists[lifeId]
    const existing = listId ? remoteLists.find((l) => l.id === listId) : undefined
    if (listId && !existing) {
      // The list was deleted in Microsoft To Do: forget old pairings and set it up again.
      const gone = listId
      useSync.setState((s) => ({
        links: Object.fromEntries(Object.entries(s.links).filter(([, l]) => l.remoteListId !== gone)),
      }))
      listId = undefined
    }
    if (!listId) {
      const named = remoteLists.find((l) => l.displayName.trim().toLowerCase() === lifeList.name.trim().toLowerCase())
      listId = named?.id ?? (await graph<RList>('POST', '/me/todo/lists', { displayName: lifeList.name })).id
      const id = listId
      useSync.setState((s) => ({ lists: { ...s.lists, [lifeId]: id } }))
    } else if (existing && existing.displayName !== lifeList.name) {
      await graph('PATCH', `/me/todo/lists/${listId}`, { displayName: lifeList.name })
    }
    await syncList(lifeId, listId)
  }
}

/* ===================== Running it ===================== */

let running: Promise<void> | null = null
let again = false

export function runSync(): Promise<void> {
  if (!useSync.getState().connected) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      useSync.setState({ status: 'syncing', error: null })
      try {
        // Tasks (Microsoft To Do) and everything else (OneDrive) sync independently,
        // so a problem with one doesn't hold up the other.
        // The family file reports its own problems (see familyStatus) so it never blocks yours.
        const results = await Promise.allSettled([syncAll(), syncDoc(), syncFamilySafe()])
        const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
        if (failed) throw failed.reason
        useSync.setState({ status: 'idle', lastSync: Date.now(), error: null })
      } catch (e) {
        if (e instanceof NeedsSignIn) {
          useSync.setState({ status: 'signin', error: null })
          void autoSignIn()
        } else if (e instanceof TypeError || navigator.onLine === false)
          useSync.setState({ status: 'error', error: "You're offline. Changes will sync when you're back online." })
        else useSync.setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
        again = false
      }
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

let timer: number | undefined
function syncSoon(ms: number) {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    if (navigator.onLine !== false) runSync()
  }, ms)
}

let listening = false
function listen() {
  if (listening) return
  listening = true
  // Changes in Life go up shortly after you make them.
  useStore.subscribe((s, prev) => {
    if (
      s.tasks !== prev.tasks ||
      s.lists !== prev.lists ||
      s.habitLog !== prev.habitLog ||
      SYNCED_COLLECTIONS.some((k) => s[k] !== prev[k]) ||
      FAMILY_COLLECTIONS.some((k) => s[k] !== prev[k])
    )
      syncSoon(2500)
  })
  // Changes made in the widget come down whenever the app is opened.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncSoon(300)
  })
  window.addEventListener('online', () => syncSoon(500))
  // Keep in step while the app is open, too.
  window.setInterval(() => {
    if (document.visibilityState === 'visible') syncSoon(0)
  }, 3 * 60 * 1000)
}

let booted = false
export async function boot() {
  if (booted) return
  booted = true
  if (!testToken() && (hasAuthResponse() || useSync.getState().connected)) {
    try {
      const app = await msal()
      const result = await app.handleRedirectPromise()
      if (result && readAutoLog()?.result === 'trying') writeAutoLog({ at: Date.now(), result: 'renewed' })
      const account = result?.account ?? currentAccount(app)
      if (account) {
        app.setActiveAccount(account)
        useSync.setState({ connected: true, account: account.username, status: 'idle', error: null })
      }
    } catch (e) {
      // A quiet sign-in that Microsoft couldn't complete on its own: show the Sign in button.
      if (readAutoLog()?.result === 'trying')
        writeAutoLog({ at: Date.now(), result: isInteractionError(e) ? 'refused' : 'error', detail: e instanceof Error ? (e as { errorCode?: string }).errorCode || e.message : String(e) })
      if (isInteractionError(e) && useSync.getState().connected) useSync.setState({ status: 'signin', error: null })
      else useSync.setState({ status: useSync.getState().connected ? 'error' : 'off', error: e instanceof Error ? e.message : String(e) })
    }
  }
  if (!useSync.getState().connected) return
  listen()
  await runSync()
}

/* ===================== Everything else: one merged file in OneDrive ===================== */

/*
 * Prayer, habits, stories, reading, gym, church people, lists and categories
 * live in Apps/<app>/life-data.json in your OneDrive. Each device merges its
 * copy with that file record by record (newest edit wins, deletions carry
 * across), then writes the result back.
 */

const DOC_PATH = '/me/drive/special/approot:/life-data.json'
type Rec = { id: string; updatedAt?: number; name?: string }
type DocData = Pick<Data, (typeof SYNCED_COLLECTIONS)[number] | 'habitLog' | 'deleted' | 'stamps'>
interface Doc {
  app: 'life-app'
  v: 1
  savedAt: number
  data: DocData
}

const TOMBSTONE_DAYS = 180

function pickDoc(d: Data): DocData {
  const out = { habitLog: d.habitLog, deleted: d.deleted, stamps: d.stamps } as DocData
  for (const k of SYNCED_COLLECTIONS) (out as Record<string, unknown>)[k] = d[k]
  return out
}

/** Merge two copies. `a` wins ties (pass the local copy as `a`). */
export function mergeDocs(a: DocData, b: DocData): DocData {
  const deleted: Record<string, number> = { ...b.deleted }
  for (const [id, t] of Object.entries(a.deleted ?? {})) deleted[id] = Math.max(deleted[id] ?? 0, t)
  const cutoff = Date.now() - TOMBSTONE_DAYS * 86_400_000
  for (const [id, t] of Object.entries(deleted)) if (t < cutoff) delete deleted[id]

  const stamps: Record<string, number> = { ...b.stamps }
  for (const [k, t] of Object.entries(a.stamps ?? {})) stamps[k] = Math.max(stamps[k] ?? 0, t)

  const out = { deleted, stamps } as DocData
  for (const key of SYNCED_COLLECTIONS) {
    const listA = (a[key] ?? []) as unknown as Rec[]
    const listB = (b[key] ?? []) as unknown as Rec[]
    const best = new Map<string, Rec>()
    for (const r of [...listB, ...listA]) {
      const have = best.get(r.id)
      if (!have || (r.updatedAt ?? 0) >= (have.updatedAt ?? 0)) best.set(r.id, r)
    }
    // A deletion newer than the last edit wins.
    for (const [id, r] of best) if (deleted[id] !== undefined && deleted[id] >= (r.updatedAt ?? 0)) best.delete(id)
    // Order: from whichever side reordered most recently; anything new goes on the end.
    const orderA = (a.stamps?.[`order:${key}`] ?? 0) >= (b.stamps?.[`order:${key}`] ?? 0)
    const base = orderA ? [...listA, ...listB] : [...listB, ...listA]
    const seen = new Set<string>()
    const merged: Rec[] = []
    for (const r of base) {
      if (seen.has(r.id) || !best.has(r.id)) continue
      seen.add(r.id)
      merged.push(best.get(r.id)!)
    }
    ;(out as Record<string, unknown>)[key] = merged
  }

  const habitLog: Record<string, string[]> = {}
  for (const day of new Set([...Object.keys(a.habitLog ?? {}), ...Object.keys(b.habitLog ?? {})])) {
    const ta = a.stamps?.[`day:${day}`] ?? 0
    const tb = b.stamps?.[`day:${day}`] ?? 0
    const da = a.habitLog?.[day] ?? []
    const db = b.habitLog?.[day] ?? []
    // The side that changed that day more recently wins (so an untick carries across).
    // When neither is newer (e.g. ticks made before syncing existed), keep both sets.
    const ticks = ta > tb ? da : tb > ta ? db : [...new Set([...da, ...db])]
    if (ticks.length) habitLog[day] = ticks
  }
  out.habitLog = habitLog
  return out
}

/**
 * First sync on a device whose file already exists: the default habits, workouts
 * and prayer categories were created separately on each device, with different
 * ids. Match them up by name so they don't appear twice, keeping this device's
 * ticks and logged sessions.
 */
function adoptTwins(local: DocData, remote: DocData): DocData {
  const norm = (x?: string) => (x ?? '').trim().toLowerCase()
  const out = { ...local, habitLog: { ...local.habitLog } } as DocData

  const habitIds = new Map<string, string>()
  out.habits = local.habits.filter((h) => {
    const twin = remote.habits.find((r) => r.id !== h.id && norm(r.name) === norm(h.name))
    if (twin) habitIds.set(h.id, twin.id)
    return !twin
  })
  if (habitIds.size) {
    for (const [day, ids] of Object.entries(out.habitLog)) out.habitLog[day] = [...new Set(ids.map((id) => habitIds.get(id) ?? id))]
  }

  const workoutIds = new Map<string, string>()
  const exerciseIds = new Map<string, string>()
  out.workouts = local.workouts.filter((w) => {
    const twin = remote.workouts.find((r) => r.id !== w.id && norm(r.name) === norm(w.name))
    if (!twin) return true
    workoutIds.set(w.id, twin.id)
    for (const ex of w.exercises) {
      const exTwin = twin.exercises.find((e) => norm(e.name) === norm(ex.name))
      if (exTwin) exerciseIds.set(ex.id, exTwin.id)
    }
    return false
  })
  if (workoutIds.size) {
    out.gymSessions = local.gymSessions.map((g) =>
      workoutIds.has(g.workoutId)
        ? {
            ...g,
            workoutId: workoutIds.get(g.workoutId)!,
            sets: Object.fromEntries(Object.entries(g.sets).map(([ex, sets]) => [exerciseIds.get(ex) ?? ex, sets])),
            skipped: (g.skipped ?? []).map((ex) => exerciseIds.get(ex) ?? ex),
            updatedAt: Date.now(),
          }
        : g,
    )
  }

  out.prayerCategories = local.prayerCategories.filter(
    (c) => c.id === 'general' || !remote.prayerCategories.some((r) => r.id !== c.id && norm(r.name) === norm(c.name)),
  )
  const catIds = new Map(
    local.prayerCategories
      .filter((c) => !out.prayerCategories.includes(c))
      .map((c) => [c.id, remote.prayerCategories.find((r) => norm(r.name) === norm(c.name))!.id]),
  )
  if (catIds.size) out.prayers = local.prayers.map((p) => (catIds.has(p.categoryId) ? { ...p, categoryId: catIds.get(p.categoryId)!, updatedAt: Date.now() } : p))
  return out
}

async function readDoc(): Promise<{ doc: Doc | null; etag: string | null }> {
  let meta: { eTag?: string; '@microsoft.graph.downloadUrl'?: string }
  try {
    meta = await graph('GET', DOC_PATH)
  } catch (e) {
    if (e instanceof GraphError && e.status === 404) return { doc: null, etag: null }
    throw e
  }
  const url = meta['@microsoft.graph.downloadUrl']
  if (!url) return { doc: null, etag: meta.eTag ?? null }
  const res = await fetch(url)
  if (!res.ok) throw new GraphError(res.status, 'could not download life-data.json')
  const doc = (await res.json()) as Doc
  return { doc: doc?.app === 'life-app' ? doc : null, etag: meta.eTag ?? null }
}

/** Compare by content, ignoring the order of object keys (arrays keep their order). */
function canon(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canon)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.keys(v as Record<string, unknown>)
        .sort()
        .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
        .map((k) => [k, canon((v as Record<string, unknown>)[k])]),
    )
  }
  return v
}
const sameData = (x: unknown, y: unknown) => JSON.stringify(canon(x)) === JSON.stringify(canon(y))

async function syncDoc() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { doc, etag } = await readDoc()
    let local = pickDoc(useStore.getState())
    if (doc && !useSync.getState().docSynced) local = adoptTwins(local, doc.data)
    const merged = doc ? mergeDocs(local, doc.data) : local

    // Bring this device up to date
    const now = pickDoc(useStore.getState())
    if (!sameData(merged, now)) {
      const patch = { ...merged } as Partial<Data>
      // Tasks in a list that was deleted on another device go with it.
      const listIds = new Set(merged.lists.map((l) => l.id))
      const tasks = useStore.getState().tasks.filter((t) => listIds.has(t.list) || merged.deleted[t.list] === undefined)
      if (tasks.length !== useStore.getState().tasks.length) patch.tasks = tasks
      applySynced(patch)
    }

    // And the file up to date
    if (doc && sameData(merged, doc.data)) {
      useSync.setState({ docSynced: true, lastDocSync: Date.now() })
      return
    }
    const body: Doc = { app: 'life-app', v: 1, savedAt: Date.now(), data: merged }
    try {
      await graph('PUT', `${DOC_PATH}:/content`, body, etag ? { 'If-Match': etag } : { 'If-None-Match': '*' })
      useSync.setState({ docSynced: true, lastDocSync: Date.now() })
      return
    } catch (e) {
      // Another device saved in between: read again and merge with that.
      if (e instanceof GraphError && (e.status === 412 || e.status === 409) && attempt < 2) continue
      throw e
    }
  }
}

/* ===================== Family review: one file shared between two accounts ===================== */

/*
 * The family review lives in Apps/<app>/life-family.json in the OneDrive of whoever
 * shared it, shared with exactly one other Microsoft account (edit, sign-in required:
 * nobody else can open it, even with the link). Each phone merges its copy with the
 * file one section at a time, so you can both write at once.
 * Reaching a file in someone else's OneDrive needs one extra permission
 * (Files.ReadWrite.All), asked for only when the family review is set up.
 */

const FAMILY_FILE = 'life-family.json'
const FAMILY_SCOPES = [...SCOPES, 'Files.ReadWrite.All']
type FamilyData = Pick<Data, 'familyReviews' | 'familyEntries' | 'familyDeleted'>
interface FamilyDoc {
  app: 'life-family'
  v: 1
  savedAt: number
  data: FamilyData
}
interface DriveItem {
  id: string
  name?: string
  eTag?: string
  parentReference?: { driveId?: string }
  '@microsoft.graph.downloadUrl'?: string
  remoteItem?: DriveItem
  createdBy?: { user?: { displayName?: string } }
  shared?: { owner?: { user?: { displayName?: string; email?: string } } }
}

const pickFamily = (d: Data): FamilyData => ({ familyReviews: d.familyReviews, familyEntries: d.familyEntries, familyDeleted: d.familyDeleted })

function mergeList<T extends Rec>(a: T[], b: T[], deleted: Record<string, number>): T[] {
  const best = new Map<string, T>()
  for (const r of [...b, ...a]) {
    const have = best.get(r.id)
    if (!have || (r.updatedAt ?? 0) >= (have.updatedAt ?? 0)) best.set(r.id, r)
  }
  const out: T[] = []
  const seen = new Set<string>()
  for (const r of [...a, ...b]) {
    if (seen.has(r.id)) continue
    seen.add(r.id)
    const keep = best.get(r.id)!
    if (deleted[r.id] !== undefined && deleted[r.id] >= (keep.updatedAt ?? 0)) continue
    out.push(keep)
  }
  return out
}

export function mergeFamily(a: FamilyData, b: FamilyData): FamilyData {
  const deleted: Record<string, number> = { ...(b.familyDeleted ?? {}) }
  for (const [id, t] of Object.entries(a.familyDeleted ?? {})) deleted[id] = Math.max(deleted[id] ?? 0, t)
  const cutoff = Date.now() - TOMBSTONE_DAYS * 86_400_000
  for (const [id, t] of Object.entries(deleted)) if (t < cutoff) delete deleted[id]
  return {
    familyReviews: mergeList(a.familyReviews ?? [], b.familyReviews ?? [], deleted),
    familyEntries: mergeList(a.familyEntries ?? [], b.familyEntries ?? [], deleted),
    familyDeleted: deleted,
  }
}

const fgraph = <T>(method: string, path: string, body?: unknown, headers?: Record<string, string>) => graph<T>(method, path, body, headers, FAMILY_SCOPES)

async function syncFamily() {
  const link = useSync.getState().family
  if (!link) return
  const itemPath = `/drives/${link.driveId}/items/${link.itemId}`
  for (let attempt = 0; attempt < 3; attempt++) {
    let meta: DriveItem
    try {
      meta = await fgraph<DriveItem>('GET', itemPath)
    } catch (e) {
      if (e instanceof GraphError && (e.status === 404 || e.status === 403))
        throw new Error(link.role === 'member' ? 'The family review is no longer shared with this account.' : 'The family review file is missing from your OneDrive.')
      throw e
    }
    let remote: FamilyData | null = null
    const url = meta['@microsoft.graph.downloadUrl']
    if (url) {
      const res = await fetch(url)
      if (!res.ok) throw new GraphError(res.status, 'could not download the family review')
      const doc = (await res.json().catch(() => null)) as FamilyDoc | null
      if (doc?.app === 'life-family') remote = doc.data
    }
    const local = pickFamily(useStore.getState())
    const merged = remote ? mergeFamily(local, remote) : local
    if (!sameData(merged, pickFamily(useStore.getState()))) applySynced(merged)
    if (remote && sameData(merged, remote)) return
    const body: FamilyDoc = { app: 'life-family', v: 1, savedAt: Date.now(), data: merged }
    try {
      await fgraph('PUT', `${itemPath}/content`, body, meta.eTag ? { 'If-Match': meta.eTag } : undefined)
      return
    } catch (e) {
      if (e instanceof GraphError && (e.status === 412 || e.status === 409) && attempt < 2) continue
      throw e
    }
  }
}

async function syncFamilySafe() {
  if (!useSync.getState().family) return
  useSync.setState({ familyStatus: 'syncing', familyError: null })
  try {
    await syncFamily()
    useSync.setState({ familyStatus: 'idle', lastFamilySync: Date.now(), familyError: null })
  } catch (e) {
    if (e instanceof NeedsConsent) useSync.setState({ familyStatus: 'consent', familyError: null })
    else if (e instanceof NeedsSignIn) useSync.setState({ familyStatus: 'idle' })
    else useSync.setState({ familyStatus: 'error', familyError: e instanceof Error ? e.message : String(e) })
  }
}

/** Puts the family review file in your OneDrive and shares it (edit) with one Microsoft account. */
export async function shareFamily(email: string) {
  const path = `/me/drive/special/approot:/${FAMILY_FILE}`
  let item: DriveItem
  try {
    item = await fgraph<DriveItem>('GET', path)
  } catch (e) {
    if (!(e instanceof GraphError) || e.status !== 404) throw e
    const body: FamilyDoc = { app: 'life-family', v: 1, savedAt: Date.now(), data: pickFamily(useStore.getState()) }
    item = await fgraph<DriveItem>('PUT', `${path}:/content`, body, { 'If-None-Match': '*' })
  }
  const driveId = item.parentReference?.driveId
  if (!driveId) throw new Error('OneDrive did not say where the file is')
  await fgraph('POST', `/drives/${driveId}/items/${item.id}/invite`, {
    recipients: [{ email: email.trim() }],
    roles: ['write'],
    requireSignIn: true,
    sendInvitation: true,
    message: 'Our family review in Life. Open Life on your phone: Reviews → Family → Join.',
  })
  useSync.setState({ family: { driveId, itemId: item.id, role: 'owner', with: email.trim() }, familyStatus: 'idle', familyError: null })
  await syncFamilySafe()
}

/** Finds the family review shared with this account (or opens the link from the invite email). */
export async function joinFamily(link?: string) {
  let driveId: string | undefined
  let itemId: string | undefined
  let owner: string | null = null
  if (link && link.trim()) {
    const enc = 'u!' + btoa(unescape(encodeURIComponent(link.trim()))).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-')
    const item = await fgraph<DriveItem>('GET', `/shares/${enc}/driveItem`)
    driveId = item.parentReference?.driveId
    itemId = item.id
    owner = item.createdBy?.user?.displayName ?? null
  } else {
    const found = await fgraph<{ value: DriveItem[] }>('GET', '/me/drive/sharedWithMe')
    const hit = found.value.find((x) => (x.remoteItem?.name ?? x.name) === FAMILY_FILE)
    if (!hit) throw new Error("No shared family review found yet. Ask for it to be shared with this Microsoft account, or paste the link from the invite email.")
    const r = hit.remoteItem ?? hit
    driveId = r.parentReference?.driveId
    itemId = r.id
    owner = r.shared?.owner?.user?.displayName ?? r.createdBy?.user?.displayName ?? null
  }
  if (!driveId || !itemId) throw new Error('OneDrive did not say where the file is')
  useSync.setState({ family: { driveId, itemId, role: 'member', with: owner }, familyStatus: 'idle', familyError: null })
  await syncFamilySafe()
}

/** Owner: removes the other person's access. Either side: stops syncing (writing stays on this phone). */
export async function stopFamily() {
  const link = useSync.getState().family
  if (link?.role === 'owner') {
    const perms = await fgraph<{ value: Array<{ id: string; roles?: string[] }> }>('GET', `/drives/${link.driveId}/items/${link.itemId}/permissions`)
    for (const p of perms.value) if (!p.roles?.includes('owner')) await fgraph('DELETE', `/drives/${link.driveId}/items/${link.itemId}/permissions/${p.id}`)
  }
  useSync.setState({ family: null, familyStatus: 'off', familyError: null, lastFamilySync: null })
}

/** One-time permission for the shared file (a Microsoft page asks you to allow it). */
export async function allowFamily() {
  if (testToken()) {
    useSync.setState({ familyStatus: 'idle' })
    return runSync()
  }
  const app = await msal()
  const account = currentAccount(app)
  await app.acquireTokenRedirect({ scopes: FAMILY_SCOPES, ...(account ? { account, loginHint: account.username } : {}) })
}

/* ===================== OneNote import (read only) ===================== */

/*
 * Reads your OneNote notebooks so their pages can be copied into Life's Notes.
 * Needs Microsoft's "read your OneNote notebooks" permission (Notes.Read), asked
 * for only when you import. Nothing is ever changed in OneNote.
 */

const NOTES_SCOPES = [...SCOPES, 'Notes.Read']

export interface OneNoteSection {
  id: string
  name: string
  notebook: string
  /** Section group it sits in, if any. */
  group: string | null
}
export interface OneNotePage {
  id: string
  title: string
  created: string
  modified: string
}

interface RSection {
  id: string
  displayName: string
  parentNotebook?: { displayName?: string }
  parentSectionGroup?: { displayName?: string } | null
}

/**
 * OneNote is strict about how fast it may be read, so every call waits as long
 * as Microsoft asks (Retry-After) and tries again, rather than giving up.
 */
async function onenoteFetch(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const token = await getToken(NOTES_SCOPES)
    const res = await fetch(url.startsWith('http') ? url : GRAPH + url, { headers: { Authorization: `Bearer ${token}` } })
    if ((res.status === 429 || res.status === 503 || res.status === 504 || res.status >= 500) && attempt < 8) {
      const wait = Number(res.headers.get('Retry-After')) || Math.min(2 ** attempt * 2, 60)
      await sleep(Math.min(wait, 90) * 1000)
      continue
    }
    if (res.status === 401) throw new NeedsSignIn()
    if (res.status === 403 && attempt === 0) {
      const body = await res.text().catch(() => '')
      throw new GraphError(403, body)
    }
    if (!res.ok) throw new GraphError(res.status, await res.text().catch(() => ''))
    return res
  }
}

async function onenoteAll<T>(path: string): Promise<T[]> {
  const out: T[] = []
  let next: string | undefined = path
  while (next) {
    const page = (await (await onenoteFetch(next)).json()) as { value: T[]; '@odata.nextLink'?: string }
    out.push(...page.value)
    next = page['@odata.nextLink']
  }
  return out
}

export async function listOneNoteSections(): Promise<OneNoteSection[]> {
  const raw = await onenoteAll<RSection>(
    '/me/onenote/sections?$select=id,displayName&$expand=parentNotebook($select=displayName),parentSectionGroup($select=displayName)&$top=100',
  )
  return raw.map((x) => ({ id: x.id, name: x.displayName, notebook: x.parentNotebook?.displayName ?? 'Notebook', group: x.parentSectionGroup?.displayName ?? null }))
}

export async function listOneNotePages(sectionId: string): Promise<OneNotePage[]> {
  const raw = await onenoteAll<{ id: string; title?: string; createdDateTime?: string; lastModifiedDateTime?: string }>(
    `/me/onenote/sections/${encodeURIComponent(sectionId)}/pages?$select=id,title,createdDateTime,lastModifiedDateTime&$top=100`,
  )
  return raw.map((p) => ({ id: p.id, title: p.title ?? '', created: p.createdDateTime ?? '', modified: p.lastModifiedDateTime ?? '' }))
}

/** A page's content as HTML. */
export async function oneNotePageHtml(pageId: string): Promise<string> {
  return (await onenoteFetch(`/me/onenote/pages/${encodeURIComponent(pageId)}/content`)).text()
}

/** A short, readable reason for a failed OneNote call. */
export function oneNoteProblem(e: unknown): string {
  if (e instanceof NeedsConsent) return 'Microsoft needs you to allow reading OneNote.'
  if (e instanceof NeedsSignIn) return 'Your Microsoft sign-in needs renewing (Settings → Sync with Microsoft).'
  if (e instanceof GraphError) {
    const m = /"message"\s*:\s*"([^"]+)"/.exec(e.message)
    return `Microsoft said ${e.status}${m ? `: ${m[1]}` : ''}`
  }
  if (e instanceof TypeError) return "Couldn't reach Microsoft (offline?)."
  return e instanceof Error ? e.message : String(e)
}

/** True when Microsoft still needs you to allow reading OneNote. */
export const isConsentError = (e: unknown) => e instanceof NeedsConsent

export async function allowOneNote() {
  const app = await msal()
  const account = currentAccount(app)
  await app.acquireTokenRedirect({ scopes: NOTES_SCOPES, ...(account ? { account, loginHint: account.username } : {}) })
}
