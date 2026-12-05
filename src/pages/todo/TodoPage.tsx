import { useState } from 'react'
import { Disclosure, Fab } from '../../components/controls'
import { Confirm } from '../../components/overlays'
import { SwipeTabs } from '../../components/SwipeTabs'
import { AddRow } from '../../components/controls'
import { useMinWidth } from '../../lib/desktop'
import { Button, Empty, IconButton, PageHeader } from '../../components/ui'
import { IconCalendar, IconEdit, IconTasks } from '../../icons'
import { addDays, dateKey, fmtDue, useToday } from '../../lib/date'
import { useStore, type ListId, type Task, type TodoList } from '../../store'
import { MsTodoBanner } from '../MsTodoSettings'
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
  // The board needs room for every list side by side; narrower windows swipe between lists.
  return useMinWidth(900) ? <TodoBoard /> : <TodoMobile />
}

function TodoMobile() {
  const tasks = useStore((s) => s.tasks)
  const allLists = useStore((s) => s.lists)
  const showToday = useStore((s) => s.showToday)
  const today = useToday()
  const todayK = dateKey(today)

  const lists = allLists.filter((l) => !l.hidden)
  const views: View[] = [...(showToday ? ['today'] : []), ...lists.map((l) => l.id)]
  const [viewPref, setViewPref] = useState<View>(readView)
  const view: View = views.includes(viewPref) ? viewPref : (lists[0]?.id ?? 'today')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [editingLists, setEditingLists] = useState(false)

  const shownIds = new Set(lists.map((l) => l.id))
  const visible = tasks.filter((t) => shownIds.has(t.list))
  const open = visible.filter((t) => !t.done)
  const dueNow = open.filter((t) => t.due && t.due <= todayK).length

  const choose = (v: View) => {
    setViewPref(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }

  const current: TodoList | undefined = lists.find((l) => l.id === view)
  const addTarget = current ?? lists[0]

  return (
    <div className="page page-fill">
      <PageHeader
        title="To-do"
        subtitle={dueNow ? `${dueNow} due today or overdue` : `${open.length} open task${open.length === 1 ? '' : 's'}`}
        actions={<IconButton label="Edit lists" icon={IconEdit} onClick={() => setEditingLists(true)} />}
      />

      <MsTodoBanner />

      <SwipeTabs
        label="To-do lists"
        active={view}
        onChange={choose}
        tabs={[
          ...(showToday
            ? [
                {
                  id: 'today',
                  label: (
                    <>
                      <IconCalendar size={17} />
                      Today
                    </>
                  ),
                  count: dueNow,
                },
              ]
            : []),
          ...lists.map((l) => ({ id: l.id, label: l.name, count: open.filter((t) => t.list === l.id).length })),
        ]}
        renderPane={(id) => {
          if (id === 'today') return <TodayView tasks={open} todayK={todayK} today={today} onOpen={setOpenId} />
          const list = lists.find((l) => l.id === id)
          return list ? <ListView list={list} tasks={visible} onOpen={setOpenId} /> : null
        }}
      />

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
          <p className="list-hint">Press and hold a task to move it. Swipe sideways to change list.</p>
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

function TodayView({ tasks, todayK, today, onOpen, compact }: { tasks: Task[]; todayK: string; today: Date; onOpen: (id: string) => void; compact?: boolean }) {
  const weekK = dateKey(addDays(today, 7))
  const dated = tasks.filter((t) => t.due).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.order - b.order))
  const overdue = dated.filter((t) => t.due! < todayK)
  const due = dated.filter((t) => t.due === todayK)
  const soon = dated.filter((t) => t.due! > todayK && t.due! <= weekK)

  if (!overdue.length && !due.length && !soon.length) {
    if (compact) return <p className="list-note col-note">Nothing due this week.</p>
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

/* ===================== Desktop: lists side by side ===================== */

function TodoBoard() {
  const tasks = useStore((s) => s.tasks)
  const allLists = useStore((s) => s.lists)
  const showToday = useStore((s) => s.showToday)
  const today = useToday()
  const todayK = dateKey(today)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editingLists, setEditingLists] = useState(false)

  const lists = allLists.filter((l) => !l.hidden)
  const shownIds = new Set(lists.map((l) => l.id))
  const visible = tasks.filter((t) => shownIds.has(t.list))
  const open = visible.filter((t) => !t.done)
  const dueNow = open.filter((t) => t.due && t.due <= todayK).length

  return (
    <div className="board-page">
      <header className="board-head">
        <div>
          <h1>To-do</h1>
          <p>{dueNow ? `${dueNow} due today or overdue · ` : ''}{open.length} open task{open.length === 1 ? '' : 's'}</p>
        </div>
        <Button icon={IconEdit} onClick={() => setEditingLists(true)}>
          Edit lists
        </Button>
      </header>
      <div className="board-banner">
        <MsTodoBanner />
      </div>
      <div className="board">
        {showToday && (
          <section className="board-col" aria-label="Today">
            <div className="col-head">
              <IconCalendar size={18} />
              <h2>Today</h2>
              {dueNow > 0 && <span className="stab-count num">{dueNow}</span>}
            </div>
            <div className="col-body">
              <TodayView tasks={open} todayK={todayK} today={today} onOpen={setOpenId} compact />
            </div>
          </section>
        )}
        {lists.map((l) => (
          <BoardColumn key={l.id} list={l} tasks={visible} onOpen={setOpenId} />
        ))}
      </div>
      <TaskDetail id={openId} onClose={() => setOpenId(null)} />
      <ListsEditor open={editingLists} onClose={() => setEditingLists(false)} />
    </div>
  )
}

function BoardColumn({ list, tasks, onOpen }: { list: TodoList; tasks: Task[]; onOpen: (id: string) => void }) {
  const addTask = useStore((s) => s.addTask)
  const clear = useStore((s) => s.clearCompleted)
  const [showDone, setShowDone] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const open = tasks.filter((t) => t.list === list.id && !t.done).sort((a, b) => a.order - b.order)
  const done = tasks.filter((t) => t.list === list.id && t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))

  return (
    <section className="board-col" aria-label={list.name}>
      <div className="col-head">
        <h2>{list.name}</h2>
        {open.length > 0 && <span className="stab-count num">{open.length}</span>}
      </div>
      <div className="col-add">
        <AddRow placeholder="Add a task" onAdd={(title) => addTask({ list: list.id, title })} />
      </div>
      <div className="col-body">
        {open.length ? <SortableTasks tasks={open} onOpen={onOpen} /> : <p className="list-note col-note">No tasks</p>}
        {done.length > 0 && (
          <div className="col-done">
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
          </div>
        )}
      </div>
      <Confirm
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Delete completed tasks?"
        message={`All ${done.length} completed tasks in ${list.name} will be deleted for good.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => clear(list.id)}
      />
    </section>
  )
}
