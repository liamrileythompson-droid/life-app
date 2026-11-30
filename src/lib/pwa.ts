import { registerSW } from 'virtual:pwa-register'

/*
 * Keeping installed copies up to date. Phones keep a home-screen app's saved
 * copy and resume it instead of reloading, and a new version can be downloaded
 * in the background without the screen switching to it. So whenever the app is
 * opened (and from Settings → Check for updates) we compare our build id with
 * the live version.json; if they differ we update and reload onto the new one.
 */
let registration: ServiceWorkerRegistration | undefined
const RELOAD_KEY = 'life.reloadedFor'

async function liveBuildId(): Promise<string | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    return ((await res.json()) as { id?: string }).id ?? null
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Returns 'latest', 'updating' (and reloads), or 'offline'. */
async function ensureLatest(): Promise<'latest' | 'updating' | 'offline'> {
  const live = await liveBuildId()
  if (!live) return 'offline'
  if (live === __BUILD_ID__ || __BUILD_ID__ === 'dev') return 'latest'

  // Don't reload twice for the same version (e.g. if the website is mid-update).
  let already: string | null = null
  try {
    already = sessionStorage.getItem(RELOAD_KEY)
  } catch {
    /* ignore */
  }
  if (already === live) return 'latest'

  const reg = registration ?? (await navigator.serviceWorker?.getRegistration().catch(() => undefined))
  if (reg) {
    await reg.update().catch(() => {})
    // Give the new version up to 15s to download and take over.
    for (let i = 0; i < 75 && (reg.installing || reg.waiting); i++) {
      reg.waiting?.postMessage({ type: 'SKIP_WAITING' })
      await sleep(200)
    }
  }
  try {
    sessionStorage.setItem(RELOAD_KEY, live)
  } catch {
    /* ignore */
  }
  location.reload()
  return 'updating'
}

export function startUpdates() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      registration = reg
    },
  })
  const check = () => {
    if (document.visibilityState === 'visible') ensureLatest()
  }
  check()
  document.addEventListener('visibilitychange', check)
  window.setInterval(check, 30 * 60 * 1000)
}

/** Settings → Check for updates. */
export async function checkForUpdate(): Promise<'updating' | 'latest' | 'offline' | 'unavailable'> {
  return ensureLatest()
}
