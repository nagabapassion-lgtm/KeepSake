import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LogIn,
  MailCheck,
  UserPlus,
} from 'lucide-react'
import { useRepo } from '../../lib/repository'

/**
 * The studio door. The primary path is one tap with Google — no password to
 * invent, no confirmation email to wait for. The classic email + password form
 * stays below a divider for people who prefer it.
 *
 * Google sign-in needs the provider enabled in the Supabase dashboard (see
 * GO-LIVE-CHECKLIST.md "Google sign-in"); until then the button explains that
 * in one sentence. The optional invite code (VITE_SIGNUP_CODE) gates only the
 * email sign-up path — Google accounts arrive provider-verified.
 */

const SIGNUP_CODE = import.meta.env.VITE_SIGNUP_CODE?.trim() ?? ''

/** The Google "G", drawn inline so it ships with the app. */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" className="h-[18px] w-[18px] flex-none">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.94-2.18l-2.9-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.34A9 9 0 0 0 9 18"
      />
      <path
        fill="#FBBC05"
        d="M3.96 10.72a5.4 5.4 0 0 1 0-3.44V5H.96a9 9 0 0 0 0 8z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.46 3.43 1.35l2.56-2.55C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 5l3 2.34c.7-2.12 2.7-3.76 5.04-3.76"
      />
    </svg>
  )
}

/** Map raw Supabase/GoTrue errors to plain sentences people can act on. */
function friendlyAuthError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e)
  const m = raw.toLowerCase()
  if (m.includes('signups not allowed')) {
    return 'Sign-ups are turned off on the backend — ask the owner to invite you from the Supabase dashboard.'
  }
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'That email already has an account — sign in instead.'
  }
  if (m.includes('invalid login credentials')) return 'Wrong email or password.'
  if (m.includes('password') && (m.includes('least') || m.includes('short'))) {
    return 'That password is too short — use at least 8 characters.'
  }
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many')) {
    return 'Too many attempts — wait a minute and try again.'
  }
  if (m.includes('invalid email')) return 'That email address does not look right.'
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'Could not reach the backend — check your connection.'
  }
  return raw
}

/** OAuth errors name the provider and the fix. */
function friendlyOAuthError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e)
  const m = raw.toLowerCase()
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'Could not reach the backend — check your connection.'
  }
  return 'Google sign-in is not enabled on the backend yet — the owner can turn it on in the Supabase dashboard (one-time setup, see GO-LIVE-CHECKLIST.md).'
}

export default function LoginGate() {
  const { repo, setSession } = useRepo()
  const [mode, setMode] = useState<'signin' | 'signup' | 'pending'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [oauthBusy, setOauthBusy] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  function switchTab(next: 'signin' | 'signup') {
    if (next === mode || busy) return
    setMode(next)
    setError('')
    setResetSent(false)
    setConfirm('')
    setCode('')
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setError('')
    setResetSent(false)

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Enter your email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }

    if (mode === 'signup') {
      if (password.length < 8) {
        setError('Use at least 8 characters for the password.')
        return
      }
      if (password !== confirm) {
        setError('The two passwords do not match.')
        return
      }
      if (SIGNUP_CODE && code.trim() !== SIGNUP_CODE) {
        setError('That invite code is not right — ask the person who shared this link.')
        return
      }
      setBusy(true)
      try {
        const session = await repo.signUp(trimmedEmail, password)
        if (session) {
          setSession(session)
        } else {
          setMode('pending')
        }
      } catch (err) {
        setError(friendlyAuthError(err))
      } finally {
        setBusy(false)
      }
      return
    }

    setBusy(true)
    try {
      const session = await repo.signIn(trimmedEmail, password)
      setSession(session)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  /** Primary path: one tap, no password, no confirmation email. */
  async function googleSignIn() {
    if (busy || oauthBusy) return
    setError('')
    setOauthBusy(true)
    try {
      await repo.signInWithProvider('google')
      // success navigates away to Google and never resolves back here
    } catch (err) {
      setError(friendlyOAuthError(err))
    } finally {
      setOauthBusy(false)
    }
  }

  async function requestReset() {
    if (busy) return
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Enter your email address first, then click Forgot password.')
      return
    }
    setBusy(true)
    setError('')
    setResetSent(false)
    try {
      await repo.resetPassword(trimmedEmail)
      setResetSent(true)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  const pageBackdrop =
    'bg-[#f5f7fb] bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(30,64,175,0.10),transparent_70%)]'

  if (mode === 'pending') {
    return (
      <div className={`flex min-h-[100dvh] flex-col items-center justify-center px-5 py-10 ${pageBackdrop}`}>
        <div className="w-full max-w-[420px] rounded-[28px] border border-slate-200/80 bg-white p-8 text-center shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] sm:p-9">
          <img
            src="/favicon.svg"
            alt="KeepSake logo"
            className="mx-auto h-12 w-12 rounded-2xl shadow-[0_10px_22px_-10px_rgba(30,64,175,0.55)]"
          />
          <div className="mx-auto mt-5 flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#1E40AF]">
            <MailCheck className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">Check your inbox</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            We sent a confirmation link to <span className="font-medium text-slate-800">{email.trim()}</span>. Open it to
            verify your account, then sign in.
          </p>
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setPassword('')
              setConfirm('')
              setCode('')
              setError('')
            }}
            className="wv-btn-primary mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold"
          >
            Back to sign in
          </button>
        </div>
      </div>
    )
  }

  const signup = mode === 'signup'

  return (
    <div className={`flex min-h-[100dvh] flex-col items-center justify-center px-5 py-10 ${pageBackdrop}`}>
      <div className="w-full max-w-[420px]">
        <div className="mb-5 flex items-center justify-between px-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 no-underline transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>

        <div className="rounded-[28px] border border-slate-200/80 bg-white p-7 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] sm:p-9">
          <div className="flex flex-col items-center text-center">
            <img
              src="/favicon.svg"
              alt="KeepSake logo"
              className="h-12 w-12 rounded-2xl shadow-[0_10px_22px_-10px_rgba(30,64,175,0.55)]"
            />
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">KeepSake</h1>
            <p className="mt-1 text-sm text-slate-500">
              {signup ? 'Create your private studio account.' : 'Sign in to continue to your studio.'}
            </p>
          </div>

          {/* primary: one tap with Google */}
          <button
            type="button"
            onClick={googleSignIn}
            disabled={busy || oauthBusy}
            className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {oauthBusy ? <LoaderCircle className="h-[18px] w-[18px] animate-spin" /> : <GoogleGlyph />}
            {oauthBusy ? 'Connecting to Google…' : 'Continue with Google'}
          </button>

          {/* divider between the one-tap path and the classic email form */}
          <div className="mt-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">or use your email</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          {/* 2-tab switcher */}
          <div
            role="tablist"
            aria-label="Account access"
            className="mt-6 grid grid-cols-2 rounded-full bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!signup}
              onClick={() => switchTab('signin')}
              className={
                'h-9 rounded-full text-xs font-semibold transition-all ' +
                (!signup
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
                  : 'text-slate-500 hover:text-slate-800')
              }
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={signup}
              onClick={() => switchTab('signup')}
              className={
                'h-9 rounded-full text-xs font-semibold transition-all ' +
                (signup
                  ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
                  : 'text-slate-500 hover:text-slate-800')
              }
            >
              Create account
            </button>
          </div>

          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-slate-700">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:ring-4 focus:ring-blue-600/10"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="auth-password" className="text-xs font-medium text-slate-700">
                  Password
                </label>
                {!signup ? (
                  <button
                    type="button"
                    onClick={requestReset}
                    disabled={busy}
                    className="text-xs font-medium text-[#1E40AF] transition-colors hover:text-blue-800 disabled:opacity-50"
                  >
                    Forgot password?
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">8+ characters</span>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={signup ? 'Create a password' : 'Enter your password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:ring-4 focus:ring-blue-600/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition-colors hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {signup ? (
              <div>
                <label htmlFor="auth-confirm" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="auth-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:ring-4 focus:ring-blue-600/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition-colors hover:text-slate-700"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : null}

            {signup && SIGNUP_CODE ? (
              <div>
                <label htmlFor="auth-code" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Invite code
                </label>
                <input
                  id="auth-code"
                  type="text"
                  placeholder="Enter invite code"
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:ring-4 focus:ring-blue-600/10"
                />
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-none" />
                <span>{error}</span>
              </div>
            ) : null}

            {resetSent ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none" />
                <span>Password reset link sent — check your inbox.</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="wv-btn-primary mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : signup ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {busy ? (signup ? 'Creating account…' : 'Signing in…') : signup ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            {signup ? 'Already have an account? ' : 'New here? '}
            <button
              type="button"
              onClick={() => switchTab(signup ? 'signin' : 'signup')}
              className="font-semibold text-[#1E40AF] transition-colors hover:text-blue-800"
            >
              {signup ? 'Sign in' : 'Create account'}
            </button>
          </p>
        </div>

        <p className="mt-5 text-center text-[11px] font-medium tracking-[0.08em] text-slate-400">
          KeepSake · Private by link ·{' '}
          <Link to="/privacy" className="text-slate-400 no-underline transition-colors hover:text-slate-600">
            Privacy
          </Link>
        </p>
      </div>
    </div>
  )
}
