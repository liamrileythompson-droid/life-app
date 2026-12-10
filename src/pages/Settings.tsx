import { useRef, useState } from 'react'
import { Switch } from '../components/controls'
import { Confirm } from '../components/overlays'
import { SortableList } from '../components/SortableList'
import { Group, PageHeader, Row } from '../components/ui'
import { IconExport, IconGym, IconHabits, IconImport, IconPrayer, IconTasks } from '../icons'
import { dateKey } from '../lib/date'
import { checkForUpdate } from '../lib/pwa'
import { toast } from '../lib/toast'
import { barPagesOf, pickData, useStore, type Data, type PageId } from '../store'
import { useIsDesktop } from '../lib/desktop'
import { cx } from '../lib/util'
import { WorkoutsEditor } from './gym/WorkoutsEditor'
import { MsTodoSettings } from './MsTodoSettings'
import { HabitsEditor } from './HabitsEditor'
import { CategoriesEditor } from './prayer/PrayerPage'
import { ListsEditor } from './todo/ListsEditor'
import { BAR_SLOTS, PAGES } from './registry'

const APP_VERSION = '0.23.0'
const BUILT = new Date(__BUILD_TIME__).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** A full backup (replaces everything) or an import file (adds records). */
interface LifeFile {
  app: 'life-app'
  kind?: 'backup' | 'import'
  exportedAt?: string
  data: Partial<Data>
}

const COUNT_KEYS = ['tasks', 'prayers', 'people', 'stories', 'notes', 'reviews', 'familyReviews', 'homePlans'] as const
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function describe(data: Partial<Data>) {
  const parts = [
    data.tasks?.length && plural(data.tasks.length, 'task'),
    data.prayers?.length && plural(data.prayers.length, 'prayer'),
    data.people?.length && plural(data.people.length, 'person').replace('persons', 'people'),
    data.stories?.length && plural(data.stories.length, 'story').replace('storys', 'stories'),
    data.notes?.length && plural(data.notes.length, 'note'),
    data.reviews?.length && plural(data.reviews.length, 'personal review'),
    data.familyReviews?.length && plural(data.familyReviews.length, 'family review'),
    data.homePlans?.length && plural(data.homePlans.length, 'home plan'),
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : 'nothing new'
}

export function SettingsPage() {
  const order = useStore((s) => s.tabOrder)
  const setOrder = useStore((s) => s.setTabOrder)
  const habitCount = useStore((s) => s.habits.length)
  const workoutCount = useStore((s) => s.workouts.length)
  const hiddenPages = useStore((s) => s.hiddenPages)
  const setPageHidden = useStore((s) => s.setPageHidden)
  const listCount = useStore((s) => s.lists.length)
  const hiddenLists = useStore((s) => s.lists.filter((l) => l.hidden).length)
  const categoryCount = useStore((s) => s.prayerCategories.length)
  const replaceAll = useStore((s) => s.replaceAll)
  const importRecords = useStore((s) => s.importRecords)

  const [habitsOpen, setHabitsOpen] = useState(false)
  const [workoutsOpen, setWorkoutsOpen] = useState(false)
  const [listsOpen, setListsOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  const shown = order.filter((p) => !hiddenPages.includes(p))
  const barChoice = useStore((s) => s.barPages)
  const setBarPages = useStore((s) => s.setBarPages)
  const desktop = useIsDesktop()
  const onBar = barPagesOf({ tabOrder: order, hiddenPages, barPages: barChoice })
  const toggleBar = (id: PageId) => {
    if (onBar.includes(id)) {
      setBarPages(onBar.filter((p) => p !== id))
      return
    }
    if (onBar.length >= BAR_SLOTS) {
      toast(`The bar holds ${BAR_SLOTS} pages. Take one off first.`)
      return
    }
    setBarPages([...onBar, id])
  }
  const [pending, setPending] = useState<LifeFile | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportBackup = async () => {
    const file: LifeFile = { app: 'life-app', kind: 'backup', exportedAt: new Date().toISOString(), data: pickData(useStore.getState()) }
    const json = JSON.stringify(file, null, 2)
    const name = `life-backup-${dateKey(new Date())}.json`

    // Prefer the phone's share menu (Save to Files, OneDrive, Drive). iPhone home-screen apps can't download files.
    const shareFile = new File([json], name, { type: 'application/json' })
    if (navigator.canShare?.({ files: [shareFile] })) {
      try {
        await navigator.share({ files: [shareFile], title: 'Life backup' })
        toast('Backup shared')
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return // closed the share menu
        // Anything else: fall through to a normal download.
      }
    }

    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Backup saved to Downloads')
  }

  const readFile = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text()) as LifeFile
      if (parsed?.app !== 'life-app' || typeof parsed.data !== 'object') throw new Error('not ours')
      if (parsed.kind !== 'import' && parsed.data.schema !== 1) throw new Error('unknown backup')
      setPending(parsed)
    } catch {
      toast("That file isn't a Life backup or import file")
    }
  }

  const isImport = pending?.kind === 'import'

  return (
    <div className="page">
      <PageHeader title="Settings" />

      <Group
        title="Pages"
        footnote={desktop ? `Switch off the pages you don't use, and drag to reorder them. Hidden pages keep their data.` : `Tap On bar / In More to choose which pages sit on the bar (up to ${BAR_SLOTS}); the rest are under More, along with Settings. Drag to reorder. Switch off pages you don't use; they keep their data.`}
      >
        <SortableList<PageId>
          ids={order}
          onReorder={setOrder}
          renderItem={(id) => {
            const P = PAGES[id]
            const off = hiddenPages.includes(id)
            return (
              <>
                <span className={cx('sortable-label is-static', off && 'is-dim')}>
                  <span className="row-icon">
                    <P.icon size={22} />
                  </span>
                  {P.label}
                </span>
                {!desktop && !off && (
                  <button
                    type="button"
                    className={cx('bar-chip', onBar.includes(id) && 'is-on')}
                    aria-pressed={onBar.includes(id)}
                    onClick={() => toggleBar(id)}
                  >
                    {onBar.includes(id) ? 'On bar' : 'In More'}
                  </button>
                )}
                <span className="sortable-switch">
                  <Switch
                    checked={!off}
                    label={`Show ${P.label}`}
                    onChange={(show) => {
                      if (!show && shown.length <= 1) {
                        toast('Keep at least one page showing')
                        return
                      }
                      setPageHidden(id, !show)
                    }}
                  />
                </span>
              </>
            )
          }}
        />
      </Group>

      <Group title="Customise">
        <Row
          icon={IconTasks}
          label="To-do lists"
          detail={hiddenLists ? `${listCount - hiddenLists} of ${listCount} shown` : `${listCount}`}
          chevron
          onClick={() => setListsOpen(true)}
        />
        <Row icon={IconPrayer} label="Prayer categories" detail={`${categoryCount}`} chevron onClick={() => setCategoriesOpen(true)} />
        <Row icon={IconHabits} label="Habits" detail={`${habitCount}`} chevron onClick={() => setHabitsOpen(true)} />
        <Row icon={IconGym} label="Gym workouts" detail={`${workoutCount}`} chevron onClick={() => setWorkoutsOpen(true)} />
      </Group>

      <MsTodoSettings />

      <Group
        title="Backup"
        footnote="Everything is saved on this device and works offline. A backup file is a snapshot you can keep anywhere; Import file adds or restores from one."
      >
        <Row icon={IconExport} label="Export backup" chevron onClick={exportBackup} />
        <Row icon={IconImport} label="Import file" chevron onClick={() => fileRef.current?.click()} />
      </Group>

      <Group title="About" footnote="The app updates itself when you open it. If something looks out of date, tap Check for updates.">
        <Row label="Version" detail={`${APP_VERSION} · ${__BUILD_ID__}`} />
        <Row label="Built" detail={BUILT} />
        <Row
          label="Check for updates"
          chevron
          onClick={async () => {
            const r = await checkForUpdate()
            if (r === 'updating') toast('Updating… the app will reload in a moment')
            else if (r === 'latest') toast("You're on the latest version")
            else if (r === 'offline') toast("Couldn't check. Are you online?")
            else toast('Updates are checked when the app is installed')
          }}
        />
      </Group>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="file-input-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) readFile(f)
          e.target.value = ''
        }}
      />

      <HabitsEditor open={habitsOpen} onClose={() => setHabitsOpen(false)} />
      <WorkoutsEditor open={workoutsOpen} onClose={() => setWorkoutsOpen(false)} />
      <ListsEditor open={listsOpen} onClose={() => setListsOpen(false)} />
      <CategoriesEditor open={categoriesOpen} onClose={() => setCategoriesOpen(false)} />

      <Confirm
        open={!!pending}
        onClose={() => setPending(null)}
        title={isImport ? 'Add from this file?' : 'Restore this backup?'}
        message={
          !pending
            ? ''
            : isImport
              ? `Adds ${describe(pending.data)}. Nothing already here is changed, and anything already imported is skipped.`
              : `Everything on this phone will be replaced with the backup from ${new Date(pending.exportedAt ?? 0).toLocaleString('en-AU', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}.`
        }
        confirmLabel={isImport ? 'Add' : 'Restore'}
        destructive={!isImport}
        onConfirm={() => {
          if (!pending) return
          if (isImport) {
            const added = importRecords(pending.data)
            const total = COUNT_KEYS.reduce((n, k) => n + added[k], 0)
            toast(total ? `Added ${describe(Object.fromEntries(COUNT_KEYS.map((k) => [k, Array(added[k]).fill(0)])))}` : 'Already imported')
          } else {
            replaceAll(pending.data as Data)
            toast('Backup restored')
          }
        }}
      />
    </div>
  )
}
