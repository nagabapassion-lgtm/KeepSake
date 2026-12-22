import type { WrappedPayload } from '../types/wrapped'

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/** First word of a friend name: "Maya Okonkwo" -> "Maya" */
export function firstName(name: string): string {
  return (name.trim().split(/\s+/)[0] || 'friend')
}

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function randomToken(len = 4): string {
  let out = ''
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  for (let i = 0; i < len; i++) out += SLUG_ALPHABET[buf[i] % SLUG_ALPHABET.length]
  return out
}

/** "Maya Okonkwo" -> "maya-7k2x" (unguessable tail) */
export function generateSlug(friendName: string): string {
  const base = friendName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `${base || 'wrapped'}-${randomToken(4)}`
}

export function slugifyEditable(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)
}

// ------------------------------ formatting ---------------------------------

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "2026-03-14" -> "March 14, 2026" */
export function fmtDate(dateIso: string | null | undefined, style: 'long' | 'short' = 'long'): string {
  if (!dateIso) return '—'
  const [y, m, d] = dateIso.slice(0, 10).split('-').map(Number)
  const month = style === 'long' ? MONTHS_LONG[m - 1] : MONTHS_SHORT[m - 1]
  return style === 'long' ? `${month} ${d}, ${y}` : `${month} ${d}`
}

export function fmtDateRange(start: string | null, end: string | null): string {
  if (!start || !end) return '—'
  return `${fmtDate(start, 'short')} – ${fmtDate(end, 'short')}`
}

/** minutes -> "9 min" / "1 h 12 m" */
export function fmtDuration(minutes: number | null | undefined): string {
  if (minutes == null) return '—'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m > 0 ? `${h} h ${m} m` : `${h} h`
}

export function fmtHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

export function fmtNumber(n: number): string {
  return n.toLocaleString('en-US')
}

export function monthLabelOf(dateIso: string): string {
  const m = Number(dateIso.slice(5, 7))
  return MONTHS_LONG[m - 1] ?? '—'
}

// ------------------------------ misc helpers -------------------------------

export function nowIso(): string {
  return new Date().toISOString()
}

export function shareLink(slug: string): string {
  return `${window.location.origin}/w/${slug}`
}

export function payloadHasStats(payload: WrappedPayload): boolean {
  return !!payload.stats && payload.stats.totalMessages > 0
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
      return true
    } catch {
      return false
    }
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
