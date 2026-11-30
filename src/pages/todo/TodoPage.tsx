import { useEffect, useRef, useState } from 'react'
import { Chip, Disclosure, Fab } from '../../components/controls'
import { Confirm } from '../../components/overlays'
import { Button, Empty, IconButton, PageHeader } from '../../components/ui'
import { IconCalendar, IconEdit, IconTasks } from '../../icons'
import { addDays, dateKey, fmtDue, useToday } from '../../lib/date'
import { useSwipe } from '../../lib/swipe'
import { cx } from '../../lib/util'
import { useStore, type ListId, type Task, type TodoList } from '../../store'
import { ListsEditor } from './ListsEditor'
import { QuickAdd } from './QuickAdd'
import { TaskDetail } from './TaskDetail'
import { SortableTasks, TaskRow } from './TaskRow'

type View = 'today' | ListId
const VIEW_KEY = 'life.todoView'

const readView = (): View => {
  try {
    return (localStorage.getItem(VIEW_KEY) as View) || 'personal'
  } catch {
    return 'personal'
  }
}

export function TodoPage() {
  const tasks = useStore((s) => s.tasks)
  const allLists = useStore((s) => s.lists)
  const today = useToday()
  const todayK = dateKey(today)

  const lists = allLists.filter((l) => !l.hidden)
  const views: View[] = ['today', ...lists.map((l) => l.id)]
  const [viewPref, setViewPref] = useState<View>(readView)
  const view: View = views.includes(viewPref) ? viewPref : (lists[0]?.id ?? 'today')
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [editingLists, setEditingLists] = useState(false)
  const chipsRef = useRef<HTMLDivElement>(null)

  const shownIds = new Set(lists.map((l) => l.id))
  const visible = tasks.filter((t) => shownIds.has(t.list))
  const open = visible.filter((t) => !t.done)
  const dueNow = open.filter((t) => t.due && t.due <= todayK).length

  const choose = (v: View, d: 'next' | 'prev' | null = null) => {
    setDir(d ?? (views.indexOf(v) > views.indexOf(view) ? 'next' : 'prev'))
    setViewPref(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }

  const step = (delta: 1 | -1) => {
    const i = views.indexOf(view) + delta
    if (i >= 0 && i < views.length) choose(views[i], delta > 0 ? 'next' : 'prev')
  }
  const swipe = useSwipe(
    () => step(1),
    () => step(-1),
  )

  // Keep the selected chip in view when you swipe to a list off-screen.
  useEffect(() => {
    const row = chipsRef.current
    const chip = row?.querySelector<HTMLElement>('.chip.is-on')
    if (!row || !chip) return
    const target = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2
    row.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [view])

  const current: TodoList | undefined = lists.find((l) => l.id === view)
  const addTarget = current ?? lists[0]

  return (
    <div className="page page-fab">
      <PageHeader
        title="To-do"
        subtitle={dueNow ? `${dueNow} due today or overdue` : `${open.length} open task${open.length === 1 ? '' : 's'}`}
        actions={<IconButton label="Edit lists" icon={IconEdit} onClick={() => setEditingLists(true)} />}
      />

      <div className="chip-row chip-row-scroll" ref={chipsRef}>
        <Chip selected={view === 'today'} onClick={() => choose('today')} count={dueNow}>
          <IconCalendar size={16} />
          Today
        </Chip>
        {lists.map((l) => (
          <Chip key={l.id} selected={view === l.id} onClick={() => choose(l.id)} count={open.filter((t) => t.list === l.id).length}>
            {l.name}
          </Chip>
        ))}
      </div>

      <div className="swipe-area" {...swipe}>
        <div key={view} className={cx('swipe-pane', dir && `slide-${dir}`)}>
          {view === 'today' ? (
            <TodayView tasks={open} todayK={todayK} today={today} onOpen={setOpenId} />
          ) : current ? (
            <ListView list={current} tasks={visible} onOpen={setOpenId} />
          ) : null}
        </div>
      </div>

      {addTarget && <Fab label="Add task" onClick={() => setAdding(true)} />}

      {addTarget && (
        <QuickAdd
          open={adding}
          onClose={() => setAdding(false)}
          list={addTarget.id}
          listName={addTarget.name}
          defaultDue={view === 'today' ? todayK : null}
        />
      )}
      <TaskDetail id={openId} onClose={() => setOpenId(null)} />
      <ListsEditor open={editingLists} onClose={() => setEditingLists(false)} />
    </div>
  )
}

/* ---------- One list ---------- */

function ListView({ list, tasks, onOpen }: { list: TodoList; tasks: Task[]; onOpen: (id: string) => void }) {
  const clear = useStore((s) => s.clearCompleted)
  const [showDone, setShowDone] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const open = tasks.filter((t) => t.list === list.id && !t.done).sort((a, b) => a.order - b.order)
  const done = tasks.filter((t) => t.list === list.id && t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))

  return (
    <div className="stack">
      {open.length === 0 && done.length === 0 ? (
        <Empty icon={IconTasks} title="Nothing here yet" text={`Tap + to add a task to ${list.name}.`} />
      ) : open.length === 0 ? (
        <p className="list-note">All done here.</p>
      ) : (
        <>
          <SortableTasks tasks={open} onOpen={onOpen} />
          <p className="list-hint">Press and hold a task to move it. Swipe to change list.</p>
        </>
      )}

      {done.length > 0 && (
        <>
          <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)}>
            Completed ({done.length})
          </Disclosure>
          {showDone && (
            <>
              <div className="group-card task-list">
                {done.slice(0, 100).map((t) => (
                  <TaskRow key={t.id} task={t} onOpen={onOpen} />
                ))}
              </div>
              <Button variant="ghost" onClick={() => setConfirmClear(true)}>
                Delete completed tasks
              </Button>
            </>
          )}
        </>
      )}

      <Confirm
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Delete completed tasks?"
        message={`All ${done.length} completed tasks in ${list.name} will be deleted for good.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => clear(list.id)}
      />
    </div>
  )
}

/* ---------- Today: overdue, today, the week ahead ---------- */

function TodayView({ tasks, todayK, today, onOpen }: { tasks: Task[]; todayK: string; today: Date; onOpen: (id: string) => void }) {
  const weekK = dateKey(addDays(today, 7))
  const dated = tasks.filter((t) => t.due).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.order - b.order))
  const overdue = dated.filter((t) => t.due! < todayK)
  const due = dated.filter((t) => t.due === todayK)
  const soon = dated.filter((t) => t.due! > todayK && t.due! <= weekK)

  if (!overdue.length && !due.length && !soon.length) {
    return (
      <Empty
        icon={IconCalendar}
        title="Nothing due"
        text="Tasks with a due date show up here: overdue first, then today and the week ahead."
      />
    )
  }

  const days = [...new Set(soon.map((t) => t.due!))]

  return (
    <div className="stack">
      {overdue.length > 0 && <Section title="Overdue" tasks={overdue} onOpen={onOpen} />}
      <Section title="Today" tasks={due} onOpen={onOpen} empty="Nothing else due today." />
      {days.map((d) => (
        <Section key={d} title={fmtDue(d, today)} tasks={soon.filter((t) => t.due === d)} onOpen={onOpen} />
      ))}
    </div>
  )
}

function Section({ title, tasks, onOpen, empty }: { title: string; tasks: Task[]; onOpen: (id: string) => void; empty?: string }) {
  return (
    <section className="group">
      <h2 className="group-title">{title}</h2>
      {tasks.length ? (
        <div className="group-card task-list">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} onOpen={onOpen} showList />
          ))}
        </div>
      ) : (
        <p className="list-note">{empty}</p>
      )}
    </section>
  )
}
