import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown } from 'lucide-react'
import heroMobileWebp from '../assets/images/keepsake-hero-mobile.webp'
import heroDesktopWebp from '../assets/images/keepsake-hero-desktop.webp'
import heroFallbackJpg from '../assets/images/keepsake-hero-fallback.jpg'

/** Tiny 28×16 blur-up preview (~447 bytes) shown instantly while the WebP downloads. */
const HERO_BLUR_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEBLAEsAAD/2wBDABIMDRANCxIQDhAUExIVGywdGxgYGzYnKSAsQDlEQz85Pj1HUGZXR0thTT0+WXlaYWltcnNyRVV9hnxvhWZwcm7/2wBDARMUFBsXGzQdHTRuST5Jbm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm7/wAARCAAQABwDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAQUGA//EACYQAAICAQMCBgMAAAAAAAAAAAECAwQRAAUSITETIiRBUWFxgbH/xAAWAQEBAQAAAAAAAAAAAAAAAAACAAH/xAAYEQEBAQEBAAAAAAAAAAAAAAABABFBUf/aAAwDAQACEQMRAD8ANacx2JFsUGjMEZkBJOWx7A6O37p4VYu8bKkmXwz4IGhvm4mwno4sOBxLE5PHPUD20njbdGh4omEYEcSoOR1zj67/AI0QeU5mM/luc6qGu2SQMgEE4+e+t6+7yRxBFsR4Xp1B1L1471OaMPDHz7lGHmYfB+sf3VLQs0pKqtZoRpKe/FgAf1nWu+xAv//Z'

const STEPS = [
  {
    number: '01',
    title: 'Chat import',
    description: 'Export your WhatsApp chat and drop it in — the .txt or the whole .zip. Media and contacts are cleaned out in your browser.',
    surface: 'bg-[#edf3ff]/95 border-[#d6e4ff]',
    accent: 'text-[#1e40af]',
  },
  {
    number: '02',
    title: 'Wrapped stats',
    description: 'Review the automatic counts, pick a theme, and tweak any story card you want.',
    surface: 'bg-[#edf7f2]/95 border-[#cde8da]',
    accent: 'text-[#166534]',
  },
  {
    number: '03',
    title: 'Memory calendar',
    description: 'Tap meaningful days to add short notes or photos behind the dates that matter.',
    surface: 'bg-[#f2f0ff]/95 border-[#ddd8fa]',
    accent: 'text-[#4338ca]',
  },
  {
    number: '04',
    title: 'Who said it?',
    description: 'Choose a few favorite quotes to turn into a quick guessing game.',
    surface: 'bg-[#fdf6e7]/95 border-[#f2e2bc]',
    accent: 'text-[#92400e]',
  },
  {
    number: '05',
    title: 'Photos',
    description: 'Add a photo of you both and a photo of your friend.',
    surface: 'bg-[#fdf0f3]/95 border-[#f4d4dd]',
    accent: 'text-[#9f1239]',
  },
  {
    number: '06',
    title: 'Letter & share',
    description: 'Write your note, add an optional song or secret password, and get a link to share.',
    surface: 'bg-[#eaf6f7]/95 border-[#c7e5e8]',
    accent: 'text-[#0f766e]',
  },
]

export default function HomePage() {
  const [heroLoaded, setHeroLoaded] = useState(false)
  const [heroFailed, setHeroFailed] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) {
      setHeroLoaded(true)
    }
  }, [])

  function scrollToGuide(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault()
    const target = document.getElementById('how-it-works')
    if (!target) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col text-slate-900">
      {/* Static full-viewport background (stays fixed while page scrolls) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(160deg,#1a2f6e_0%,#121a2c_65%,#0d1424_100%)]"
      >
        {/* Instant 447-byte blurred preview so there is zero blank flash */}
        {!heroFailed && (
          <img
            src={HERO_BLUR_DATA_URL}
            alt=""
            className="absolute inset-0 h-full w-full scale-105 object-cover object-[50%_28%] blur-md"
          />
        )}

        {!heroFailed && (
          <picture className="absolute inset-0 h-full w-full">
            <source media="(max-width: 768px)" srcSet={heroMobileWebp} type="image/webp" />
            <source srcSet={heroDesktopWebp} type="image/webp" />
            <img
              ref={imgRef}
              src={heroFallbackJpg}
              alt=""
              width={1376}
              height={768}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onLoad={() => setHeroLoaded(true)}
              onError={() => setHeroFailed(true)}
              className={`h-full w-full object-cover object-[50%_28%] transition-opacity duration-500 ${
                heroLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </picture>
        )}

        {/* Measured contrast scrims */}
        <div className="absolute inset-0 bg-[#0d1424]/45" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_48%,rgba(13,20,36,0.52)_0%,rgba(13,20,36,0.28)_55%,rgba(13,20,36,0.62)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d1424]/65 via-transparent to-[#0d1424]/35" />
      </div>

      {/* Scrolling foreground content */}
      <div className="relative z-10 flex min-h-[100dvh] flex-col">
        {/* Hero viewport */}
        <section className="flex min-h-[100dvh] flex-col text-white">
          {/* Minimal top bar */}
          <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-end px-6 sm:px-8">
            <Link
              to="/admin"
              className="rounded-full px-4 py-1.5 text-sm font-medium text-white/90 whitespace-nowrap shrink-0 no-underline backdrop-blur-xs transition-colors duration-150 hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              Sign in
            </Link>
          </header>

          {/* Centered brand & CTA */}
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 pb-20 pt-4 text-center sm:px-8">
            <div className="inline-flex items-center gap-4 sm:gap-5">
              <img
                src="/favicon.svg"
                alt="KeepSake logo"
                className="h-16 w-16 rounded-[20px] shadow-[0_16px_38px_-10px_rgba(0,0,0,0.62)] sm:h-20 sm:w-20 sm:rounded-[24px]"
              />
              <span className="text-[2.6rem] font-semibold leading-none tracking-[-0.035em] text-white drop-shadow-[0_3px_18px_rgba(0,0,0,0.45)] sm:text-[3.5rem]">
                KeepSake
              </span>
            </div>

            <h1 className="mt-6 max-w-xl text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.025em] text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.4)] sm:text-[2.35rem] [text-wrap:balance]">
              Some conversations deserve to be kept.
            </h1>

            <p className="mt-3.5 max-w-md text-[15px] leading-relaxed text-white/85 drop-shadow-[0_1px_10px_rgba(0,0,0,0.35)] sm:text-base">
              Turn a year of WhatsApp chats into a private gift for someone you love.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-5 sm:gap-6">
              <Link
                to="/admin"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-slate-900 shadow-[0_16px_38px_-12px_rgba(0,0,0,0.5)] whitespace-nowrap shrink-0 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1424]"
              >
                Open studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <a
                href="#how-it-works"
                onClick={scrollToGuide}
                className="inline-flex h-10 items-center gap-1 text-sm font-medium text-white/90 whitespace-nowrap shrink-0 no-underline transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:rounded-md"
              >
                How it works
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </main>
        </section>

        {/* Subtle 6-step guide cards directly over the same static photo */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="scroll-mt-6"
        >
          <div className="mx-auto w-full max-w-5xl px-6 py-16 sm:px-8 sm:py-20">
            <div className="max-w-lg">
              <h2
                id="how-it-works-heading"
                className="text-xl font-semibold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.4)] sm:text-2xl"
              >
                How it works
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85 drop-shadow-[0_1px_10px_rgba(0,0,0,0.35)]">
                Six short steps from a WhatsApp export to a private link you can share.
              </p>
            </div>

            <ol className="mt-10 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className={`min-w-0 rounded-[22px] border p-6 shadow-[0_16px_38px_-18px_rgba(0,0,0,0.45)] backdrop-blur-xs transition-transform duration-200 hover:-translate-y-0.5 ${step.surface}`}
                >
                  <span className={`font-mono text-xs font-medium tabular-nums ${step.accent}`}>
                    {step.number}
                  </span>
                  <h3 className="mt-3 text-[15px] font-semibold tracking-tight text-slate-900">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <footer className="border-t border-white/15 py-6 text-center">
          <p className="text-[11px] font-medium tracking-[0.08em] text-white/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
            KeepSake · Private by link ·{' '}
            <Link
              to="/privacy"
              className="text-white/75 no-underline transition-colors hover:text-white"
            >
              Privacy
            </Link>
          </p>
        </footer>
      </div>
    </div>
  )
}
