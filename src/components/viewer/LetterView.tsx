import { useState, type ReactNode } from 'react'
import { ExternalLink, Music, Play, RotateCcw } from 'lucide-react'
import type { ThemeId, WrappedPayload } from '../../types/wrapped'
import { THEME_LIST } from '../../lib/themes'
import { fmtNumber } from '../../lib/utils'
import ThemeScope from '../shared/ThemeScope'
import KeepsakeCard from './KeepsakeCard'

export default function LetterView({
  payload,
  onRestart,
  replySlot,
}: {
  payload: WrappedPayload
  onRestart: () => void
  /** the friend's reply card — rendered immediately below the letter card */
  replySlot?: ReactNode
}) {
  const [theme, setTheme] = useState<ThemeId>(payload.theme)
  const year = typeof payload.stats?.year === 'number' ? payload.stats.year : 2026
  const paragraphs = payload.letter.split(/\n{2,}/).filter((p) => p.trim().length > 0)

  return (
    <ThemeScope theme={theme} className="min-h-full">
      {/* theme switcher — sits in the deep upper zone, above the letter card */}
      <div className="flex items-center justify-center gap-3 pt-5">
        {THEME_LIST.map((t) => (
          <button
            key={t.id}
            title={t.label}
            aria-label={`Preview in ${t.label}`}
            onClick={() => setTheme(t.id)}
            className={
              'h-7 w-7 rounded-full border-2 transition-transform ' +
              (theme === t.id ? 'scale-110 border-[var(--wv-accent)]' : 'border-transparent opacity-70 hover:opacity-100')
            }
            style={{ background: `linear-gradient(135deg, ${t.bgTop} 55%, ${t.accent} 55%)` }}
          />
        ))}
      </div>

      {/* the letter lives on one floating card over the split, like every act */}
      <div className="px-5 pt-3">
        <div className="wv-float-card mx-auto w-full max-w-[330px] rounded-[28px] px-6 py-7">
          <p className="text-center text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">act 4 · the letter</p>

          {paragraphs.length > 0 ? (
            <div className="mt-4 space-y-5">
              {paragraphs.map((p, i) => (
                <p key={i} className="whitespace-pre-wrap text-[17px] leading-[1.8] text-[var(--wv-fg)]">
                  {p}
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-center text-sm text-[var(--wv-muted)]">No letter written yet.</p>
          )}

          {payload.photos.closing ? (
            <figure className="mt-8">
              <img
                src={payload.photos.closing.url}
                alt={payload.photos.closing.caption ?? ''}
                className="aspect-square w-full rounded-2xl border border-[var(--wv-line)] object-cover"
              />
              {payload.photos.closing.caption ? (
                <figcaption className="mt-2 text-center text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--wv-muted)]">
                  {payload.photos.closing.caption}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          {payload.song?.url ? (
            <a
              href={payload.song.url}
              target="_blank"
              rel="noreferrer"
              className="wv-surface mt-8 flex items-center gap-3 rounded-2xl p-4 no-underline"
            >
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-[var(--wv-accent)] text-[var(--wv-on-accent)]">
                {payload.song.url.includes('spotify') ? (
                  <Music className="h-5 w-5" />
                ) : payload.song.url.includes('youtube') ? (
                  <Play className="h-5 w-5" />
                ) : (
                  <Music className="h-5 w-5" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--wv-fg)]">{payload.song.title}</span>
                <span className="block truncate text-[11px] font-medium text-[var(--wv-muted)]">{payload.song.artist}</span>
              </span>
              <ExternalLink className="h-4 w-4 flex-none text-[var(--wv-muted)]" />
            </a>
          ) : null}
        </div>
      </div>

      {/* the reply — its own floating card, immediately below the letter card */}
      {replySlot ? <div className="px-5 pt-4">{replySlot}</div> : null}

      {/* the keepsake keeps its own frame, floating below the letter card */}
      <div className="px-5">
        {payload.keepsakeEnabled && payload.stats ? <KeepsakeCard payload={payload} theme={theme} /> : null}
      </div>

      {/* page chrome — deep in the light lower zone, so it uses the zone ink */}
      <footer className="flex flex-none flex-col items-center gap-3 px-5 pb-8 pt-6 text-center">
        <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--wv-ink-soft)]">
          wrapped &amp; vault · {year}
          {payload.stats ? ` · ${fmtNumber(payload.stats.totalMessages)} messages` : ''}
        </p>
        <button
          onClick={onRestart}
          className="flex items-center gap-2 rounded-full border border-[var(--wv-ink-dim)] px-4 py-2 text-[11px] font-medium text-[var(--wv-ink)]"
        >
          <RotateCcw className="h-3.5 w-3.5" /> replay
        </button>
      </footer>
    </ThemeScope>
  )
}
