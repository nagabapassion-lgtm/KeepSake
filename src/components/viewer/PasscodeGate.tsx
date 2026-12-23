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
    <div className="relative flex h-full flex-col bg-[var(--wv-bg)] text-[var(--wv-fg)]">
      {heroUrl ? (
        <div className="relative h-[46%] w-full overflow-hidden">
          <img src={heroUrl} alt="" className="h-full w-full object-cover" />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to bottom, transparent 55%, var(--wv-bg) 100%)' }}
          />
          {heroCaption ? (
            <p className="absolute bottom-14 left-0 right-0 text-center text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--wv-fg)] opacity-80">
              {heroCaption}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex h-[46%] items-center justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)]">
            <Gift className="h-8 w-8 text-[var(--wv-accent)]" strokeWidth={1.5} />
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col items-center justify-center px-8 pb-10 text-center">
        <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--wv-muted)]">a wrapped for</p>
        <h1 className="mt-2 text-[34px] font-semibold leading-tight tracking-tight">{friendName || 'a friend'}</h1>
        <p className="mt-3 text-xs font-medium text-[var(--wv-muted)]">
          {teaser || 'Made from our year'}
          {yearLabel ? ` · ${yearLabel}` : ''}
        </p>

        {passcode ? (
          <div className={'mt-8 w-full max-w-[280px] ' + (error ? 'wv-shake' : '')}>
            <p className="mb-2 text-center text-[13px] text-[var(--wv-muted)]">
              enter the passcode they shared with you
            </p>
            <div className="flex items-center gap-2 rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)] px-4 py-3">
              <LockKeyhole className="h-4 w-4 flex-none text-[var(--wv-accent)]" strokeWidth={2} />
              <input
                type="password"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={code}
                placeholder="passcode"
                aria-label="Passcode"
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                className="w-full bg-transparent text-center font-mono text-sm tracking-[0.3em] text-[var(--wv-fg)] outline-none placeholder:tracking-[0.2em] placeholder:text-[var(--wv-muted)]"
              />
            </div>
            <button
              onClick={submit}
              disabled={busy || !code.trim()}
              className="mt-3 h-11 w-full rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-bg)] transition-opacity disabled:opacity-40"
            >
              {busy ? 'checking…' : 'Unlock'}
            </button>
            {error ? <p className="mt-3 text-xs font-medium text-red-400">hmm, that&apos;s not it</p> : null}
          </div>
        ) : onBegin ? (
          <button
            onClick={onBegin}
            className="group mt-8 flex h-12 items-center gap-2 rounded-full bg-[var(--wv-accent)] px-7 text-sm font-semibold text-[var(--wv-bg)]"
          >
            Open your wrapped
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
