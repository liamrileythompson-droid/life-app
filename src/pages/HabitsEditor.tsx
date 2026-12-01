import { useState } from 'react'
import { Confirm, Screen, Sheet } from '../components/overlays'
import { SortableList } from '../components/SortableList'
import { Button, TextField } from '../components/ui'
import { IconPlus } from '../icons'
import { toast } from '../lib/toast'
import { useStore } from '../store'

/** Add, rename, reorder and remove habits. */
export function HabitsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const all = useStore((s) => s.habits)
  const habits = all.filter((h) => !h.archived)
  const archived = all.filter((h) => h.archived)
  const setArchived = useStore((s) => s.setHabitArchived)
  const reorderAll = useStore((s) => s.reorderHabits)
  const reorder = (ids: string[]) => reorderAll([...ids, ...all.filter((h) => h.archived).map((h) => h.id)])
  const add = useStore((s) => s.addHabit)
  const rename = useStore((s) => s.renameHabit)
  const remove = useStore((s) => s.deleteHabit)

  // null = closed, '' = adding, id = editing
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const editing = all.find((h) => h.id === editId)

  const openEdit = (id: string) => {
    setEditId(id)
    setName(all.find((h) => h.id === id)?.name ?? '')
  }
  const openAdd = () => {
    setEditId('')
    setName('')
  }
  const save = () => {
    if (!name.trim()) return
    if (editId) rename(editId, name)
    else add(name)
    setEditId(null)
  }

  return (
    <Screen
      open={open}
      onClose={onClose}
      title="Edit habits"
      footer={
        <Button variant="primary" block icon={IconPlus} onClick={openAdd}>
          Add habit
        </Button>
      }
    >
      <p className="screen-hint">Tap a habit to rename, archive or delete it. Drag the handle to change the order.</p>
      <div className="group-card">
        <SortableList
          ids={habits.map((h) => h.id)}
          onReorder={reorder}
          renderItem={(id) => (
            <button type="button" className="sortable-label" onClick={() => openEdit(id)}>
              {habits.find((h) => h.id === id)?.name}
            </button>
          )}
        />
      </div>

      {archived.length > 0 && (
        <section className="group archived-habits">
          <h2 className="group-title">Archived</h2>
          <div className="group-card">
            {archived.map((h) => (
              <button key={h.id} type="button" className="row" onClick={() => openEdit(h.id)}>
                <span className="row-label is-dim">{h.name}</span>
                <span className="row-detail">Archived</span>
              </button>
            ))}
          </div>
          <p className="group-footnote">Archived habits are hidden and don't count towards your scores or streaks. Their history is kept if you restore them.</p>
        </section>
      )}

      <Sheet
        open={editId !== null}
        onClose={() => setEditId(null)}
        title={editId ? (editing?.archived ? 'Archived habit' : 'Edit habit') : 'New habit'}
        footer={
          <div className="btn-pair">
            {editId ? (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            ) : (
              <Button onClick={() => setEditId(null)}>Cancel</Button>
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
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Read 10 pages"
            autoFocus={!editId}
            enterKeyHint="done"
          />
        </form>
        {editing && (
          <Button
            block
            className="archive-btn"
            onClick={() => {
              if (name.trim() && name.trim() !== editing.name) rename(editing.id, name)
              setArchived(editing.id, !editing.archived)
              toast(editing.archived ? `${editing.name} restored` : `${editing.name} archived`)
              setEditId(null)
            }}
          >
            {editing.archived ? 'Restore habit' : 'Archive habit'}
          </Button>
        )}
      </Sheet>

      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete habit?"
        message={`"${editing?.name ?? ''}" will be removed from your list. Its history goes too. To hide it but keep its history, archive it instead.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (editId) remove(editId)
          setEditId(null)
        }}
      />
    </Screen>
  )
}
