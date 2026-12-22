import { EyeOff, Eye } from 'lucide-react'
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
      {/* nicknames + theme */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">your display name</span>
          <input
            value={payload.meNickname}
            onChange={(e) => update({ meNickname: e.target.value })}
            placeholder="Alex"
            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm"
          />
        </label>
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">friend nickname</span>
          <input
            value={payload.friendNickname}
            onChange={(e) => update({ friendNickname: e.target.value })}
            placeholder="Maya"
            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm"
          />
        </label>
      </div>

      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">theme</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {THEME_LIST.map((t) => (
            <button
              key={t.id}
              onClick={() => update({ theme: t.id as ThemeId })}
              className={
                'flex items-center gap-2 rounded-xl border p-3 text-left transition-shadow ' +
                (payload.theme === t.id ? 'border-neutral-900 ring-2 ring-neutral-200' : 'border-neutral-200 hover:border-neutral-300')
              }
            >
              <span className="h-8 w-8 flex-none rounded-lg border border-neutral-200" style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }} />
              <span className="text-xs font-medium text-neutral-700">{t.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 font-mono text-[9px] text-neutral-400">the friend can preview the letter in any of the three</p>
      </div>

      {/* card visibility + overrides */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">story cards</p>
        {!stats ? (
          <p className="mt-2 rounded-xl border border-dashed border-neutral-200 p-4 text-xs text-neutral-400">
            Import a chat first — the cards and their defaults appear here.
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {CARDS.map((card) => {
              const o = payload.cardOverrides[card.id] ?? {}
              return (
                <details key={card.id} className="group rounded-xl border border-neutral-200 bg-white">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                    <span className="flex items-center gap-2">
                      {o.hidden ? <EyeOff className="h-3.5 w-3.5 text-neutral-300" /> : <Eye className="h-3.5 w-3.5 text-neutral-400" />}
                      <span className={'text-sm font-medium ' + (o.hidden ? 'text-neutral-300 line-through' : 'text-neutral-700')}>{card.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-neutral-300 group-open:hidden">edit</span>
                  </summary>
                  <div className="space-y-2 border-t border-neutral-100 px-4 py-3">
                    <label className="block">
                      <span className="font-mono text-[9px] uppercase tracking-widest text-neutral-400">headline</span>
                      <input
                        value={o.headline ?? ''}
                        placeholder={card.defaultHeadline(payload)}
                        onChange={(e) => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, headline: e.target.value } } })}
                        className="mt-1 h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="font-mono text-[9px] uppercase tracking-widest text-neutral-400">subtitle</span>
                      <input
                        value={o.sub ?? ''}
                        placeholder={card.defaultSub?.(payload) ?? ''}
                        onChange={(e) => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, sub: e.target.value } } })}
                        className="mt-1 h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                      />
                    </label>
                    <button
                      onClick={() => update({ cardOverrides: { ...payload.cardOverrides, [card.id]: { ...o, hidden: !o.hidden } } })}
                      className="h-8 rounded-full border border-neutral-200 px-3 text-[11px] font-medium text-neutral-600"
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
        <div className="rounded-xl bg-neutral-900 p-4 font-mono text-[11px] leading-relaxed text-neutral-300">
          <p className="mb-2 text-[9px] uppercase tracking-[0.2em] text-neutral-500">computed (read-only)</p>
          <p>{fmtNumber(stats.totalMessages)} total · {fmtNumber(stats.meCount)} me / {fmtNumber(stats.friendCount)} friend</p>
          <p>started {stats.meStarted}/{stats.friendStarted} · replies {fmtDuration(stats.meReplyMinutes)} vs {fmtDuration(stats.friendReplyMinutes)}</p>
          <p>streak {stats.longestStreakDays}d · peak {fmtHour(stats.peakHour)} · late {stats.lateNightPercent}% · media {stats.mediaCount}</p>
        </div>
      ) : null}
    </div>
  )
}
