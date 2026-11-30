import { useState } from 'react'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { SortableList } from '../../components/SortableList'
import { Button, IconButton, Row, TextField } from '../../components/ui'
import { IconClose, IconPlus } from '../../icons'
import { useStore } from '../../store'

/** Settings → Gym workouts: add, rename and delete workouts and their exercises. */
export function WorkoutsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workouts = useStore((s) => s.workouts)
  const addWorkout = useStore((s) => s.addWorkout)
  const [editId, setEditId] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')

  return (
    <Screen
      open={open}
      onClose={onClose}
      title="Gym workouts"
      footer={
        <Button
          variant="primary"
          block
          icon={IconPlus}
          onClick={() => {
            setName('')
            setNaming(true)
          }}
        >
          Add workout
        </Button>
      }
    >
      <p className="screen-hint">Tap a workout to change its exercises.</p>
      <div className="group-card">
        {workouts.map((w) => (
          <Row
            key={w.id}
            label={w.name}
            detail={`${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}`}
            chevron
            onClick={() => setEditId(w.id)}
          />
        ))}
      </div>

      <Sheet
        open={naming}
        onClose={() => setNaming(false)}
        title="New workout"
        footer={
          <div className="btn-pair">
            <Button onClick={() => setNaming(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!name.trim()}
              onClick={() => {
                const id = addWorkout(name)
                setNaming(false)
                setEditId(id)
              }}
            >
              Create
            </Button>
          </div>
        }
      >
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Upper body" autoFocus />
      </Sheet>

      <WorkoutEdit id={editId} onClose={() => setEditId(null)} />
    </Screen>
  )
}

function WorkoutEdit({ id, onClose }: { id: string | null; onClose: () => void }) {
  const live = useStore((s) => s.workouts.find((w) => w.id === id))
  const [last, setLast] = useState(live)
  if (live && live !== last) setLast(live)
  const w = live ?? last

  const rename = useStore((s) => s.renameWorkout)
  const remove = useStore((s) => s.deleteWorkout)
  const addEx = useStore((s) => s.addExercise)
  const renameEx = useStore((s) => s.renameExercise)
  const removeEx = useStore((s) => s.removeExercise)
  const reorder = useStore((s) => s.reorderExercises)
  const [newEx, setNewEx] = useState('')
  const [confirm, setConfirm] = useState(false)

  if (!w) return null

  return (
    <Screen open={!!id && !!live} onClose={onClose} title={w.name || 'Workout'}>
      <div className="stack">
        <TextField
          label="Workout name"
          value={w.name}
          onChange={(e) => rename(w.id, e.target.value)}
          onBlur={() => !w.name.trim() && rename(w.id, 'Workout')}
        />
        <section className="group">
          <h2 className="group-title">Exercises</h2>
          <div className="group-card">
            {w.exercises.length > 0 && (
              <SortableList
                ids={w.exercises.map((e) => e.id)}
                onReorder={(ids) => reorder(w.id, ids)}
                renderItem={(eid) => {
                  const ex = w.exercises.find((e) => e.id === eid)!
                  return (
                    <div className="sub-edit ex-edit">
                      <input
                        className="sub-input"
                        value={ex.name}
                        onChange={(e) => renameEx(w.id, eid, e.target.value)}
                        onBlur={() => !ex.name.trim() && removeEx(w.id, eid)}
                        aria-label="Exercise name"
                      />
                      <IconButton label={`Remove ${ex.name}`} icon={IconClose} onClick={() => removeEx(w.id, eid)} />
                    </div>
                  )
                }}
              />
            )}
            <form
              className="sub-add"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newEx.trim()) return
                addEx(w.id, newEx)
                setNewEx('')
              }}
            >
              <span className="sub-add-icon">
                <IconPlus size={20} />
              </span>
              <input
                className="sub-input"
                value={newEx}
                onChange={(e) => setNewEx(e.target.value)}
                placeholder="Add exercise"
                enterKeyHint="next"
                aria-label="New exercise"
              />
            </form>
          </div>
          <p className="group-footnote">Every exercise gets 4 sets. Drag the handle to change the order.</p>
        </section>
        <Button variant="danger" block onClick={() => setConfirm(true)}>
          Delete workout
        </Button>
      </div>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete workout?"
        message={`"${w.name}" will be removed. Workouts you've already logged stay in your history.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          remove(w.id)
          onClose()
        }}
      />
    </Screen>
  )
}
