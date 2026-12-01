import { useState } from 'react'
import { Confirm } from '../components/overlays'
import { Group, Row } from '../components/ui'
import { IconCloud } from '../icons'
import { toast } from '../lib/toast'
import { connect, disconnect, syncNow } from '../sync/client'
import { useSync } from '../sync/state'

function ago(ts: number | null) {
  if (!ts) return 'Not yet'
  const mins = Math.round((Date.now() - ts) / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} hr ago`
  return new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

/** Settings → Microsoft To Do. Off unless this phone connects it. */
export function MsTodoSettings() {
  const { connected, account, status, lastSync, error } = useSync()
  const [asking, setAsking] = useState<'connect' | 'disconnect' | null>(null)
  const [busy, setBusy] = useState(false)

  const footnote = connected
    ? 'Everything in Life stays in step on every phone or computer you connect. To-do lists sync through Microsoft To Do (so its widget works); Prayer, Habits, Stories, Reading, Gym and Church sync through a private Life folder in your OneDrive. Changes made elsewhere show up here when you open Life.'
    : 'Keep all of Life in step across your phone and computer, and use the Microsoft To Do widget. Free with your Microsoft account. Only affects this device.'

  return (
    <>
      <Group title="Sync with Microsoft" footnote={error && status === 'error' ? `${footnote}\n\nLast problem: ${error}` : footnote}>
        {!connected ? (
          <Row icon={IconCloud} label="Connect Microsoft account" chevron onClick={() => setAsking('connect')} />
        ) : (
          <>
            <Row icon={IconCloud} label="Connected" detail={account ?? ''} />
            <Row
              label="Last synced"
              detail={
                status === 'syncing'
                  ? 'Syncing…'
                  : status === 'signin'
                    ? 'Sign-in needed'
                    : status === 'error'
                      ? "Couldn't sync"
                      : ago(lastSync)
              }
            />
            {status === 'signin' ? (
              <Row label="Sign in again" chevron onClick={() => connect()} />
            ) : (
              <Row
                label="Sync now"
                chevron
                disabled={busy || status === 'syncing'}
                onClick={async () => {
                  setBusy(true)
                  await syncNow()
                  setBusy(false)
                  const s = useSync.getState()
                  toast(s.status === 'idle' ? 'Everything is synced' : s.status === 'signin' ? 'Please sign in again' : "Couldn't sync. Try again soon")
                }}
              />
            )}
            <Row label="Disconnect" tone="danger" onClick={() => setAsking('disconnect')} />
          </>
        )}
      </Group>

      <Confirm
        open={asking === 'connect'}
        onClose={() => setAsking(null)}
        title="Connect your Microsoft account?"
        message="You'll sign in with your Microsoft account. Your to-do lists sync with Microsoft To Do, and everything else syncs through a Life folder in your OneDrive (Life can only see that folder). Anything already there is merged with what's on this device."
        confirmLabel="Sign in"
        onConfirm={() => {
          connect().catch(() => toast("Couldn't open Microsoft sign-in"))
        }}
      />
      <Confirm
        open={asking === 'disconnect'}
        onClose={() => setAsking(null)}
        title="Disconnect Microsoft?"
        message="Syncing stops on this device. Everything stays in Life here, and the copies in Microsoft To Do and OneDrive stay there too."
        confirmLabel="Disconnect"
        destructive
        onConfirm={() => {
          disconnect().then(() => toast('Disconnected from Microsoft To Do'))
        }}
      />
    </>
  )
}

/** Shown on To-do only when the connection needs a fresh sign-in. */
export function MsTodoBanner() {
  const status = useSync((s) => s.status)
  const connected = useSync((s) => s.connected)
  if (!connected || status !== 'signin') return null
  return (
    <div className="banner">
      <IconCloud size={20} />
      <span>Sync needs you to sign in to Microsoft again.</span>
      <button type="button" className="banner-btn" onClick={() => connect()}>
        Sign in
      </button>
    </div>
  )
}
