import { useRef, useState } from 'react'
import { Confirm } from '../components/overlays'
import { SortableList } from '../components/SortableList'
import { Group, PageHeader, Row } from '../components/ui'
import { IconCloud, IconExport, IconHabits, IconImport } from '../icons'
import { dateKey } from '../lib/date'
import { pickData, useStore, type Data, type PageId } from '../store'
import { HabitsEditor } from './HabitsEditor'
import { BAR_SLOTS, PAGES } from './registry'

const APP_VERSION = '0.1.0'

interface BackupFile {
  app: 'life-app'
  exportedAt: string
  data: Data
}

export function SettingsPage({ onToast }: { onToast: (msg: string) => void }) {
  const order = useStore((s) => s.tabOrder)
  const setOrder = useStore((s) => s.setTabOrder)
  const habitCount = useStore((s) => s.habits.length)
  const replaceAll = useStore((s) => s.replaceAll)

  const [habitsOpen, setHabitsOpen] = useState(false)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportBackup = () => {
    const file: BackupFile = { app: 'life-app', exportedAt: new Date().toISOString(), data: pickData(useStore.getState()) }
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `life-backup-${dateKey(new Date())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    onToast('Backup saved to Downloads')
  }

  const readBackup = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text()) as BackupFile
      if (parsed?.app !== 'life-app' || parsed.data?.schema !== 1) throw new Error('not a backup')
      setPending(parsed)
    } catch {
      onToast("That file isn't a Life backup")
    }
  }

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

      <Group title="Pages">
        <Row icon={IconHabits} label="Habits" detail={`${habitCount}`} chevron onClick={() => setHabitsOpen(true)} />
      </Group>

      <Group
        title="Sync & backup"
        footnote="Everything is saved on this phone and works offline. OneDrive sync arrives in a later build; until then, export a backup now and then."
      >
        <Row icon={IconCloud} label="OneDrive sync" detail="Not set up" disabled />
        <Row icon={IconExport} label="Export backup" chevron onClick={exportBackup} />
        <Row icon={IconImport} label="Restore from backup" chevron onClick={() => fileRef.current?.click()} />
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
          if (f) readBackup(f)
          e.target.value = ''
        }}
      />

      <HabitsEditor open={habitsOpen} onClose={() => setHabitsOpen(false)} />

      <Confirm
        open={!!pending}
        onClose={() => setPending(null)}
        title="Restore this backup?"
        message={
          pending
            ? `Everything on this phone will be replaced with the backup from ${new Date(pending.exportedAt).toLocaleString('en-AU', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}.`
            : ''
        }
        confirmLabel="Restore"
        destructive
        onConfirm={() => {
          if (pending) replaceAll(pending.data)
          onToast('Backup restored')
        }}
      />
    </div>
  )
}
