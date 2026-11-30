import { useState } from 'react'
import { AutoTextarea, Disclosure } from '../../components/controls'
import { Confirm, Sheet } from '../../components/overlays'
import { Button, Empty, TextField } from '../../components/ui'
import { IconPrayer } from '../../icons'
import { fmtShortDate, parseKey } from '../../lib/date'
import { toast } from '../../lib/toast'
import { useStore, type Prayer } from '../../store'

type Editing = { mode: 'new' } | { mode: 'edit'; id: string } | null

export function PrayerView({ adding, onAddDone }: { adding: boolean; onAddDone: () => void }) {
  const prayers = useStore((s) => s.prayers)
  const [editing, setEditing] = useState<Editing>(null)
  const [answering, setAnswering] = useState<Prayer | null>(null)
  const [showAnswered, setShowAnswered] = useState(false)

  const praying = prayers.filter((p) => !p.answered).sort((a, b) => b.createdAt - a.createdAt)
  const answered = prayers
    .filter((p) => p.answered)
    .sort((a, b) => (b.answered!.date > a.answered!.date ? 1 : -1))

  const sheetOpen = adding || editing !== null
  const current = editing?.mode === 'edit' ? prayers.find((p) => p.id === editing.id) : undefined

  return (
    <>
      {praying.length === 0 && answered.length === 0 ? (
        <Empty
          icon={IconPrayer}
          title="Nobody on the list yet"
          text="Add a person and what to pray for. Mark it answered when God answers, and keep the record."
        />
      ) : praying.length === 0 ? (
        <p className="list-note">Nothing on the list right now.</p>
      ) : (
        <div className="group-card">
          {praying.map((p) => (
            <button key={p.id} type="button" className="prayer" onClick={() => setEditing({ mode: 'edit', id: p.id })}>
              <span className="prayer-person">{p.person || 'Unnamed'}</span>
              {p.request && <span className="prayer-request">{p.request}</span>}
              <span className="prayer-date">Since {fmtShortDate(new Date(p.createdAt))}</span>
            </button>
          ))}
        </div>
      )}

      {answered.length > 0 && (
        <>
          <Disclosure open={showAnswered} onToggle={() => setShowAnswered((v) => !v)}>
            Answered ({answered.length})
          </Disclosure>
          {showAnswered && (
            <div className="group-card">
              {answered.map((p) => (
                <button key={p.id} type="button" className="prayer is-answered" onClick={() => setEditing({ mode: 'edit', id: p.id })}>
                  <span className="prayer-person">{p.person || 'Unnamed'}</span>
                  {p.request && <span className="prayer-request">{p.request}</span>}
                  <span className="prayer-answer">
                    <span className="prayer-answer-date">Answered {fmtShortDate(parseKey(p.answered!.date))}</span>
                    {p.answered!.note && <span>{p.answered!.note}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <PrayerSheet
        open={sheetOpen}
        prayer={current}
        onClose={() => {
          setEditing(null)
          onAddDone()
        }}
        onAnswer={(p) => {
          setEditing(null)
          setAnswering(p)
        }}
      />
      <AnswerSheet prayer={answering} onClose={() => setAnswering(null)} />
    </>
  )
}

function PrayerSheet({
  open,
  prayer,
  onClose,
  onAnswer,
}: {
  open: boolean
  prayer?: Prayer
  onClose: () => void
  onAnswer: (p: Prayer) => void
}) {
  const add = useStore((s) => s.addPrayer)
  const update = useStore((s) => s.updatePrayer)
  const remove = useStore((s) => s.deletePrayer)
  const unanswer = useStore((s) => s.unanswerPrayer)
  const [person, setPerson] = useState('')
  const [request, setRequest] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [seenFor, setSeenFor] = useState<string | null>(null)

  // Load the form each time the sheet opens for a different prayer (or a new one).
  const key = open ? (prayer?.id ?? 'new') : null
  if (key !== seenFor) {
    setSeenFor(key)
    if (key) {
      setPerson(prayer?.person ?? '')
      setRequest(prayer?.request ?? '')
    }
  }

  const save = () => {
    if (!person.trim() && !request.trim()) return
    if (prayer) update(prayer.id, { person: person.trim(), request: request.trim() })
    else add(person, request)
    onClose()
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={prayer ? (prayer.answered ? 'Answered prayer' : 'Prayer') : 'New prayer'}
        footer={
          <div className="btn-pair">
            {prayer ? (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Delete
              </Button>
            ) : (
              <Button onClick={onClose}>Cancel</Button>
            )}
            <Button variant="primary" onClick={save} disabled={!person.trim() && !request.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <div className="stack">
          <TextField label="Person" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Who is it for?" autoFocus={!prayer} />
          <label className="field">
            <span className="field-label">Pray for</span>
            <AutoTextarea
              className="field-input field-area"
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="What to pray for"
            />
          </label>
          {prayer?.answered && (
            <div className="answer-box">
              <span className="mini-label">Answered {fmtShortDate(parseKey(prayer.answered.date))}</span>
              {prayer.answered.note && <p>{prayer.answered.note}</p>}
            </div>
          )}
          {prayer &&
            (prayer.answered ? (
              <Button
                block
                onClick={() => {
                  unanswer(prayer.id)
                  onClose()
                  toast('Moved back to praying')
                }}
              >
                Move back to praying
              </Button>
            ) : (
              <Button block onClick={() => onAnswer(prayer)}>
                Mark as answered
              </Button>
            ))}
        </div>
      </Sheet>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete prayer?"
        message="This prayer and any answer note will be deleted."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (prayer) remove(prayer.id)
          onClose()
        }}
      />
    </>
  )
}

function AnswerSheet({ prayer, onClose }: { prayer: Prayer | null; onClose: () => void }) {
  const answer = useStore((s) => s.answerPrayer)
  const [note, setNote] = useState('')
  const [seenFor, setSeenFor] = useState<string | null>(null)
  if ((prayer?.id ?? null) !== seenFor) {
    setSeenFor(prayer?.id ?? null)
    setNote('')
  }
  return (
    <Sheet
      open={!!prayer}
      onClose={onClose}
      title="Answered"
      footer={
        <div className="btn-pair">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (prayer) answer(prayer.id, note)
              onClose()
              toast('Marked as answered')
            }}
          >
            Save
          </Button>
        </div>
      }
    >
      <label className="field">
        <span className="field-label">How was it answered? (optional)</span>
        <AutoTextarea className="field-input field-area" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened" autoFocus />
      </label>
    </Sheet>
  )
}
