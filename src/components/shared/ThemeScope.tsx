import type { ReactNode } from 'react'
import type { ThemeId } from '../../types/wrapped'
import { themeVars } from '../../lib/themes'

/** Applies a theme as CSS custom properties for everything inside. */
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
    <div className={className} style={themeVars(theme)}>
      {children}
    </div>
  )
}
