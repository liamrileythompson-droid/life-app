import { useState } from 'react'
import { Screen } from '../../components/overlays'
import { Button } from '../../components/ui'
import { oneNoteHtmlToText } from '../../lib/onenote'
import { toast } from '../../lib/toast'
import { cx } from '../../lib/util'
import { upsertImportedNotes, useStore, type Note, type NoteSection } from '../../store'
import { onenote } from '../../sync/client'
import type { OneNoteSection } from '../../sync/engine'
import { useSync } from '../../sync/state'

/*
 * Copies OneNote pages into Life. You pick which OneNote sections to bring and
 * which Life notebook each goes into; each becomes a Life section of the same
 * name, its pages become pages. Text, headings, lists, to-dos and tables come
 * across; images and attachments stay in OneNote. Importing again updates the
 * same pages rather than adding copies.
 */

type Step = 'start' | 'consent' | 'pick' | 'running' | 'done'
interface Report {
  name: string
  dest: string
  found: number
  added: number
  updated: number
  failed: number
  problem: string | null
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '')

export function OneNoteImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const connected = useSync((s) => s.connected)
  const notebooks = useStore((s) => s.noteCategories)
  const [step, setStep] = useState<Step>('start')
  const [sections, setSections] = useState<OneNoteSection[]>([])
  const [dest, setDest] = useState<Record<string, string>>({})
  const [skip, setSkip] = useState<Record<string, boolean>>({})
  const [progress, setProgress] = useState({ done: 0, total: 0, section: '' })
  const [result, setResult] = useState({ added: 0, updated: 0, images: 0, failed: 0 })
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<Report[]>([])
  const [busy, setBusy] = useState(false)

  /** Life notebook for a OneNote section: same name as the section, group or notebook, else the first. */
  const guess = (x: OneNoteSection) => {
    for (const name of [x.name, x.group ?? '', x.notebook]) {
      const hit = notebooks.find((b) => norm(b.name) && norm(name).includes(norm(b.name)))
      if (hit) return hit.id
    }
    return notebooks[0]?.id ?? 'personal'
  }

  const find = async () => {
    setBusy(true)
    setError(null)
    try {
      const m = await onenote()
      const list = await m.listOneNoteSections()
      setSections(list)
      setDest(Object.fromEntries(list.map((x) => [x.id, guess(x)])))
      setSkip({})
      setStep('pick')
    } catch (e) {
      const m = await onenote()
      if (m.isConsentError(e)) setStep('consent')
      else setError(m.oneNoteProblem(e))
    } finally {
      setBusy(false)
    }
  }

  const run = async () => {
    const chosen = sections.filter((x) => !skip[x.id])
    setStep('running')
    setError(null)
    const m = await onenote()
    const tally = { added: 0, updated: 0, images: 0, failed: 0 }
    const report: Report[] = []
    // Count pages first so progress is honest.
    const plan: Array<{ sec: OneNoteSection; pages: Awaited<ReturnType<typeof m.listOneNotePages>> }> = []
    for (const sec of chosen) {
      setProgress({ done: 0, total: 0, section: sec.name })
      try {
        plan.push({ sec, pages: await m.listOneNotePages(sec.id) })
      } catch (e) {
        if (m.isConsentError(e)) return setStep('consent')
        report.push({ name: sec.name, dest: dest[sec.id], found: 0, added: 0, updated: 0, failed: 0, problem: m.oneNoteProblem(e) })
      }
    }
    const total = plan.reduce((n, p) => n + p.pages.length, 0)
    let done = 0
    for (const { sec, pages } of plan) {
      const categoryId = dest[sec.id]
      const section: NoteSection = { id: `on-${sec.id}`, categoryId, name: sec.group ? `${sec.group} › ${sec.name}` : sec.name, updatedAt: Date.now() }
      const row: Report = { name: section.name, dest: categoryId, found: pages.length, added: 0, updated: 0, failed: 0, problem: null }
      const notes: Note[] = []
      // One page at a time: OneNote limits how fast it can be read.
      for (const p of pages) {
        try {
          const { text, images } = oneNoteHtmlToText(await m.oneNotePageHtml(p.id))
          tally.images += images
          notes.push({
            id: `on-${p.id}`,
            categoryId,
            sectionId: section.id,
            title: p.title.trim(),
            body: text,
            pinned: false,
            trashedAt: null,
            createdAt: Date.parse(p.created) || Date.now(),
            updatedAt: Date.parse(p.modified) || Date.now(),
          })
        } catch (e) {
          if (m.isConsentError(e)) return setStep('consent')
          row.failed++
          row.problem ??= m.oneNoteProblem(e)
        }
        done++
        setProgress({ done, total, section: sec.name })
      }
      // Save each section as soon as it's read, so a later problem can't lose it.
      const r = upsertImportedNotes(pages.length ? [section] : [], notes)
      row.added = r.added
      row.updated = r.updated
      tally.added += r.added
      tally.updated += r.updated
      tally.failed += row.failed
      report.push(row)
    }
    setResult(tally)
    setReport(report)
    setStep('done')
  }

  const close = () => {
    if (step === 'running') return toast('Still importing. Keep this open until it finishes.')
    onClose()
    window.setTimeout(() => {
      setStep('start')
      setError(null)
    }, 300)
  }

  const books = [...new Set(sections.map((x) => x.notebook))]
  const count = sections.filter((x) => !skip[x.id]).length

  return (
    <Screen open={open} onClose={close} title="Import from OneNote" wide>
      <div className="stack onenote">
        {step === 'start' && (
          <>
            <p className="family-text">
              Copy your OneNote notebooks into Life. You choose which sections to bring and which Life notebook (Personal, Business, Ministry) each goes into. Each becomes a
              section, with its pages inside.
            </p>
            <ul className="onenote-list">
              <li>Text, headings, bullet lists, to-do tags and tables come across.</li>
              <li>Images, drawings and attachments stay in OneNote (each page says how many).</li>
              <li>OneNote isn't changed. Importing again later updates the same pages instead of making copies.</li>
            </ul>
            {connected ? (
              <Button variant="primary" block onClick={find} disabled={busy}>
                {busy ? 'Looking…' : 'Find my OneNote notebooks'}
              </Button>
            ) : (
              <p className="family-text">First connect your Microsoft account: Settings → Sync with Microsoft.</p>
            )}
            {error && <p className="family-text">{error}</p>}
          </>
        )}

        {step === 'consent' && (
          <>
            <p className="family-text">
              Microsoft needs you to allow Life to read your OneNote notebooks. It's a one-time step: Life only reads them, and never changes anything in OneNote.
            </p>
            <Button variant="primary" block onClick={() => onenote().then((m) => m.allowOneNote())}>
              Allow reading OneNote
            </Button>
            <p className="fine-print">You'll come back to Life afterwards. Open Notes → Import from OneNote again to carry on.</p>
          </>
        )}

        {step === 'pick' && (
          <>
            {!sections.length ? (
              <p className="family-text">No OneNote sections were found in this Microsoft account.</p>
            ) : (
              <>
                <p className="family-text">Untick anything you don't want, and choose where each section goes.</p>
                {books.map((b) => (
                  <section key={b} className="group">
                    <h2 className="group-title">{b}</h2>
                    <div className="group-card">
                      {sections
                        .filter((x) => x.notebook === b)
                        .map((x) => (
                          <div key={x.id} className={cx('row onenote-row', skip[x.id] && 'is-off')}>
                            <label className="onenote-check">
                              <input type="checkbox" checked={!skip[x.id]} onChange={(e) => setSkip({ ...skip, [x.id]: !e.target.checked })} />
                              <span className="row-label">
                                {x.name}
                                {x.group && <span className="row-sub">{x.group}</span>}
                              </span>
                            </label>
                            <select className="onenote-dest" value={dest[x.id]} disabled={skip[x.id]} onChange={(e) => setDest({ ...dest, [x.id]: e.target.value })} aria-label={`Life notebook for ${x.name}`}>
                              {notebooks.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                    </div>
                  </section>
                ))}
                <Button variant="primary" block onClick={run} disabled={!count}>
                  Import {count} section{count === 1 ? '' : 's'}
                </Button>
              </>
            )}
          </>
        )}

        {step === 'running' && (
          <div className="onenote-progress">
            <p className="family-text">{progress.total ? `Importing page ${progress.done} of ${progress.total}` : 'Counting pages…'}</p>
            <span className="book-progress" aria-hidden="true">
              <span style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 4}%` }} />
            </span>
            <p className="fine-print">{progress.section}. Keep Life open until it finishes.</p>
          </div>
        )}

        {step === 'done' && (
          <>
            <p className="family-text">
              {result.added || result.updated
                ? `Imported ${result.added} new page${result.added === 1 ? '' : 's'}${result.updated ? ` and updated ${result.updated}` : ''}.`
                : 'Nothing new to import.'}
              {result.images ? ` ${result.images} image${result.images === 1 ? '' : 's'} or attachment${result.images === 1 ? '' : 's'} stayed in OneNote.` : ''}
              {result.failed ? ` ${result.failed} page${result.failed === 1 ? '' : 's'} couldn't be read; importing again will try them.` : ''}
            </p>
            {report.length > 0 && (
              <div className="group-card">
                {report.map((r) => (
                  <div key={r.name} className="row onenote-report">
                    <span className="row-label">
                      {r.name}
                      <span className="row-sub">
                        {r.problem && !r.found
                          ? r.problem
                          : `${r.found} page${r.found === 1 ? '' : 's'} found → ${notebooks.find((n) => n.id === r.dest)?.name ?? ''}${r.failed ? ` · ${r.failed} couldn't be read: ${r.problem}` : ''}`}
                      </span>
                    </span>
                    <span className="row-detail num">{r.added + r.updated}</span>
                  </div>
                ))}
              </div>
            )}
            {error && <p className="family-text">{error}</p>}
            <p className="fine-print">Imported pages are in Notes, in a section named after each OneNote section, inside the notebook shown.</p>
            <Button variant="primary" block onClick={close}>
              Done
            </Button>
          </>
        )}
      </div>
    </Screen>
  )
}
