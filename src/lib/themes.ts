import type { CSSProperties } from 'react'
import type { ThemeId } from '../types/wrapped'

export interface ThemeDef {
  id: ThemeId
  label: string
  bg: string
  fg: string
  muted: string
  accent: string
  card: string
  line: string
  /** heatmap intensity l0 (empty) … l5 (max) */
  levels: [string, string, string, string, string, string]
  swatch: [string, string] // [bg, accent] for theme dots
}

/**
 * Five hand-tuned themes, all WCAG-conscious (fg↔bg contrast first, accent
 * bright enough to read as a button on bg and as text on accent). The ramps
 * avoid murky mid-tones so the heatmap stays legible on small phone screens.
 */
export const THEMES: Record<ThemeId, ThemeDef> = {
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    bg: '#0b1020',
    fg: '#eef4ff',
    muted: '#9db0d6',
    accent: '#7cc4ff',
    card: '#141b2e',
    line: '#283449',
    levels: ['#141b2e', '#1b2c4d', '#274a78', '#3670a8', '#4f9ad9', '#8ecaff'],
    swatch: ['#0b1020', '#7cc4ff'],
  },
  porcelain: {
    id: 'porcelain',
    label: 'Porcelain',
    bg: '#f5f2ec',
    fg: '#1b2430',
    muted: '#5c6570',
    accent: '#2563eb',
    card: '#fdfbf6',
    line: '#e4ded0',
    levels: ['#ece7dc', '#ccd7e6', '#a4bcd8', '#7596c2', '#4b74ad', '#2a5590'],
    swatch: ['#f5f2ec', '#2563eb'],
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    bg: '#101418',
    fg: '#f4f7fa',
    muted: '#a2acb8',
    accent: '#4ade80',
    card: '#191f26',
    line: '#2c3641',
    levels: ['#151b20', '#1e4030', '#2a6a49', '#3f9e68', '#66d193', '#a4f5c3'],
    swatch: ['#101418', '#4ade80'],
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    bg: '#f6f1e7',
    fg: '#1c1712',
    muted: '#6f6455',
    accent: '#b3402a',
    card: '#fdfaf3',
    line: '#e5dbc8',
    levels: ['#ece4d4', '#dfc4a8', '#cf9a6f', '#c06a45', '#99321d', '#6d1d0e'],
    swatch: ['#f6f1e7', '#b3402a'],
  },
  evergreen: {
    id: 'evergreen',
    label: 'Evergreen',
    bg: '#0e2b1d',
    fg: '#f3f1e4',
    muted: '#a6b8a9',
    accent: '#e6bd6d',
    card: '#143623',
    line: '#275034',
    levels: ['#173322', '#1f5a35', '#2f8349', '#4cb262', '#84dc8e', '#c8f7c4'],
    swatch: ['#0e2b1d', '#e6bd6d'],
  },
}

export const THEME_LIST: ThemeDef[] = [THEMES.aurora, THEMES.porcelain, THEMES.obsidian, THEMES.editorial, THEMES.evergreen]

/** CSS custom properties consumed by every themed component. */
export function themeVars(theme: ThemeId): CSSProperties {
  const t = THEMES[theme]
  return {
    '--wv-bg': t.bg,
    '--wv-fg': t.fg,
    '--wv-muted': t.muted,
    '--wv-accent': t.accent,
    '--wv-card': t.card,
    '--wv-line': t.line,
    '--wv-l0': t.levels[0],
    '--wv-l1': t.levels[1],
    '--wv-l2': t.levels[2],
    '--wv-l3': t.levels[3],
    '--wv-l4': t.levels[4],
    '--wv-l5': t.levels[5],
  } as CSSProperties
}

export function levelForCount(count: number): number {
  if (count <= 0) return 0
  if (count <= 2) return 1
  if (count <= 4) return 2
  if (count <= 9) return 3
  if (count <= 19) return 4
  return 5
}
