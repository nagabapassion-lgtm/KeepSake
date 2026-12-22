import { Link } from 'react-router-dom'
import { ArrowRight, Gift, ShieldCheck } from 'lucide-react'
import { THEME_LIST } from '../lib/themes'

export default function HomePage() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-6"
      style={{ background: 'radial-gradient(circle at 50% 15%, #1b2a4a 0%, #0c1220 60%, #090d16 100%)' }}
    >
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md">
          <Gift className="h-6 w-6 text-[#8ecaff]" strokeWidth={1.5} />
        </div>

        <h1 className="mt-6 text-[38px] font-semibold leading-[1.05] tracking-tight text-[#eef4ff]">
          A year of messages,
          <br />
          wrapped like a gift.
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-[15px] leading-relaxed text-[#9db0d6]">
          Import a WhatsApp export, curate the story, and send your friend a private little museum of your year.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link
            to="/admin"
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] text-sm font-semibold text-white shadow-[0_14px_30px_-12px_rgba(29,78,216,0.7)]"
          >
            Open the studio <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/w/demo"
            className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 text-sm font-medium text-[#eef4ff] backdrop-blur-md"
          >
            See the demo wrapped
          </Link>
        </div>

        <div className="mt-10 flex items-center justify-center gap-2">
          {THEME_LIST.map((t) => (
            <span
              key={t.id}
              title={t.label}
              className="h-5 w-5 rounded-full border border-white/15"
              style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }}
            />
          ))}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9db0d6]">
          <ShieldCheck className="h-3.5 w-3.5" />
          chats parsed locally in your browser
        </p>
      </div>
    </div>
  )
}
