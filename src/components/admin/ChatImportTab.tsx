import { useRef, useState } from 'react'
import { CheckCircle2, FileText, LoaderCircle, Upload } from 'lucide-react'
import { parseWhatsAppChat, type ParseOptions } from '../../lib/chatParser'
import { setChatSource } from '../../lib/chatSession'
import { extractChatFromZip } from '../../lib/zipChat'
import type { ParsedChatResult } from '../../types/wrapped'
import { fmtDateRange, fmtNumber } from '../../lib/utils'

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
  const [years, setYears] = useState<number[]>([])
  const [parsed, setParsed] = useState<ParsedChatResult | null>(null)
  const [meName, setMeName] = useState('')
  const [friendName, setFriendName] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // the senders of the parsed year, biggest first — the "who are you" choices
  const senders = parsed ? parsed.topSenders : []

  /** Parse for one year and update the summary; returns null on failure. */
  function parseFor(text: string, y: number | 'all') {
    const options: ParseOptions = { dateFormat: 'auto', year: y }
    try {
      const result = parseWhatsAppChat(text, options)
      if (result.totalMessages === 0) {
        setError('No messages found — is this a WhatsApp text export?')
        return null
      }
      return result
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Parse failed')
      return null
    }
  }

  /** Parse for the currently selected year (keeps the who-answer when possible). */
  function reparse(text: string, y: number | 'all') {
    const result = parseFor(text, y)
    setParsed(result)
    if (!result) return
    // keep the who-are-you answer if both people are still in this year
    setMeName((prev) => (result.topSenders.includes(prev) ? prev : ''))
    setFriendName((prev) => (result.topSenders.includes(prev) ? prev : ''))
    setChatSource(recordId, text)
  }

  /** Upload finished parsing itself — no buttons to press. */
  function autoParse(text: string) {
    setBusy(true)
    setError('')
    try {
      // first pass over all time to learn which years the chat covers
      const whole = parseFor(text, 'all')
      if (!whole) {
        setParsed(null)
        return
      }
      const start = whole.dateRangeStart ? new Date(whole.dateRangeStart).getFullYear() : 2026
      const end = whole.dateRangeEnd ? new Date(whole.dateRangeEnd).getFullYear() : start
      const found: number[] = []
      for (let y = start; y <= end; y++) found.push(y)
      const discovered = found.length > 0 ? found : [2026]
      // prefer the current year, else the newest year the chat actually covers
      const best = discovered.includes(2026) ? 2026 : discovered[discovered.length - 1]
      setYears(discovered)
      setYear(best)
      if (best === discovered[0] && discovered.length === 1) {
        setParsed(whole)
      } else {
        const result = parseFor(text, best)
        setParsed(result)
      }
      setMeName('')
      setFriendName('')
      setChatSource(recordId, text)
    } finally {
      setBusy(false)
    }
  }

  function loadText(text: string, name: string) {
    setRawText(text)
    setFileName(name)
    setParsed(null)
    setError('')
    setChatSource(recordId, text)
    void autoParse(text)
  }

  async function readFile(file: File) {
    setError('')
    const isZip =
      /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed'
    const isTxt = /\.txt$/i.test(file.name) || file.type === 'text/plain'
    if (isZip) {
      // the whole "attach media" zip, unpacked and cleaned right here in the tab:
      // we keep only the chat .txt and drop the contacts, photos and other files.
      try {
        const chat = await extractChatFromZip(file)
        loadText(chat.text, chat.keptName)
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

  /** The one question: pick yourself — the other person becomes the friend. */
  function chooseMe(sender: string) {
    setMeName(sender)
    if (senders.length === 2) {
      setFriendName(senders.find((s) => s !== sender) ?? '')
    } else {
      setFriendName('')
    }
  }

  function apply() {
    if (!parsed || !meName || !friendName) return
    onApplied({ parsed, meName, friendName, year })
  }

  // choose the default year select options: the years the chat covers + all time
  const yearOptions: Array<number | 'all'> = [...years, 'all']

  return (
    <div className="space-y-5">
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
            {busy ? <p className="font-mono text-[10px] text-slate-400">parsing…</p> : null}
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

      {error ? <p className="text-center text-xs text-red-600">{error}</p> : null}

      {/* parse summary + the one question */}
      {parsed ? (
        <div className="wv-fade-up wv-glass space-y-4 rounded-2xl p-5">
          <div className="flex items-center gap-2">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
            <p className="text-sm font-semibold text-slate-800">
              {fmtNumber(parsed.totalMessages)} messages · {fmtDateRange(parsed.dateRangeStart, parsed.dateRangeEnd)}
            </p>
          </div>

          {/* year — re-parses the moment it changes */}
          <label className="block">
            <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">year</span>
            <select
              value={String(year)}
              disabled={busy}
              onChange={(e) => {
                const y = e.target.value === 'all' ? 'all' : Number(e.target.value)
                setYear(y)
                if (rawText) {
                  setBusy(true)
                  reparse(rawText, y)
                  setBusy(false)
                }
              }}
              className="wv-input mt-1 h-10 w-full px-3 text-sm text-slate-800"
            >
              {yearOptions.map((o) => (
                <option key={String(o)} value={String(o)}>
                  {o === 'all' ? 'All time' : String(o)}
                </option>
              ))}
            </select>
          </label>

          {/* the one question */}
          <div>
            <label className="block">
              <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">who are you?</span>
              <select
                value={meName}
                disabled={busy}
                onChange={(e) => chooseMe(e.target.value)}
                className="wv-input mt-1 h-10 w-full px-3 text-sm text-slate-800"
              >
                <option value="" disabled>
                  Select yourself…
                </option>
                {senders.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-1 text-xs text-slate-500">Pick yourself in this chat — the other person becomes your friend.</p>
          </div>

          {/* only for group exports with 3+ people: who is the wrapped for */}
          {meName && senders.length > 2 ? (
            <label className="block">
              <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-400">and the wrapped is for…?</span>
              <select
                value={friendName}
                disabled={busy}
                onChange={(e) => setFriendName(e.target.value)}
                className="wv-input mt-1 h-10 w-full px-3 text-sm text-slate-800"
              >
                <option value="" disabled>
                  Select your friend…
                </option>
                {senders
                  .filter((s) => s !== meName)
                  .map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}

          {hasStats ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
              Applying new stats resets the quiz list.
            </p>
          ) : null}

          <button
            onClick={apply}
            disabled={!meName || !friendName || meName === friendName || busy}
            className="wv-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-40"
          >
            Use these stats →
          </button>
        </div>
      ) : null}
    </div>
  )
}
