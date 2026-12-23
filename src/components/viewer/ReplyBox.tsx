import { useState } from 'react'
import { Heart, Send } from 'lucide-react'

/**
 * The friend's reply — its own floating card, placed immediately below the
 * letter card (never inside it). `preview` renders the same card in the studio
 * / owner preview with sending disabled, so the owner sees what the friend sees.
 */
export default function ReplyBox({ onSubmit, preview }: { onSubmit: (message: string) => Promise<void>; preview?: boolean }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(false)

  async function send() {
    if (!text.trim() || sending || preview) return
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
      <div className="wv-float-card mx-auto w-full max-w-[330px] rounded-[28px] px-6 py-7 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">act 4 · your reply</p>
        <span className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--wv-accent)] text-[var(--wv-on-accent)]">
          <Heart className="h-5 w-5" />
        </span>
        <p className="mt-3 text-sm font-semibold text-[var(--wv-fg)]">Sent — happy New Year.</p>
        <p className="mt-1 text-[10px] font-medium text-[var(--wv-muted)]">your words, delivered to the vault</p>
      </div>
    )
  }

  return (
    <div className="wv-float-card mx-auto w-full max-w-[330px] rounded-[28px] px-6 py-7">
      <p className="text-center text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--wv-muted)]">act 4 · say something back</p>
      {preview ? (
        <p className="mx-auto mt-3 w-fit rounded-full bg-[var(--wv-dim)] px-3 py-1 text-[10px] font-medium text-[var(--wv-muted)]">
          preview — replies send from the live link
        </p>
      ) : null}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 500))}
        placeholder="a line back is enough…"
        rows={3}
        className="mt-4 w-full resize-none bg-transparent text-[15px] leading-relaxed text-[var(--wv-fg)] outline-none placeholder:text-[var(--wv-muted)]"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="font-mono text-[10px] text-[var(--wv-muted)]">{text.length}/500</span>
        <button
          onClick={send}
          disabled={!text.trim() || sending || preview}
          className="flex h-9 items-center gap-2 rounded-full bg-[var(--wv-accent)] px-4 text-xs font-semibold text-[var(--wv-on-accent)] disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? 'sending…' : 'send'}
        </button>
      </div>
      {error ? <p className="mt-2 text-[10px] font-medium text-red-400">Could not send — try again.</p> : null}
    </div>
  )
}
