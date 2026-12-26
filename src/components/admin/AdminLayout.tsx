import { useEffect, useState, type ReactNode } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Activity, LogOut } from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'

export default function AdminLayout({ children }: { children?: ReactNode }) {
  const { repo, email, signOut } = useRepo()
  const toast = useToast()

  // The usage button is the site owner's alone: the same gate the dashboard
  // itself uses (public.site_admins). Everyone else simply never sees it —
  // and /admin/usage still shows its owner-only note if visited directly.
  const [siteAdmin, setSiteAdmin] = useState(false)
  useEffect(() => {
    let cancelled = false
    repo
      .getUsageStats()
      .then((stats) => {
        if (!cancelled) setSiteAdmin(stats.allowed === true)
      })
      .catch(() => {
        if (!cancelled) setSiteAdmin(false)
      })
    return () => {
      cancelled = true
    }
  }, [repo])

  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/admin" className="flex min-w-0 items-center gap-2.5 no-underline">
            <img
              src="/favicon.svg"
              alt="KeepSake logo"
              className="h-8 w-8 flex-none rounded-lg shadow-[0_6px_14px_-6px_rgba(30,64,175,0.55)]"
            />
            <span className="truncate text-[15px] font-semibold tracking-tight text-slate-900">KeepSake</span>
            <span className="hidden rounded-full border border-slate-200 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400 sm:inline">
              studio
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            {siteAdmin ? (
              <Link
                to="/admin/usage"
                title="Site usage analytics (site owner only)"
                className="wv-btn-ghost flex h-8 flex-none items-center gap-1.5 rounded-full px-3 text-xs font-medium"
              >
                <Activity className="h-3.5 w-3.5" />
                usage
              </Link>
            ) : null}
            {email ? <span className="hidden max-w-[180px] truncate font-mono text-[11px] text-slate-400 md:block">{email}</span> : null}
            <button
              onClick={async () => {
                try {
                  await signOut()
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Could not sign out', 'err')
                }
              }}
              className="wv-btn-ghost flex h-8 flex-none items-center gap-1.5 rounded-full px-3 text-xs font-medium"
            >
              <LogOut className="h-3.5 w-3.5" />
              sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children ?? <Outlet />}</main>
    </div>
  )
}
