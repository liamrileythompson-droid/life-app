import { useState, type ReactNode } from 'react'
import { Switch } from './controls'
import { Confirm, Screen, Sheet } from './overlays'
import { SortableList } from './SortableList'
import { Button, TextField } from './ui'
import { IconPlus } from '../icons'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'

export interface NamedItem {
  id: string
  name: string
  hidden?: boolean
}

interface Props {
  open: boolean
  onClose: () => void
  title: string
  hint: string
  noun: string // "list", "category"
  items: NamedItem[]
  onReorder: (ids: string[]) => void
  onRename: (id: string, name: string) => void
  onAdd: (name: string) => void
  onDelete: (id: string) => void
  /** Why an item can't be deleted, if it can't. */
  deleteBlocked?: (item: NamedItem) => string | null
  deleteMessage: (item: NamedItem) => string
  /** Show a show/hide switch on each row. */
  onToggleHidden?: (id: string, hidden: boolean) => void
  /** Extra settings shown above the list. */
  header?: ReactNode
}

/** Reorder, rename, show/hide, add and delete a list of named things. */
export function NamedListEditor(p: Props) {
  const [editing, setEditing] = useState<NamedItem | 'new' | null>(null)
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState(false)

  const current = editing && editing !== 'new' ? p.items.find((i) => i.id === editing.id) : undefined
  const visibleCount = p.items.filter((i) => !i.hidden).length

  const openEdit = (item: NamedItem) => {
    setEditing(item)
    setName(item.name)
  }
  const save = () => {
    if (!name.trim()) return
    if (current) p.onRename(current.id, name.trim())
    else p.onAdd(name.trim())
    setEditing(null)
  }
  const blocked = current ? p.deleteBlocked?.(current) ?? null : null

  return (
    <Screen
      open={p.open}
      onClose={p.onClose}
      title={p.title}
      footer={
        <Button
          variant="primary"
          block
          icon={IconPlus}
          onClick={() => {
            setEditing('new')
            setName('')
          }}
        >
          Add {p.noun}
        </Button>
      }
    >
      {p.header}
      <p className="screen-hint">{p.hint}</p>
      <div className="group-card">
        <SortableList
          ids={p.items.map((i) => i.id)}
          onReorder={p.onReorder}
          renderItem={(id) => {
            const item = p.items.find((i) => i.id === id)!
            return (
              <>
                <button type="button" className={cx('sortable-label', item.hidden && 'is-dim')} onClick={() => openEdit(item)}>
                  {item.name}
                  {item.hidden && <span className="row-tag">Hidden</span>}
                </button>
                {p.onToggleHidden && (
                  <span className="sortable-switch">
                    <Switch
                      checked={!item.hidden}
                      label={`Show ${item.name}`}
                      onChange={(show) => {
                        if (!show && visibleCount <= 1) {
                          toast(`Keep at least one ${p.noun} showing`)
                          return
                        }
                        p.onToggleHidden!(item.id, !show)
                      }}
                    />
                  </span>
                )}
              </>
            )
          }}
        />
      </div>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={current ? `Edit ${p.noun}` : `New ${p.noun}`}
        footer={
          <div className="btn-pair">
            {current ? (
              <Button variant="danger" onClick={() => (blocked ? toast(blocked) : setConfirm(true))}>
                Delete
              </Button>
            ) : (
              <Button onClick={() => setEditing(null)}>Cancel</Button>
            )}
            <Button variant="primary" onClick={save} disabled={!name.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!current} enterKeyHint="done" />
        </form>
      </Sheet>

      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${p.noun}?`}
        message={current ? p.deleteMessage(current) : ''}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (current) p.onDelete(current.id)
          setEditing(null)
        }}
      />
    </Screen>
  )
}
