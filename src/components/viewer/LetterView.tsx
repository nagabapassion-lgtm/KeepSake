import { useState, type ReactNode } from 'react'
import { ExternalLink, Music, Play, RotateCcw } from 'lucide-react'
import type { ThemeId, WrappedPayload } from '../../types/wrapped'
import { THEMES } from '../../lib/themes'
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
  replySlot?: ReactNode
}) {
  const [theme, setTheme] = useState<ThemeId>(payload.theme)
  const year = typeof payload.stats?.year === 'number' ? payload.stats.year : 2026
  const paragraphs = payload.letter.split(/\n{2,}/).filter((p) => p.trim().length > 0)

  return (
    <div className="min-h-full bg-[var(--wv-bg)]">
      {/* theme switcher (previews the letter & keepsake in each preset) */}
      <div className="flex items-center justify-center gap-3 pt-5">
        {(['obsidian', 'editorial', 'evergreen'] as ThemeId[]).map((id) => (
          <button
            key={id}
            title={THEMES[id].label}
            aria-label={`Preview in ${THEMES[id].label}`}
            onClick={() => setTheme(id)}
            className={
              'h-7 w-7 rounded-full border-2 transition-transform ' +
              (theme === id ? 'scale-110 border-[var(--wv-accent)]' : 'border-transparent opacity-60 hover:opacity-100')
            }
            style={{ background: `linear-gradient(135deg, ${THEMES[id].bg} 55%, ${THEMES[id].accent} 55%)` }}
          />
        ))}
      </div>

      <ThemeScope theme={theme} className="min-h-full bg-[var(--wv-bg)] text-[var(--wv-fg)]">
      <div className="px-7 pb-10 pt-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[var(--wv-muted)]">act 4 · the letter</p>

        {paragraphs.length > 0 ? (
          <div className="mt-4 space-y-5">
            {paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-wrap text-[17px] leading-[1.8] text-[var(--wv-fg)]">
                {p}
              </p>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[var(--wv-muted)]">No letter written yet.</p>
        )}

        {payload.photos.closing ? (
          <figure className="mt-8">
            <img
              src={payload.photos.closing.url}
              alt={payload.photos.closing.caption ?? ''}
              className="aspect-square w-full rounded-2xl border border-[var(--wv-line)] object-cover"
            />
            {payload.photos.closing.caption ? (
              <figcaption className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--wv-muted)]">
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
            <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-[var(--wv-accent)] text-[var(--wv-bg)]">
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
              <span className="block truncate font-mono text-[11px] text-[var(--wv-muted)]">{payload.song.artist}</span>
            </span>
            <ExternalLink className="h-4 w-4 flex-none text-[var(--wv-muted)]" />
          </a>
        ) : null}

        {payload.keepsakeEnabled && payload.stats ? <KeepsakeCard payload={payload} theme={theme} /> : null}

        {replySlot}

        <footer className="mt-10 flex flex-col items-center gap-3 border-t border-[var(--wv-line)] pt-6 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--wv-muted)]">
            wrapped &amp; vault · {year}
            {payload.stats ? ` · ${fmtNumber(payload.stats.totalMessages)} messages` : ''}
          </p>
          <button
            onClick={onRestart}
            className="flex items-center gap-2 rounded-full border border-[var(--wv-line)] px-4 py-2 font-mono text-[11px] text-[var(--wv-muted)]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> replay
          </button>
        </footer>
      </div>
      </ThemeScope>
    </div>
  )
}
