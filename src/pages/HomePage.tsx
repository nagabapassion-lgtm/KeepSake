import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { THEMES } from '../lib/themes'

const PREVIEW_LEVELS = [
  0, 1, 2, 3, 2, 1, 4, 5, 3, 2,
  1, 2, 4, 3, 5, 4, 2, 1, 2, 3,
  2, 1, 3, 5, 4, 3, 2, 4, 5, 2,
]

export default function HomePage() {
  const aurora = THEMES.aurora

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f5f7fb] bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(30,64,175,0.10),transparent_70%)] text-slate-900">
      {/* Minimal header */}
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2.5 no-underline">
          <img
            src="/favicon.svg"
            alt="KeepSake logo"
            className="h-8 w-8 rounded-lg shadow-[0_6px_14px_-6px_rgba(30,64,175,0.55)]"
          />
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">KeepSake</span>
        </Link>

        <Link
          to="/admin"
          className="rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-600 no-underline transition-colors hover:bg-white hover:text-slate-900"
        >
          Sign in
        </Link>
      </header>

      {/* Single calm viewport hero */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-12 px-6 py-10 sm:px-8 lg:flex-row lg:justify-between lg:gap-16">
        <div className="max-w-md text-center lg:text-left">
          <h1 className="text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.03em] text-slate-900 sm:text-[2.85rem]">
            Some conversations deserve to be kept.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-500">
            Turn a year of WhatsApp chats into a private gift for someone you love.
          </p>
          <div className="mt-8 flex items-center justify-center lg:justify-start">
            <Link
              to="/admin"
              className="wv-btn-primary inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold no-underline"
            >
              Open studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Quiet Aurora split-card preview */}
        <div className="w-full max-w-[300px] flex-none">
          <div
            className="overflow-hidden rounded-[30px] border border-slate-200/70 shadow-[0_32px_72px_-24px_rgba(18,26,44,0.34)]"
            style={{
              background: `linear-gradient(180deg, ${aurora.bgTop} 0%, ${aurora.bgTop} 50%, ${aurora.bgBottom} 50%, ${aurora.bgBottom2} 100%)`,
            }}
          >
            <div className="flex flex-col items-center px-6 pb-6 pt-7">
              <div className="flex w-full items-center justify-between text-[11px] font-medium text-white/75">
                <span>For Maya</span>
                <span className="font-mono text-[10px]">2026</span>
              </div>

              <div
                className="mt-5 w-full rounded-[22px] p-5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)]"
                style={{ backgroundColor: aurora.card, color: aurora.fg }}
              >
                <p className="font-mono text-[2rem] font-medium leading-none tracking-tight">18,426</p>
                <p className="mt-1.5 text-xs" style={{ color: aurora.muted }}>
                  messages together
                </p>

                <div
                  className="mt-5 h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: aurora.line }}
                >
                  <div
                    className="h-full w-[52%] rounded-full"
                    style={{ backgroundColor: aurora.accent }}
                  />
                </div>

                <div className="mt-5 grid grid-cols-10 gap-1">
                  {PREVIEW_LEVELS.map((lvl, idx) => (
                    <span
                      key={idx}
                      className="aspect-square rounded-[3px]"
                      style={{ backgroundColor: aurora.levels[lvl] }}
                    />
                  ))}
                </div>
              </div>

              <p className="mt-5 text-xs font-medium" style={{ color: aurora.ink }}>
                Same time next year.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center">
        <p className="text-[11px] font-medium tracking-[0.08em] text-slate-400">
          KeepSake · Private by link
        </p>
      </footer>
    </div>
  )
}
