import { useState } from 'react'
import type { WrappedRecord } from '../../types/wrapped'
import WrappedExperience, { type Stage } from '../viewer/WrappedExperience'

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: 'cover', label: 'cover' },
  { id: 'act1', label: 'wrapped' },
  { id: 'act2', label: 'commits' },
  { id: 'act3', label: 'quiz' },
  { id: 'act4', label: 'letter' },
]

export default function PhonePreview({ record }: { record: WrappedRecord }) {
  const [stage, setStage] = useState<Stage>('cover')

  return (
    <div className="sticky top-6 flex flex-col items-center gap-3">
      {/* stage jump */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {STAGES.map((s) => (
          <button
            key={s.id}
            onClick={() => setStage(s.id)}
            className={
              'rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ' +
              (stage === s.id ? 'bg-neutral-900 text-white' : 'border border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400')
            }
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* phone frame */}
      <div className="relative h-[740px] w-[360px] overflow-hidden rounded-[40px] border-[10px] border-neutral-900 bg-neutral-900 shadow-2xl">
        <div className="absolute left-1/2 top-0 z-20 h-6 w-28 -translate-x-1/2 rounded-b-2xl bg-neutral-900" />
        <div className="h-full overflow-hidden bg-white">
          <WrappedExperience record={record} mode="preview" stage={stage} onStageChange={setStage} />
        </div>
      </div>

      <p className="font-mono text-[10px] text-neutral-400">
        /w/{record.slug} · {record.status}
      </p>
    </div>
  )
}
