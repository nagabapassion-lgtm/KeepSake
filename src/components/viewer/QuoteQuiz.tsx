import { useState } from 'react'
import { ArrowRight, Check, Quote, X } from 'lucide-react'
import type { WrappedPayload } from '../../types/wrapped'
import { fmtDate } from '../../lib/utils'

export default function QuoteQuiz({ payload, onDone }: { payload: WrappedPayload; onDone: () => void }) {
  const quiz = payload.quiz
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<'me' | 'friend' | null>(null)
  const [score, setScore] = useState(0)
  const [results, setResults] = useState<Array<boolean>>([])
  const [done, setDone] = useState(false)

  if (quiz.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-10 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-[var(--wv-muted)]">act 3</p>
        <p className="text-lg text-[var(--wv-fg)]">Who said it?</p>
        <p className="text-sm text-[var(--wv-muted)]">No quotes curated yet — add some in the studio.</p>
      </div>
    )
  }

  const item = quiz[idx]
  const correct = item.sender
  const isRight = picked === correct

  function pick(choice: 'me' | 'friend') {
    if (picked) return
    setPicked(choice)
    const right = choice === correct
    if (right) setScore((s) => s + 1)
    setResults((r) => [...r, right])
  }

  function next() {
    if (idx >= quiz.length - 1) {
      setDone(true)
      return
    }
    setIdx((i) => i + 1)
    setPicked(null)
  }

  if (done) {
    const ratio = score / quiz.length
    const verdict =
      ratio >= 0.85
        ? 'You know us scarily well.'
        : ratio >= 0.5
          ? 'You speak fluent us.'
          : 'Suspiciously low. Were you even there?'
    return (
      <div className="wv-fade-up flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">final score</p>
        <p className="font-mono text-6xl text-[var(--wv-fg)]">
          {score}<span className="text-[var(--wv-muted)]"> / {quiz.length}</span>
        </p>
        <div className="flex gap-1.5">
          {results.map((r, i) => (
            <span key={i} className={'h-1.5 w-6 rounded-full ' + (r ? 'bg-[var(--wv-accent)]' : 'bg-[var(--wv-line)]')} />
          ))}
        </div>
        <p className="text-lg text-[var(--wv-fg)]">{verdict}</p>
        <button
          onClick={onDone}
          className="mt-4 flex h-12 items-center gap-2 rounded-full bg-[var(--wv-accent)] px-8 text-sm font-semibold text-[var(--wv-bg)]"
        >
          Unlock the letter <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    )
  }

  const meLabel = payload.meNickname
  const friendLabel = payload.friendNickname

  return (
    <div className="flex h-full flex-col px-6 py-6">
      <div className="mb-6">
        <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">
          act 3 · who said it? · round {idx + 1} of {quiz.length}
        </p>
        <div className="mt-2 flex gap-1.5">
          {quiz.map((_, i) => (
            <span
              key={i}
              className={
                'h-1.5 flex-1 rounded-full ' +
                (i < results.length ? (results[i] ? 'bg-[var(--wv-accent)]' : 'bg-[var(--wv-line)]') : i === idx ? 'bg-[var(--wv-fg)] opacity-40' : 'bg-[var(--wv-line)]')
              }
            />
          ))}
        </div>
      </div>

      <div className="wv-pop flex flex-1 flex-col">
        <div className="flex justify-center">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--wv-line)] bg-[var(--wv-card)]">
            <Quote className="h-4 w-4 text-[var(--wv-accent)]" />
          </div>
        </div>
        <p className="mt-5 flex-1 text-center text-[22px] font-medium leading-[1.35] tracking-tight text-[var(--wv-fg)]">
          &ldquo;{item.text}&rdquo;
        </p>

        {picked === null ? (
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              onClick={() => pick('me')}
              className="h-14 rounded-2xl border border-[var(--wv-line)] bg-[var(--wv-card)] text-base font-semibold text-[var(--wv-fg)] transition-colors active:border-[var(--wv-accent)]"
            >
              {meLabel}
            </button>
            <button
              onClick={() => pick('friend')}
              className="h-14 rounded-2xl border border-[var(--wv-line)] bg-[var(--wv-card)] text-base font-semibold text-[var(--wv-fg)] transition-colors active:border-[var(--wv-accent)]"
            >
              {friendLabel}
            </button>
          </div>
        ) : (
          <div className="wv-fade-up mt-6">
            <div className="grid grid-cols-2 gap-3">
              <div
                className={
                  'flex h-14 items-center justify-center gap-2 rounded-2xl border text-base font-semibold ' +
                  (correct === 'me' ? 'border-[var(--wv-accent)] bg-[var(--wv-accent)] text-[var(--wv-bg)]' : 'border-[var(--wv-line)] text-[var(--wv-muted)] opacity-40')
                }
              >
                {meLabel} {correct === 'me' ? <Check className="h-4 w-4" /> : null}
              </div>
              <div
                className={
                  'flex h-14 items-center justify-center gap-2 rounded-2xl border text-base font-semibold ' +
                  (correct === 'friend' ? 'border-[var(--wv-accent)] bg-[var(--wv-accent)] text-[var(--wv-bg)]' : 'border-[var(--wv-line)] text-[var(--wv-muted)] opacity-40')
                }
              >
                {friendLabel} {correct === 'friend' ? <Check className="h-4 w-4" /> : null}
              </div>
            </div>
            <p className={'mt-4 text-center text-xs font-medium ' + (isRight ? 'text-[var(--wv-accent)]' : 'text-[var(--wv-muted)]')}>
              {isRight ? 'you called it' : 'not quite —'} {correct === 'me' ? meLabel : friendLabel} sent this · {fmtDate(item.date, 'short')}
            </p>
            {item.note ? <p className="mt-2 text-center text-sm italic text-[var(--wv-muted)]">{item.note}</p> : null}
            <button
              onClick={next}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--wv-accent)] text-sm font-semibold text-[var(--wv-bg)]"
            >
              {idx >= quiz.length - 1 ? 'See the score' : 'Next quote'} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      {picked !== null && !isRight ? <X className="hidden" /> : null}
    </div>
  )
}
