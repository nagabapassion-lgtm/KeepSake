import type { ReactNode } from 'react'

/**
 * Mobile-first 390px canvas. On phones it is simply the page; on desktop it
 * becomes a centered, phone-proportioned card on a quiet blue backdrop that
 * flatters every theme.
 */
export default function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex min-h-[100dvh] w-full items-center justify-center sm:p-8"
      style={{ background: 'radial-gradient(circle at 50% 25%, #1b2a4a 0%, #0c1220 75%)' }}
    >
      <div className="relative h-[100dvh] w-full overflow-hidden bg-black sm:h-[812px] sm:w-[390px] sm:rounded-[34px] sm:border sm:border-white/10 sm:shadow-[0_50px_90px_-35px_rgba(0,0,0,0.8)]">
        {children}
      </div>
    </div>
  )
}
