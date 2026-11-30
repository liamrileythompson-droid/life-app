import { useRef, useState } from 'react'
import { Switch } from '../components/controls'
import { Confirm } from '../components/overlays'
import { SortableList } from '../components/SortableList'
import { Group, PageHeader, Row } from '../components/ui'
import { IconCloud, IconExport, IconGym, IconHabits, IconImport } from '../icons'
import { dateKey } from '../lib/date'
import { toast } from '../lib/toast'
import { pickData, useStore, type Data, type PageId } from '../store'
import { WorkoutsEditor } from './gym/WorkoutsEditor'
import { HabitsEditor } from './HabitsEditor'
import { BAR_SLOTS, PAGES } from './registry'

const APP_VERSION = '0.3.0'

/** A full backup (replaces everything) or an import file (adds records). */
interface LifeFile {
  app: 'life-app'
  kind?: 'backup' | 'import'
  exportedAt?: string
  data: Partial<Data>
}

const COUNT_KEYS = ['tasks', 'prayers', 'people', 'stories'] as const
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function describe(data: Partial<Data>) {
  const parts = [
    data.tasks?.length && plural(data.tasks.length, 'task'),
    data.prayers?.length && plural(data.prayers.length, 'prayer'),
    data.people?.length && plural(data.people.length, 'person').replace('persons', 'people'),
    data.stories?.length && plural(data.stories.length, 'story').replace('storys', 'stories'),
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : 'nothing new'
}

export function SettingsPage() {
  const order = useStore((s) => s.tabOrder)
  const setOrder = useStore((s) => s.setTabOrder)
  const habitCount = useStore((s) => s.habits.length)
  const workoutCount = useStore((s) => s.workouts.length)
  const longTerm = useStore((s) => s.longTermEnabled)
  const setLongTerm = useStore((s) => s.setLongTermEnabled)
  const replaceAll = useStore((s) => s.replaceAll)
  const importRecords = useStore((s) => s.importRecords)

  const [habitsOpen, setHabitsOpen] = useState(false)
  const [workoutsOpen, setWorkoutsOpen] = useState(false)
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
        title="Tab bar"
        footnote={`Drag to reorder. The first ${BAR_SLOTS} show on the bar; any others go under More. Settings always stays bottom right.`}
      >
        <SortableList<PageId>
          ids={order}
          onReorder={setOrder}
          dividerAt={order.length > BAR_SLOTS ? { index: BAR_SLOTS, label: 'In More' } : undefined}
          renderItem={(id) => {
            const P = PAGES[id]
            return (
              <span className="sortable-label is-static">
                <span className="row-icon">
                  <P.icon size={22} />
                </span>
                {P.label}
              </span>
            )
          }}
        />
      </Group>

      <Group title="To-do" footnote="Turning a list off hides it everywhere. Its tasks are kept and come back when you turn it on.">
        <Row label="Long term list" detail={<Switch checked={longTerm} onChange={setLongTerm} label="Long term list" />} />
      </Group>

      <Group title="Pages">
        <Row icon={IconHabits} label="Habits" detail={`${habitCount}`} chevron onClick={() => setHabitsOpen(true)} />
        <Row icon={IconGym} label="Gym workouts" detail={`${workoutCount}`} chevron onClick={() => setWorkoutsOpen(true)} />
      </Group>

      <Group
        title="Sync & backup"
        footnote="Everything is saved on this phone and works offline. Export a backup now and then and save it to OneDrive. To restore, use Import file and pick it from OneDrive."
      >
        <Row icon={IconCloud} label="OneDrive sync" detail="Not set up" disabled />
        <Row icon={IconExport} label="Export backup" chevron onClick={exportBackup} />
        <Row icon={IconImport} label="Import file" chevron onClick={() => fileRef.current?.click()} />
      </Group>

      <Group title="About">
        <Row label="Version" detail={APP_VERSION} />
      </Group>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) readFile(f)
          e.target.value = ''
        }}
      />

      <HabitsEditor open={habitsOpen} onClose={() => setHabitsOpen(false)} />
      <WorkoutsEditor open={workoutsOpen} onClose={() => setWorkoutsOpen(false)} />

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
