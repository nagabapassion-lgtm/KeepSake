import { useState } from 'react'
import { ArrowRight, Gift, LockKeyhole } from 'lucide-react'

interface PasscodeProps {
  onSubmit: (code: string) => Promise<boolean>
  busy?: boolean
}

interface Props {
  heroUrl?: string | null
  heroCaption?: string | null
  friendName: string
  teaser: string
  year: number | 'all'
  /** present => locked cover with passcode input; absent => welcome cover */
  passcode?: PasscodeProps
  onBegin?: () => void
}

/**
 * The cover — follows the reference layout: the hero photo fills the deep
 * upper zone (blending into it), and everything else lives on a floating
 * card centered right over the split seam, like every other act.
 */
export default function PasscodeGate({ heroUrl, heroCaption, friendName, teaser, year, passcode, onBegin }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  const yearLabel = typeof year === 'number' ? String(year) : ''

  async function submit() {
    if (!passcode || !code.trim() || busy) return
    setBusy(true)
    const ok = await passcode.onSubmit(code.trim())
    setBusy(false)
    if (!ok) {
      setError(true)
      setCode('')
      setTimeout(() => setError(false), 700)
    }
  }

  return (
    <div className="relative flex h-full flex-col text-[var(--wv-fg)]">
      {/* the hero fills the deep upper zone as a backdrop, blending into it */}
      {heroUrl ? (
        <div className="absolute inset-x-0 top-0 h-[46%] overflow-hidden">
          <img src={heroUrl} alt="" className="h-full w-full object-cover" />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to bottom, transparent 55%, var(--wv-bg-top) 100%)' }}
          />
          {heroCaption ? (
            <p className="absolute bottom-7 left-0 right-0 text-center text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--wv-fg)] opacity-80">
              {heroCaption}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="absolute inset-x-0 top-0 h-[38%] flex items-center justify-center pt-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)]">
            <Gift className="h-7 w-7 text-[var(--wv-accent)]" strokeWidth={1.5} />
          </div>
        </div>
      )}

      {/* the floating cover card — centered right over the seam, like the deck */}
      <div className="relative flex h-full items-center justify-center px-6 pb-6">
        <div className="wv-float-card w-full max-w-[330px] rounded-[28px] px-6 py-7 text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--wv-muted)]">a wrapped for</p>
          <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-tight text-[var(--wv-fg)]">{friendName || 'a friend'}</h1>
          <p className="mt-3 text-xs font-medium text-[var(--wv-muted)]">
            {teaser || 'Made from our year'}
            {yearLabel ? ` · ${yearLabel}` : ''}
          </p>

          {passcode ? (
            <div className={'mt-7 w-full ' + (error ? 'wv-shake' : '')}>
              <p className="mb-2 text-center text-[13px] text-[var(--wv-muted)]">
                enter the secret password they shared with you
              </p>
              <div className="wv-surface flex items-center gap-2 rounded-full px-4 py-3">
                <LockKeyhole className="h-4 w-4 flex-none text-[var(--wv-accent)]" strokeWidth={2} />
                <input
                  type="password"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={code}
                  placeholder="secret password"
                  aria-label="Secret password"
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submit()}
                  className="w-full bg-transparent text-center font-mono text-sm tracking-[0.3em] text-[var(--wv-fg)] outline-none placeholder:tracking-[0.2em] placeholder:text-[var(--wv-muted)]"
                />
              </div>
              <button
                onClick={submit}
                disabled={busy || !code.trim()}
                className="mt-3 h-11 w-full rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-on-accent)] transition-opacity disabled:opacity-40"
              >
                {busy ? 'checking…' : 'Unlock'}
              </button>
              {error ? <p className="mt-3 text-xs font-medium text-red-400">hmm, that&apos;s not it</p> : null}
            </div>
          ) : onBegin ? (
            <button
              onClick={onBegin}
              className="group mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-on-accent)]"
            >
              Open your wrapped
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
