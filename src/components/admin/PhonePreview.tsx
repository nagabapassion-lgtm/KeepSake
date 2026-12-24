import { useState } from 'react'
import type { WrappedRecord } from '../../types/wrapped'
import WrappedExperience, { type Stage } from '../viewer/WrappedExperience'

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: 'cover', label: 'cover' },
  { id: 'act1', label: 'keepsake' },
  { id: 'act2', label: 'commits' },
  { id: 'act3', label: 'quiz' },
  { id: 'act4', label: 'letter' },
]

export default function PhonePreview({ record }: { record: WrappedRecord }) {
  const [stage, setStage] = useState<Stage>('cover')

  return (
    <div className="wv-glass-soft flex w-full min-w-0 flex-col items-center gap-3 overflow-x-clip rounded-3xl px-3 py-5 lg:sticky lg:top-20">
      <p className="text-[9px] font-medium uppercase tracking-[0.25em] text-slate-400">live preview</p>

      {/* stage jump */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {STAGES.map((s) => (
          <button
            key={s.id}
            onClick={() => setStage(s.id)}
            className={
              'rounded-full px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider transition-colors ' +
              (stage === s.id
                ? 'bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-white'
                : 'border border-slate-200 bg-white/70 text-slate-500 hover:border-blue-400')
            }
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* phone frame — shrinks on narrow screens */}
      <div className="origin-top scale-[0.86] sm:scale-100">
        <div className="relative h-[740px] w-[360px] overflow-hidden rounded-[40px] border-[10px] border-slate-900 bg-slate-900 shadow-2xl">
          <div className="absolute left-1/2 top-0 z-20 h-6 w-28 -translate-x-1/2 rounded-b-2xl bg-slate-900" />
          <div className="h-full overflow-hidden bg-white">
            <WrappedExperience record={record} mode="preview" stage={stage} onStageChange={setStage} />
          </div>
        </div>
      </div>

      <p className="font-mono text-[10px] text-slate-400">
        /w/{record.slug} · {record.status}
      </p>
    </div>
  )
}
