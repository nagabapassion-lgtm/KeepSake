import { useEffect, useState } from 'react'
import { BarChart3, Inbox, Lock, RefreshCcw, ShieldAlert, Users } from 'lucide-react'
import { useRepo } from '../../lib/repository'
import type { UsageStats } from '../../types/wrapped'
import { fmtNumber } from '../../lib/utils'

type Phase = 'loading' | 'ready' | 'denied' | 'error'

function fmtWhen(iso: string | null): string {
  if (!iso) return 'never'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'never'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export default function UsageDashboard() {
  const { repo } = useRepo()
  const [phase, setPhase] = useState<Phase>('loading')
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setPhase('loading')
      try {
        const s = await repo.getUsageStats()
        if (cancelled) return
        if (!s.allowed) {
          setStats(null)
          setPhase('denied')
        } else {
          setStats(s)
          setPhase('ready')
        }
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Could not load usage')
        setPhase('error')
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [repo, reloadTick])

  if (phase === 'loading') {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <RefreshCcw className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (phase === 'denied') {
    return (
      <div className="wv-glass mx-auto mt-12 max-w-xl rounded-3xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
          <Lock className="h-5 w-5 text-slate-500" />
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">This dashboard is only for the site owner</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Usage analytics are visible only to accounts listed in the <span className="font-mono text-xs">site_admins</span> table.
          The site owner account is seeded together with the database schema — this account is not one of them.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Sign in with the site owner account, or have the site owner grant this account access with a one-line insert
          in the Supabase SQL editor:
        </p>
        <p className="mt-3 rounded-xl border border-slate-200 bg-white/80 px-4 py-3 font-mono text-[11px] text-slate-700">
          insert into public.site_admins (email) values (&#39;their-login-email&#39;);
        </p>
      </div>
    )
  }

  if (phase === 'error') {
    return (
      <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50">
          <ShieldAlert className="h-5 w-5 text-red-500" />
        </div>
        <p className="mt-4 text-sm font-medium text-red-700">Could not load usage analytics</p>
        <p className="mt-2 break-words text-xs text-red-600">{error}</p>
        <p className="mt-3 text-xs text-slate-500">
          This update adds analytics tables — re-run <span className="font-mono">supabase/schema.sql</span> in the SQL editor, then reload.
        </p>
      </div>
    )
  }

  if (!stats) return null
  const rows = [...stats.rows].sort((a, b) => b.unlocks - a.unlocks || b.replies - a.replies)

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">How people are using the site</h1>
          <p className="font-mono text-[11px] text-slate-400">
            every published unlock and reply, site-wide · anonymous (no names beyond the wrappeds&apos;)
          </p>
        </div>
        <button
          onClick={() => setReloadTick((n) => n + 1)}
          title="Refresh"
          className="wv-btn-ghost flex h-9 items-center gap-2 rounded-full px-4 text-xs font-medium"
        >
          <RefreshCcw className="h-3.5 w-3.5" /> refresh
        </button>
      </div>

      {/* summary tiles */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'owners', value: fmtNumber(stats.owners), icon: Users, hint: 'accounts with a studio' },
          { label: 'wrappeds', value: fmtNumber(stats.wrappeds), icon: BarChart3, hint: `${fmtNumber(stats.published)} published` },
          { label: 'unlocks', value: fmtNumber(stats.unlocks), icon: BarChart3, hint: `${fmtNumber(stats.unlocks7d)} in the last 7 days` },
          { label: 'replies sent', value: fmtNumber(stats.replies), icon: Inbox, hint: 'from friends' },
          { label: 'last opened', value: rows[0]?.lastOpenedAt ? fmtWhen(rows[0].lastOpenedAt) : 'never', icon: BarChart3, hint: 'most recent unlock' },
        ].map((t) => {
          const Icon = t.icon
          return (
            <div key={t.label} className="wv-glass rounded-2xl p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">
                <Icon className="h-3 w-3" /> {t.label}
              </p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{t.value}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{t.hint}</p>
            </div>
          )
        })}
      </div>

      {/* per-wrapped table */}
      {rows.length === 0 ? (
        <div className="wv-glass mt-6 rounded-3xl border-dashed p-12 text-center">
          <p className="text-sm font-medium text-slate-700">No wrappeds exist yet.</p>
          <p className="mt-1 text-xs text-slate-400">Numbers appear here as owners publish and friends open links.</p>
        </div>
      ) : (
        <div className="wv-glass mt-6 overflow-hidden rounded-2xl">
          <div className="wv-scroll overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-[0.15em] text-slate-400">
                  <th className="px-5 py-3 font-medium">Keepsake</th>
                  <th className="px-3 py-3 font-medium">Owner</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 text-right font-medium">Unlocks</th>
                  <th className="px-3 py-3 text-right font-medium">Replies</th>
                  <th className="px-5 py-3 font-medium">Last opened</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.slug} className="border-b border-slate-50 last:border-b-0">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{r.friendName || '—'}</p>
                      <p className="font-mono text-[10px] text-slate-400">/w/{r.slug}</p>
                    </td>
                    <td className="max-w-[200px] truncate px-3 py-3.5 font-mono text-[11px] text-slate-500">
                      {r.ownerEmail ?? 'unknown'}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={
                          'inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ' +
                          (r.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-[12px] text-slate-700">{fmtNumber(r.unlocks)}</td>
                    <td className="px-3 py-3.5 text-right font-mono text-[12px] text-slate-700">{fmtNumber(r.replies)}</td>
                    <td className="px-5 py-3.5 font-mono text-[10px] text-slate-400">{fmtWhen(r.lastOpenedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-4 text-[10px] leading-relaxed text-slate-400">
        Events are written by the public unlock/reply RPCs themselves (slug + wrapped id only — never passcodes, letters or chat
        content) and are readable only by accounts in <span className="font-mono">site_admins</span>.
      </p>
    </div>
  )
}
