import { useEffect, useRef, useState } from 'react'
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
  const dateRef = useRef<HTMLInputElement>(null)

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
          <button type="button" className={cx('due-btn', due && 'is-set')} onClick={() => dateRef.current?.showPicker?.()}>
            <IconCalendar size={18} />
            {due ? fmtDue(due, new Date()) : 'Due date'}
          </button>
          {due && (
            <button type="button" className="due-clear" aria-label="Remove due date" onClick={() => setDue(null)}>
              <IconClose size={16} />
            </button>
          )}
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
