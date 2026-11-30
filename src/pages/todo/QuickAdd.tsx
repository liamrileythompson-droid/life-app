import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../../components/overlays'
import { Segmented } from '../../components/controls'
import { Button } from '../../components/ui'
import { addDays, dateKey, fmtDue } from '../../lib/date'
import { haptic } from '../../lib/util'
import { useStore, type ListId } from '../../store'
import { LIST_LABEL } from './TaskRow'

type DueChoice = 'none' | 'today' | 'tomorrow' | 'pick'

interface Props {
  open: boolean
  onClose: () => void
  lists: ListId[]
  defaultList: ListId
  defaultDue: string | null
}

/** Fast add: type, optionally pick list and date, done. */
export function QuickAdd({ open, onClose, lists, defaultList, defaultDue }: Props) {
  const addTask = useStore((s) => s.addTask)
  const [title, setTitle] = useState('')
  const [list, setList] = useState<ListId>(defaultList)
  const [due, setDue] = useState<string | null>(defaultDue)
  const dateRef = useRef<HTMLInputElement>(null)
  const today = new Date()
  const todayK = dateKey(today)
  const tomorrowK = dateKey(addDays(today, 1))

  useEffect(() => {
    if (open) {
      setTitle('')
      setList(defaultList)
      setDue(defaultDue)
    }
  }, [open, defaultList, defaultDue])

  const save = () => {
    if (!title.trim()) return
    addTask({ list, title, due })
    haptic()
    onClose()
  }

  const custom = due && due !== todayK && due !== tomorrowK

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New task"
      footer={
        <Button variant="primary" block onClick={save} disabled={!title.trim()}>
          Add task
        </Button>
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <input
          className="field-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs doing?"
          autoFocus
          enterKeyHint="done"
          aria-label="Task title"
        />
        <div>
          <div className="mini-label">List</div>
          <Segmented<ListId>
            label="List"
            value={list}
            onChange={setList}
            options={lists.map((l) => ({ value: l, label: LIST_LABEL[l] }))}
          />
        </div>
        <div className="date-field">
          <div className="mini-label">Due</div>
          <Segmented<DueChoice>
            label="Due"
            value={!due ? 'none' : due === todayK ? 'today' : due === tomorrowK ? 'tomorrow' : 'pick'}
            onChange={(v) => {
              if (v === 'none') setDue(null)
              else if (v === 'today') setDue(todayK)
              else if (v === 'tomorrow') setDue(tomorrowK)
              else dateRef.current?.showPicker?.()
            }}
            options={[
              { value: 'none', label: 'None' },
              { value: 'today', label: 'Today' },
              { value: 'tomorrow', label: 'Tomorrow' },
              { value: 'pick', label: custom ? fmtDue(due!, today) : 'Pick date' },
            ]}
          />
          <input
            ref={dateRef}
            type="date"
            className="hidden-date"
            value={due ?? ''}
            onChange={(e) => setDue(e.target.value || null)}
            tabIndex={-1}
            aria-label="Pick a due date"
          />
        </div>
      </form>
    </Sheet>
  )
}
