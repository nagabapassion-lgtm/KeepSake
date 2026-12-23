import type { ReactNode } from 'react'
import type { ThemeId } from '../../types/wrapped'
import { themeVars } from '../../lib/themes'

/**
 * Applies a theme as CSS custom properties for everything inside.
 *
 * IMPORTANT: the wrapper always paints the theme's own background and text
 * color itself. Callers must NOT rely on whatever sits behind this scope
 * (phone shells use black screens, previews use white ones) — every theme,
 * light or dark, is fully visible exactly as previewed, everywhere.
 *
 * The background is the reference's split: the deep saturated tone on the
 * upper half, a hard edge at 50%, then the light tint filling the lower half
 * (with its gentle drift) — dark cards float centered over the seam.
 */
export default function ThemeScope({
  theme,
  className,
  children,
}: {
  theme: ThemeId
  className?: string
  children: ReactNode
}) {
  return (
    <div className={'wv-page-bg text-[var(--wv-fg)] ' + (className ?? '')} style={themeVars(theme)}>
      {children}
    </div>
  )
}
