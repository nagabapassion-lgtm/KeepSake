import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Search, Trash2, UserPlus } from 'lucide-react'
import type { ParsedChatResult, QuizItem, WrappedPayload } from '../../types/wrapped'
import { monthLabelOf, randomToken } from '../../lib/utils'

interface Props {
  payload: WrappedPayload
  update: (patch: Partial<WrappedPayload>) => void
  parsed: ParsedChatResult | null
  meName: string
  friendName: string
}

export default function QuizCuratorTab({ payload, update, parsed, meName, friendName }: Props) {
  const [query, setQuery] = useState('')
  const [senderFilter, setSenderFilter] = useState<'all' | string>('all')
  const [manualOpen, setManualOpen] = useState(false)
  const quiz = payload.quiz
  const pool = parsed?.candidateQuotes ?? []

  const filteredPool = pool.filter((c) => {
    if (query && !c.text.toLowerCase().includes(query.toLowerCase())) return false
    if (senderFilter !== 'all' && c.sender !== senderFilter) return false
    return true
  })

  function roleOf(sender: string): 'me' | 'friend' {
    return sender === meName ? 'me' : 'friend'
  }

  function addItem(item: QuizItem) {
    if (quiz.length >= 7) return
    update({ quiz: [...quiz, item] })
  }

  function updateItem(id: string, patch: Partial<QuizItem>) {
    update({ quiz: quiz.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
  }

  function removeItem(id: string) {
    update({ quiz: quiz.filter((q) => q.id !== id) })
  }

  function move(id: string, dir: -1 | 1) {
    const idx = quiz.findIndex((q) => q.id === id)
    const target = idx + dir
    if (idx < 0 || target < 0 || target >= quiz.length) return
    const next = [...quiz]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    update({ quiz: next })
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* candidates pool */}
      <div className="flex flex-col rounded-xl border border-neutral-200 bg-white">
        <div className="border-b border-neutral-100 p-3">
          <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.15em] text-neutral-400">
            quote ideas {parsed ? `(${pool.length})` : '— import a chat to see suggestions'}
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-300" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="search quotes"
                className="h-9 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={senderFilter}
              onChange={(e) => setSenderFilter(e.target.value)}
              className="h-9 rounded-lg border border-neutral-200 px-2 text-xs"
            >
              <option value="all">both</option>
              <option value={meName}>{meName || 'me'}</option>
              <option value={friendName}>{friendName || 'friend'}</option>
            </select>
          </div>
        </div>
        <div className="wv-scroll max-h-[420px] overflow-y-auto p-3">
          {filteredPool.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-300">
              {parsed ? 'nothing matches' : 'parse a chat in step 1 first'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {filteredPool.map((c) => {
                const already = quiz.some((q) => q.text === c.text)
                return (
                  <li key={c.id}>
                    <button
                      onClick={() =>
                        !already &&
                        addItem({
                          id: `quiz-${randomToken(6)}`,
                          text: c.text,
                          sender: roleOf(c.sender),
                          date: c.date,
                          monthLabel: c.monthLabel,
                        })
                      }
                      disabled={already || quiz.length >= 7}
                      className={
                        'flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs leading-snug transition-colors ' +
                        (already ? 'opacity-40' : 'hover:bg-neutral-50')
                      }
                    >
                      <span className="mt-0.5 min-w-[64px] flex-none font-mono text-[9px] uppercase tracking-wider text-neutral-400">
                        {c.sender === meName ? 'you' : c.sender} · {c.monthLabel.slice(0, 3)}
                      </span>
                      <span className="flex-1 text-neutral-600">&ldquo;{c.text}&rdquo;</span>
                      {!already ? <Plus className="mt-0.5 h-3.5 w-3.5 flex-none text-neutral-400" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {/* active quiz list */}
      <div className="flex flex-col rounded-xl border border-neutral-200 bg-white">
        <div className="flex items-center justify-between border-b border-neutral-100 p-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-neutral-400">
            quiz list
            <span className={'ml-2 rounded-full px-2 py-0.5 text-[10px] ' + (quiz.length >= 5 && quiz.length <= 7 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>
              {quiz.length} of 5–7
            </span>
          </p>
          <button
            onClick={() => setManualOpen((v) => !v)}
            className="flex h-8 items-center gap-1.5 rounded-full border border-neutral-200 px-3 text-[11px] font-medium text-neutral-600"
          >
            <UserPlus className="h-3.5 w-3.5" /> write your own
          </button>
        </div>

        {manualOpen ? (
          <ManualAdd onAdd={addItem} onDone={() => setManualOpen(false)} />
        ) : null}

        <div className="wv-scroll max-h-[420px] overflow-y-auto p-3">
          {quiz.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-300">nothing picked yet — tap quote ideas on the left</p>
          ) : (
            <ul className="space-y-3">
              {quiz.map((q, i) => (
                <li key={q.id} className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[9px] uppercase tracking-widest text-neutral-400">
                      round {i + 1} {q.monthLabel ? `· ${q.monthLabel}` : ''}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => move(q.id, -1)} disabled={i === 0} className="rounded p-1 text-neutral-400 disabled:opacity-30 hover:bg-neutral-200">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => move(q.id, 1)} disabled={i === quiz.length - 1} className="rounded p-1 text-neutral-400 disabled:opacity-30 hover:bg-neutral-200">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => removeItem(q.id)} className="rounded p-1 text-neutral-400 hover:bg-red-100 hover:text-red-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={q.text}
                    onChange={(e) => updateItem(q.id, { text: e.target.value })}
                    rows={2}
                    className="mt-1 w-full resize-none rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[13px] leading-snug"
                  />
                  <div className="mt-2 flex gap-2">
                    {(['me', 'friend'] as const).map((role) => (
                      <button
                        key={role}
                        onClick={() => updateItem(q.id, { sender: role })}
                        className={
                          'h-7 flex-1 rounded-full border text-[11px] font-medium ' +
                          (q.sender === role ? 'border-blue-600 bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-white' : 'border-slate-200 bg-white/70 text-slate-500')
                        }
                      >
                        {role === 'me' ? 'you' : 'friend'}
                      </button>
                    ))}
                  </div>
                  <input
                    value={q.note ?? ''}
                    onChange={(e) => updateItem(q.id, { note: e.target.value })}
                    placeholder="note shown after they guess (optional)"
                    className="mt-2 h-9 w-full rounded-lg border border-neutral-200 px-3 text-xs italic"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function ManualAdd({ onAdd, onDone }: { onAdd: (item: QuizItem) => void; onDone: () => void }) {
  const [text, setText] = useState('')
  const [sender, setSender] = useState<'me' | 'friend'>('friend')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')

  function add() {
    if (!text.trim()) return
    onAdd({
      id: `quiz-${randomToken(6)}`,
      text: text.trim(),
      sender,
      date: date || undefined,
      monthLabel: date ? monthLabelOf(date) : undefined,
      note: note || undefined,
    })
    onDone()
  }

  return (
    <div className="wv-fade-up space-y-2 border-b border-neutral-100 bg-neutral-50 p-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="write a quote by hand…"
        className="w-full resize-none rounded-lg border border-neutral-200 px-3 py-2 text-[13px]"
      />
      <div className="flex gap-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 flex-1 rounded-lg border border-neutral-200 px-3 text-xs" />
        <select value={sender} onChange={(e) => setSender(e.target.value as 'me' | 'friend')} className="h-9 rounded-lg border border-neutral-200 px-2 text-xs">
          <option value="me">you</option>
          <option value="friend">friend</option>
        </select>
        <button onClick={add} disabled={!text.trim()} className="h-9 rounded-lg bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] px-4 text-xs font-semibold text-white disabled:opacity-40">
          add
        </button>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="note shown after they guess (optional)" className="h-9 w-full rounded-lg border border-neutral-200 px-3 text-xs italic" />
    </div>
  )
}
