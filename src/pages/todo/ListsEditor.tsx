import { Switch } from '../../components/controls'
import { NamedListEditor } from '../../components/NamedListEditor'
import { Row } from '../../components/ui'
import { IconCalendar } from '../../icons'
import { useStore } from '../../store'

/** To-do → pencil, or Settings → To-do lists. */
export function ListsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lists = useStore((s) => s.lists)
  const tasks = useStore((s) => s.tasks)
  const add = useStore((s) => s.addList)
  const rename = useStore((s) => s.renameList)
  const reorder = useStore((s) => s.reorderLists)
  const setHidden = useStore((s) => s.setListHidden)
  const remove = useStore((s) => s.deleteList)
  const showToday = useStore((s) => s.showToday)
  const setShowToday = useStore((s) => s.setShowToday)

  return (
    <NamedListEditor
      open={open}
      onClose={onClose}
      title="To-do lists"
      noun="list"
      hint="Drag to change the order they appear in. Switch a list off to hide it from everyday use; its tasks are kept. Tap a name to rename or delete it."
      items={lists}
      onReorder={reorder}
      onRename={rename}
      onAdd={add}
      onDelete={remove}
      onToggleHidden={setHidden}
      header={
        <section className="group editor-header">
          <div className="group-card">
            <Row
              icon={IconCalendar}
              label="Today"
              detail={<Switch checked={showToday} onChange={setShowToday} label="Show the Today tab" />}
            />
          </div>
          <p className="group-footnote">Overdue tasks, today's tasks and the week ahead, gathered from all your lists. Always the first tab.</p>
        </section>
      }
      deleteBlocked={() => (lists.length <= 1 ? 'You need at least one list' : null)}
      deleteMessage={(l) => {
        const n = tasks.filter((t) => t.list === l.id).length
        return n ? `"${l.name}" and its ${n} task${n === 1 ? '' : 's'} will be deleted. To keep them, hide the list instead.` : `"${l.name}" will be deleted.`
      }}
    />
  )
}
