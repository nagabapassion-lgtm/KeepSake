import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CloudUpload, Database, FileText, LoaderCircle, ShieldCheck, Sparkles, Trash2, Upload } from 'lucide-react'
import { parseWhatsAppChat, type ParseOptions } from '../../lib/chatParser'
import { generateSampleChat } from '../../lib/sampleData'
import { useRepo, type ChatUploadInfo } from '../../lib/repository'
import type { ParsedChatResult } from '../../types/wrapped'
import { fmtDate, fmtDateRange, fmtDuration, fmtNumber } from '../../lib/utils'

export interface AppliedParse {
  parsed: ParsedChatResult
  meName: string
  friendName: string
  year: number | 'all'
}

interface Props {
  recordId: string
  onApplied: (result: AppliedParse) => void
  hasStats: boolean
}

export default function ChatImportTab({ recordId, onApplied, hasStats }: Props) {
  const { repo } = useRepo()
  const [rawText, setRawText] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [autoParse, setAutoParse] = useState(false)
  const [dateFormat, setDateFormat] = useState<'auto' | 'dmY' | 'mdY'>('auto')
  const [year, setYear] = useState<number | 'all'>(2026)
  const [parsed, setParsed] = useState<ParsedChatResult | null>(null)
  const [meName, setMeName] = useState('')
  const [friendName, setFriendName] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [stored, setStored] = useState<ChatUploadInfo | null>(null)
  const [storing, setStoring] = useState(false)
  const [storedDeleted, setStoredDeleted] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // previously saved source for this wrapped, if any
  useEffect(() => {
    let cancelled = false
    repo
      .getChatUpload(recordId)
      .then((info) => {
        if (!cancelled && info) setStored(info)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [repo, recordId])

  function loadText(text: string, name: string, auto = false) {
    setRawText(text)
    setFileName(name)
    setParsed(null)
    setError('')
    setAutoParse(auto)
    setStoredDeleted(false)
  }

  async function readFile(file: File) {
    try {
      const text = await file.text()
      loadText(text, file.name)
    } catch {
      setError('Could not read that file')
    }
  }

  /** Store the raw source in the owner-only vault (Supabase table or localStorage). */
  async function storeSource(text: string, messages: number, name: string) {
    setStoring(true)
    try {
      const info = await repo.saveChatUpload(recordId, name, text, messages)
      setStored(info)
      setStoredDeleted(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the chat source to the vault')
    } finally {
      setStoring(false)
    }
  }

  function runParse(text: string | null = rawText) {
    if (!text) return
    setBusy(true)
    setError('')
    try {
      const options: ParseOptions = { dateFormat, year }
      const result = parseWhatsAppChat(text, options)
      if (result.totalMessages === 0) {
        setError('No messages found — is this a WhatsApp text export?')
        setBusy(false)
        return
      }
      setParsed(result)
      const [a, b] = result.topSenders
      setMeName(a ?? '')
      setFriendName(b ?? '')
      // persist the raw source in the private vault (never the public payload)
      void storeSource(text, result.totalMessages, fileName || 'chat.txt')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Parse failed')
    } finally {
      setBusy(false)
    }
  }

  function apply() {
    if (!parsed || !meName || !friendName) return
    onApplied({ parsed, meName, friendName, year })
  }

  // auto-parse once when the sample chat loads
  useEffect(() => {
    if (autoParse && rawText) {
      setAutoParse(false)
      runParse(rawText)
    }
  }, [autoParse, rawText])

  async function removeStored() {
    try {
      await repo.deleteChatUpload(recordId)
      setStored(null)
      setStoredDeleted(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the stored source')
    }
  }

  return (
    <div className="space-y-5">
      <div className="wv-glass rounded-2xl px-4 py-3">
        <p className="flex items-center gap-2 text-[13px] font-medium text-blue-900">
          <ShieldCheck className="h-4 w-4 flex-none text-blue-600" />
          Parsed locally in your browser — then the raw source is kept in your private vault.
        </p>
        <p className="mt-1 pl-6 font-mono text-[10px] leading-relaxed text-slate-500">
          the vault is owner-only (row level security) · friends only ever receive the sanitized stats · nothing is ever exposed on the public link
        </p>
      </div>

      {/* stored source status */}
      {stored ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-emerald-700">
            <Database className="h-3.5 w-3.5 flex-none" />
            <span className="truncate">
              {stored.filename} · {fmtNumber(stored.messages)} msgs · saved in vault {fmtDate(stored.savedAt.slice(0, 10))}
            </span>
          </p>
          <button onClick={removeStored} title="Remove the stored source" className="flex flex-none items-center gap-1 font-mono text-[10px] text-emerald-700 underline">
            <Trash2 className="h-3 w-3" /> remove
          </button>
        </div>
      ) : storing ? (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 font-mono text-[11px] text-blue-700">
          <CloudUpload className="h-3.5 w-3.5 animate-pulse" /> saving chat source to the vault…
        </div>
      ) : storedDeleted ? (
        <p className="rounded-xl border border-slate-200 bg-white/60 px-4 py-3 font-mono text-[11px] text-slate-500">
          stored source removed — the wrapped itself is untouched
        </p>
      ) : null}

      {/* dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const file = e.dataTransfer.files?.[0]
          if (file) void readFile(file)
        }}
        className={'rounded-xl border-2 border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center transition-colors ' + (dragging ? 'wv-dropzone-active' : '')}
      >
        {rawText ? (
          <>
            <FileText className="h-6 w-6 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">{fileName}</p>
            <p className="font-mono text-[10px] text-slate-400">{fmtNumber(rawText.length)} chars · in memory, ready to parse</p>
            <button onClick={() => fileRef.current?.click()} className="mt-2 font-mono text-[11px] text-slate-500 underline">
              choose a different file
            </button>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">Drop your WhatsApp export here</p>
            <p className="font-mono text-[10px] text-slate-400">.txt · Android or iOS export</p>
            <button onClick={() => fileRef.current?.click()} className="wv-btn-ghost mt-2 h-9 rounded-full px-4 text-xs font-medium">
              Browse files
            </button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".txt,text/plain"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
        />
      </div>

      <button
        onClick={() => loadText(generateSampleChat(), 'sample-2026.txt', true)}
        className="wv-btn-ghost flex h-10 w-full items-center justify-center gap-2 rounded-full text-xs font-medium"
      >
        <Sparkles className="h-4 w-4 text-amber-500" />
        Load sample chat instead
      </button>

      {/* parse options */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-slate-400">date order</span>
          <select
            value={dateFormat}
            onChange={(e) => setDateFormat(e.target.value as 'auto' | 'dmY' | 'mdY')}
            className="wv-input mt-1 h-10 w-full px-3 text-sm text-slate-800"
          >
            <option value="auto">Auto-detect</option>
            <option value="dmY">DD/MM/YYYY</option>
            <option value="mdY">MM/DD/YYYY</option>
          </select>
        </label>
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-slate-400">year</span>
          <select
            value={String(year)}
            onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="wv-input mt-1 h-10 w-full px-3 text-sm text-slate-800"
          >
            <option value="2026">2026</option>
            <option value="2025">2025</option>
            <option value="all">All time</option>
          </select>
        </label>
      </div>

      <button
        onClick={() => runParse()}
        disabled={!rawText || busy}
        className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-40"
      >
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        {busy ? 'parsing…' : 'Parse chat'}
      </button>

      {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}

      {/* parse summary */}
      {parsed ? (
        <div className="wv-fade-up wv-glass space-y-4 rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <p className="text-sm font-semibold text-slate-800">
              {fmtNumber(parsed.totalMessages)} messages · {fmtDateRange(parsed.dateRangeStart, parsed.dateRangeEnd)}
            </p>
          </div>
          <p className="font-mono text-[10px] text-slate-400">
            detected {parsed.detectedFormat === 'dmY' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'} · {fmtNumber(parsed.mediaCount)} media ·
            streak {parsed.longestStreakDays}d · {parsed.lateNightPercent}% late-night · {parsed.candidateQuotes.length} quote candidates
          </p>
          <p className="truncate text-xs italic text-slate-400">
            first: &ldquo;{parsed.firstMessageSnippet}&rdquo;
          </p>

          {/* me/friend designation */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-slate-400">who is who</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <select
                value={meName}
                onChange={(e) => setMeName(e.target.value)}
                className="wv-input h-10 w-full px-3 text-sm text-slate-800"
              >
                {Object.keys(parsed.messagesBySender).map((s) => (
                  <option key={s} value={s}>
                    Me — {s}
                  </option>
                ))}
              </select>
              <select
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                className="wv-input h-10 w-full px-3 text-sm text-slate-800"
              >
                {Object.keys(parsed.messagesBySender).map((s) => (
                  <option key={s} value={s}>
                    Friend — {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[10px] text-slate-400">
              <span>
                {meName}: {parsed.messagesBySender[meName]?.count ?? 0} msgs ·{' '}
                {parsed.medianReplyMinutesBySender[meName] != null ? fmtDuration(parsed.medianReplyMinutesBySender[meName]) : '—'} reply
              </span>
              <span>
                {friendName}: {parsed.messagesBySender[friendName]?.count ?? 0} msgs ·{' '}
                {parsed.medianReplyMinutesBySender[friendName] != null ? fmtDuration(parsed.medianReplyMinutesBySender[friendName]) : '—'} reply
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 font-mono text-[10px] leading-relaxed text-slate-500">
            busiest day {parsed.busiestDay ? `${fmtDate(parsed.busiestDay.date, 'short')} (${parsed.busiestDay.count})` : '—'} ·
            streak {fmtDateRange(parsed.longestStreakStart, parsed.longestStreakEnd)} ·
            top emojis {parsed.topEmojis.map((e) => e.emoji).join(' ')}
          </div>

          {hasStats ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
              Applying new stats resets the quiz list (quotes may belong to another chat).
            </p>
          ) : null}

          <button
            onClick={apply}
            disabled={!meName || !friendName || meName === friendName}
            className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-40"
          >
            Use these stats →
          </button>
        </div>
      ) : null}
    </div>
  )
}
