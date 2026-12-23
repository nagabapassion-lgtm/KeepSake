import { useMemo, useRef, useState } from 'react'
import { ChevronRight, Sparkles, X } from 'lucide-react'
import type { SpikeAnnotation, WrappedPayload } from '../../types/wrapped'
import { levelForCount } from '../../lib/themes'
import { fmtDate, fmtNumber } from '../../lib/utils'

// --------------------------- grid geometry (2026) ---------------------------

const YEAR = 2026
const LEAD_WEEKDAYS = new Date(YEAR, 0, 1).getDay() === 0 ? 6 : new Date(YEAR, 0, 1).getDay() - 1 // Monday index of Jan 1
const DAYS_IN_YEAR = (new Date(YEAR, 11, 31).getTime() - new Date(YEAR, 0, 1).getTime()) / 86400000 + 1

function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface GridModel {
  cells: Array<string | null> // column-major: 7 per week
  monthTicks: Array<{ col: number; label: string }>
  weeks: number
}

function buildGrid(): GridModel {
  const weeks = Math.ceil((LEAD_WEEKDAYS + DAYS_IN_YEAR) / 7)
  const cells: Array<string | null> = new Array(weeks * 7).fill(null)
  for (let day = 0; day < DAYS_IN_YEAR; day++) {
    const date = new Date(YEAR, 0, 1 + day)
    const slot = LEAD_WEEKDAYS + day
    const col = Math.floor(slot / 7)
    const row = slot % 7
    cells[col * 7 + row] = isoOf(date)
  }
  const monthTicks: Array<{ col: number; label: string }> = []
  let lastMonth = -1
  for (let i = 0; i < cells.length; i++) {
    const date = cells[i]
    if (!date) continue
    const month = Number(date.slice(5, 7)) - 1
    if (month > lastMonth) {
      lastMonth = month
      monthTicks.push({ col: Math.floor(i / 7), label: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][month] })
    }
  }
  return { cells, monthTicks, weeks }
}

// ------------------------------ heat grid -----------------------------------

export interface HeatGridProps {
  dailyCounts: Record<string, number>
  annotations?: Record<string, SpikeAnnotation>
  onDayClick?: (date: string) => void
  compact?: boolean
}

/** The 7 × 53 contribution grid — reused by the viewer and the admin annotator. */
export function HeatGrid({ dailyCounts, annotations = {}, onDayClick, compact }: HeatGridProps) {
  const grid = useMemo(() => buildGrid(), [])
  const [scrolled, setScrolled] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const total = Object.entries(dailyCounts)
    .filter(([d]) => d.startsWith(String(YEAR)))
    .reduce((a, [, c]) => a + c, 0)
  const activeDays = Object.entries(dailyCounts).filter(([d]) => d.startsWith(String(YEAR)) && d <= '2026-12-26').length

  return (
    <div className="w-full">
      {!compact ? (
        <div className="mb-2 flex items-baseline justify-between font-mono text-[11px] text-[var(--wv-muted)]">
          <span>{fmtNumber(total)} messages · {activeDays} days</span>
          <span>2026</span>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        onScroll={() => setScrolled(true)}
        className={'wv-scroll relative overflow-x-auto pb-2 ' + (compact ? '' : 'max-w-full')}
      >
        <div className="flex" style={{ minWidth: 'fit-content' }}>
          {/* weekday labels */}
          <div className="mr-1.5 flex flex-col justify-between py-[1px] font-mono text-[8px] text-[var(--wv-muted)]">
            <span>M</span><span>W</span><span>F</span>
          </div>
          <div>
            {/* month labels */}
            <div className="mb-1 flex font-mono text-[8px] text-[var(--wv-muted)]">
              {Array.from({ length: grid.weeks }, (_, col) => {
                const tick = grid.monthTicks.find((t) => t.col === col)
                return (
                  <span key={col} className="w-[13px] shrink-0 text-center">
                    {tick ? tick.label : ''}
                  </span>
                )
              })}
            </div>
            {/* cells */}
            <div className="flex gap-[3px]">
              {Array.from({ length: grid.weeks }, (_, col) => (
                <div key={col} className="flex flex-col gap-[3px]">
                  {Array.from({ length: 7 }, (_, row) => {
                    const date = grid.cells[col * 7 + row]
                    if (!date) return <div key={row} className="h-[11px] w-[11px] flex-none" />
                    const count = dailyCounts[date] ?? 0
                    const level = levelForCount(count)
                    const isFinale = date === '2026-12-31'
                    const isAnnotated = !!annotations[date]
                    return (
                      <button
                        key={row}
                        onClick={onDayClick ? () => onDayClick(date) : undefined}
                        title={`${date} · ${count} message${count === 1 ? '' : 's'}`}
                        className={
                          'wv-cell ' +
                          (isAnnotated ? 'wv-cell-annotated ' : '') +
                          (isFinale ? 'wv-cell-finale' : '') +
                          (onDayClick ? ' cursor-pointer' : '')
                        }
                        style={{ ['--wv-cell-bg' as string]: `var(--wv-l${level})` }}
                      >
                        {isFinale ? <Sparkles className="absolute left-[1px] top-[1px] h-[9px] w-[9px] text-[var(--wv-accent)]" strokeWidth={2.5} /> : null}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* scroll cue */}
        {!scrolled && !compact ? (
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center">
            <div className="absolute right-0 h-full w-10" style={{ background: 'linear-gradient(to left, var(--wv-fade, var(--wv-bg)), transparent)' }} />
            <ChevronRight className="wv-cue relative mr-1 h-4 w-4 text-[var(--wv-accent)]" />
          </div>
        ) : null}
      </div>

      {!compact ? (
        <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[9px] text-[var(--wv-muted)]">
          <span>less</span>
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <span key={l} className="h-[9px] w-[9px] rounded-[2px]" style={{ background: `var(--wv-l${l})` }} />
          ))}
          <span>more</span>
        </div>
      ) : null}
    </div>
  )
}

// ------------------------------ day sheet ------------------------------------

export function DaySheet({
  date,
  count,
  annotation,
  onContinue,
  onClose,
}: {
  date: string
  count: number
  annotation?: SpikeAnnotation
  onContinue?: () => void
  onClose: () => void
}) {
  const isFinale = date === '2026-12-31'
  return (
    <div className="absolute inset-0 z-30">
      <button aria-label="Close" className="wv-fade-in absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="wv-fade-up absolute inset-x-0 bottom-0 max-h-[86%] overflow-y-auto rounded-t-3xl border-t border-[var(--wv-line)] bg-[var(--wv-card)] px-6 pb-8 pt-4">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--wv-line)]" />
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[var(--wv-muted)]">{fmtDate(date)}</p>
            <p className="mt-1 font-mono text-3xl text-[var(--wv-fg)]">{count}</p>
            <p className="text-[10px] text-[var(--wv-muted)]">messages</p>
          </div>
          <button onClick={onClose} aria-label="Close day" className="rounded-full border border-[var(--wv-line)] p-2 text-[var(--wv-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {annotation ? (
          <div className="mt-4 border-t border-[var(--wv-line)] pt-4">
            {annotation.title ? (
              <p className="text-lg font-semibold leading-snug text-[var(--wv-fg)]">{annotation.title}</p>
            ) : null}
            {annotation.caption ? (
              annotation.auto ? (
                <blockquote className={annotation.title ? 'mt-3 border-l-2 border-[var(--wv-accent)] pl-4' : 'border-l-2 border-[var(--wv-accent)] pl-1'}>
                  <p className="text-[17px] font-medium leading-[1.5] text-[var(--wv-fg)]">“{annotation.caption}”</p>
                  {annotation.by ? (
                    <footer className="mt-2 text-xs text-[var(--wv-muted)]">— {annotation.by}, that day</footer>
                  ) : null}
                </blockquote>
              ) : (
                <p className="mt-1 text-sm leading-relaxed text-[var(--wv-muted)]">{annotation.caption}</p>
              )
            ) : null}
            {annotation.photoUrl ? (
              <div className="mt-3 overflow-hidden rounded-xl border border-[var(--wv-line)]">
                <img src={annotation.photoUrl} alt={annotation.title} className="aspect-[4/3] w-full object-cover" />
              </div>
            ) : null}
          </div>
        ) : null}

        {isFinale && onContinue ? (
          <button
            onClick={onContinue}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-on-accent)]"
          >
            <Sparkles className="h-4 w-4" />
            Continue the story
          </button>
        ) : null}
      </div>
    </div>
  )
}

// ------------------------------ act 2 ----------------------------------------

export default function CommitHeatmap({ payload, onContinue, onOpenDay }: {
  payload: WrappedPayload
  onContinue: () => void
  onOpenDay: (date: string) => void
}) {
  const stats = payload.stats
  if (!stats) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-10 text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-[var(--wv-muted)]">act 2</p>
        <p className="text-lg text-[var(--wv-fg)]">The year in commits</p>
        <p className="text-sm text-[var(--wv-muted)]">Import a chat in the studio to shade this grid.</p>
      </div>
    )
  }
  const annotationMap: Record<string, SpikeAnnotation> = {}
  for (const a of payload.annotations) annotationMap[a.date] = a

  return (
    <div className="flex h-full items-center justify-center px-5 py-6">
      {/* the whole act lives on one floating card over the split, like the deck */}
      <div className="wv-float-card wv-scroll max-h-full w-full max-w-[330px] overflow-y-auto rounded-[28px] px-6 py-7">
        <div className="mb-5 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">act 2 · the year in commits</p>
          <h2 className="mt-2 text-[26px] font-semibold tracking-tight text-[var(--wv-fg)]">Every day we talked.</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--wv-muted)]">
            Shaded by message count. Tap a day — the dotted ones hold a memory.
          </p>
        </div>
        <div
          className="wv-surface rounded-2xl p-4"
          style={{ ['--wv-fade' as string]: 'color-mix(in srgb, var(--wv-fg) 7%, var(--wv-card))' }}
        >
          <HeatGrid dailyCounts={stats.dailyCounts} annotations={annotationMap} onDayClick={onOpenDay} />
        </div>
        <button
          onClick={onContinue}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-on-accent)]"
        >
          Play &ldquo;who said it?&rdquo;
        </button>
      </div>
    </div>
  )
}
