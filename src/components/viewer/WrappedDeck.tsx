import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CardOverride, WrappedPayload } from '../../types/wrapped'
import { fmtDate, fmtDuration, fmtHour, fmtNumber } from '../../lib/utils'

// ------------------------------ deck ---------------------------------------

interface DeckProps {
  payload: WrappedPayload
  onDone: () => void
}

interface CardDef {
  id: string
  eyebrow: string
  body: (p: WrappedPayload, advance: () => void) => ReactElement
}

/**
 * Act 1 — the story as a deck of centered floating cards the friend swipes
 * through. One card at a time, vertically centered in the stage; neighbors
 * drift back (scale + fade) while the active card floats forward, so every
 * swipe lands with a small, soft transition. Arrows + dots at the bottom keep
 * swiping optional.
 */
export default function WrappedDeck({ payload, onDone }: DeckProps) {
  const stats = payload.stats
  const [index, setIndex] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const cards = stats ? DECK_CARDS.filter((c) => !payload.cardOverrides[c.id]?.hidden) : []

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(cards.length - 1, i + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cards.length])

  if (!stats || cards.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-10 text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-[var(--wv-muted)]">act 1</p>
        <p className="text-lg text-[var(--wv-fg)]">No stats imported yet.</p>
        <p className="text-sm text-[var(--wv-muted)]">Import a chat in the studio to build the story cards.</p>
      </div>
    )
  }

  const atEnd = index >= cards.length - 1

  function go(n: number) {
    setIndex(Math.min(cards.length - 1, Math.max(0, n)))
  }

  function next() {
    if (atEnd) onDone()
    else setIndex(index + 1)
  }

  return (
    <div
      className="relative flex h-full flex-col"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const dx = e.changedTouches[0].clientX - touch.current.x
        const dy = e.changedTouches[0].clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) > 48 && Math.abs(dy) < 70) {
          if (dx < 0) next()
          else go(index - 1)
        }
      }}
    >
      {/* story progress */}
      <div className="flex flex-none gap-1.5 px-4 pt-2.5">
        {cards.map((c, i) => (
          <div key={c.id} className="wv-story-seg flex-1">
            <i style={{ width: i <= index ? '100%' : '0%' }} />
          </div>
        ))}
      </div>

      {/* the stage — one floating card, truly centered */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* soft accent halo behind the card, the "floating" glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(52% 42% at 50% 50%, color-mix(in srgb, var(--wv-accent) 10%, transparent), transparent 72%)' }}
        />
        <div
          className="flex h-full will-change-transform"
          style={{
            transform: `translateX(-${index * 100}%)`,
            transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {cards.map((card, i) => (
            <div key={card.id} className="flex h-full w-full flex-none items-center justify-center px-5 py-4">
              <div
                className="wv-float-card wv-scroll max-h-full w-full max-w-[330px] overflow-y-auto rounded-[28px] px-6 py-7 text-center"
                style={{
                  transform: i === index ? 'scale(1) translateY(0)' : 'scale(0.93) translateY(10px)',
                  opacity: i === index ? 1 : 0.4,
                  transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease-out',
                }}
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">
                  {i + 1} · {card.eyebrow}
                </p>
                <div className="mt-4 flex flex-col items-center gap-5 text-center">{card.body(payload, next)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* arrows + dots — always visible so swiping is optional */}
      <div className="flex flex-none flex-col items-center gap-2 px-6 pb-4 pt-2">
        <div className="flex items-center justify-center gap-4">
          <button
            aria-label="Previous card"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)] text-[var(--wv-fg)] shadow-[0_10px_22px_-14px_rgba(0,0,0,0.5)] transition-opacity disabled:opacity-30"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          </button>

          <div className="flex items-center gap-1.5">
            {cards.map((c, i) => (
              <span
                key={c.id}
                className={'h-1.5 w-1.5 rounded-full transition-colors ' + (i === index ? 'bg-[var(--wv-accent)]' : 'bg-[var(--wv-line)]')}
              />
            ))}
          </div>

          <button
            aria-label={atEnd ? 'Continue to the year grid' : 'Next card'}
            onClick={next}
            className={
              'flex h-11 w-11 items-center justify-center rounded-full transition-opacity ' +
              (atEnd
                ? 'bg-[var(--wv-accent)] text-[var(--wv-bg)] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.5)]'
                : 'border border-[var(--wv-line)] bg-[var(--wv-card)] text-[var(--wv-fg)] shadow-[0_10px_22px_-14px_rgba(0,0,0,0.5)]')
            }
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        {index === 0 ? (
          <p className="text-[9px] font-medium uppercase tracking-[0.25em] text-[var(--wv-muted)]">swipe, or use the arrows</p>
        ) : atEnd ? (
          <p className="text-[9px] font-medium uppercase tracking-[0.25em] text-[var(--wv-muted)]">one more tap for the year grid →</p>
        ) : null}
      </div>
    </div>
  )
}

// ------------------------------ card pieces --------------------------------

function Headline({ payload, card, fallback }: { payload: WrappedPayload; card: CardDef; fallback: string }) {
  const o: CardOverride | undefined = payload.cardOverrides[card.id]
  return (
    <h2 className="text-[34px] font-semibold leading-[1.05] tracking-tight text-[var(--wv-fg)]">
      {o?.headline || fallback}
    </h2>
  )
}

function Sub({ payload, card, fallback }: { payload: WrappedPayload; card: CardDef; fallback?: string }) {
  const o: CardOverride | undefined = payload.cardOverrides[card.id]
  const text = o?.sub || fallback
  if (!text) return null
  return <p className="max-w-[290px] text-[15px] leading-relaxed text-[var(--wv-muted)]">{text}</p>
}

function SplitBar({ payload }: { payload: WrappedPayload }) {
  const s = payload.stats!
  return (
    <div className="w-full">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--wv-line)]">
        <div className="h-full rounded-l-full bg-[var(--wv-accent)]" style={{ width: `${s.mePercent}%` }} />
      </div>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-[var(--wv-muted)]">
        <span>{payload.meNickname} · {fmtNumber(s.meCount)}</span>
        <span>{fmtNumber(s.friendCount)} · {payload.friendNickname}</span>
      </div>
    </div>
  )
}

function HourChart({ payload }: { payload: WrappedPayload }) {
  const s = payload.stats!
  const max = Math.max(...s.hourlyCounts, 1)
  return (
    <div className="w-full">
      <div className="flex h-24 items-end gap-[3px]">
        {s.hourlyCounts.map((c, h) => (
          <div key={h} className="flex flex-1 flex-col justify-end self-stretch">
            <div
              className={'w-full rounded-t-[2px] ' + (h === s.peakHour ? 'bg-[var(--wv-accent)]' : 'bg-[var(--wv-fg)] opacity-25')}
              style={{ height: `${Math.max(2, (c / max) * 96)}px` }}
              title={`${fmtHour(h)} — ${c} messages`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[9px] text-[var(--wv-muted)]">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
    </div>
  )
}

function StatRow({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-[var(--wv-line)] py-3 last:border-b-0">
      <span className="text-sm text-[var(--wv-muted)]">{label}</span>
      <span className={mono ? 'font-mono text-base text-[var(--wv-fg)]' : 'text-base text-[var(--wv-fg)]'}>{value}</span>
    </div>
  )
}

// ------------------------------ the 5 cards ---------------------------------

const DECK_CARDS: CardDef[] = [
  {
    id: 'intro',
    eyebrow: 'the year',
    body: (p) => (
      <div className="flex w-full flex-col items-center gap-5 text-center">
        <Headline payload={p} card={DECK_CARDS[0]} fallback={`${fmtNumber(p.stats!.totalMessages)} messages`} />
        <Sub payload={p} card={DECK_CARDS[0]} fallback={`between ${p.meNickname} and ${p.friendNickname}`} />
        <SplitBar payload={p} />
        <p className="text-[11px] font-medium text-[var(--wv-muted)]">
          first message · {fmtDate(p.stats!.firstMessageDate)}
        </p>
      </div>
    ),
  },
  {
    id: 'initiators',
    eyebrow: 'who starts it',
    body: (p) => {
      const s = p.stats!
      const maxStarted = Math.max(s.meStarted, s.friendStarted, 1)
      return (
        <div className="flex w-full flex-col items-center gap-5 text-center">
          <h2 className="text-[30px] font-semibold tracking-tight">Who texts first?</h2>
          <div className="flex w-full flex-col gap-3">
            {[
              { name: p.meNickname, started: s.meStarted },
              { name: p.friendNickname, started: s.friendStarted },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-3 text-left">
                <span className="w-16 shrink-0 text-sm text-[var(--wv-fg)]">{row.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--wv-line)]">
                  <div className="h-full rounded-full bg-[var(--wv-accent)]" style={{ width: `${(row.started / maxStarted) * 100}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right font-mono text-xs text-[var(--wv-muted)]">{row.started}×</span>
              </div>
            ))}
          </div>
          <div className="wv-surface w-full rounded-xl p-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--wv-muted)]">median reply time</p>
            <div className="mt-2 flex items-baseline justify-between">
              <div>
                <p className="text-sm text-[var(--wv-muted)]">{p.meNickname}</p>
                <p className="font-mono text-xl text-[var(--wv-fg)]">{fmtDuration(s.meReplyMinutes)}</p>
              </div>
              <span className="text-xs font-medium text-[var(--wv-muted)]">vs</span>
              <div className="text-right">
                <p className="text-sm text-[var(--wv-muted)]">{p.friendNickname}</p>
                <p className="font-mono text-xl text-[var(--wv-fg)]">{fmtDuration(s.friendReplyMinutes)}</p>
              </div>
            </div>
          </div>
        </div>
      )
    },
  },
  {
    id: 'hours',
    eyebrow: 'peak hours',
    body: (p) => {
      const s = p.stats!
      return (
        <div className="flex w-full flex-col items-center gap-5 text-center">
          <h2 className="text-[30px] font-semibold tracking-tight">
            Peak <span className="font-mono text-[var(--wv-accent)]">{fmtHour(s.peakHour)}</span>
          </h2>
          <HourChart payload={p} />
          <p className="text-[11px] font-medium text-[var(--wv-muted)]">
            {s.lateNightPercent}% of our messages happened between 23:00 and 04:00
          </p>
        </div>
      )
    },
  },
  {
    id: 'records',
    eyebrow: 'records',
    body: (p) => {
      const s = p.stats!
      return (
        <div className="flex w-full flex-col items-center gap-4 text-center">
          <div>
            <p className="font-mono text-[42px] font-medium leading-none text-[var(--wv-fg)]">{s.longestStreakDays}</p>
            <p className="mt-1 text-sm text-[var(--wv-muted)]">
              days in a row · {fmtDate(s.longestStreakStart, 'short')} – {fmtDate(s.longestStreakEnd, 'short')}
            </p>
          </div>
          <div className="wv-surface w-full rounded-xl px-4">
            <StatRow label="busiest day" value={fmtDate(s.busiestDay, 'short')} />
            <StatRow label="messages that day" value={fmtNumber(s.busiestDayCount)} />
            <StatRow label="photos & voice notes" value={fmtNumber(s.mediaCount)} />
          </div>
        </div>
      )
    },
  },
  {
    id: 'hits',
    eyebrow: 'greatest hits',
    body: (p, advance) => {
      const s = p.stats!
      return (
        <div className="flex w-full flex-col items-center gap-5 text-center">
          <div className="flex items-baseline justify-center gap-5">
            {s.topEmojis.map((e) => (
              <div key={e.emoji} className="flex flex-col items-center">
                <span className="text-[34px] leading-none">{e.emoji}</span>
                <span className="mt-1 font-mono text-[10px] text-[var(--wv-muted)]">×{e.count}</span>
              </div>
            ))}
          </div>
          {s.topWords.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-2">
              {s.topWords.slice(0, 8).map((w) => (
                <span key={w.word} className="rounded-full border border-[var(--wv-line)] px-3 py-1.5 text-xs font-medium lowercase text-[var(--wv-fg)]">
                  {w.word}
                </span>
              ))}
            </div>
          ) : null}
          {s.topLaughs.length > 0 ? (
            <p className="text-[11px] font-medium text-[var(--wv-muted)]">
              {s.topLaughs.slice(0, 3).map((l) => `${l.word} ×${l.count}`).join(' · ')}
            </p>
          ) : null}
          <button
            onClick={advance}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] px-7 text-sm font-semibold text-[var(--wv-bg)]"
          >
            See the year <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )
    },
  },
]
