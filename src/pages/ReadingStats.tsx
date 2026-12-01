import { useMemo, useState } from 'react'
import { BarChart, type Bar } from '../components/BarChart'
import { Segmented } from '../components/controls'
import { Screen } from '../components/overlays'
import { fmtShortDate, parseKey } from '../lib/date'
import { useStore, type Book } from '../store'

type Metric = 'books' | 'pages'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const ALL = 'all'

const daysToRead = (b: Book) =>
  b.started && b.finished ? Math.max(1, Math.round((parseKey(b.finished).getTime() - parseKey(b.started).getTime()) / 86_400_000) + 1) : null

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`

export function ReadingStats({ open, onClose }: { open: boolean; onClose: () => void }) {
  const books = useStore((s) => s.books)
  const thisYear = String(new Date().getFullYear())
  const finished = useMemo(() => books.filter((b) => b.status === 'finished'), [books])

  const years = useMemo(() => {
    const ys = new Set(finished.map((b) => b.finished?.slice(0, 4)).filter((y): y is string => !!y))
    ys.add(thisYear)
    return [...ys].sort().reverse().slice(0, 3)
  }, [finished, thisYear])

  const [scope, setScope] = useState<string>(thisYear)
  const [metric, setMetric] = useState<Metric>('books')
  const inScope = scope === ALL ? finished : finished.filter((b) => b.finished?.startsWith(scope))

  const pages = inScope.reduce((n, b) => n + (b.pages ?? 0), 0)
  const rated = inScope.filter((b) => b.rating)
  const avgRating = rated.length ? rated.reduce((n, b) => n + (b.rating ?? 0), 0) / rated.length : null
  const timed = inScope.map(daysToRead).filter((d): d is number => d !== null)
  const avgDays = timed.length ? Math.round(timed.reduce((a, b) => a + b, 0) / timed.length) : null
  const reading = books.filter((b) => b.status === 'reading').length
  const want = books.filter((b) => b.status === 'want').length

  const bars: Bar[] = useMemo(() => {
    const val = (list: Book[]) => (metric === 'books' ? list.length : list.reduce((n, b) => n + (b.pages ?? 0), 0))
    const titles = (list: Book[]) => list.map((b) => b.title).join(', ')
    if (scope === ALL) {
      const ys = [...new Set(finished.map((b) => b.finished?.slice(0, 4)).filter((y): y is string => !!y))].sort().slice(-6)
      return ys.map((y) => {
        const list = finished.filter((b) => b.finished?.startsWith(y))
        return { label: y, name: y, value: val(list), detail: list.length > 3 ? plural(list.length, 'book') : titles(list) }
      })
    }
    return MONTHS.map((m, i) => {
      const key = `${scope}-${String(i + 1).padStart(2, '0')}`
      const list = finished.filter((b) => b.finished?.startsWith(key))
      return { label: m[0], name: `${m} ${scope}`, value: val(list), detail: list.length > 3 ? plural(list.length, 'book') : titles(list) }
    })
  }, [finished, scope, metric])

  const authors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const b of inScope) if (b.author.trim()) counts.set(b.author.trim(), (counts.get(b.author.trim()) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5)
  }, [inScope])

  const longest = [...inScope].filter((b) => b.pages).sort((a, b) => (b.pages ?? 0) - (a.pages ?? 0))[0]
  const best = [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.finished ?? '').localeCompare(a.finished ?? ''))[0]
  const quickest = [...inScope].filter((b) => daysToRead(b) !== null).sort((a, b) => daysToRead(a)! - daysToRead(b)!)[0]
  const scopeName = scope === ALL ? 'all time' : scope

  return (
    <Screen open={open} onClose={onClose} title="Reading statistics" wide>
      <div className="stack stats">
        <Segmented<string>
          label="Period"
          value={scope}
          onChange={setScope}
          options={[...years.map((y) => ({ value: y, label: y })), { value: ALL, label: 'All time' }]}
        />

        <div className="tiles">
          <Tile label="Books finished" value={String(inScope.length)} hint={scopeName} />
          <Tile label="Pages read" value={pages.toLocaleString('en-AU')} hint={inScope.length ? `${Math.round(pages / inScope.length)} per book` : scopeName} />
          <Tile label="Average rating" value={avgRating ? `${avgRating.toFixed(1)} / 5` : '–'} hint={rated.length ? plural(rated.length, 'rated book') : 'no ratings yet'} />
          <Tile label="Days per book" value={avgDays ? String(avgDays) : '–'} hint={avgDays ? 'start to finish' : 'add start and finish dates'} />
        </div>

        <section className="card ex-stats">
          <div className="ex-stats-head">
            <h2 className="card-title">{scope === ALL ? 'By year' : 'By month'}</h2>
          </div>
          <Segmented<Metric>
            label="Chart"
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'books', label: 'Books' },
              { value: 'pages', label: 'Pages' },
            ]}
          />
          {inScope.length ? (
            <BarChart bars={bars} unit={metric === 'books' ? '' : ' pages'} label={metric === 'books' ? 'Books finished' : 'Pages read'} />
          ) : (
            <p className="list-note">No books finished in {scopeName} yet. Mark a book Finished and it shows here.</p>
          )}
        </section>

        {inScope.length > 0 && (
          <section className="group">
            <h2 className="group-title">Highlights</h2>
            <div className="group-card">
              {longest && <Fact label="Longest" title={longest.title} detail={`${longest.pages!.toLocaleString('en-AU')} pages`} />}
              {best && <Fact label="Top rated" title={best.title} detail={`${best.rating} / 5`} />}
              {quickest && <Fact label="Quickest read" title={quickest.title} detail={plural(daysToRead(quickest)!, 'day')} />}
              {inScope[0] && (
                <Fact
                  label="Latest finished"
                  title={[...inScope].sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''))[0].title}
                  detail={(() => {
                    const f = [...inScope].sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''))[0].finished
                    return f ? fmtShortDate(parseKey(f)) : ''
                  })()}
                />
              )}
            </div>
          </section>
        )}

        {authors.length > 0 && (
          <section className="group">
            <h2 className="group-title">Authors</h2>
            <div className="group-card">
              {authors.map(([name, n]) => (
                <div key={name} className="row">
                  <span className="row-label">{name}</span>
                  <span className="row-detail num">{plural(n, 'book')}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="group">
          <h2 className="group-title">Right now</h2>
          <div className="group-card">
            <div className="row">
              <span className="row-label">Reading</span>
              <span className="row-detail num">{plural(reading, 'book')}</span>
            </div>
            <div className="row">
              <span className="row-label">Want to read</span>
              <span className="row-detail num">{plural(want, 'book')}</span>
            </div>
          </div>
        </section>
      </div>
    </Screen>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="tile">
      <span className="eyebrow">{label}</span>
      <span className="tile-value num">{value}</span>
      {hint && <span className="tile-hint">{hint}</span>}
    </div>
  )
}

function Fact({ label, title, detail }: { label: string; title: string; detail: string }) {
  return (
    <div className="row fact-row">
      <span className="row-label">
        <span className="row-sub fact-label">{label}</span>
        {title}
      </span>
      <span className="row-detail num">{detail}</span>
    </div>
  )
}
