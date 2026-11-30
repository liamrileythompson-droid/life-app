import { useState } from 'react'
import { Confirm, Screen, Sheet } from '../components/overlays'
import { SortableList } from '../components/SortableList'
import { Button, TextField } from '../components/ui'
import { IconPlus } from '../icons'
import { useStore } from '../store'

/** Add, rename, reorder and remove habits. */
export function HabitsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const habits = useStore((s) => s.habits)
  const reorder = useStore((s) => s.reorderHabits)
  const add = useStore((s) => s.addHabit)
  const rename = useStore((s) => s.renameHabit)
  const remove = useStore((s) => s.deleteHabit)

  // null = closed, '' = adding, id = editing
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const editing = habits.find((h) => h.id === editId)

  const openEdit = (id: string) => {
    setEditId(id)
    setName(habits.find((h) => h.id === id)?.name ?? '')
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
      <p className="screen-hint">Tap a habit to rename or remove it. Drag the handle to change the order.</p>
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

      <Sheet
        open={editId !== null}
        onClose={() => setEditId(null)}
        title={editId ? 'Edit habit' : 'New habit'}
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
      </Sheet>

      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete habit?"
        message={`"${editing?.name ?? ''}" will be removed from your list. Past ticks for it won't count any more.`}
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
