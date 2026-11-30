import { useRef, useState } from 'react'
import { AutoTextarea, Chip, ChipRow, CircleCheck, Segmented } from '../../components/controls'
import { Confirm, Screen } from '../../components/overlays'
import { SortableList } from '../../components/SortableList'
import { Button, IconButton } from '../../components/ui'
import { IconCalendar, IconClose, IconPlus, IconRepeat, IconTrash } from '../../icons'
import { fmtDue, useToday } from '../../lib/date'
import { toast } from '../../lib/toast'
import { useStore, type Repeat, type Task } from '../../store'
import { useCompleteTask } from './TaskRow'

type RepeatChoice = Repeat | 'none'

export function TaskDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const live = useStore((s) => s.tasks.find((t) => t.id === id))
  const allLists = useStore((s) => s.lists)
  // Keep showing the last task while the screen slides away.
  const [last, setLast] = useState<Task | undefined>(live)
  if (live && live !== last) setLast(live)
  const task = live ?? last

  const update = useStore((s) => s.updateTask)
  const remove = useStore((s) => s.deleteTask)
  const restore = useStore((s) => s.restoreTask)
  const reopen = useStore((s) => s.reopenTask)
  const addSub = useStore((s) => s.addSubtask)
  const updateSub = useStore((s) => s.updateSubtask)
  const deleteSub = useStore((s) => s.deleteSubtask)
  const reorderSubs = useStore((s) => s.reorderSubtasks)
  const completeTask = useCompleteTask()
  const today = useToday()

  const [newSub, setNewSub] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const dateRef = useRef<HTMLInputElement>(null)
  const newSubRef = useRef<HTMLInputElement>(null)

  if (!task) return null
  const tid = task.id
  // Move between shown lists (plus the one it's in, even if hidden).
  const listOptions = allLists.filter((l) => !l.hidden || l.id === task.list)
  const listName = allLists.find((l) => l.id === task.list)?.name ?? 'Task'

  const submitSub = () => {
    if (!newSub.trim()) return
    addSub(tid, newSub)
    setNewSub('')
    newSubRef.current?.focus()
  }

  return (
    <Screen
      open={!!id && !!live}
      onClose={onClose}
      title={listName}
      actions={<IconButton label="Delete task" icon={IconTrash} onClick={() => setConfirmDelete(true)} />}
      footer={
        task.done ? (
          <Button block onClick={() => reopen(tid)}>
            Mark as not done
          </Button>
        ) : (
          <Button
            variant="primary"
            block
            onClick={() => {
              completeTask(task)
              onClose()
            }}
          >
            Mark complete
          </Button>
        )
      }
    >
      <div className="detail">
        <AutoTextarea
          className="detail-title"
          value={task.title}
          onChange={(e) => update(tid, { title: e.target.value.replace(/\n/g, ' ') })}
          onBlur={() => !task.title.trim() && update(tid, { title: 'Untitled task' })}
          aria-label="Task title"
          enterKeyHint="done"
        />
        <AutoTextarea
          className="detail-notes"
          value={task.notes}
          onChange={(e) => update(tid, { notes: e.target.value })}
          placeholder="Add notes"
          aria-label="Notes"
        />

        <div className="group-card">
          <div className="row date-row">
            <span className="row-icon">
              <IconCalendar size={22} />
            </span>
            <button type="button" className="row-label row-label-btn" onClick={() => dateRef.current?.showPicker?.()}>
              {task.due ? fmtDue(task.due, today) : <span className="muted">Add due date</span>}
            </button>
            {task.due && (
              <IconButton
                label="Remove due date"
                icon={IconClose}
                onClick={() => update(tid, { due: null, repeat: null })}
              />
            )}
            <input
              ref={dateRef}
              type="date"
              className="hidden-date"
              value={task.due ?? ''}
              onChange={(e) => update(tid, { due: e.target.value || null })}
              tabIndex={-1}
              aria-label="Due date"
            />
          </div>
          <div className="row row-stack">
            <div className="row-stack-head">
              <span className="row-icon">
                <IconRepeat size={22} />
              </span>
              <span className="row-label">Repeat</span>
            </div>
            <Segmented<RepeatChoice>
              label="Repeat"
              value={task.repeat ?? 'none'}
              onChange={(v) => update(tid, { repeat: v === 'none' ? null : v })}
              options={[
                { value: 'none', label: 'Never' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
          </div>
          <div className="row row-stack">
            <span className="mini-label">Move to list</span>
            <ChipRow>
              {listOptions.map((l) => (
                <Chip key={l.id} selected={task.list === l.id} onClick={() => update(tid, { list: l.id })}>
                  {l.name}
                </Chip>
              ))}
            </ChipRow>
          </div>
        </div>

        <section className="group">
          <h2 className="group-title">Subtasks</h2>
          <div className="group-card">
            {task.subtasks.length > 0 && (
              <SortableList
                ids={task.subtasks.map((s) => s.id)}
                onReorder={(ids) => reorderSubs(tid, ids)}
                renderItem={(sid) => {
                  const st = task.subtasks.find((s) => s.id === sid)!
                  return (
                    <div className="sub-edit">
                      <CircleCheck
                        small
                        checked={st.done}
                        onChange={() => updateSub(tid, sid, { done: !st.done })}
                        label={`Complete: ${st.title}`}
                      />
                      <input
                        className={st.done ? 'sub-input is-done' : 'sub-input'}
                        value={st.title}
                        onChange={(e) => updateSub(tid, sid, { title: e.target.value })}
                        onBlur={() => !st.title.trim() && deleteSub(tid, sid)}
                        aria-label="Subtask"
                        enterKeyHint="done"
                      />
                      <IconButton label="Remove subtask" icon={IconClose} onClick={() => deleteSub(tid, sid)} />
                    </div>
                  )
                }}
              />
            )}
            <form
              className="sub-add"
              onSubmit={(e) => {
                e.preventDefault()
                submitSub()
              }}
            >
              <span className="sub-add-icon">
                <IconPlus size={20} />
              </span>
              <input
                ref={newSubRef}
                className="sub-input"
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                placeholder="Add subtask"
                enterKeyHint="next"
                aria-label="New subtask"
              />
            </form>
          </div>
        </section>
      </div>

      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete task?"
        message={`"${task.title}" and its subtasks will be deleted.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          const copy = task
          remove(tid)
          onClose()
          toast('Task deleted', { label: 'Undo', run: () => restore(copy) })
        }}
      />
    </Screen>
  )
}
