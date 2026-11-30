import { useState } from 'react'
import { Chip, ChipRow, Disclosure, Fab, Segmented } from '../../components/controls'
import { Confirm } from '../../components/overlays'
import { Button, Empty, PageHeader } from '../../components/ui'
import { IconCalendar, IconTasks } from '../../icons'
import { addDays, dateKey, fmtDue, useToday } from '../../lib/date'
import { useStore, type ListId, type Task } from '../../store'
import { PrayerView } from './PrayerView'
import { QuickAdd } from './QuickAdd'
import { TaskDetail } from './TaskDetail'
import { LIST_LABEL, SortableTasks, TaskRow } from './TaskRow'

type View = 'today' | ListId
const LIST_ORDER: ListId[] = ['personal', 'ministry', 'work', 'longterm']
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
  const longTerm = useStore((s) => s.longTermEnabled)
  const prayerCount = useStore((s) => s.prayers.filter((p) => !p.answered).length)
  const today = useToday()
  const todayK = dateKey(today)

  const lists = LIST_ORDER.filter((l) => l !== 'longterm' || longTerm)
  const [viewPref, setViewPref] = useState<View>(readView)
  const view: View = viewPref === 'today' || lists.includes(viewPref) ? viewPref : 'personal'
  const [ministryTab, setMinistryTab] = useState<'tasks' | 'prayer'>('tasks')
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [addingPrayer, setAddingPrayer] = useState(false)

  const visible = tasks.filter((t) => lists.includes(t.list))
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

  const onPrayer = view === 'ministry' && ministryTab === 'prayer'

  return (
    <div className="page page-fab">
      <PageHeader
        title="To-do"
        subtitle={dueNow ? `${dueNow} due today or overdue` : `${open.length} open task${open.length === 1 ? '' : 's'}`}
      />

      <ChipRow scroll>
        <Chip selected={view === 'today'} onClick={() => choose('today')} count={dueNow}>
          <IconCalendar size={16} />
          Today
        </Chip>
        {lists.map((l) => (
          <Chip key={l} selected={view === l} onClick={() => choose(l)} count={open.filter((t) => t.list === l).length}>
            {LIST_LABEL[l]}
          </Chip>
        ))}
      </ChipRow>

      {view === 'ministry' && (
        <Segmented
          label="Ministry"
          value={ministryTab}
          onChange={setMinistryTab}
          options={[
            { value: 'tasks', label: 'Tasks' },
            { value: 'prayer', label: prayerCount ? `Prayer · ${prayerCount}` : 'Prayer' },
          ]}
        />
      )}

      {view === 'today' ? (
        <TodayView tasks={open} todayK={todayK} today={today} onOpen={setOpenId} />
      ) : onPrayer ? (
        <PrayerView adding={addingPrayer} onAddDone={() => setAddingPrayer(false)} />
      ) : (
        <ListView list={view} tasks={visible} onOpen={setOpenId} />
      )}

      <Fab label={onPrayer ? 'Add prayer' : 'Add task'} onClick={() => (onPrayer ? setAddingPrayer(true) : setAdding(true))} />

      <QuickAdd
        open={adding}
        onClose={() => setAdding(false)}
        lists={lists}
        defaultList={view === 'today' ? 'personal' : view}
        defaultDue={view === 'today' ? todayK : null}
      />
      <TaskDetail id={openId} lists={lists} onClose={() => setOpenId(null)} />
    </div>
  )
}

/* ---------- One list ---------- */

function ListView({ list, tasks, onOpen }: { list: ListId; tasks: Task[]; onOpen: (id: string) => void }) {
  const clear = useStore((s) => s.clearCompleted)
  const [showDone, setShowDone] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const open = tasks.filter((t) => t.list === list && !t.done).sort((a, b) => a.order - b.order)
  const done = tasks.filter((t) => t.list === list && t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))

  return (
    <>
      {open.length === 0 && done.length === 0 ? (
        <Empty icon={IconTasks} title="Nothing here yet" text={`Tap + to add your first ${LIST_LABEL[list].toLowerCase()} task.`} />
      ) : open.length === 0 ? (
        <p className="list-note">All done here.</p>
      ) : (
        <>
          <SortableTasks tasks={open} onOpen={onOpen} />
          <p className="list-hint">Press and hold a task to move it.</p>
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
        message={`All ${done.length} completed ${LIST_LABEL[list].toLowerCase()} tasks will be deleted for good.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => clear(list)}
      />
    </>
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

  // Group the coming week by day.
  const days = [...new Set(soon.map((t) => t.due!))]

  return (
    <>
      {overdue.length > 0 && <Section title="Overdue" tasks={overdue} onOpen={onOpen} />}
      <Section title="Today" tasks={due} onOpen={onOpen} empty="Nothing else due today." />
      {days.map((d) => (
        <Section key={d} title={fmtDue(d, today)} tasks={soon.filter((t) => t.due === d)} onOpen={onOpen} />
      ))}
    </>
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
