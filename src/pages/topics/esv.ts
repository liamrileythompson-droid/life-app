import { useSyncExternalStore } from 'react'

/*
 * ESV text for passages, from Crossway's ESV API (api.esv.org) using your own
 * API key. The key stays on this device; each passage's text is fetched once
 * and saved with the topic, so it syncs to your other devices and works offline.
 */

const KEY = 'life.esvKey'
const listeners = new Set<() => void>()

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function setEsvKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(KEY, key.trim())
    else localStorage.removeItem(KEY)
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l())
}

export function useEsvKey(): string {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => '',
  )
}

export class EsvError extends Error {
  badKey: boolean
  constructor(message: string, badKey = false) {
    super(message)
    this.badKey = badKey
  }
}

export const ESV_COPYRIGHT =
  'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.'

/** The passage text, with verse numbers as [n]. */
export async function fetchEsv(ref: string, key: string): Promise<string> {
  const params = new URLSearchParams({
    q: ref.replace(/[–—]/g, '-'),
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'true',
    'include-footnotes': 'false',
    'include-footnote-body': 'false',
    'include-headings': 'false',
    'include-short-copyright': 'false',
    'include-copyright': 'false',
    'include-passage-horizontal-lines': 'false',
    'include-heading-horizontal-lines': 'false',
    'include-selahs': 'true',
    'indent-paragraphs': '0',
    'indent-poetry': 'false',
    'indent-declares': '0',
    'indent-psalm-doxology': '0',
    'line-length': '0',
  })
  let res: Response
  try {
    res = await fetch(`https://api.esv.org/v3/passage/text/?${params}`, { headers: { Authorization: `Token ${key}` } })
  } catch {
    throw new EsvError("Couldn't reach the ESV service. Check you're online and try again.")
  }
  if (res.status === 401 || res.status === 403) throw new EsvError("The ESV key wasn't accepted. Check it and save it again.", true)
  if (res.status === 429) throw new EsvError('The ESV service asked to slow down. Try again in a minute.')
  if (!res.ok) throw new EsvError(`The ESV service returned an error (${res.status}).`)
  const body = (await res.json().catch(() => ({}))) as { passages?: string[] }
  const text = (body.passages ?? [])
    .map((p) => p.replace(/[ \t]+\n/g, '\n').trim())
    .filter(Boolean)
    .join('\n\n')
  if (!text) throw new EsvError(`The ESV service couldn't find “${ref}”.`)
  return text
}
