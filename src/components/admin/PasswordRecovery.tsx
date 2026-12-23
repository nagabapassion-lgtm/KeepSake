import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Gift, ShieldCheck } from 'lucide-react'
import { useRepo } from '../../lib/repository'

export default function PasswordRecovery() {
  const { repo, refreshAuth, clearRecovery } = useRepo()
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }

    setBusy(true)
    setError('')
    try {
      await repo.updatePassword(password)
      await refreshAuth()
      clearRecovery()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-6"
      style={{ background: 'radial-gradient(circle at 50% 20%, #1b2a4a 0%, #0c1220 75%)' }}
    >
      <form onSubmit={submit} className="wv-glass w-full max-w-sm rounded-3xl p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] shadow-[0_10px_22px_-10px_rgba(29,78,216,0.8)]">
          <Gift className="h-5 w-5 text-white" strokeWidth={1.5} />
        </div>
        <h1 className="mt-4 text-center text-xl font-semibold tracking-tight text-slate-900">Set new password</h1>
        <p className="mt-1 text-center text-xs leading-relaxed text-slate-500">
          Choose a new password for your studio account.
        </p>

        <div className="relative mt-8">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="new password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            className="wv-input h-11 w-full px-4 pr-10 text-sm"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-700"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {error ? <p className="mt-3 text-center text-xs text-red-600">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="wv-btn-primary mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-50"
        >
          {busy ? 'Updating…' : 'Update password'}
        </button>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[9px] font-medium uppercase tracking-widest text-slate-400">
          <ShieldCheck className="h-3 w-3" /> secure account recovery
        </p>
      </form>
    </div>
  )
}
