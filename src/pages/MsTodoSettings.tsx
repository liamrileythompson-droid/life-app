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
    ? 'Personal, Ministry, Work and Long term stay in step with the same lists in Microsoft To Do, on every phone or computer you connect. Changes made elsewhere show up here when you open Life. Repeat settings stay in Life.'
    : 'Keep your to-do lists in step with Microsoft To Do: use its home-screen widget, and see the same tasks on your computer. Only affects this device.'

  return (
    <>
      <Group title="Microsoft To Do" footnote={error && status === 'error' ? `${footnote}\n\nLast problem: ${error}` : footnote}>
        {!connected ? (
          <Row icon={IconCloud} label="Connect Microsoft To Do" chevron onClick={() => setAsking('connect')} />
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
                  toast(s.status === 'idle' ? 'Synced with Microsoft To Do' : s.status === 'signin' ? 'Please sign in again' : "Couldn't sync. Try again soon")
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
        title="Connect Microsoft To Do?"
        message="You'll sign in with your Microsoft account. Personal, Ministry, Work and Long term will then be kept in step with lists of the same name in Microsoft To Do, and anything already in those lists there will be added here."
        confirmLabel="Sign in"
        onConfirm={() => {
          connect().catch(() => toast("Couldn't open Microsoft sign-in"))
        }}
      />
      <Confirm
        open={asking === 'disconnect'}
        onClose={() => setAsking(null)}
        title="Disconnect Microsoft To Do?"
        message="Syncing stops. Your tasks stay in Life, and the copies in Microsoft To Do stay there too."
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
      <span>Microsoft To Do needs you to sign in again.</span>
      <button type="button" className="banner-btn" onClick={() => connect()}>
        Sign in
      </button>
    </div>
  )
}
