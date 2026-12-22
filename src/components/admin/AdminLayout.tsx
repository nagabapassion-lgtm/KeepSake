import type { ReactNode } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Gift, LogOut, TriangleAlert } from 'lucide-react'
import { useRepo } from '../../lib/repository'
import { useToast } from '../shared/Toast'

export default function AdminLayout({ children }: { children?: ReactNode }) {
  const { mode, email, signOut } = useRepo()
  const toast = useToast()

  return (
    <div className="min-h-[100dvh] bg-neutral-100">
      {mode === 'local' ? (
        <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-center text-[12px] text-amber-800">
          <TriangleAlert className="h-3.5 w-3.5 flex-none" />
          <span>
            Demo mode — everything lives in this browser. Add <span className="font-mono text-[11px]">VITE_SUPABASE_URL</span> +{' '}
            <span className="font-mono text-[11px]">VITE_SUPABASE_ANON_KEY</span> to go live.
          </span>
        </div>
      ) : null}

      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
          <Link to="/admin" className="flex items-center gap-2.5 no-underline">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900">
              <Gift className="h-4 w-4 text-[#c9a86a]" strokeWidth={1.5} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-neutral-900">wrapped &amp; vault</span>
            <span className="rounded-full border border-neutral-200 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-400">
              studio
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/w/demo" target="_blank" className="font-mono text-[11px] text-neutral-400 no-underline hover:text-neutral-700">
              view demo
            </Link>
            {email ? <span className="hidden font-mono text-[11px] text-neutral-400 sm:block">{email}</span> : null}
            <button
              onClick={async () => {
                try {
                  await signOut()
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Could not sign out', 'err')
                }
              }}
              className="flex h-8 items-center gap-1.5 rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6">{children ?? <Outlet />}</main>
    </div>
  )
}
