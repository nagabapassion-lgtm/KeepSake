import { useEffect, useRef, useState } from 'react'
import type { WrappedPayload, WrappedRecord } from '../../types/wrapped'
import ThemeScope from '../shared/ThemeScope'
import PasscodeGate from './PasscodeGate'
import WrappedDeck from './WrappedDeck'
import CommitHeatmap, { DaySheet } from './CommitHeatmap'
import QuoteQuiz from './QuoteQuiz'
import LetterView from './LetterView'
import ReplyBox from './ReplyBox'

export type Stage = 'cover' | 'act1' | 'act2' | 'act3' | 'act4'

const STAGE_ACT: Record<Stage, number> = { cover: 0, act1: 1, act2: 2, act3: 3, act4: 4 }

interface Props {
  record: WrappedRecord
  mode: 'live' | 'preview'
  /** controlled stage (admin phone preview) */
  stage?: Stage
  onStageChange?: (s: Stage) => void
  /** live only — passcode retained from unlock, used for the reply box */
  replyHandler?: (message: string) => Promise<void>
}

/**
 * The full 4-act friend experience. Used by /w/:slug (live) and the admin
 * phone preview (controlled stage, no gate). The reply card always renders —
 * in preview it shows with sending disabled so owners see the real flow.
 */
export default function WrappedExperience({ record, mode, stage: stageProp, onStageChange, replyHandler }: Props) {
  const [internalStage, setInternalStage] = useState<Stage>('cover')
  const [dayOpen, setDayOpen] = useState<string | null>(null)
  const stage = stageProp ?? internalStage
  const setStage = onStageChange ?? setInternalStage
  const scrollRef = useRef<HTMLDivElement>(null)

  const payload: WrappedPayload = record.payload
  const year = typeof payload.stats?.year === 'number' ? payload.stats.year : 2026

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [stage, dayOpen])

  function restart() {
    setStage('act1')
  }

  const act = STAGE_ACT[stage]

  return (
    <ThemeScope theme={payload.theme} className="relative flex h-full flex-col">
      {/* act chrome — transparent so the split page shows through (the header
          lives in the deep upper zone) */}
      {stage !== 'cover' ? (
        <header className="relative z-10 flex flex-none flex-col items-center gap-1.5 border-b border-[var(--wv-dim)] px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+14px)]">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-semibold text-[var(--wv-fg)]">{payload.friendNickname || payload.friendName || 'a friend'}</span>
            <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-[var(--wv-muted)]">{year} keepsake</span>
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={'h-1 w-4 rounded-full ' + (act >= n ? 'bg-[var(--wv-accent)]' : 'bg-[var(--wv-dim)]')} />
            ))}
          </div>
        </header>
      ) : null}

      {/* scrolling stage area — flex-1 so it fills the space below the chrome */}
      <div ref={scrollRef} className={'wv-scroll min-h-0 flex-1 overflow-y-auto ' + (stage === 'cover' ? 'overflow-hidden' : '')}>
        {/* cover + act 1 are fixed-height stages (h-full so the deck can center
            vertically); acts 2–4 grow with content and scroll */}
        <div key={stage} className={'min-h-full ' + (stage === 'cover' || stage === 'act1' ? 'h-full' : 'wv-fade-in')}>
          {stage === 'cover' ? (
            <PasscodeGate
              heroUrl={payload.photos.hero?.url}
              heroCaption={payload.photos.hero?.caption}
              friendName={payload.friendName}
              teaser={payload.photos.hero?.caption ?? 'Made from our year'}
              year={payload.stats?.year ?? year}
              onBegin={() => setStage('act1')}
            />
          ) : stage === 'act1' ? (
            <WrappedDeck payload={payload} onDone={() => setStage('act2')} />
          ) : stage === 'act2' ? (
            <CommitHeatmap
              payload={payload}
              onContinue={() => setStage('act3')}
              onOpenDay={(date) => setDayOpen(date)}
            />
          ) : stage === 'act3' ? (
            <QuoteQuiz payload={payload} onDone={() => setStage('act4')} />
          ) : (
            <LetterView
              payload={payload}
              onRestart={restart}
              replySlot={
                <ReplyBox
                  preview={mode === 'preview' || !replyHandler}
                  onSubmit={replyHandler ?? (async () => undefined)}
                />
              }
            />
          )}
        </div>
      </div>

      {/* day sheet overlay */}
      {dayOpen && payload.stats ? (
        <DaySheet
          date={dayOpen}
          count={payload.stats.dailyCounts[dayOpen] ?? 0}
          annotation={payload.annotations.find((a) => a.date === dayOpen)}
          onContinue={() => {
            setDayOpen(null)
            setStage('act3')
          }}
          onClose={() => setDayOpen(null)}
        />
      ) : null}
    </ThemeScope>
  )
}
