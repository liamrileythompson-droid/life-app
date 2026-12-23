import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { haptic } from '../../lib/util'

/*
 * Rest timer: starts when a set's reps are entered, counts down at the bottom of the
 * workout, and buzzes (with a soft chime) when it's time for the next set. It runs from
 * an end time, so it stays right if the phone sleeps or the app is in the background.
 */

interface RestState {
  /** When the rest ends (ms), or null when no timer is running. */
  endsAt: number | null
  /** The full length of this rest, for the progress ring. */
  total: number
  /** What the rest is after, e.g. "Bench press · set 2". */
  label: string
  /** Just finished: shows "Time for your next set" briefly. */
  doneAt: number | null
  start: (seconds: number, label: string) => void
  add: (seconds: number) => void
  stop: () => void
}

export const useRest = create<RestState>()((set, get) => ({
  endsAt: null,
  total: 0,
  label: '',
  doneAt: null,
  start: (seconds, label) => {
    if (seconds <= 0) return
    unlockAudio()
    set({ endsAt: Date.now() + seconds * 1000, total: seconds, label, doneAt: null })
    lockTrack.play(seconds)
    void keepAwake(true)
  },
  add: (seconds) => {
    const { endsAt, total } = get()
    if (!endsAt) return
    const left = Math.max(0, endsAt - Date.now()) / 1000
    const next = Math.max(0, left + seconds)
    if (next <= 0) {
      set({ endsAt: null, doneAt: null })
      lockTrack.stop()
      void keepAwake(false)
      return
    }
    set({ endsAt: Date.now() + next * 1000, total: Math.max(total + seconds, next, 1) })
    lockTrack.play(next)
  },
  stop: () => {
    set({ endsAt: null, doneAt: null })
    lockTrack.stop()
    void keepAwake(false)
  },
}))

/* ---------- Beep when the phone is locked ----------
 * The end chime is scheduled ahead of time on the browser's sound engine, which keeps
 * time on its own, so it can sound even while the app's code is paused. It plays over
 * your music rather than taking over from it. A whisper-quiet tone keeps the sound
 * engine running during the rest. Setting kept on this device only; on by default.
 */
const LOCK_KEY = 'life.restLockSound'
export const lockSoundOn = () => {
  try {
    return localStorage.getItem(LOCK_KEY) !== '0'
  } catch {
    return true
  }
}
export const setLockSound = (on: boolean) => {
  try {
    localStorage.setItem(LOCK_KEY, on ? '1' : '0')
  } catch {
    /* private mode */
  }
  if (!on) lockTrack.stop()
}

const lockTrack = (() => {
  let nodes: AudioScheduledSourceNode[] = []
  /** Sound-engine time the chime is due, or null. */
  let dueAt: number | null = null
  const stop = () => {
    for (const n of nodes) {
      try {
        n.stop()
        n.disconnect()
      } catch {
        /* already stopped */
      }
    }
    nodes = []
    dueAt = null
  }
  return {
    /** True while a scheduled chime is still to come. */
    pending: () => dueAt != null && !!ctx && ctx.currentTime < dueAt - 0.5,
    stop,
    play(seconds: number) {
      stop()
      if (!lockSoundOn() || !ctx) return
      try {
        const now = ctx.currentTime
        const t0 = now + seconds
        dueAt = t0
        // Keep-alive: a 30 Hz tone far too quiet to hear, until the chime has played.
        const hum = ctx.createOscillator()
        const hg = ctx.createGain()
        hum.frequency.value = 30
        hg.gain.value = 0.0006
        hum.connect(hg).connect(ctx.destination)
        hum.start(now)
        hum.stop(t0 + 3.5)
        nodes.push(hum)
        nodes.push(...chimeAt(t0, 3))
      } catch {
        /* no audio */
      }
    },
  }
})()

/* ---------- Keep the screen on while resting, so it doesn't lock on its own ---------- */
let wakeLock: WakeLockSentinel | null = null
async function keepAwake(on: boolean) {
  try {
    if (on) {
      if (!wakeLock && 'wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen')
        wakeLock.addEventListener('release', () => (wakeLock = null))
      }
    } else if (wakeLock) {
      await wakeLock.release()
      wakeLock = null
    }
  } catch {
    wakeLock = null
  }
}

/* ---------- Sound: a short two-note chime made in the browser (no files to load) ---------- */

let ctx: AudioContext | null = null
const running = () => !!ctx && ctx.state === 'running'

function newContext() {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  ctx = new AC()
}

/** Sets the end chime up again for whatever is left of the current rest. */
function reschedule() {
  const { endsAt } = useRest.getState()
  if (endsAt && endsAt > Date.now()) lockTrack.play((endsAt - Date.now()) / 1000)
}

/**
 * Browsers only allow sound after a tap, so the sound engine is woken on the tap that
 * starts the timer. Android can pause or break it (a call, another app's audio, a long
 * lock), so it's checked every time: resumed if paused, replaced if it won't run.
 */
function unlockAudio() {
  try {
    if (!ctx || ctx.state === 'closed') newContext()
    if (!ctx) return
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    // If it still isn't running shortly after, start a fresh one and set the chime up on it.
    const c = ctx
    const t = c.currentTime
    window.setTimeout(() => {
      if (ctx !== c) return
      if (c.state !== 'running' || c.currentTime <= t) {
        newContext()
        void ctx?.resume().catch(() => {})
        reschedule()
      }
    }, 400)
  } catch {
    /* no audio */
  }
}

// Any tap or coming back to the app wakes a paused sound engine during a rest.
if (typeof window !== 'undefined') {
  const wake = () => {
    if (useRest.getState().endsAt && !running()) unlockAudio()
  }
  window.addEventListener('pointerdown', wake, { passive: true })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake())
}

/** Back-up chime as a short sound file, for when the sound engine isn't running. */
let backup: string | null = null
function backupChime() {
  try {
    if (!backup) {
      const rate = 16000
      const n = Math.ceil(2.3 * rate)
      const buf = new ArrayBuffer(44 + n * 2)
      const v = new DataView(buf)
      const str = (o: number, x: string) => [...x].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)))
      str(0, 'RIFF')
      v.setUint32(4, 36 + n * 2, true)
      str(8, 'WAVEfmt ')
      v.setUint32(16, 16, true)
      v.setUint16(20, 1, true)
      v.setUint16(22, 1, true)
      v.setUint32(24, rate, true)
      v.setUint32(28, rate * 2, true)
      v.setUint16(32, 2, true)
      v.setUint16(34, 16, true)
      str(36, 'data')
      v.setUint32(40, n * 2, true)
      for (let i = 0; i < n; i++) {
        const t = i / rate
        let x = 0
        for (let r = 0; r < 2; r++)
          for (const [k, f] of [880, 1318.5].entries()) {
            const tt = t - r * 1.05 - k * 0.16
            if (tt > 0 && tt < 0.5) x += Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt * 7) * Math.min(1, tt * 60)
          }
        v.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, Math.round(x * 12000))), true)
      }
      backup = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
    }
    void new Audio(backup).play().catch(() => {})
  } catch {
    /* no audio */
  }
}

/** Schedules the two-note chime `times` times from sound-engine time t0; returns the nodes. */
function chimeAt(t0: number, times = 1): OscillatorNode[] {
  const out: OscillatorNode[] = []
  if (!ctx) return out
  for (let r = 0; r < times; r++) {
    for (const [i, freq] of [880, 1318.5].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = t0 + r * 1.05 + i * 0.16
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.5)
      out.push(osc)
    }
  }
  return out
}

function chime() {
  try {
    if (running() && ctx) chimeAt(ctx.currentTime + 0.02)
    else backupChime()
  } catch {
    /* no audio */
  }
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** The bar at the bottom of the workout. Renders nothing when no rest is running. */
export function RestBar() {
  const { endsAt, total, label, doneAt, add, stop } = useRest()
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef<number | null>(null)

  useEffect(() => {
    if (!endsAt && !doneAt) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    const wake = () => setNow(Date.now())
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [endsAt, doneAt])

  // Time's up: buzz and chime once, show the "next set" note for a few seconds.
  useEffect(() => {
    if (!endsAt || now < endsAt || fired.current === endsAt) return
    fired.current = endsAt
    try {
      navigator.vibrate?.([180, 90, 180, 90, 320])
    } catch {
      /* not supported */
    }
    // The scheduled chime normally plays on time by itself. If the sound engine was
    // paused (so it hasn't played yet), play it now instead.
    if (lockTrack.pending()) {
      lockTrack.stop()
      if (document.visibilityState === 'visible') chime()
    } else if (!lockSoundOn() && document.visibilityState === 'visible') chime()
    useRest.setState({ endsAt: null, doneAt: Date.now() })
    void keepAwake(false)
  }, [now, endsAt])

  useEffect(() => {
    if (!doneAt) return
    const id = window.setTimeout(() => useRest.setState({ doneAt: null }), 4000)
    return () => window.clearTimeout(id)
  }, [doneAt])

  if (!endsAt && !doneAt) return null

  if (!endsAt) {
    return (
      <div className="rest-bar is-done" role="status" aria-live="assertive">
        <span className="rest-done-dot" aria-hidden="true" />
        <span className="rest-done-text">Rest done. Time for your next set</span>
        <button type="button" className="rest-btn" onClick={stop}>
          OK
        </button>
      </div>
    )
  }

  const left = Math.max(0, Math.ceil((endsAt - now) / 1000))
  const frac = total > 0 ? Math.min(1, Math.max(0, (endsAt - now) / (total * 1000))) : 0
  const R = 21
  const C = 2 * Math.PI * R
  return (
    <div className={`rest-bar${left <= 5 ? ' is-ending' : ''}`} role="timer" aria-label={`Rest ${fmt(left)} left`}>
      <div className="rest-ring" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="48" height="48">
          <circle cx="24" cy="24" r={R} className="rest-ring-track" />
          <circle cx="24" cy="24" r={R} className="rest-ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
        </svg>
      </div>
      <div className="rest-info">
        <span className="rest-time num">{fmt(left)}</span>
        <span className="rest-label">{label ? `Rest · ${label}` : 'Rest'}</span>
      </div>
      <div className="rest-actions">
        <button
          type="button"
          className="rest-btn"
          aria-label="15 seconds less"
          onClick={() => {
            add(-15)
            haptic()
          }}
        >
          −15
        </button>
        <button
          type="button"
          className="rest-btn"
          aria-label="15 seconds more"
          onClick={() => {
            add(15)
            haptic()
          }}
        >
          +15
        </button>
        <button type="button" className="rest-btn rest-btn-skip" onClick={stop}>
          Skip
        </button>
      </div>
    </div>
  )
}
