import { cx } from '../../lib/util'
import { useState } from 'react'
import { Confirm, Screen, Sheet } from '../../components/overlays'
import { SortableList } from '../../components/SortableList'
import { Button, IconButton, Row, TextField } from '../../components/ui'
import { AddRow, Picker, Stepper, Switch } from '../../components/controls'
import { lockSoundOn, setLockSound } from './RestTimer'
import { IconClose, IconPlus } from '../../icons'
import { MAX_SETS, useStore } from '../../store'

/** Settings → Gym workouts: add, rename and delete workouts and their exercises. */
export function WorkoutsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const workouts = useStore((s) => s.workouts)
  const addWorkout = useStore((s) => s.addWorkout)
  const defaultSets = useStore((s) => s.gymDefaultSets)
  const setDefaultSets = useStore((s) => s.setGymDefaultSets)
  const restSeconds = useStore((s) => s.gymRestSeconds)
  const setRestSeconds = useStore((s) => s.setGymRestSeconds)
  const [lockOn, setLockOn] = useState(lockSoundOn)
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
      <section className="group editor-header editor-header-flush">
        <div className="group-card">
          <Row
            label="Sets per exercise"
            detail={<Stepper value={defaultSets} onChange={setDefaultSets} min={1} max={MAX_SETS} label="Sets" />}
          />
        </div>
        <p className="group-footnote">How many sets each exercise starts with. During a workout, tap Add set under an exercise for an extra one.</p>
      </section>
      <section className="group">
        <Picker<string>
          label="Rest timer"
          value={String(restSeconds)}
          onChange={(v) => setRestSeconds(Number(v))}
          options={[
            { value: '0', label: 'Off' },
            ...[45, 60, 75, 90, 120, 150, 180, 240, 300].map((n) => ({ value: String(n), label: n < 60 ? `${n} sec` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} min` })),
          ]}
        />
        {restSeconds > 0 && (
          <div className="group-card">
            <Row label="Beep when phone is locked" detail={<Switch checked={lockOn} onChange={(v) => (setLockSound(v), setLockOn(v))} label="Beep when phone is locked" />} />
          </div>
        )}
        <p className="group-footnote">
          Starts when you enter a set's reps, then buzzes and chimes when it's time for the next set. Add or take off 15 seconds as you go. The screen stays on while you rest.
          {restSeconds > 0 && ' Beep when locked plays the timer as audio, so you hear it with the phone locked; it may pause your music while you rest.'}
        </p>
      </section>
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
  const setArms = useStore((s) => s.setExerciseArms)
  const setUnit = useStore((s) => s.setExerciseUnit)
  const reorder = useStore((s) => s.reorderExercises)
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
                        enterKeyHint="done"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            e.currentTarget.blur()
                          }
                        }}
                      />
                      <button
                        type="button"
                        className={cx('arms-toggle', ex.unit === 'lb' && 'is-one')}
                        aria-label={`${ex.name}: weighed in ${ex.unit === 'lb' ? 'pounds' : 'kilograms'}. Tap to switch.`}
                        onClick={() => setUnit(w.id, eid, ex.unit === 'lb' ? 'kg' : 'lb')}
                      >
                        {ex.unit === 'lb' ? 'lb' : 'kg'}
                      </button>
                      <button
                        type="button"
                        className={cx('arms-toggle', ex.arms === 1 && 'is-one')}
                        aria-label={`${ex.name}: usually ${ex.arms === 1 ? 'one arm at a time' : 'both arms'}. Tap to switch.`}
                        onClick={() => setArms(w.id, eid, ex.arms === 1 ? 2 : 1)}
                      >
                        {ex.arms === 1 ? 'One arm' : 'Both'}
                      </button>
                      <IconButton label={`Remove ${ex.name}`} icon={IconClose} onClick={() => removeEx(w.id, eid)} />
                    </div>
                  )
                }}
              />
            )}
            <AddRow placeholder="Add exercise" onAdd={(name) => addEx(w.id, name)} />
          </div>
          <p className="group-footnote">Drag the handle to change the order. Tap kg / lb and Both / One arm to set how each exercise is usually done; you can still switch either in a session. Earlier sessions follow these settings in Statistics (pounds are converted to kg). Sets per exercise is set on the Gym workouts screen.</p>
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
