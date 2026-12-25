import { useRef, useState } from 'react'
import { CheckCircle2, FileText, LoaderCircle, Upload } from 'lucide-react'
import { parseWhatsAppChat, type ParseOptions } from '../../lib/chatParser'
import { setChatSource } from '../../lib/chatSession'
import { describeCleanup, extractChatFromZip } from '../../lib/zipChat'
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
  const [rawText, setRawText] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [year, setYear] = useState<number | 'all'>(2026)
  const [parsed, setParsed] = useState<ParsedChatResult | null>(null)
  const [meName, setMeName] = useState('')
  const [friendName, setFriendName] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [zipNote, setZipNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function loadText(text: string, name: string) {
    setRawText(text)
    setFileName(name)
    setParsed(null)
    setError('')
    setChatSource(recordId, text)
  }

  async function readFile(file: File) {
    setError('')
    setZipNote('')
    const isZip =
      /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed'
    const isTxt = /\.txt$/i.test(file.name) || file.type === 'text/plain'
    if (isZip) {
      // the whole "attach media" zip, unpacked and cleaned right here in the tab:
      // we keep only the chat .txt and drop the contacts, photos and other files.
      try {
        const chat = await extractChatFromZip(file)
        loadText(chat.text, chat.keptName)
        setZipNote(describeCleanup(file.name, chat))
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not read that zip')
      }
      return
    }
    if (!isTxt) {
      setError(`Drop a .txt export or a .zip — "${file.name}" is neither.`)
      return
    }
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
      const options: ParseOptions = { dateFormat: 'auto', year }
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
      setChatSource(recordId, text)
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

  return (
    <div className="space-y-5">
      <p className="rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-[11px] font-medium text-slate-500">
        Parsed and cleaned in your browser — the chat never leaves this tab. Zips are unpacked here too.
      </p>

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
        className={'mx-auto max-w-sm rounded-xl border-2 border-dashed border-slate-300 bg-white/60 px-5 py-8 text-center transition-colors ' + (dragging ? 'wv-dropzone-active' : '')}
      >
        {rawText ? (
          <>
            <FileText className="h-6 w-6 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">{fileName}</p>
            <p className="font-mono text-[10px] text-slate-400">{fmtNumber(rawText.length)} chars · in memory, ready to parse</p>
            {zipNote ? <p className="mt-1 font-mono text-[10px] leading-relaxed text-emerald-600">{zipNote}</p> : null}
            <button onClick={() => fileRef.current?.click()} className="mt-2 text-[11px] font-medium text-slate-500 underline">
              choose a different file
            </button>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-slate-300" />
            <p className="text-sm font-medium text-slate-600">Drop your WhatsApp export here</p>
            <p className="text-[10px] font-medium text-slate-400">.txt or the whole .zip — contacts &amp; media cleaned out</p>
            <button onClick={() => fileRef.current?.click()} className="wv-btn-ghost mt-2 h-9 rounded-full px-4 text-xs font-medium">
              Browse files
            </button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.zip"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
        />
      </div>

      {/* year filter (date order is auto-detected) */}
      <div>
        <label className="block">
          <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">year</span>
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
            <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">who is who</p>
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
