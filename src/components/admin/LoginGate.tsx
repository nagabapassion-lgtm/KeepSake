import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Gift, LogIn, ShieldCheck } from 'lucide-react'
import { useRepo } from '../../lib/repository'

export default function LoginGate() {
  const { repo, mode, setSession, refreshAuth } = useRepo()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!email || !password || busy) return
    setBusy(true)
    setError('')
    try {
      const session = await repo.signIn(email, password)
      setSession(session)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }

  async function requestReset() {
    if (!email || busy) {
      setError('Enter your admin email first')
      return
    }
    setBusy(true)
    setError('')
    setResetSent(false)
    try {
      await repo.resetPassword(email)
      setResetSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send reset email')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-6"
      style={{ background: 'radial-gradient(circle at 50% 20%, #1b2a4a 0%, #0c1220 75%)' }}
    >
      <div className="wv-glass w-full max-w-sm rounded-3xl p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] shadow-[0_10px_22px_-10px_rgba(29,78,216,0.8)]">
          <Gift className="h-5 w-5 text-white" strokeWidth={1.5} />
        </div>
        <h1 className="mt-4 text-center text-xl font-semibold tracking-tight text-slate-900">wrapped &amp; vault</h1>
        <p className="mt-1 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-slate-400">the studio</p>

        {mode === 'local' ? (
          <div className="mt-8">
            <p className="mb-4 text-center text-sm leading-relaxed text-slate-500">
              No Supabase configured — running in <span className="font-medium text-slate-700">demo mode</span>. Everything is stored in this browser.
            </p>
            <button
              onClick={() => {
                repo.enterDemoAdmin()
                void refreshAuth()
              }}
              className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
            >
              <LogIn className="h-4 w-4" />
              Enter demo admin
            </button>
            <p className="mt-4 flex items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-slate-400">
              <ShieldCheck className="h-3 w-3" /> chats never leave this browser
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-3">
            <input
              type="email"
              placeholder="admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="wv-input h-11 w-full px-4 text-sm"
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="wv-input h-11 w-full px-4 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}
            {resetSent ? (
              <p className="text-center text-xs text-emerald-600">Reset link sent — check your inbox.</p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {busy ? 'signing in…' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={requestReset}
              disabled={busy}
              className="block w-full text-center font-mono text-[10px] uppercase tracking-widest text-slate-400 hover:text-slate-600"
            >
              forgot password?
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
