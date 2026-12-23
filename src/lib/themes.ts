import type { CSSProperties } from 'react'
import type { ThemeId } from '../types/wrapped'

export interface ThemeDef {
  id: ThemeId
  label: string
  /** upper-half page tone — the saturated "deep" color */
  bgTop: string
  /** lower-half page tint — where the light zone starts and the gentle drift it ends on */
  bgBottom: string
  bgBottom2: string
  /** kept as an alias of `bgTop` — theme swatch dots across the app read it */
  bg: string
  fg: string
  muted: string
  accent: string
  /** ink used on accent fills (buttons) — a very dark shade of the hue */
  onAccent: string
  card: string
  line: string
  /** ink that reads on the LIGHT lower half (dark themes: bgTop; light themes: fg) */
  ink: string
  /** heatmap intensity l0 (empty) … l5 (max) */
  levels: [string, string, string, string, string, string]
  swatch: [string, string] // [bgTop, accent] for theme dots
}

/**
 * The layered theme system, extracted pixel-by-pixel from the user's reference
 * screenshots ("13,888 messages · between Passion and Free Bird"):
 *
 *   page  = SPLIT background — deep saturated tone on the upper half, a hard
 *           edge at 50%, then a light tint of the same hue filling the lower
 *           half (with a gentle drift, #d7e4f4 → #dae9fd in the reference)
 *   card  = very dark shade of the hue (#121a2c in the reference) floating
 *           centered right over the split line, lifted by a big soft shadow
 *   text  = lives ON the cards (white ink, muted slate, bright accent for
 *           progress fills/CTAs); page chrome above the split uses light ink,
 *           below it uses `ink` (the deep tone, which reads on the light half)
 *
 * Aurora's values are the reference's own: bgTop #1f3989, card #121a2c,
 * accent #85c8f9 (the progress fill), light half #d7e4f4→#dae9fd. The other
 * four themes follow the same construction with their own hue. Every text pair
 * is WCAG-checked (see scripts/theme_contrast_check.py).
 */
export const THEMES: Record<ThemeId, ThemeDef> = {
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    bgTop: '#1f3989',
    bgBottom: '#d7e4f4',
    bgBottom2: '#dae9fd',
    bg: '#1f3989',
    fg: '#f2f6ff',
    muted: '#a4afc9',
    accent: '#85c8f9',
    onAccent: '#122c5e',
    card: '#121a2c',
    line: '#283450',
    ink: '#1f3989',
    levels: ['#1c2947', '#24406e', '#2f5a99', '#3f79c4', '#5b9ae4', '#a5d3ff'],
    swatch: ['#1f3989', '#85c8f9'],
  },
  porcelain: {
    id: 'porcelain',
    label: 'Porcelain',
    bgTop: '#b9c7e0',
    bgBottom: '#e7ecf4',
    bgBottom2: '#edf1f7',
    bg: '#b9c7e0',
    fg: '#1b2430',
    muted: '#45526e',
    accent: '#1b42c8',
    onAccent: '#ffffff',
    card: '#ffffff',
    line: '#c9d4e6',
    ink: '#1b2430',
    levels: ['#e8edf5', '#c6d3ea', '#9fb9dd', '#7290c9', '#4a67b0', '#1b42c8'],
    swatch: ['#b9c7e0', '#1b42c8'],
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    bgTop: '#333e49',
    bgBottom: '#d9e1e8',
    bgBottom2: '#e0e7ed',
    bg: '#333e49',
    fg: '#f4f7fa',
    muted: '#adb8c1',
    accent: '#4ade80',
    onAccent: '#0a2318',
    card: '#0b0f13',
    line: '#232d36',
    ink: '#333e49',
    levels: ['#151a20', '#1c4030', '#2a6a49', '#3f9e68', '#66d193', '#a4f5c3'],
    swatch: ['#333e49', '#4ade80'],
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    bgTop: '#e0cfae',
    bgBottom: '#f0e8d4',
    bgBottom2: '#f4eee0',
    bg: '#e0cfae',
    fg: '#1c1712',
    muted: '#5c5348',
    accent: '#9c3220',
    onAccent: '#ffffff',
    card: '#fffdf6',
    line: '#e4d9bf',
    ink: '#1c1712',
    levels: ['#f0e8d8', '#dfc4a8', '#cf9a6f', '#c06a45', '#99321d', '#6d1d0e'],
    swatch: ['#e0cfae', '#9c3220'],
  },
  evergreen: {
    id: 'evergreen',
    label: 'Evergreen',
    bgTop: '#1d5c3c',
    bgBottom: '#d5e7da',
    bgBottom2: '#dcecdf',
    bg: '#1d5c3c',
    fg: '#f0f3e8',
    muted: '#c0d2c3',
    accent: '#eac77c',
    onAccent: '#2b1a08',
    card: '#071b12',
    line: '#1c4a31',
    ink: '#1d5c3c',
    levels: ['#0e2418', '#1f5a35', '#2f8349', '#4cb262', '#84dc8e', '#c8f7c4'],
    swatch: ['#1d5c3c', '#eac77c'],
  },
}

export const THEME_LIST: ThemeDef[] = [THEMES.aurora, THEMES.porcelain, THEMES.obsidian, THEMES.editorial, THEMES.evergreen]

/** CSS custom properties consumed by every themed component. */
export function themeVars(theme: ThemeId): CSSProperties {
  const t = THEMES[theme]
  return {
    // the split page — ThemeScope paints it via .wv-page-bg
    '--wv-bg-top': t.bgTop,
    '--wv-bg-bottom': t.bgBottom,
    '--wv-bg-bottom-2': t.bgBottom2,
    // legacy flat var: the top tone (hero gradients, cell dots, fallbacks)
    '--wv-bg': t.bgTop,
    '--wv-fg': t.fg,
    '--wv-muted': t.muted,
    '--wv-accent': t.accent,
    '--wv-on-accent': t.onAccent,
    '--wv-card': t.card,
    '--wv-line': t.line,
    // hairline that sits on the UPPER half (dim dots, dividers, chips) —
    // `line` is reserved for borders/tracks on the darker card surface
    '--wv-dim': `color-mix(in srgb, ${t.fg} 24%, transparent)`,
    // ink family for things that sit on the LIGHT lower half (dots, hints,
    // footers, page captions) — the deep tone reads there; light themes use fg
    '--wv-ink': t.ink,
    '--wv-ink-dim': `color-mix(in srgb, ${t.ink} 32%, transparent)`,
    '--wv-ink-soft': `color-mix(in srgb, ${t.ink} 74%, ${t.bgBottom2})`,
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
