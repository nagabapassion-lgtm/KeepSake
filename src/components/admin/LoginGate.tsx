import { useState } from 'react'
import { Gift, LogIn, ShieldCheck } from 'lucide-react'
import { useRepo } from '../../lib/repository'

export default function LoginGate() {
  const { repo, mode, refreshAuth } = useRepo()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!email || !password || busy) return
    setBusy(true)
    setError('')
    try {
      await repo.signIn(email, password)
      refreshAuth()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-neutral-100 px-6">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-900">
          <Gift className="h-5 w-5 text-[#c9a86a]" strokeWidth={1.5} />
        </div>
        <h1 className="mt-4 text-center text-xl font-semibold tracking-tight text-neutral-900">wrapped &amp; vault</h1>
        <p className="mt-1 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-400">the studio</p>

        {mode === 'local' ? (
          <div className="mt-8">
            <p className="mb-4 text-center text-sm leading-relaxed text-neutral-500">
              No Supabase configured — running in <span className="font-medium text-neutral-800">demo mode</span>. Everything is stored in this browser.
            </p>
            <button
              onClick={() => {
                repo.enterDemoAdmin()
                refreshAuth()
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neutral-900 text-sm font-semibold text-white"
            >
              <LogIn className="h-4 w-4" />
              Enter demo admin
            </button>
            <p className="mt-4 flex items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-neutral-400">
              <ShieldCheck className="h-3 w-3" /> chats never leave this browser
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-3">
            <input
              type="email"
              placeholder="admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none focus:border-neutral-400"
            />
            <input
              type="password"
              placeholder="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none focus:border-neutral-400"
            />
            {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}
            <button
              onClick={submit}
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {busy ? 'signing in…' : 'Sign in'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
