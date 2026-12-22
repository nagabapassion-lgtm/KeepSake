import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, FileText, LoaderCircle, ShieldCheck, Sparkles, Upload } from 'lucide-react'
import { parseWhatsAppChat, type ParseOptions } from '../../lib/chatParser'
import { generateSampleChat } from '../../lib/sampleData'
import type { ParsedChatResult } from '../../types/wrapped'
import { fmtDate, fmtDateRange, fmtDuration, fmtNumber } from '../../lib/utils'

export interface AppliedParse {
  parsed: ParsedChatResult
  meName: string
  friendName: string
  year: number | 'all'
}

interface Props {
  onApplied: (result: AppliedParse) => void
  hasStats: boolean
}

export default function ChatImportTab({ onApplied, hasStats }: Props) {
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
  const fileRef = useRef<HTMLInputElement>(null)

  function loadText(text: string, name: string, auto = false) {
    setRawText(text)
    setFileName(name)
    setParsed(null)
    setError('')
    setAutoParse(auto)
  }

  async function readFile(file: File) {
    try {
      const text = await file.text()
      loadText(text, file.name)
    } catch {
      setError('Could not read that file')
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

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <p className="flex items-center gap-2 text-[13px] font-medium text-emerald-800">
          <ShieldCheck className="h-4 w-4 flex-none" />
          Parsed locally in your browser — the raw chat never leaves this device.
        </p>
        <p className="mt-1 pl-6 font-mono text-[10px] text-emerald-700/70">
          nothing is uploaded, stored, or committed — only the sanitized stats below are ever saved
        </p>
      </div>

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
        className={'rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50 px-6 py-10 text-center transition-colors ' + (dragging ? 'wv-dropzone-active' : '')}
      >
        {rawText ? (
          <>
            <FileText className="h-6 w-6 text-neutral-400" />
            <p className="text-sm font-medium text-neutral-700">{fileName}</p>
            <p className="font-mono text-[10px] text-neutral-400">
              {fmtNumber(rawText.length)} chars · held in memory only
            </p>
            <button onClick={() => fileRef.current?.click()} className="mt-2 font-mono text-[11px] text-neutral-500 underline">
              choose a different file
            </button>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-neutral-300" />
            <p className="text-sm font-medium text-neutral-600">Drop your WhatsApp export here</p>
            <p className="font-mono text-[10px] text-neutral-400">.txt · Android or iOS export</p>
            <button onClick={() => fileRef.current?.click()} className="mt-2 h-9 rounded-full border border-neutral-200 bg-white px-4 text-xs font-medium text-neutral-600">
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
        className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-neutral-200 bg-white text-xs font-medium text-neutral-700"
      >
        <Sparkles className="h-4 w-4 text-amber-500" />
        Load sample chat instead
      </button>

      {/* parse options */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">date order</span>
          <select
            value={dateFormat}
            onChange={(e) => setDateFormat(e.target.value as 'auto' | 'dmY' | 'mdY')}
            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800"
          >
            <option value="auto">Auto-detect</option>
            <option value="dmY">DD/MM/YYYY</option>
            <option value="mdY">MM/DD/YYYY</option>
          </select>
        </label>
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">year</span>
          <select
            value={String(year)}
            onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800"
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
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-40"
      >
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
        {busy ? 'parsing…' : 'Parse chat'}
      </button>

      {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}

      {/* parse summary */}
      {parsed ? (
        <div className="wv-fade-up space-y-4 rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <p className="text-sm font-semibold text-neutral-800">
              {fmtNumber(parsed.totalMessages)} messages · {fmtDateRange(parsed.dateRangeStart, parsed.dateRangeEnd)}
            </p>
          </div>
          <p className="font-mono text-[10px] text-neutral-400">
            detected {parsed.detectedFormat === 'dmY' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'} · {fmtNumber(parsed.mediaCount)} media ·
            streak {parsed.longestStreakDays}d · {parsed.lateNightPercent}% late-night · {parsed.candidateQuotes.length} quote candidates
          </p>
          <p className="truncate text-xs italic text-neutral-400">
            first: &ldquo;{parsed.firstMessageSnippet}&rdquo;
          </p>

          {/* me/friend designation */}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-neutral-400">who is who</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <select
                value={meName}
                onChange={(e) => setMeName(e.target.value)}
                className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800"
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
                className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800"
              >
                {Object.keys(parsed.messagesBySender).map((s) => (
                  <option key={s} value={s}>
                    Friend — {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-neutral-400">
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

          <div className="rounded-lg bg-neutral-50 p-3 font-mono text-[10px] leading-relaxed text-neutral-500">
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
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-40"
          >
            Use these stats →
          </button>
        </div>
      ) : null}
    </div>
  )
}
