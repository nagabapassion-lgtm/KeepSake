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

export const THEMES: Record<ThemeId, ThemeDef> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    bg: '#0e0f11',
    fg: '#f2f3ee',
    muted: '#8b9098',
    accent: '#8fc9a4',
    card: '#16181b',
    line: '#26292e',
    levels: ['#181b1e', '#20382c', '#2b563f', '#3f8a63', '#71c795', '#b9f3d0'],
    swatch: ['#0e0f11', '#8fc9a4'],
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    bg: '#f5f0e6',
    fg: '#1d1a16',
    muted: '#7c7568',
    accent: '#963b26',
    card: '#fbf7ee',
    line: '#e3dbc9',
    levels: ['#eee7d8', '#e0cbb4', '#cfa884', '#b8704f', '#8e3d24', '#58251a'],
    swatch: ['#f5f0e6', '#963b26'],
  },
  evergreen: {
    id: 'evergreen',
    label: 'Evergreen',
    bg: '#11291d',
    fg: '#f1efe2',
    muted: '#93a695',
    accent: '#c9a86a',
    card: '#16301f',
    line: '#25422c',
    levels: ['#1a3324', '#27543a', '#398052', '#57a86b', '#8ed18f', '#d0f4c9'],
    swatch: ['#11291d', '#c9a86a'],
  },
}

export const THEME_LIST: ThemeDef[] = [THEMES.obsidian, THEMES.editorial, THEMES.evergreen]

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
