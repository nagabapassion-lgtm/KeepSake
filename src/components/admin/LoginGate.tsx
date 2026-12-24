import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react'
import { useRepo } from '../../lib/repository'

/**
 * The studio door. One card, two modes:
 *  - sign in (existing owners)
 *  - create account (the "add users" path — every account becomes its own
 *    isolated owner via RLS; there is no shared data between accounts)
 *
 * An optional invite code (VITE_SIGNUP_CODE) turns the public sign-up into a
 * soft gate: the code ships in the JS bundle, so it keeps casual strangers
 * out but is not a security boundary — for hard control, turn off open
 * sign-ups in the Supabase dashboard and invite users there instead
 * (see GO-LIVE-CHECKLIST.md → "Adding more owners").
 */

const SIGNUP_CODE = import.meta.env.VITE_SIGNUP_CODE?.trim() ?? ''

/** Map raw Supabase/GoTrue errors to plain sentences people can act on. */
function friendlyAuthError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e)
  const m = raw.toLowerCase()
  if (m.includes('signups not allowed'))
    return 'Sign-ups are turned off on the backend — ask the owner to invite you from the Supabase dashboard.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'That email already has an account — sign in instead.'
  if (m.includes('invalid login credentials')) return 'Wrong email or password.'
  if (m.includes('password') && (m.includes('least') || m.includes('short')))
    return 'That password is too short — use at least 8 characters.'
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many'))
    return 'Too many attempts — wait a minute and try again.'
  if (m.includes('invalid email')) return 'That email address does not look right.'
  if (m.includes('failed to fetch') || m.includes('network'))
    return 'Could not reach the backend — check your connection.'
  return raw
}

export default function LoginGate() {
  const { repo, setSession } = useRepo()
  const [mode, setMode] = useState<'signin' | 'signup' | 'pending'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setError('')

    if (mode === 'signup') {
      if (!email || !password) return
      if (password.length < 8) {
        setError('Use at least 8 characters for the password')
        return
      }
      if (password !== confirm) {
        setError('The two passwords do not match')
        return
      }
      if (SIGNUP_CODE && code.trim() !== SIGNUP_CODE) {
        setError('That invite code is not right — ask the person who shared this link')
        return
      }
      setBusy(true)
      try {
        const session = await repo.signUp(email.trim(), password)
        if (session) {
          setSession(session) // project signs users in immediately
        } else {
          setMode('pending') // email confirmation required
        }
      } catch (e) {
        setError(friendlyAuthError(e))
      } finally {
        setBusy(false)
      }
      return
    }

    if (!email || !password) return
    setBusy(true)
    try {
      const session = await repo.signIn(email.trim(), password)
      setSession(session)
    } catch (e) {
      setError(friendlyAuthError(e))
    } finally {
      setBusy(false)
    }
  }

  async function requestReset() {
    if (!email || busy) {
      setError('Enter your email first')
      return
    }
    setBusy(true)
    setError('')
    setResetSent(false)
    try {
      await repo.resetPassword(email.trim())
      setResetSent(true)
    } catch (e) {
      setError(friendlyAuthError(e))
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'pending') {
    return (
      <div
        className="flex min-h-[100dvh] items-center justify-center px-6"
        style={{ background: 'radial-gradient(circle at 50% 20%, #1b2a4a 0%, #0c1220 75%)' }}
      >
        <div className="wv-glass w-full max-w-sm rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-[0_12px_28px_-14px_rgba(15,23,42,0.55)]">
            <img src="/favicon.svg" alt="KeepSake" className="h-11 w-11 rounded-xl" />
          </div>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-slate-900">Check your inbox</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            We sent a confirmation link to <span className="font-medium text-slate-700">{email}</span>. Confirm it, then
            sign in here.
          </p>
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setPassword('')
              setConfirm('')
            }}
            className="wv-btn-primary mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
          >
            back to sign in
          </button>
        </div>
      </div>
    )
  }

  const signup = mode === 'signup'

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-6"
      style={{ background: 'radial-gradient(circle at 50% 20%, #1b2a4a 0%, #0c1220 75%)' }}
    >
      <div className="wv-glass w-full max-w-sm rounded-3xl p-7 sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-[0_12px_28px_-14px_rgba(15,23,42,0.55)]">
          <img src="/favicon.svg" alt="KeepSake" className="h-11 w-11 rounded-xl" />
        </div>
        <h1 className="mt-5 text-center text-2xl font-semibold tracking-tight text-slate-900">KeepSake</h1>
        <p className="mt-1.5 text-center text-sm text-slate-500">
          {signup ? 'Create your private studio' : 'Welcome back to your studio'}
        </p>

        <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1" aria-label="Account options">
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setError('')
              setResetSent(false)
            }}
            className={`h-9 rounded-lg text-xs font-semibold transition ${
              !signup ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError('')
              setResetSent(false)
            }}
            className={`h-9 rounded-lg text-xs font-semibold transition ${
              signup ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">Email address</span>
            <input
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="wv-input h-11 w-full px-4 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600">
              {signup ? 'Password (8+ characters)' : 'Password'}
            </span>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder={signup ? 'Choose a password' : 'Enter your password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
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
          </label>
          {signup ? (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Repeat password</span>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Repeat your password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="wv-input h-11 w-full px-4 text-sm"
              />
            </label>
          ) : null}
          {signup && SIGNUP_CODE ? (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Invite code</span>
              <input
                type="text"
                placeholder="Enter your invite code"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="wv-input h-11 w-full px-4 text-sm"
              />
            </label>
          ) : null}
          {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}
          {resetSent ? (
            <p className="text-center text-xs text-emerald-600">Reset link sent — check your inbox.</p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-50"
          >
            {signup ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {busy ? (signup ? 'creating account…' : 'signing in…') : signup ? 'Create account' : 'Sign in'}
          </button>

          {!signup ? (
              <button
                type="button"
                onClick={requestReset}
                disabled={busy}
                className="block w-full text-center text-[10px] font-medium uppercase tracking-widest text-slate-400 hover:text-slate-600"
              >
                forgot password?
              </button>
          ) : null}
        </form>
      </div>
    </div>
  )
}
