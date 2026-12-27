import { Eye, EyeOff } from 'lucide-react'
import type { ThemeId, WrappedPayload } from '../../types/wrapped'
import { THEME_LIST } from '../../lib/themes'

const CARDS: Array<{ id: string; label: string }> = [
  { id: 'intro', label: 'The year' },
  { id: 'initiators', label: 'Who starts it' },
  { id: 'hours', label: 'Peak hours' },
  { id: 'records', label: 'Longest streak' },
  { id: 'hits', label: 'Greatest hits' },
]

interface Props {
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
}

export default function StatsTab({ payload, update }: Props) {
  const stats = payload.stats

  return (
    <div className="space-y-6">
      {/* names + theme */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">your name</span>
          <input
            value={payload.meNickname}
            onChange={(e) => update({ meNickname: e.target.value })}
            placeholder="Alex"
            className="wv-input mt-1 h-10 w-full px-3 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">their name</span>
          <input
            value={payload.friendName || payload.friendNickname}
            onChange={(e) => update({ friendName: e.target.value, friendNickname: e.target.value })}
            placeholder="Maya"
            className="wv-input mt-1 h-10 w-full px-3 text-sm"
          />
        </label>
      </div>

      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">theme</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {THEME_LIST.map((t) => (
            <button
              key={t.id}
              onClick={() => update({ theme: t.id as ThemeId })}
              className={
                'flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ' +
                (payload.theme === t.id
                  ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-100'
                  : 'border-slate-200 bg-white/70 hover:border-blue-300')
              }
            >
              <span className="h-9 w-9 flex-none rounded-lg border border-slate-200" style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }} />
              <span>
                <span className="block text-xs font-semibold text-slate-700">{t.label}</span>
                <span className="block font-mono text-[9px] text-slate-400">{t.id}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[9px] font-medium text-slate-400">this theme stays the same through every act</p>
      </div>

      {/* card visibility */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">story cards (act 1 of their experience)</p>
        {!stats ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-400">
            Import a chat first — the cards and their defaults appear here.
          </p>
        ) : (
          <div className="wv-scroll mt-2 flex gap-2 overflow-x-auto pb-2">
            {CARDS.map((card) => {
              const o = payload.cardOverrides[card.id] ?? {}
              return (
                <button
                  key={card.id}
                  onClick={() => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, hidden: !o.hidden } } })}
                  className={
                    'wv-glass-soft flex min-w-[150px] flex-col items-start rounded-xl px-4 py-3 text-left transition-all ' +
                    (o.hidden ? 'opacity-55' : 'hover:border-blue-300')
                  }
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className={'text-sm font-medium ' + (o.hidden ? 'text-slate-400 line-through' : 'text-slate-700')}>{card.label}</span>
                    {o.hidden ? <EyeOff className="h-3.5 w-3.5 text-slate-400" /> : <Eye className="h-3.5 w-3.5 text-blue-600" />}
                  </span>
                  <span className="mt-2 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                    {o.hidden ? 'Show card' : 'Hide card'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
