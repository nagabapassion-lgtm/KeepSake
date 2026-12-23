import { useState } from 'react'
import { Heart, Send } from 'lucide-react'

export default function ReplyBox({ onSubmit }: { onSubmit: (message: string) => Promise<void> }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(false)

  async function send() {
    if (!text.trim() || sending) return
    setSending(true)
    setError(false)
    try {
      await onSubmit(text.trim())
      setSent(true)
    } catch {
      setError(true)
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="wv-surface mt-8 flex flex-col items-center gap-2 rounded-2xl px-6 py-7 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--wv-accent)] text-[var(--wv-on-accent)]">
          <Heart className="h-5 w-5" />
        </span>
        <p className="text-sm font-semibold text-[var(--wv-fg)]">Sent — happy New Year.</p>
        <p className="text-[10px] font-medium text-[var(--wv-muted)]">your words, delivered to the vault</p>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">say something back</p>
      <div className="wv-surface rounded-2xl p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 500))}
          placeholder="a line back is enough…"
          rows={3}
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[var(--wv-fg)] outline-none placeholder:text-[var(--wv-muted)]"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-[10px] text-[var(--wv-muted)]">{text.length}/500</span>
          <button
            onClick={send}
            disabled={!text.trim() || sending}
            className="flex h-9 items-center gap-2 rounded-full bg-[var(--wv-accent)] px-4 text-xs font-semibold text-[var(--wv-on-accent)] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'sending…' : 'send'}
          </button>
        </div>
        {error ? <p className="mt-2 text-[10px] font-medium text-red-400">Could not send — try again.</p> : null}
      </div>
    </div>
  )
}
