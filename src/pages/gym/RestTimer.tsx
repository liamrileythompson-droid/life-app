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
    lockTrack.play(seconds, label)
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
    lockTrack.play(next, get().label)
  },
  stop: () => {
    set({ endsAt: null, doneAt: null })
    lockTrack.stop()
    void keepAwake(false)
  },
}))

/* ---------- Beep when the phone is locked ----------
 * A web app's code is paused while the phone is locked, so a timer can't make a sound then.
 * Media keeps playing, though: so the rest is played as an audio track, near-silent until
 * the end, then the chime. Android shows it on the lock screen with a Skip button.
 * Setting kept on this device only ('life.restLockSound'); on by default.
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

const RATE = 8000
/** An 8-bit mono WAV: `wait` seconds of near-silence, then the chime three times. */
function restWav(wait: number): Blob {
  const chimeLen = 3.2
  const n = Math.ceil((wait + chimeLen) * RATE)
  const buf = new ArrayBuffer(44 + n)
  const v = new DataView(buf)
  const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + n, true)
  str(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, RATE, true)
  v.setUint32(28, RATE, true)
  v.setUint16(32, 1, true)
  v.setUint16(34, 8, true)
  str(36, 'data')
  v.setUint32(40, n, true)
  const bytes = new Uint8Array(buf, 44)
  const start = Math.floor(wait * RATE)
  // Near-silence, not true silence, so the phone treats it as something playing.
  for (let i = 0; i < start; i++) bytes[i] = 128 + (i % 2)
  for (let i = start; i < n; i++) {
    const t = (i - start) / RATE
    const rep = t % 1.05
    let x = 0
    for (const [k, f] of [880, 1318.5].entries()) {
      const tt = rep - k * 0.16
      if (tt > 0 && tt < 0.5) x += Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt * 7) * Math.min(1, tt * 60)
    }
    bytes[i] = Math.max(0, Math.min(255, Math.round(128 + x * 70)))
  }
  return new Blob([buf], { type: 'audio/wav' })
}

const lockTrack = (() => {
  let el: HTMLAudioElement | null = null
  let url: string | null = null
  const clear = () => {
    if (url) URL.revokeObjectURL(url)
    url = null
  }
  const ms = () => (typeof navigator !== 'undefined' ? navigator.mediaSession : undefined)
  return {
    playing: () => !!el && !el.paused && !el.ended,
    play(seconds: number, label: string) {
      if (!lockSoundOn()) return
      try {
        el ??= new Audio()
        el.pause()
        clear()
        url = URL.createObjectURL(restWav(seconds))
        el.src = url
        el.onended = () => {
          clear()
          const m = ms()
          if (m) m.playbackState = 'none'
        }
        void el.play().catch(() => {})
        const m = ms()
        if (m) {
          m.metadata = new MediaMetadata({ title: 'Rest timer', artist: label || 'Gym', album: 'Life' })
          m.playbackState = 'playing'
          const skip = () => useRest.getState().stop()
          for (const a of ['pause', 'stop', 'nexttrack'] as MediaSessionAction[]) {
            try {
              m.setActionHandler(a, skip)
            } catch {
              /* unsupported action */
            }
          }
        }
      } catch {
        /* no media playback */
      }
    },
    stop() {
      if (!el) return
      el.pause()
      el.removeAttribute('src')
      el.load()
      clear()
      const m = ms()
      if (m) m.playbackState = 'none'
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
/** Browsers only allow sound after a tap, so the audio is woken on the tap that starts the timer. */
function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* no audio */
  }
}

function chime() {
  try {
    if (!ctx) return
    const t0 = ctx.currentTime + 0.02
    for (const [i, freq] of [880, 1318.5].entries()) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const t = t0 + i * 0.16
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.5)
    }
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
    // The track plays its own chime; only chime here when it isn't playing.
    if (document.visibilityState === 'visible' && !lockTrack.playing()) chime()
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
