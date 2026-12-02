import { hasAuthResponse, useSync } from './state'

/*
 * The only sync code in the main bundle. The Microsoft sign-in library and the
 * sync engine load on demand, so a phone that never connects never runs them.
 */
type Engine = typeof import('./engine')
let engine: Promise<Engine> | null = null
const load = () => (engine ??= import('./engine'))

/** On app start: finish a sign-in that just returned, or resume syncing if connected. */
export function bootSync() {
  if (useSync.getState().connected || hasAuthResponse()) load().then((m) => m.boot())
}

/** Settings → Connect: goes to Microsoft to sign in, then comes back to the app. */
export async function connect() {
  const m = await load()
  await m.signIn()
}

export async function disconnect() {
  const m = await load()
  await m.disconnect()
}

export async function syncNow() {
  const m = await load()
  await m.runSync()
}

export async function shareFamily(email: string) {
  const m = await load()
  await m.shareFamily(email)
}

export async function joinFamily(link?: string) {
  const m = await load()
  await m.joinFamily(link)
}

export async function stopFamily() {
  const m = await load()
  await m.stopFamily()
}

export async function allowFamily() {
  const m = await load()
  await m.allowFamily()
}

/** OneNote import (loads the engine on demand). */
export const onenote = () => load()
