import { BarChart3, Eye, EyeOff, Info } from 'lucide-react'
import type { ThemeId, WrappedPayload } from '../../types/wrapped'
import { THEME_LIST } from '../../lib/themes'
import { fmtDuration, fmtHour, fmtNumber } from '../../lib/utils'

const CARDS: Array<{ id: string; label: string; defaultHeadline: (p: WrappedPayload) => string; defaultSub?: (p: WrappedPayload) => string }> = [
  { id: 'intro', label: 'The year', defaultHeadline: () => 'total messages', defaultSub: () => 'the split between you two' },
  { id: 'initiators', label: 'Who starts it', defaultHeadline: () => '', defaultSub: () => 'conversations started + median replies' },
  { id: 'hours', label: 'Peak hours', defaultHeadline: () => '', defaultSub: () => '24-hour chart + late-night share' },
  { id: 'records', label: 'Records', defaultHeadline: () => '', defaultSub: () => 'streak, busiest day, media count' },
  { id: 'hits', label: 'Greatest hits', defaultHeadline: () => '', defaultSub: () => 'top emojis + words' },
]

interface Props {
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
}

export default function StatsTab({ payload, update }: Props) {
  const stats = payload.stats

  return (
    <div className="space-y-6">
      {/* what this tab is for */}
      <div className="wv-glass rounded-2xl p-5">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
          <Info className="h-4 w-4 flex-none text-blue-600" />
          What this tab is for
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
          These numbers <span className="font-medium text-slate-800">become your friend&apos;s story cards</span> — the five
          swipeable cards in act 1 of the preview on the right. You don&apos;t have to configure anything: after importing a
          chat, the cards write themselves. Tweak things only if you want to:
        </p>
        <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-500">
          <li>
            <span className="font-medium text-slate-700">Nicknames</span> — the two names shown on every card.
          </li>
          <li>
            <span className="font-medium text-slate-700">Theme</span> — the look your friend&apos;s phone shows. Aurora and
            Porcelain are the highest-contrast picks.
          </li>
          <li>
            <span className="font-medium text-slate-700">Story cards</span> — rewrite a headline, or hide a card you find boring.
          </li>
          <li>
            <span className="font-medium text-slate-700">Read-only snapshot</span> — the computed truth, for your own sanity check.
          </li>
        </ul>
        <p className="mt-3 text-[10px] font-medium text-slate-400">the phone preview on the right always shows your latest edits</p>
      </div>

      {/* nicknames + theme */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">your display name</span>
          <input
            value={payload.meNickname}
            onChange={(e) => update({ meNickname: e.target.value })}
            placeholder="Alex"
            className="wv-input mt-1 h-10 w-full px-3 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">friend nickname</span>
          <input
            value={payload.friendNickname}
            onChange={(e) => update({ friendNickname: e.target.value })}
            placeholder="Maya"
            className="wv-input mt-1 h-10 w-full px-3 text-sm"
          />
        </label>
      </div>

      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">theme</p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
        <p className="mt-1.5 text-[9px] font-medium text-slate-400">the friend can still preview the letter in any theme</p>
      </div>

      {/* card visibility + overrides */}
      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">story cards (act 1 of their experience)</p>
        {!stats ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-400">
            Import a chat first — the cards and their defaults appear here.
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {CARDS.map((card) => {
              const o = payload.cardOverrides[card.id] ?? {}
              return (
                <details key={card.id} className="wv-glass-soft group rounded-xl">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                    <span className="flex items-center gap-2">
                      {o.hidden ? <EyeOff className="h-3.5 w-3.5 text-slate-300" /> : <Eye className="h-3.5 w-3.5 text-slate-400" />}
                      <span className={'text-sm font-medium ' + (o.hidden ? 'text-slate-300 line-through' : 'text-slate-700')}>{card.label}</span>
                    </span>
                    <span className="text-[10px] font-medium text-slate-300 group-open:hidden">edit</span>
                  </summary>
                  <div className="space-y-2 border-t border-slate-100 px-4 py-3">
                    <label className="block">
                      <span className="text-[9px] font-medium uppercase tracking-widest text-slate-400">headline</span>
                      <input
                        value={o.headline ?? ''}
                        placeholder={card.defaultHeadline(payload)}
                        onChange={(e) => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, headline: e.target.value } } })}
                        className="wv-input mt-1 h-9 w-full px-3 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[9px] font-medium uppercase tracking-widest text-slate-400">subtitle</span>
                      <input
                        value={o.sub ?? ''}
                        placeholder={card.defaultSub?.(payload) ?? ''}
                        onChange={(e) => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, sub: e.target.value } } })}
                        className="wv-input mt-1 h-9 w-full px-3 text-sm"
                      />
                    </label>
                    <button
                      onClick={() => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, hidden: !o.hidden } } })}
                      className="wv-btn-ghost h-8 rounded-full px-3 text-[11px] font-medium"
                    >
                      {o.hidden ? 'Show card' : 'Hide card'}
                    </button>
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </div>

      {/* computed stat snapshot */}
      {stats ? (
        <div className="rounded-xl bg-[linear-gradient(135deg,#0b1020,#141b2e)] p-4 font-mono text-[11px] leading-relaxed text-slate-300">
          <p className="mb-2 flex items-center gap-1.5 text-[9px] uppercase tracking-[0.2em] text-slate-500">
            <BarChart3 className="h-3 w-3" /> computed (read-only) — the truth the cards are built from
          </p>
          <p>{fmtNumber(stats.totalMessages)} total · {fmtNumber(stats.meCount)} me / {fmtNumber(stats.friendCount)} friend</p>
          <p>started {stats.meStarted}/{stats.friendStarted} · replies {fmtDuration(stats.meReplyMinutes)} vs {fmtDuration(stats.friendReplyMinutes)}</p>
          <p>streak {stats.longestStreakDays}d · peak {fmtHour(stats.peakHour)} · late {stats.lateNightPercent}% · media {stats.mediaCount}</p>
        </div>
      ) : null}
    </div>
  )
}
