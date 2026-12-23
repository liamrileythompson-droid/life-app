import { useMemo, useState } from 'react'
import { AutoTextarea, Chip, ChipRow, SearchField, Segmented } from '../components/controls'
import { SortableList } from '../components/SortableList'
import { Confirm, Sheet } from '../components/overlays'
import { Button, Empty, PageHeader, TextField } from '../components/ui'
import { IconPlus } from '../icons'
import { IconPeople } from '../icons'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'
import { useStore, type Person, type PersonStatus } from '../store'
import { useJump } from '../lib/jump'

type Filter = 'All' | PersonStatus
const STATUSES: PersonStatus[] = ['Member', 'Regular', 'New']

/** The name people actually go by, then the surname. */
export const displayName = (p: Person) => [p.nickname || p.firstName, p.lastName].filter(Boolean).join(' ')

const initials = (p: Person) =>
  ((p.nickname || p.firstName).charAt(0) + (p.lastName.charAt(0) || (p.nickname || p.firstName).charAt(1) || '')).toUpperCase()

const sortKey = (p: Person) => `${(p.lastName || p.firstName).toLowerCase()} ${(p.nickname || p.firstName).toLowerCase()}`

export function PeoplePage() {
  const stored = useStore((s) => s.people)
  // Your own order once you've dragged anyone; until then, by surname.
  const manual = useStore((s) => !!s.stamps['order:people'])
  const setOrder = useStore((s) => s.setPeopleOrder)
  const people = useMemo(() => (manual ? stored : [...stored].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))), [stored, manual])
  const [filter, setFilter] = useState<Filter>('All')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  useJump('people', (id) => {
    const p = useStore.getState().people.find((x) => x.id === id)
    if (p) setEditing(p)
  })

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: people.length, Member: 0, Regular: 0, New: 0 }
    for (const p of people) c[p.status]++
    return c
  }, [people])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return people
      .filter((p) => filter === 'All' || p.status === filter)
      .filter(
        (p) =>
          !q ||
          [p.firstName, p.lastName, p.nickname, p.notes].some((f) => f.toLowerCase().includes(q)),
      )
  }, [people, filter, query])

  /** Dragging within a filtered or searched list moves people among the places they already hold. */
  const reorder = (visibleIds: string[]) => {
    const full = people.map((p) => p.id)
    const slots = full.map((id, i) => (visibleIds.includes(id) ? i : -1)).filter((i) => i >= 0)
    const next = [...full]
    slots.forEach((slot, k) => {
      next[slot] = visibleIds[k]
    })
    setOrder(next)
  }

  return (
    <div className="page">
      <PageHeader
        title="Church"
        subtitle={people.length ? `${counts.All} people` : undefined}
        actions={
          <Button variant="primary" icon={IconPlus} onClick={() => setEditing('new')} className="head-add">
            Add
          </Button>
        }
      />

      {people.length === 0 ? (
        <Empty
          icon={IconPeople}
          title="No one here yet"
          text="Tap Add to add someone, or load your church list with Settings → Import file."
        />
      ) : (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Search names and notes" />
          <div className="people-chips"><ChipRow scroll>
            {(['All', 'Member', 'Regular', 'New'] as Filter[]).map((f) => (
              <Chip key={f} selected={filter === f} onClick={() => setFilter(f)} count={counts[f]}>
                {f === 'All' ? 'All' : f === 'New' ? 'New' : `${f}s`}
              </Chip>
            ))}
          </ChipRow></div>

          {shown.length === 0 ? (
            <p className="list-note">No one matches “{query}”.</p>
          ) : (
            <div className="group-card people">
              <div className="people-head">
                <span>Name</span>
                <span>Status</span>
              </div>
              <SortableList
                ids={shown.map((p) => p.id)}
                onReorder={reorder}
                renderItem={(id) => {
                  const p = shown.find((x) => x.id === id)!
                  const fullFirst = p.nickname && p.nickname !== p.firstName ? p.firstName : ''
                  const sub = [fullFirst, p.notes].filter(Boolean).join(' · ')
                  return (
                    <button type="button" className="person" onClick={() => setEditing(p)}>
                      <span className={cx('avatar', p.status === 'New' && 'avatar-new')}>{initials(p)}</span>
                      <span className="person-text">
                        <span className="person-name">{displayName(p)}</span>
                        {sub && <span className="person-sub">{sub}</span>}
                      </span>
                      <span className={cx('pill', `pill-${p.status.toLowerCase()}`)}>{p.status}</span>
                    </button>
                  )
                }}
              />
            </div>
          )}
        </>
      )}

      <PersonSheet person={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

/* ---------- Add / edit ---------- */

const blank = { status: 'New' as PersonStatus, nickname: '', firstName: '', lastName: '', notes: '' }

function PersonSheet({ person, onClose }: { person: Person | 'new' | null; onClose: () => void }) {
  const add = useStore((s) => s.addPerson)
  const update = useStore((s) => s.updatePerson)
  const remove = useStore((s) => s.deletePerson)
  const [form, setForm] = useState(blank)
  const [confirm, setConfirm] = useState(false)
  const [seenFor, setSeenFor] = useState<string | null>(null)

  const key = person === null ? null : person === 'new' ? 'new' : person.id
  if (key !== seenFor) {
    setSeenFor(key)
    if (person && person !== 'new') {
      const { status, nickname, firstName, lastName, notes } = person
      setForm({ status, nickname, firstName, lastName, notes })
    } else if (person === 'new') setForm(blank)
  }

  const existing = person && person !== 'new' ? person : null
  const set = (patch: Partial<typeof blank>) => setForm((f) => ({ ...f, ...patch }))
  const valid = !!(form.firstName.trim() || form.nickname.trim())

  const save = () => {
    if (!valid) return
    if (existing) update(existing.id, form)
    else {
      add(form)
      toast(`Added ${[form.nickname || form.firstName, form.lastName].filter(Boolean).join(' ')}`)
    }
    onClose()
  }

  return (
    <>
      <Sheet
        open={person !== null}
        onClose={onClose}
        title={existing ? 'Edit person' : 'New person'}
        footer={
          <div className="btn-pair">
            {existing ? (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Delete
              </Button>
            ) : (
              <Button onClick={onClose}>Cancel</Button>
            )}
            <Button variant="primary" onClick={save} disabled={!valid}>
              Save
            </Button>
          </div>
        }
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="field-pair">
            <TextField label="First name" value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} autoFocus={!existing} />
            <TextField label="Last name" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
          </div>
          <TextField
            label="Goes by (optional)"
            value={form.nickname}
            onChange={(e) => set({ nickname: e.target.value })}
            placeholder="e.g. Jem"
          />
          <div>
            <span className="mini-label">Status</span>
            <Segmented<PersonStatus>
              label="Status"
              value={form.status}
              onChange={(status) => set({ status })}
              options={STATUSES.map((s) => ({ value: s, label: s }))}
            />
          </div>
          <label className="field">
            <span className="field-label">Notes</span>
            <AutoTextarea
              className="field-input field-area"
              value={form.notes}
              onChange={(e) => set({ notes: e.target.value })}
              placeholder="Family, gifts, what to follow up…"
            />
          </label>
          {existing?.number != null && <p className="fine-print">No. {existing.number} on the original list</p>}
          <button type="submit" hidden />
        </form>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete person?"
        message={existing ? `${displayName(existing)} will be removed from the list.` : ''}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (existing) remove(existing.id)
          onClose()
        }}
      />
    </>
  )
}
