import type { ReactNode } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Gift, LogOut, TriangleAlert } from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'

export default function AdminLayout({ children }: { children?: ReactNode }) {
  const { mode, email, signOut } = useRepo()
  const toast = useToast()

  return (
    <div className="min-h-[100dvh]">
      {mode === 'local' ? (
        <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-[12px] text-amber-800">
          <TriangleAlert className="h-3.5 w-3.5 flex-none" />
          <span>
            Demo mode — everything lives in this browser. Add <span className="font-mono text-[11px]">VITE_SUPABASE_URL</span> +{' '}
            <span className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</span> to go live.
          </span>
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/admin" className="flex min-w-0 items-center gap-2.5 no-underline">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] shadow-[0_8px_18px_-8px_rgba(29,78,216,0.7)]">
              <Gift className="h-4 w-4 text-white" strokeWidth={1.5} />
            </span>
            <span className="truncate text-[15px] font-semibold tracking-tight text-slate-900">wrapped &amp; vault</span>
            <span className="hidden rounded-full border border-slate-200 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-slate-400 sm:inline">
              studio
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/w/demo" target="_blank" className="hidden font-mono text-[11px] text-slate-400 no-underline hover:text-slate-700 sm:block">
              view demo
            </Link>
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
