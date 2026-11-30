import { useEffect, useState } from 'react'
import { DateTap } from '../../components/controls'
import { Sheet } from '../../components/overlays'
import { Button } from '../../components/ui'
import { IconCalendar, IconClose } from '../../icons'
import { fmtDue } from '../../lib/date'
import { cx, haptic } from '../../lib/util'
import { useStore, type ListId } from '../../store'

interface Props {
  open: boolean
  onClose: () => void
  list: ListId
  listName: string
  defaultDue: string | null
}

/** Fast add: type it, optionally tap the date button, done. The list is the one you're on. */
export function QuickAdd({ open, onClose, list, listName, defaultDue }: Props) {
  const addTask = useStore((s) => s.addTask)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState<string | null>(defaultDue)

  useEffect(() => {
    if (open) {
      setTitle('')
      setDue(defaultDue)
    }
  }, [open, defaultDue])

  const save = () => {
    if (!title.trim()) return
    addTask({ list, title, due })
    haptic()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`New task · ${listName}`}
      footer={
        <Button variant="primary" block onClick={save} disabled={!title.trim()}>
          Add task
        </Button>
      }
    >
      <form
        className="stack quick-add"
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
        <div className="due-btn-wrap">
          <DateTap value={due} onChange={setDue} label="Due date">
            <span className={cx('due-btn', due && 'is-set')}>
              <IconCalendar size={18} />
              {due ? fmtDue(due, new Date()) : 'Due date'}
            </span>
          </DateTap>
          {due && (
            <button type="button" className="due-clear" aria-label="Remove due date" onClick={() => setDue(null)}>
              <IconClose size={16} />
            </button>
          )}
        </div>
      </form>
    </Sheet>
  )
}
