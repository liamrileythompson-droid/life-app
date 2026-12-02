import { useState } from 'react'
import { Chip, ChipRow, Segmented, Stepper } from '../../components/controls'
import { Sheet } from '../../components/overlays'
import { Button, Empty, PageHeader, TextField } from '../../components/ui'
import { IconChevron, IconPlus, IconReview } from '../../icons'
import { toast } from '../../lib/toast'
import { entryId, useStore, type Review, type ReviewKind, type ReviewPeriod } from '../../store'
import { reviewOrder } from '../../store/reviewTemplates'
import { allowFamily, joinFamily, shareFamily, stopFamily, syncNow } from '../../sync/client'
import { useSync } from '../../sync/state'
import { SidePanel } from '../../components/SidePanel'
import { useIsDesktop } from '../../lib/desktop'
import { cx } from '../../lib/util'
import { periodLabel, ReviewDoc, ReviewScreen } from './ReviewScreen'

const KIND_KEY = 'life.reviewsKind'
const readKind = (): ReviewKind => {
  try {
    return localStorage.getItem(KIND_KEY) === 'family' ? 'family' : 'personal'
  } catch {
    return 'personal'
  }
}

const currentQuarter = () => {
  const d = new Date()
  return { year: d.getFullYear(), quarter: Math.floor(d.getMonth() / 3) + 1 }
}

export function ReviewsPage() {
  const [kind, setKindState] = useState<ReviewKind>(readKind)
  const reviews = useStore((s) => (kind === 'family' ? s.familyReviews : s.reviews))
  const entries = useStore((s) => (kind === 'family' ? s.familyEntries : s.reviewEntries))
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const setKind = (k: ReviewKind) => {
    setKindState(k)
    setOpenId(null)
    try {
      localStorage.setItem(KIND_KEY, k)
    } catch {
      /* private mode */
    }
  }

  const desktop = useIsDesktop()
  const sorted = [...reviews].sort((a, b) => reviewOrder(b) - reviewOrder(a))
  const years = [...new Set(sorted.map((r) => r.year))]
  const written = (r: Review) => r.sections.filter((s) => entries.find((e) => e.id === entryId(r.id, s.id))?.text.trim()).length
  const { year, quarter } = currentQuarter()
  const latest = sorted[0]
  // On a computer one review is always open beside the list (the latest, until you pick another).
  const shownId = desktop ? (sorted.some((r) => r.id === openId) ? openId : latest?.id ?? null) : openId

  const header = (
    <PageHeader
      title="Reviews"
      subtitle={latest ? `Latest: ${latest.period === 'year' ? `${latest.year} annual` : `${latest.year} Q${latest.quarter}`}` : 'Quarterly and annual reviews'}
      actions={
        <Button variant="primary" icon={IconPlus} className="head-add" onClick={() => setCreating(true)}>
          New
        </Button>
      }
    />
  )

  const list =
    sorted.length === 0 ? (
      <Empty
        icon={IconReview}
        title={kind === 'family' ? 'No family reviews yet' : 'No reviews yet'}
        text={`Tap New to start your ${year} Q${quarter} review. Each review starts from the one before, so your roles and questions carry over. To bring in past reviews, use Settings → Import file.`}
      />
    ) : (
      years.map((y) => (
        <section key={y} className="group">
          <h2 className="group-title">{y}</h2>
          <div className="group-card">
            {sorted
              .filter((r) => r.year === y)
              .map((r) => (
                <button key={r.id} type="button" data-nav className={cx('row', desktop && r.id === shownId && 'is-current')} onClick={() => setOpenId(r.id)}>
                  <span className="row-label">
                    {r.period === 'year' ? 'Annual review' : `Q${r.quarter} review`}
                    <span className="row-sub">{periodLabel(r)}</span>
                  </span>
                  <span className="row-detail num">
                    {written(r)} of {r.sections.length}
                  </span>
                  {!desktop && <IconChevron size={20} className="row-chevron" />}
                </button>
              ))}
          </div>
        </section>
      ))
    )

  const tabs = (
    <Segmented<ReviewKind>
      label="Whose reviews"
      value={kind}
      onChange={setKind}
      options={[
        { value: 'personal', label: 'Personal' },
        { value: 'family', label: 'Family' },
      ]}
    />
  )

  const newSheet = (
    <NewReviewSheet
      open={creating}
      kind={kind}
      onClose={() => setCreating(false)}
      onOpen={(id) => {
        setCreating(false)
        setOpenId(id)
      }}
    />
  )

  if (desktop) {
    return (
      <div className="reviews-desk">
        <SidePanel id="reviews-list" label="Reviews" width={340} min={260} max={560} className="reviews-side">
          {header}
          {tabs}
          {kind === 'family' && <FamilyCard />}
          {list}
        </SidePanel>
        <main className="reviews-main">
          {shownId ? (
            <ReviewDoc key={kind} kind={kind} id={shownId} onOpen={setOpenId} onDeleted={() => setOpenId(null)} />
          ) : (
            <div className="reviews-none">
              <Empty icon={IconReview} title="Nothing open" text="Start a review with New, or pick one on the left." />
            </div>
          )}
        </main>
        {newSheet}
      </div>
    )
  }

  return (
    <div className="page">
      {header}
      {tabs}
      {kind === 'family' && <FamilyCard />}
      {list}
      {newSheet}
      <ReviewScreen kind={kind} id={openId} onClose={() => setOpenId(null)} onOpen={setOpenId} />
    </div>
  )
}

function NewReviewSheet({ open, kind, onClose, onOpen }: { open: boolean; kind: ReviewKind; onClose: () => void; onOpen: (id: string) => void }) {
  const reviews = useStore((s) => (kind === 'family' ? s.familyReviews : s.reviews))
  const create = useStore((s) => s.createReview)
  const now = currentQuarter()
  const [period, setPeriod] = useState<ReviewPeriod>('quarter')
  const [year, setYear] = useState(now.year)
  const [quarter, setQuarter] = useState(now.quarter)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setPeriod('quarter')
      setYear(now.year)
      setQuarter(now.quarter)
    }
  }
  const existing = reviews.find((r) => r.period === period && r.year === year && (period === 'year' || r.quarter === quarter))
  const earlier = reviews
    .filter((r) => r.period === period && reviewOrder(r) < reviewOrder({ period, year, quarter }))
    .sort((a, b) => reviewOrder(b) - reviewOrder(a))[0]
  const name = period === 'year' ? `${year} annual review` : `${year} Q${quarter} review`

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={kind === 'family' ? 'New family review' : 'New review'}
      footer={
        <div className="btn-pair">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => onOpen(existing ? existing.id : create(kind, period, year, period === 'year' ? null : quarter))}>
            {existing ? 'Open' : 'Start'}
          </Button>
        </div>
      }
    >
      <div className="stack">
        <Segmented<ReviewPeriod>
          label="Kind of review"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'quarter', label: 'Quarterly' },
            { value: 'year', label: 'Annual' },
          ]}
        />
        <div className="row-plain">
          <span className="mini-label">Year</span>
          <Stepper value={year} onChange={setYear} min={2015} max={now.year + 1} label="Year" />
        </div>
        {period === 'quarter' && (
          <ChipRow>
            {[1, 2, 3, 4].map((q) => (
              <Chip key={q} selected={quarter === q} onClick={() => setQuarter(q)}>
                Q{q}
              </Chip>
            ))}
          </ChipRow>
        )}
        <p className="sheet-text">
          {existing
            ? `You already have a ${name}.`
            : earlier
              ? `Starts from your ${earlier.period === 'year' ? `${earlier.year} annual review` : `${earlier.year} Q${earlier.quarter} review`}: same ${kind === 'family' ? 'areas' : 'roles, people and questions'}, with what you wrote last time beside each one.`
              : kind === 'family'
                ? 'Starts with the 13 family areas. Add, rename or remove any of them as you go.'
                : 'Starts with roles, life topics and commitments. Add, rename or remove any of them as you go.'}
        </p>
      </div>
    </Sheet>
  )
}

/* ---------- Sharing the family review ---------- */

function FamilyCard() {
  const connected = useSync((s) => s.connected)
  const family = useSync((s) => s.family)
  const status = useSync((s) => s.familyStatus)
  const error = useSync((s) => s.familyError)
  const last = useSync((s) => s.lastFamilySync)
  const [mode, setMode] = useState<'share' | 'join' | null>(null)
  const [email, setEmail] = useState('')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      const s = useSync.getState()
      if (s.familyStatus === 'consent') toast('One more step: allow sharing')
      else if (s.familyStatus === 'error') toast(s.familyError ?? "Couldn't connect")
      else toast(ok)
      setMode(null)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!connected) {
    return (
      <div className="card family-card">
        <h2 className="card-title">Share the family review</h2>
        <p className="family-text">
          The family review can be shared between two Microsoft accounts, so you can both see and edit it. First turn on sync on each phone: Settings → Sync with
          Microsoft. Until then, family reviews stay on this phone.
        </p>
      </div>
    )
  }

  if (family) {
    return (
      <div className="card family-card">
        <h2 className="card-title">{family.role === 'owner' ? `Shared with ${family.with ?? 'one person'}` : `Shared by ${family.with ?? 'your spouse'}`}</h2>
        {status === 'consent' ? (
          <>
            <p className="family-text">Microsoft needs you to allow Life to open the shared family file. It's a one-time step.</p>
            <Button variant="primary" block onClick={() => allowFamily()}>
              Allow sharing
            </Button>
          </>
        ) : (
          <p className="family-text">
            {status === 'syncing' ? 'Syncing…' : status === 'error' ? error : last ? 'Synced. You both see and edit the same family reviews.' : 'Waiting to sync…'}
          </p>
        )}
        <div className="btn-pair">
          <Button onClick={() => run(() => syncNow(), 'Family review synced')} disabled={busy}>
            Sync now
          </Button>
          <Button variant="ghost" onClick={() => run(() => stopFamily(), family.role === 'owner' ? 'Stopped sharing' : 'Unlinked')} disabled={busy}>
            {family.role === 'owner' ? 'Stop sharing' : 'Unlink'}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="card family-card">
      <h2 className="card-title">Share the family review</h2>
      <p className="family-text">
        One family review file, kept in the sharer's OneDrive and shared with just one other Microsoft account. Nobody else can open it, even with the link. One of
        you taps Share mine; the other taps Join.
      </p>
      {mode === null && (
        <div className="btn-pair">
          <Button variant="primary" onClick={() => setMode('share')}>
            Share mine
          </Button>
          <Button onClick={() => setMode('join')}>Join</Button>
        </div>
      )}
      {mode === 'share' && (
        <div className="stack">
          <TextField
            label="Their Microsoft account email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@outlook.com"
          />
          <div className="btn-pair">
            <Button onClick={() => setMode(null)}>Cancel</Button>
            <Button variant="primary" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} onClick={() => run(() => shareFamily(email), 'Shared. Ask them to tap Join')}>
              Share
            </Button>
          </div>
          <p className="fine-print">Microsoft emails them an invitation. Then, on their phone: Reviews → Family → Join.</p>
        </div>
      )}
      {mode === 'join' && (
        <div className="stack">
          <p className="family-text">Life looks for the family review shared with this Microsoft account. If it can't find it, paste the link from the invitation email.</p>
          <TextField label="Link from the email (optional)" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://1drv.ms/…" />
          <div className="btn-pair">
            <Button onClick={() => setMode(null)}>Cancel</Button>
            <Button variant="primary" disabled={busy} onClick={() => run(() => joinFamily(link), 'Joined the family review')}>
              Join
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
