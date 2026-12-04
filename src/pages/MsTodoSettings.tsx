import { useState } from 'react'
import { Confirm } from '../components/overlays'
import { Button, Group, Row } from '../components/ui'
import { IconCloud, IconTasks } from '../icons'
import { toast } from '../lib/toast'
import { connect, disconnect, syncNow } from '../sync/client'
import { readAutoLog, useSync } from '../sync/state'

function ago(ts: number | null) {
  if (!ts) return null
  const mins = Math.round((Date.now() - ts) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} hr ago`
  return new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

/** Settings → Sync with Microsoft. Off unless this device connects it. */
export function MsTodoSettings() {
  const { connected, account, status, lastSync, lastDocSync, docSynced, error } = useSync()
  const [asking, setAsking] = useState<'connect' | 'disconnect' | null>(null)
  const [busy, setBusy] = useState(false)

  const needsSignIn = connected && (status === 'signin' || (!docSynced && status === 'error' && /401|403|consent|permission/i.test(error ?? '')))
  const state = (when: number | null, ok: boolean) =>
    status === 'syncing' ? 'Syncing…' : needsSignIn ? 'Needs sign-in' : status === 'error' ? "Couldn't sync" : ok && when ? `Synced ${ago(when)}` : 'Waiting…'

  return (
    <>
      <Group
        title="Sync with Microsoft"
        footnote={
          connected
            ? `To-do lists sync through Microsoft To Do; everything else (prayer, habits, stories, reading, gym, church) through OneDrive. Syncs automatically when you open Life, after you make changes, and every few minutes while it's open.${status === 'error' && error && !needsSignIn ? `\n\nLast problem: ${error}` : ''}`
            : 'Keeps everything in Life the same on your phone and computer, and lets you use the Microsoft To Do widget. Free with your Microsoft account. Only affects this device.'
        }
      >
        {!connected ? (
          <Row icon={IconCloud} label="Connect Microsoft account" chevron onClick={() => setAsking('connect')} />
        ) : (
          <>
            <Row icon={IconCloud} label="Account" detail={account ?? ''} />
            <Row icon={IconTasks} label="To-do lists" detail={state(lastSync, true)} />
            <Row icon={IconCloud} label="Everything else" detail={state(lastDocSync, docSynced)} />
            <Row icon={IconCloud} label="Stays signed in" detail={renewal()} />
            {!needsSignIn && (
              <Row
                label="Sync now"
                chevron
                disabled={busy || status === 'syncing'}
                onClick={async () => {
                  setBusy(true)
                  await syncNow()
                  setBusy(false)
                  const s = useSync.getState()
                  toast(s.status === 'idle' ? 'Everything is synced' : s.status === 'signin' ? 'Please sign in to finish setup' : "Couldn't sync. Try again soon")
                }}
              />
            )}
            <Row label="Disconnect" tone="danger" onClick={() => setAsking('disconnect')} />
          </>
        )}
      </Group>

      {needsSignIn && (
        <div className="sync-action">
          <Button variant="primary" block onClick={() => connect().catch(() => toast("Couldn't open Microsoft sign-in"))}>
            Sign in to finish setup
          </Button>
          <p className="group-footnote">Microsoft needs you to allow Life to use its OneDrive folder (and keep using To Do). It's one sign-in, then syncing carries on by itself.</p>
        </div>
      )}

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
          disconnect().then(() => toast('Disconnected from Microsoft'))
        }}
      />
    </>
  )
}

/** Shown on To-do only when the connection needs a fresh sign-in. */
/** The last automatic renewal, in words (Microsoft allows a web app 24 hours per sign-in). */
function renewal() {
  const log = readAutoLog()
  if (!log) return 'On'
  const when = new Date(log.at)
  const at = when.toDateString() === new Date().toDateString() ? when.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) : when.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
  if (log.result === 'renewed') return `Renewed ${at}`
  if (log.result === 'trying') return 'Renewing…'
  if (log.result === 'refused') return `Microsoft forgot this device (${at})`
  return `Couldn't renew (${at})`
}

export function MsTodoBanner() {
  const status = useSync((s) => s.status)
  const connected = useSync((s) => s.connected)
  if (!connected || status !== 'signin') return null
  return (
    <div className="banner">
      <IconCloud size={20} />
      <span>
        Microsoft signed this device out. Sign in once and choose <strong>Yes</strong> to “Stay signed in”, and it will renew by itself from then on.
      </span>
      <button type="button" className="banner-btn" onClick={() => connect()}>
        Sign in
      </button>
    </div>
  )
}
