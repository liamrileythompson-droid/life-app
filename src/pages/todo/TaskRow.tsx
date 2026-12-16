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
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { CircleCheck } from '../../components/controls'
import { IconCalendar, IconNote, IconRepeat, IconSubtasks } from '../../icons'
import { dateKey, fmtDue, useToday } from '../../lib/date'
import { toast } from '../../lib/toast'
import { cx, haptic } from '../../lib/util'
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
  /** Subtasks are drawn as their own draggable rows instead. */
  hideSubs?: boolean
}

export function TaskRow({ task, onOpen, showList, hideSubs }: RowProps) {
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
      {!task.done && !completing && !showList && !hideSubs && openSubs.length > 0 && (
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

/* ---------- Long-press to drag (like Google Tasks) ----------
 * Tasks and their open subtasks form one flat list. Drag up and down to reorder; drag right to tuck a
 * row under the task above it (it becomes a subtask), or left to bring a subtask out as its own task.
 */

const INDENT = 36
type Item = { id: string; depth: 0 | 1; task?: Task; sub?: { id: string; title: string; parent: Task } }

const flatten = (tasks: Task[]): Item[] =>
  tasks.flatMap((t) => [
    { id: t.id, depth: 0 as const, task: t },
    ...t.subtasks.filter((x) => !x.done).map((x) => ({ id: 's:' + x.id, depth: 1 as const, sub: { id: x.id, title: x.title, parent: t } })),
  ])

/** Can this row sit under another task? A task with subtasks of its own can't. */
const canNest = (it: Item) => !it.task || it.task.subtasks.length === 0

function project(items: Item[], activeId: string, overId: string, dx: number): 0 | 1 {
  const from = items.findIndex((x) => x.id === activeId)
  const to = items.findIndex((x) => x.id === overId)
  const moved = arrayMove(items, from, to)
  const active = moved[to]
  const prev = moved[to - 1]
  const max = prev && canNest(active) ? 1 : 0
  const want = active.depth + Math.round(dx / INDENT)
  return Math.max(0, Math.min(max, want)) as 0 | 1
}

export function SortableTasks({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const arrange = useStore((s) => s.arrangeTasks)
  const putTasks = useStore((s) => s.putTasks)
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 320, tolerance: 8 } }),
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
  )
  const [activeId, setActiveId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [dx, setDx] = useState(0)

  const all = flatten(tasks)
  // While a task is dragged, its subtasks travel with it (hidden from the list until it's dropped).
  const activeTask = activeId ? all.find((x) => x.id === activeId)?.task : undefined
  const items = activeTask ? all.filter((x) => !(x.sub && x.sub.parent.id === activeTask.id)) : all
  const ids = items.map((x) => x.id)
  const depth = activeId && overId ? project(items, activeId, overId, dx) : null

  const reset = () => {
    setActiveId(null)
    setOverId(null)
    setDx(0)
  }

  const onDragEnd = ({ active, over, delta }: DragEndEvent) => {
    const aid = String(active.id)
    const oid = over ? String(over.id) : aid
    const d = project(items, aid, oid, delta.x)
    reset()
    const from = ids.indexOf(aid)
    const to = ids.indexOf(oid)
    const before = items[from]
    if (from === to && d === before.depth) return
    const moved = arrayMove(items, from, to).map((x) => (x.id === aid ? { ...x, depth: d } : x))
    // Put a dragged task's subtasks back under it.
    if (activeTask) moved.splice(to + 1, 0, ...all.filter((x) => x.sub && x.sub.parent.id === activeTask.id))
    const tree: Array<{ id: string; subs: string[] }> = []
    for (const x of moved) {
      const realId = x.sub ? x.sub.id : x.id
      if (x.depth === 0 || !tree.length) tree.push({ id: realId, subs: [] })
      else tree[tree.length - 1].subs.push(realId)
    }
    const snapshot = useStore.getState().tasks
    const lost = before.task && d === 1 && (before.task.notes.trim() || before.task.due || before.task.repeat)
    arrange(tasks[0].list, tree)
    haptic()
    if (before.task && d === 1) toast(lost ? 'Now a subtask (its notes, date and repeat were removed)' : 'Now a subtask', { label: 'Undo', run: () => putTasks(snapshot) })
    else if (before.sub && d === 0) toast('Now its own task', { label: 'Undo', run: () => putTasks(snapshot) })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      autoScroll={{ threshold: { x: 0, y: 0.2 } }}
      onDragStart={({ active }) => {
        setActiveId(String(active.id))
        setOverId(String(active.id))
        haptic(12)
      }}
      onDragMove={({ delta }) => setDx(delta.x)}
      onDragOver={({ over }) => setOverId(over ? String(over.id) : null)}
      onDragEnd={onDragEnd}
      onDragCancel={reset}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="group-card task-list">
          {items.map((x) => (
            <DragRow key={x.id} id={x.id} depth={x.id === activeId && depth !== null ? depth : x.depth} >
              {x.task ? <TaskRow task={x.task} onOpen={onOpen} hideSubs /> : <SubtaskRow parent={x.sub!.parent} subId={x.sub!.id} title={x.sub!.title} onOpen={onOpen} />}
              {x.id === activeId &&
                activeTask &&
                all
                  .filter((c) => c.sub && c.sub.parent.id === activeTask.id)
                  .map((c) => (
                    // Carried along inside the dragged row, so the list keeps its height (no jump).
                    <div key={c.id} className="drag-child">
                      <SubtaskRow parent={activeTask} subId={c.sub!.id} title={c.sub!.title} onOpen={onOpen} />
                    </div>
                  ))}
            </DragRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function SubtaskRow({ parent, subId, title, onOpen }: { parent: Task; subId: string; title: string; onOpen: (id: string) => void }) {
  const updateSub = useStore((s) => s.updateSubtask)
  const [completing, setCompleting] = useState(false)
  const onCheck = () => {
    setCompleting(true)
    haptic()
    window.setTimeout(() => {
      updateSub(parent.id, subId, { done: true })
      setCompleting(false)
    }, 320)
  }
  return (
    <div className={cx('subtask subtask-row', completing && 'is-completing')}>
      <CircleCheck small checked={completing} onChange={onCheck} label={`Complete: ${title}`} />
      <button type="button" className="subtask-title" onClick={() => onOpen(parent.id)}>
        {title}
      </button>
    </div>
  )
}

function DragRow({ id, depth, children }: { id: string; depth: 0 | 1; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  // Only move up and down; sideways movement is shown as the indent instead.
  const t = transform ? { ...transform, x: 0 } : null
  return (
    <div
      ref={setNodeRef}
      className={cx('drag-row', depth === 1 && 'is-sub', isDragging && 'is-dragging')}
      style={{ transform: CSS.Translate.toString(t), transition: [transition, 'padding-left 0.18s cubic-bezier(0.2, 0, 0, 1)'].filter(Boolean).join(', ') }}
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
