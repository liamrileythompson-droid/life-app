import { registerSW } from 'virtual:pwa-register'

/*
 * Keeping installed copies up to date. Phones (iPhones especially) keep a
 * home-screen app's saved copy and resume it instead of reloading, so we check
 * for a new version whenever the app is opened or brought back on screen.
 * When one is found it installs and the page reloads itself onto it.
 */
let registration: ServiceWorkerRegistration | undefined

export function startUpdates() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      registration = reg
      if (!reg) return
      const check = () => reg.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      window.addEventListener('focus', check)
      window.setInterval(check, 30 * 60 * 1000)
    },
  })
}

/** Settings → Check for updates. */
export async function checkForUpdate(): Promise<'updating' | 'latest' | 'offline' | 'unavailable'> {
  const reg = registration ?? (await navigator.serviceWorker?.getRegistration().catch(() => undefined))
  if (!reg) return 'unavailable'
  try {
    await reg.update()
  } catch {
    return 'offline'
  }
  return reg.installing || reg.waiting ? 'updating' : 'latest'
}
