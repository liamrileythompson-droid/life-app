import { useMemo, useState } from 'react'
import { AutoTextarea, Fab, SearchField, Segmented } from '../components/controls'
import { Confirm, Sheet } from '../components/overlays'
import { Button, Empty, PageHeader, TextField } from '../components/ui'
import { IconPeople } from '../icons'
import { toast } from '../lib/toast'
import { cx } from '../lib/util'
import { useStore, type Person, type PersonStatus } from '../store'

type Filter = 'All' | PersonStatus
const STATUSES: PersonStatus[] = ['Member', 'Regular', 'New']

/** The name people actually go by, then the surname. */
export const displayName = (p: Person) => [p.nickname || p.firstName, p.lastName].filter(Boolean).join(' ')

const initials = (p: Person) =>
  ((p.nickname || p.firstName).charAt(0) + (p.lastName.charAt(0) || (p.nickname || p.firstName).charAt(1) || '')).toUpperCase()

const sortKey = (p: Person) => `${(p.lastName || p.firstName).toLowerCase()} ${(p.nickname || p.firstName).toLowerCase()}`

export function PeoplePage() {
  const people = useStore((s) => s.people)
  const [filter, setFilter] = useState<Filter>('All')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Person | 'new' | null>(null)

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
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
  }, [people, filter, query])

  return (
    <div className="page page-fab">
      <PageHeader
        title="Church"
        subtitle={
          people.length
            ? `${counts.Member} members · ${counts.Regular} regulars · ${counts.New} new`
            : undefined
        }
      />

      {people.length === 0 ? (
        <Empty
          icon={IconPeople}
          title="No one here yet"
          text="Tap + to add someone, or load your church list with Settings → Import file."
        />
      ) : (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Search names and notes" />
          <Segmented<Filter>
            label="Filter by status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'All', label: `All ${counts.All}` },
              { value: 'Member', label: 'Members' },
              { value: 'Regular', label: 'Regulars' },
              { value: 'New', label: 'New' },
            ]}
          />

          {shown.length === 0 ? (
            <p className="list-note">No one matches “{query}”.</p>
          ) : (
            <div className="group-card people">
              <div className="people-head">
                <span>Name</span>
                <span>Status</span>
              </div>
              {shown.map((p) => {
                const fullFirst = p.nickname && p.nickname !== p.firstName ? p.firstName : ''
                const sub = [fullFirst, p.notes].filter(Boolean).join(' · ')
                return (
                  <button key={p.id} type="button" className="person" onClick={() => setEditing(p)}>
                    <span className={cx('avatar', p.status === 'New' && 'avatar-new')}>{initials(p)}</span>
                    <span className="person-text">
                      <span className="person-name">{displayName(p)}</span>
                      {sub && <span className="person-sub">{sub}</span>}
                    </span>
                    <span className={cx('pill', `pill-${p.status.toLowerCase()}`)}>{p.status}</span>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      <Fab label="Add person" onClick={() => setEditing('new')} />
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
