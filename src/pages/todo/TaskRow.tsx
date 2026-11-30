import { useState, type ReactNode } from 'react'
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CircleCheck } from '../../components/controls'
import { IconCalendar, IconNote, IconRepeat, IconSubtasks } from '../../icons'
import { dateKey, fmtDue, useToday } from '../../lib/date'
import { toast } from '../../lib/toast'
import { cx, haptic, moveItem } from '../../lib/util'
import { useStore, type ListId, type Task } from '../../store'

/** A list's display name. */
export function useListName(id: ListId) {
  return useStore((s) => s.lists.find((l) => l.id === id)?.name ?? 'List')
}

export const REPEAT_LABEL = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' } as const

/** Complete with a short beat so the tick is seen, then offer Undo. */
export function useCompleteTask() {
  const complete = useStore((s) => s.completeTask)
  const reopen = useStore((s) => s.reopenTask)
  return (task: Task) => {
    const spawned = complete(task.id)
    toast(task.repeat ? 'Done. Next one is scheduled.' : 'Task completed', {
      label: 'Undo',
      run: () => reopen(task.id, spawned),
    })
  }
}

interface RowProps {
  task: Task
  onOpen: (id: string) => void
  showList?: boolean
}

export function TaskRow({ task, onOpen, showList }: RowProps) {
  const today = useToday()
  const listName = useListName(task.list)
  const reopen = useStore((s) => s.reopenTask)
  const updateSub = useStore((s) => s.updateSubtask)
  const completeTask = useCompleteTask()
  const [completing, setCompleting] = useState(false)
  const [doneSubs, setDoneSubs] = useState<string[]>([])

  const todayK = dateKey(today)
  const checked = task.done || completing
  const openSubs = task.subtasks.filter((s) => !s.done)
  const subDone = task.subtasks.length - openSubs.length
  const overdue = !task.done && !!task.due && task.due < todayK
  const dueToday = !task.done && task.due === todayK
  const notesLine = task.notes.split('\n').find((l) => l.trim())?.replace(/^[-•]\s*/, '')

  const onCheck = () => {
    if (task.done) {
      reopen(task.id)
      return
    }
    setCompleting(true)
    window.setTimeout(() => {
      completeTask(task)
      setCompleting(false)
    }, 320)
  }

  const onSub = (subId: string) => {
    setDoneSubs((d) => [...d, subId])
    haptic()
    window.setTimeout(() => {
      updateSub(task.id, subId, { done: true })
      setDoneSubs((d) => d.filter((x) => x !== subId))
    }, 320)
  }

  // Subtasks show inline in lists, so the count only helps once some are done (or in Today, where they're folded).
  const showCount = task.subtasks.length > 0 && (subDone > 0 || !!showList)
  const hasMeta = showList || task.due || task.repeat || showCount

  return (
    <div className={cx('task', task.done && 'is-done', completing && 'is-completing')}>
      <div className="task-main">
        <CircleCheck checked={checked} onChange={onCheck} label={`Complete: ${task.title}`} />
        <button type="button" className="task-body" onClick={() => onOpen(task.id)}>
          <span className="task-title">{task.title}</span>
          {notesLine && !task.done && (
            <span className="task-notes">
              <IconNote size={14} />
              <span>{notesLine}</span>
            </span>
          )}
          {hasMeta && !task.done && (
            <span className="task-meta">
              {showList && <span className="tag">{listName}</span>}
              {task.due && (
                <span className={cx('tag', overdue && 'tag-strong', dueToday && 'tag-accent')}>
                  <IconCalendar size={13} />
                  {fmtDue(task.due, today)}
                </span>
              )}
              {task.repeat && (
                <span className="tag">
                  <IconRepeat size={13} />
                  {REPEAT_LABEL[task.repeat]}
                </span>
              )}
              {showCount && (
                <span className="tag">
                  <IconSubtasks size={13} />
                  {subDone}/{task.subtasks.length}
                </span>
              )}
            </span>
          )}
        </button>
      </div>
      {!task.done && !completing && !showList && openSubs.length > 0 && (
        <div className="subtasks">
          {openSubs.map((st) => (
            <div key={st.id} className={cx('subtask', doneSubs.includes(st.id) && 'is-completing')}>
              <CircleCheck small checked={doneSubs.includes(st.id)} onChange={() => onSub(st.id)} label={`Complete: ${st.title}`} />
              <button type="button" className="subtask-title" onClick={() => onOpen(task.id)}>
                {st.title}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- Long-press to drag (like Google Tasks) ---------- */

export function SortableTasks({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const reorder = useStore((s) => s.reorderTasks)
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 320, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
  )
  const ids = tasks.map((t) => t.id)

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    reorder(moveItem(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
    haptic()
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      autoScroll={{ threshold: { x: 0, y: 0.2 } }}
      onDragStart={() => haptic(12)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="group-card task-list">
          {tasks.map((t) => (
            <DragRow key={t.id} id={t.id}>
              <TaskRow task={t} onOpen={onOpen} />
            </DragRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function DragRow({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      className={cx('drag-row', isDragging && 'is-dragging')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      role="listitem"
      tabIndex={-1}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>
  )
}
