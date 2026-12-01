import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from '@azure/msal-browser'
import { dateKey } from '../lib/date'
import { uid } from '../lib/util'
import { useStore, type Subtask, type Task } from '../store'
import { SYNCED_LISTS, emptySync, hasAuthResponse, useSync, type Link } from './state'

/*
 * Two-way sync between Life's Personal, Ministry and Work lists and matching
 * lists in Microsoft To Do (so its home-screen widget can add and tick tasks).
 *
 * Synced: title, done, due date, notes, subtasks (as To Do "steps").
 * Not synced: repeat rules (Life handles repeats; each new occurrence syncs as a task) and order.
 * Conflicts: whichever side changed most recently wins.
 */

const CLIENT_ID = 'a6be2721-6cd7-4c90-bac2-5b64a96e7cb2'
const SCOPES = ['Tasks.ReadWrite']
const GRAPH = 'https://graph.microsoft.com/v1.0'

/* ===================== Sign-in ===================== */

class NeedsSignIn extends Error {}

/** Local test runs can supply a token instead of signing in (never on the real site). */
const testToken = () => (location.hostname === 'localhost' ? localStorage.getItem('life.testToken') : null)

let pca: Promise<PublicClientApplication> | null = null
function msal() {
  pca ??= (async () => {
    const app = new PublicClientApplication({
      auth: {
        clientId: CLIENT_ID,
        authority: 'https://login.microsoftonline.com/consumers',
        redirectUri: new URL(import.meta.env.BASE_URL, location.origin).href,
      },
      cache: { cacheLocation: 'localStorage' },
    })
    await app.initialize()
    return app
  })()
  return pca
}

function currentAccount(app: PublicClientApplication): AccountInfo | null {
  return app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null
}

export async function signIn() {
  if (testToken()) {
    useSync.setState({ connected: true, account: 'test@example.com', status: 'idle', error: null })
    listen()
    await runSync()
    return
  }
  const app = await msal()
  await app.loginRedirect({ scopes: SCOPES, prompt: 'select_account' })
}

async function getToken(): Promise<string> {
  const t = testToken()
  if (t) return t
  const app = await msal()
  const account = currentAccount(app)
  if (!account) throw new NeedsSignIn()
  try {
    const r = await app.acquireTokenSilent({ scopes: SCOPES, account })
    return r.accessToken
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) throw new NeedsSignIn()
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

async function graph<T>(method: string, path: string, body?: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const token = await getToken()
    const res = await fetch(path.startsWith('http') ? path : GRAPH + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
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

async function graphAll<T>(path: string): Promise<T[]> {
  const out: T[] = []
  let next: string | undefined = path
  while (next) {
    const page: { value: T[]; '@odata.nextLink'?: string } = await graph('GET', next)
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
        await syncAll()
        useSync.setState({ status: 'idle', lastSync: Date.now(), error: null })
      } catch (e) {
        if (e instanceof NeedsSignIn) useSync.setState({ status: 'signin', error: null })
        else if (e instanceof TypeError || navigator.onLine === false)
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
    if (s.tasks !== prev.tasks || s.lists !== prev.lists) syncSoon(2500)
  })
  // Changes made in the widget come down whenever the app is opened.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncSoon(300)
  })
  window.addEventListener('online', () => syncSoon(500))
}

let booted = false
export async function boot() {
  if (booted) return
  booted = true
  if (!testToken() && (hasAuthResponse() || useSync.getState().connected)) {
    try {
      const app = await msal()
      const result = await app.handleRedirectPromise()
      const account = result?.account ?? currentAccount(app)
      if (account) {
        app.setActiveAccount(account)
        useSync.setState({ connected: true, account: account.username, status: 'idle', error: null })
      }
    } catch (e) {
      useSync.setState({ status: useSync.getState().connected ? 'error' : 'off', error: e instanceof Error ? e.message : String(e) })
    }
  }
  if (!useSync.getState().connected) return
  listen()
  await runSync()
}
