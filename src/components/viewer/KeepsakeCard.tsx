import { useRef, useState } from 'react'
import { Download, ImageIcon, Sparkles, X } from 'lucide-react'
import type { ThemeId, WrappedPayload } from '../../types/wrapped'
import { THEMES } from '../../lib/themes'
import { fmtHour, fmtNumber } from '../../lib/utils'
import { renderKeepsakePng } from '../../lib/keepsakeRender'

export default function KeepsakeCard({ payload, theme }: { payload: WrappedPayload; theme: ThemeId }) {
  const stats = payload.stats!
  const cardRef = useRef<HTMLDivElement>(null)
  const [friendPhoto, setFriendPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const year = typeof stats.year === 'number' ? stats.year : 2026

  // the owner's pick (uploaded in the studio) — the friend's own local pick wins
  const ownerPhoto = payload.photos.friend?.url ?? null
  const youPhoto = friendPhoto ?? ownerPhoto
  const youCaption = ownerPhoto && !friendPhoto ? payload.photos.friend?.caption || 'you' : 'you'

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFriendPhoto(URL.createObjectURL(file))
  }

  // Rendered on a canvas (keepsakeRender.ts) — the old html-to-image capture
  // re-rendered the DOM in a foreignObject where fonts/letter-spacing drift,
  // cacheBust broke blob: photo URLs, and output size depended on the screen.
  async function savePng() {
    if (!cardRef.current || busy) return
    setBusy(true)
    setError(false)
    try {
      const blob = await renderKeepsakePng({
        theme,
        year,
        totalMessages: stats.totalMessages,
        longestStreakDays: stats.longestStreakDays,
        peakHour: stats.peakHour,
        meNickname: payload.meNickname,
        friendNickname: payload.friendNickname,
        hero: payload.photos.hero ?? null,
        you: youPhoto ? { url: youPhoto, caption: youCaption } : null,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `keepsake-${year}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto mt-8 w-full max-w-[330px]">
      <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-ink-soft)]">the keepsake</p>

      <div
        ref={cardRef}
        className="wv-keepsake-frame relative rounded-2xl p-5"
        style={{ background: THEMES[theme].card, color: THEMES[theme].fg }}
      >
        <div className="flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.25em]" style={{ color: THEMES[theme].muted }}>
          <span>keepsake</span>
          <span>{year}</span>
        </div>

        {/* polaroids */}
        <div className="mt-4 flex gap-4">
          {payload.photos.hero ? (
            <figure className="wv-polaroid w-1/2 -rotate-2">
              <img src={payload.photos.hero.url} alt="us" className="aspect-[4/5] w-full object-cover" />
              <figcaption className="pt-1.5 text-center font-mono text-[10px] lowercase tracking-[0.14em] text-neutral-500">
                {payload.photos.hero.caption || 'us'}
              </figcaption>
            </figure>
          ) : null}

          <figure className={'wv-polaroid w-1/2 ' + (payload.photos.hero ? 'rotate-2' : '-rotate-1 mx-auto')}>
            {youPhoto ? (
              <img src={youPhoto} alt="you" className="aspect-[4/5] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/5] w-full items-center justify-center bg-neutral-100">
                <div className="flex flex-col items-center gap-1.5 text-neutral-400">
                  <ImageIcon className="h-5 w-5" strokeWidth={1.5} />
                  <span className="font-mono text-[9px] lowercase tracking-widest">you, here</span>
                </div>
              </div>
            )}
            <figcaption className="pt-1.5 text-center font-mono text-[10px] lowercase tracking-[0.14em] text-neutral-500">{youCaption}</figcaption>
          </figure>
        </div>

        {/* receipt stats */}
        <div className="mt-5 font-mono text-[11px]">
          <div className="wv-receipt-rule" />
          {[
            ['texts exchanged', fmtNumber(stats.totalMessages)],
            ['longest streak', `${stats.longestStreakDays} days`],
            ['peak hour', fmtHour(stats.peakHour)],
            ['made for', `${payload.meNickname} & ${payload.friendNickname}`],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between py-1.5">
                <span className="opacity-60">{k}</span>
                <span>{v}</span>
              </div>
              <div className="wv-receipt-rule" />
            </div>
          ))}
          <p className="mt-3 flex items-center justify-center gap-2 text-[12px] font-medium uppercase tracking-[0.3em]" style={{ color: THEMES[theme].accent }}>
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>HAPPY NEW YEAR!</span>
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
          </p>
        </div>
      </div>

      {/* controls (outside the captured card) — on the light lower zone. With an
          owner-uploaded photo the friend goes straight to saving the card. */}
      <div className="mt-4 flex flex-col gap-3">
        {youPhoto && ownerPhoto ? null : friendPhoto ? (
          <div className="flex items-center justify-between rounded-xl border border-[var(--wv-ink-dim)] px-4 py-2.5">
            <span className="text-[10px] font-medium text-[var(--wv-ink-soft)]">your photo stays in this browser</span>
            <button onClick={() => setFriendPhoto(null)} className="flex items-center gap-1 text-[10px] font-medium text-[var(--wv-ink)]">
              <X className="h-3 w-3" /> remove
            </button>
          </div>
        ) : (
          <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-[var(--wv-ink-dim)] text-sm text-[var(--wv-ink)]">
            <ImageIcon className="h-4 w-4" />
            Add your photo &amp; save the card
            <input type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
          </label>
        )}

        <button
          onClick={savePng}
          disabled={busy}
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-on-accent)] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {busy ? 'saving…' : 'Save as a picture'}
        </button>
        {error ? <p className="text-center text-[10px] font-medium text-red-400">Could not save — try a different photo.</p> : null}
        <p className="text-center text-[9px] font-medium text-[var(--wv-ink-soft)]">
          saves right from your browser · nothing is uploaded
        </p>
      </div>
    </div>
  )
}
