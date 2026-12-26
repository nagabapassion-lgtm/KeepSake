// KeepSake — in-browser .zip chat import cleanup.
// A WhatsApp "attach media" export arrives as a zip: one chat .txt plus
// photos, voice notes, .vcf contact cards, stickers and OS junk. We unpack
// the zip in the owner's browser, keep ONLY the chat .txt, and discard the
// rest — exactly like a bare .txt import, nothing ever leaves this tab.
import { unzipSync } from 'fflate'

export interface ExtractedChat {
  /** the decoded chat text (BOM stripped) */
  text: string
  /** which .txt inside the zip we kept, e.g. "WhatsApp Chat with Maya.txt" */
  keptName: string
  /** how many non-junk .txt files the zip held */
  txtCount: number
  /** true when there were several .txt files and we took the largest */
  choseLargest: boolean
  /** entries thrown away, grouped */
  contacts: number
  media: number
  junk: number
}

/** Unpack a zip's raw bytes and keep only the chat .txt. */
export function extractChatFromZipBytes(bytes: Uint8Array): ExtractedChat {
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(bytes) as Record<string, Uint8Array>
  } catch {
    throw new Error('This zip could not be read — is it a valid .zip export?')
  }

  const txts: Array<{ name: string; size: number; data: Uint8Array }> = []
  let contacts = 0
  let media = 0
  let junk = 0

  for (const [name, data] of Object.entries(entries)) {
    // directory entries are not files — never counted, never kept
    if (name.endsWith('/')) continue
    const segments = name.split('/')
    const base = segments[segments.length - 1]
    // OS noise: macOS resource forks / __MACOSX / dotfiles / Windows thumbs
    const isJunk =
      segments.some((s) => s === '__MACOSX' || (s.length > 0 && s.startsWith('.'))) ||
      base.startsWith('._') ||
      base.toLowerCase() === 'thumbs.db'
    const lower = base.toLowerCase()

    if (isJunk) junk++
    else if (lower.endsWith('.txt')) txts.push({ name, size: data.byteLength, data })
    else if (lower.endsWith('.vcf') || lower.endsWith('.vcard')) contacts++
    else media++
  }

  if (txts.length === 0) {
    throw new Error('No chat .txt inside this zip — it looks like a media-only or contacts-only export.')
  }

  // several text files (e.g. a zip of several chats): keep the biggest one,
  // which is the chat log with the most messages.
  txts.sort((a, b) => b.size - a.size)
  const kept = txts[0]

  return {
    text: decodeText(kept.data),
    keptName: kept.name,
    txtCount: txts.length,
    choseLargest: txts.length > 1,
    contacts,
    media,
    junk,
  }
}

/** Extract + clean a dropped .zip File (browser path). */
export async function extractChatFromZip(file: File): Promise<ExtractedChat> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  return extractChatFromZipBytes(bytes)
}

/** One-line human summary for the import tab, e.g.
 *  `Cleaned "mayas-year.zip": kept "WhatsApp Chat with Maya.txt" (largest of 2 text files) · discarded 24 — 2 contacts · 18 photos & media · 4 junk.` */
export function describeCleanup(zipName: string, e: ExtractedChat): string {
  const groups: string[] = []
  if (e.contacts) groups.push(`${e.contacts} contact${e.contacts === 1 ? '' : 's'}`)
  if (e.media) groups.push(`${e.media} photos & media`)
  if (e.junk) groups.push(`${e.junk} junk`)
  const discarded = e.contacts + e.media + e.junk
  const picked =
    e.choseLargest ? `"${e.keptName}" (largest of ${e.txtCount} text files)` : `"${e.keptName}"`
  if (discarded === 0) return `Cleaned "${zipName}": already just the chat — kept ${picked}.`
  return `Cleaned "${zipName}": kept ${picked} · discarded ${discarded} — ${groups.join(' · ')}.`
}

/** Decode exported txt: UTF-8 (with or without BOM) or UTF-16 with BOM. */
function decodeText(bytes: Uint8Array): string {
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2))
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  }
  let text = new TextDecoder('utf-8').decode(bytes)
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  return text
}
