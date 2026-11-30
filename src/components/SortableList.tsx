import type { ReactNode } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { IconGrip } from '../icons'
import { cx, haptic, moveItem } from '../lib/util'

interface Props<T extends string> {
  ids: T[]
  onReorder: (ids: T[]) => void
  renderItem: (id: T, index: number) => ReactNode
  /** Draw a labelled divider before this index (e.g. "In More"). */
  dividerAt?: { index: number; label: string }
}

export function SortableList<T extends string>({ ids, onReorder, renderItem, dividerAt }: Props<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = ids.indexOf(active.id as T)
    const to = ids.indexOf(over.id as T)
    onReorder(moveItem(ids, from, to))
    haptic()
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => haptic(6)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="sortable">
          {ids.map((id, i) => (
            <SortableRow key={id} id={id} divider={dividerAt?.index === i ? dividerAt.label : undefined}>
              {renderItem(id, i)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function SortableRow({ id, children, divider }: { id: string; children: ReactNode; divider?: string }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <>
      {divider && <div className="sortable-divider">{divider}</div>}
      <div
        ref={setNodeRef}
        className={cx('sortable-row', isDragging && 'is-dragging')}
        style={{ transform: CSS.Translate.toString(transform), transition }}
      >
        <div className="sortable-content">{children}</div>
        <button ref={setActivatorNodeRef} type="button" className="grip" aria-label="Drag to reorder" {...attributes} {...listeners}>
          <IconGrip size={22} />
        </button>
      </div>
    </>
  )
}
