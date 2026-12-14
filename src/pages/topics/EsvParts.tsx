import { Fragment, useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui'
import { EsvError, fetchEsv, setEsvKey, useEsvKey } from './esv'

/** ESV text with its verse numbers raised. */
export function EsvText({ text }: { text: string }) {
  const parts = text.split(/\[(\d+)\]\s*/)
  return (
    <blockquote className="mt-esv">
      {parts.map((part, i) =>
        i % 2 ? (
          <sup key={i} className="mt-vn">
            {part}
          </sup>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </blockquote>
  )
}

/**
 * Fetches ESV text for each reference in `refs` (those still without text), one
 * at a time, once per reference per visit, handing each result to `save`.
 */
export function useEsvFill(refs: string[], save: (ref: string, text: string) => void, paused = false) {
  const key = useEsvKey()
  const tried = useRef(new Set<string>())
  const running = useRef(false)
  const mounted = useRef(true)
  const saveRef = useRef(save)
  saveRef.current = save
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<EsvError | null>(null)
  const [round, setRound] = useState(0)
  const todo = refs.filter((r) => !tried.current.has(r))
  const pending = todo.join('|')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!key || paused || running.current || !todo.length) return
    running.current = true
    setBusy(true)
    setError(null)
    void (async () => {
      for (const ref of todo) {
        tried.current.add(ref)
        try {
          saveRef.current(ref, await fetchEsv(ref, key))
        } catch (e) {
          if (mounted.current) setError(e instanceof EsvError ? e : new EsvError(String(e)))
          break
        }
      }
      running.current = false
      if (mounted.current) setBusy(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, paused, pending, busy, round])

  const retry = () => {
    tried.current.clear()
    setError(null)
    setRound((r) => r + 1)
  }
  return { key, busy, error, missing: refs.length, retry }
}

export function EsvKeyForm({ onSaved }: { onSaved?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <form
      className="mt-esv-key"
      onSubmit={(e) => {
        e.preventDefault()
        if (!value.trim()) return
        setEsvKey(value)
        setValue('')
        onSaved?.()
      }}
    >
      <p className="mt-esv-key-text">
        To show the ESV text here, add your ESV API key (free from{' '}
        <a href="https://api.esv.org/account/create-application/" target="_blank" rel="noopener noreferrer">
          api.esv.org
        </a>
        ). It stays on this device; the text is saved with your data and syncs to your other devices.
      </p>
      <div className="mt-esv-key-row">
        <input className="field-input" value={value} onChange={(e) => setValue(e.target.value)} placeholder="ESV API key" aria-label="ESV API key" autoComplete="off" spellCheck={false} />
        <Button type="submit" variant="primary" disabled={!value.trim()}>
          Save
        </Button>
      </div>
    </form>
  )
}
