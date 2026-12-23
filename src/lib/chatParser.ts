// ---------------------------------------------------------------------------
// WhatsApp export parser — 100% client-side, pure functions, no persistence.
// Handles Android + iOS exports, multi-line messages, invisible Unicode marks,
// DD/MM vs MM/DD detection, system notices and omitted-media lines.
// ---------------------------------------------------------------------------

import type { CandidateQuote, DayMessage, EmojiStat, ParsedChatResult, SenderStat, WordStat } from '../types/wrapped'

export type DateFormatPreference = 'auto' | 'dmY' | 'mdY'

export interface ParseOptions {
  dateFormat?: DateFormatPreference
  /** Filter to a single year (e.g. 2026) or 'all' for every year in the file. */
  year?: number | 'all'
}

export interface RawMessage {
  id: number
  date: Date
  sender: string
  text: string
  isMedia: boolean
}

// ------------------------------ sanitization -------------------------------

const INVISIBLE = /[\u200b\u200c\u200d\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g

export function sanitizeRaw(raw: string): string {
  return raw
    .replace(INVISIBLE, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\r\n?/g, '\n')
}

// ------------------------------ line matchers ------------------------------

// Android: 12/05/2026, 21:34 - Name: Message   |   5/12/26, 9:34 PM - Name: msg
const ANDROID_LINE =
  /^(?<d1>\d{1,2})[/.\-](?<d2>\d{1,2})[/.\-](?<y>\d{2,4}),?\s*(?<h>\d{1,2}):(?<min>\d{2})(?::(?<sec>\d{2}))?\s*(?:(?<ap>[APap])\.?\s*M\.?)?\s*[-–—]\s*(?<rest>.+)$/

// iOS: [12/05/2026, 21:34:12] Name: Message
const IOS_LINE =
  /^\[(?<d1>\d{1,2})[/.\-](?<d2>\d{1,2})[/.\-](?<y>\d{2,4}),?\s*(?<h>\d{1,2}):(?<min>\d{2})(?::(?<sec>\d{2}))?\s*(?:(?<ap>[APap])\.?\s*M\.?)?\]\s*(?<rest>.+)$/

interface LineMatch {
  d1: number
  d2: number
  year: number
  hour: number
  minute: number
  second: number
  pm: boolean | null // null = 24h clock
  rest: string
}

type Groups = Record<string, string | undefined>

function matchLine(line: string): LineMatch | null {
  for (const re of [ANDROID_LINE, IOS_LINE]) {
    const m = re.exec(line)
    if (m) {
      const g = m.groups as Groups
      const yearRaw = Number(g.y)
      const ap = g.ap ? g.ap.toUpperCase() === 'P' : null
      return {
        d1: Number(g.d1),
        d2: Number(g.d2),
        year: yearRaw < 100 ? 2000 + yearRaw : yearRaw,
        hour: Number(g.h),
        minute: Number(g.min),
        second: g.sec ? Number(g.sec) : 0,
        pm: ap,
        rest: g.rest ?? '',
      }
    }
  }
  return null
}

// ------------------------------ system / media -----------------------------

const SYSTEM_RE = new RegExp(
  [
    'end.to.end encrypted', // encryption banner (any dash flavor)
    'security code',
    'you deleted this message',
    'this message was deleted',
    'missed (voice|video|group) call',
    'missed call',
    'joined using this group',
    'left the group',
    'created (this )?group',
    "changed (the|their) (subject|phone number|icon|description)",
    'no longer (an admin|available)',
    'added you to the group',
    'pinned a message',
    'changed the group icon',
  ].join('|'),
  'i',
)

const MEDIA_RE =
  /<\s*(media|image|video|audio|sticker|gif|document|contact card|animated sticker)s?\s+omitted\s*>|^(media|image|video|audio|sticker|gif|document|contact card|animated sticker)s? omitted$/i

const URL_RE = /https?:\/\/|www\./i

const LAUGH_RE = /\b(ha(ha)+|he(he)+|lol+|lmao+|rofl|bruh+|xd+)\b/gi

// ------------------------------ core parsing -------------------------------

function detectFormat(lines: LineMatch[]): 'dmY' | 'mdY' {
  let firstOver12 = false
  let secondOver12 = false
  let hasMeridiem = false
  for (const l of lines) {
    if (l.d1 > 12) firstOver12 = true
    if (l.d2 > 12) secondOver12 = true
    if (l.pm !== null) hasMeridiem = true
  }
  if (firstOver12 && !secondOver12) return 'dmY'
  if (secondOver12 && !firstOver12) return 'mdY'
  return hasMeridiem ? 'mdY' : 'dmY'
}

function buildDate(l: LineMatch, fmt: 'dmY' | 'mdY'): Date {
  const day = fmt === 'dmY' ? l.d1 : l.d2
  const month = fmt === 'dmY' ? l.d2 : l.d1
  let hour = l.hour
  if (l.pm !== null) hour = l.pm ? (l.hour % 12) + 12 : l.hour % 12
  return new Date(l.year, month - 1, day, hour, l.minute, l.second)
}

/** Split "Name: message" -> sender + text. Returns null for system notices. */
function splitSender(rest: string): { sender: string; text: string } | null {
  const m = /^([^:\n]{1,60}?):\s?([\s\S]*)$/.exec(rest)
  if (!m) return null // no "Name:" prefix — WhatsApp system line
  const sender = m[1].trim()
  const text = m[2].trim()
  if (!sender || SYSTEM_RE.test(text)) return null
  return { sender, text }
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ------------------------------ statistics ---------------------------------

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10
}

const STOPWORDS = new Set([
  'the','a','an','and','or','but','if','then','else','so','because','of','to','in','on','at','by','for','with','from','into','over','under','about','after','before','between','during','out','up','down','off','again','once','here','there','when','where','why','how','all','any','both','each','few','more','most','other','some','such','no','not','only','own','same','too','very','just','now','also','than','that','this','these','those','i','me','my','mine','myself','we','us','our','ours','you','your','yours','he','him','his','she','her','hers','it','its','they','them','their','what','which','who','whom','am','is','are','was','were','be','been','being','have','has','had','do','does','did','will','would','shall','should','can','could','may','might','must','dont','cant','wont','im','ive','ill','id','youre','youve','youll','thats','lets','ok','okay','hmm','hm','yeah','yep','yes','nope','nah','hey','hi','hello','yo','sup','haha','hahaha','lol','lmao','bruh','omg','ugh','like','really','know','think','want','need','going','gonna','wanna','get','got','much','many','one','two','still','even','ever','never','always','though','although','while','since','well','right','back','good','great','nice','cool','fine','love','miss','see','saw','look','time','day','days','night','tonight','today','tomorrow','week','year','man','dude','guy','guys','people','stuff','thing','things','thank','thanks','sorry','please','maybe','prob','probably','kinda','sorta','later','soon','gotta','let','true','new','old','big','little','long','short','best','better','worse','least','last','first','second','come','came','say','said','tell','told','talk','talking','make','made','take','took','give','gave','go','went','feel','felt','looked','sound','sounds','mean','meant','kind','sort','bit','way','ways','far','away','home','house','work','working','month','months','call','calls','called','text','texts','texting','message','messages','sent','send','sending','photo','photos','picture','pictures','video','videos','music','song','songs','food','coffee','drink','walk','walks','sleep','slept','tired','ready','done','start','started','end','ended','whole','half','full','enough','course','sure','deal','bet','fact','wait','minutes','hours','morning','afternoon','evening','weekend','friday','saturday','sunday','monday','holidays','holiday','christmas','birthday','present','presents','wrap','wrapped','tree','person','yet',
])

const EMOJI_RE = /\p{Extended_Pictographic}/u

function segmentText(text: string): string[] {
  const Ctor = (Intl as unknown as { Segmenter?: unknown }).Segmenter
  if (typeof Ctor === 'function') {
    const Seg = Ctor as new (locale?: string, opts?: { granularity: string }) => { segment: (input: string) => Iterable<{ segment: string }> }
    const seg = new Seg('en', { granularity: 'grapheme' })
    return [...seg.segment(text)].map((s) => s.segment)
  }
  return [...text]
}

function countEmojis(messages: RawMessage[]): EmojiStat[] {
  const counts = new Map<string, number>()
  for (const m of messages) {
    if (!m.text) continue
    for (const g of segmentText(m.text)) {
      if ([...g].some((cp) => EMOJI_RE.test(cp))) {
        counts.set(g, (counts.get(g) ?? 0) + 1)
      }
    }
  }
  return [...counts.entries()]
    .map(([emoji, count]) => ({ emoji, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
}

function countWords(messages: RawMessage[]): WordStat[] {
  const counts = new Map<string, number>()
  for (const m of messages) {
    if (!m.text) continue
    for (const w of m.text.toLowerCase().match(/[\p{L}']{3,}/gu) ?? []) {
      if (STOPWORDS.has(w)) continue
      const laughMatch = new RegExp(LAUGH_RE.source, 'i').test(w)
      if (laughMatch) continue // laughter tracked separately
      counts.set(w, (counts.get(w) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
}

function countLaughs(messages: RawMessage[]): WordStat[] {
  const counts = new Map<string, number>()
  const canonical = (raw: string): string => {
    const v = raw.toLowerCase()
    if (/^h[ae]/.test(v)) return v.startsWith('haha') || v.startsWith('hehe') ? v.slice(0, 4) : 'haha'
    if (v.startsWith('lol')) return 'lol'
    if (v.startsWith('lmao')) return 'lmao'
    if (v.startsWith('bruh')) return 'bruh'
    if (v.startsWith('rofl')) return 'rofl'
    if (v.startsWith('xd')) return 'xd'
    return v
  }
  for (const m of messages) {
    if (!m.text) continue
    for (const match of m.text.matchAll(LAUGH_RE)) {
      const key = canonical(match[0])
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([term, count]) => ({ word: term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
}

function longestStreak(days: string[]): { days: number; start: string | null; end: string | null } {
  if (days.length === 0) return { days: 0, start: null, end: null }
  const sorted = [...days].sort()
  let best = { days: 1, start: sorted[0], end: sorted[0] }
  let cur = { days: 1, start: sorted[0], end: sorted[0] }
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1] + 'T12:00:00')
    const next = new Date(sorted[i] + 'T12:00:00')
    const diff = (next.getTime() - prev.getTime()) / 86400000
    if (diff === 1) {
      cur = { days: cur.days + 1, start: cur.start, end: sorted[i] }
      if (cur.days > best.days) best = { ...cur }
    } else {
      cur = { days: 1, start: sorted[i], end: sorted[i] }
    }
  }
  return best
}

function medianReplies(messages: RawMessage[]): Record<string, number | null> {
  const gaps = new Map<string, number[]>()
  for (let i = 1; i < messages.length; i++) {
    const prev = messages[i - 1]
    const cur = messages[i]
    if (cur.sender === prev.sender) continue
    const minutes = (cur.date.getTime() - prev.date.getTime()) / 60000
    if (minutes < 0 || minutes > 24 * 60) continue // ignore forgotten weekends (> 24 h)
    const list = gaps.get(cur.sender) ?? []
    list.push(minutes)
    gaps.set(cur.sender, list)
  }
  const out: Record<string, number | null> = {}
  const senders = new Set(messages.map((m) => m.sender))
  for (const sender of senders) {
    const list = gaps.get(sender)
    out[sender] = list && list.length >= 3 ? median(list) : null
  }
  return out
}

// --------------------------- quote candidates ------------------------------

function scoreQuoteCandidates(messages: RawMessage[]): CandidateQuote[] {
  interface Scored extends CandidateQuote {
    score: number
  }
  const scored: Scored[] = []
  const senders = [...new Set(messages.map((m) => m.sender))]

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    if (!m.text) continue
    const text = m.text.replace(/\s+/g, ' ').trim()
    if (text.length < 15 || text.length > 140) continue
    if (URL_RE.test(text)) continue
    if (!/[a-z]/i.test(text)) continue
    const words = text.split(' ')
    if (words.length < 4) continue

    let score = 0
    const exclam = (text.match(/!/g) ?? []).length
    if (exclam > 0) score += Math.min(exclam, 3) * 0.8
    const caps = words.filter((w) => w.length >= 2 && w === w.toUpperCase() && /[A-Z]/.test(w)).length
    if (caps > 0) score += Math.min(caps, 3)
    if (text.includes('?')) score += 1

    // met with laughter / multiple rapid replies within 2 minutes?
    let laughterFollow = false
    let rapidReplies = 0
    for (let j = i + 1; j < messages.length; j++) {
      const dt = (messages[j].date.getTime() - m.date.getTime()) / 60000
      if (dt > 2) break
      if (messages[j].text && new RegExp(LAUGH_RE.source, 'i').test(messages[j].text)) laughterFollow = true
      rapidReplies++
    }
    if (laughterFollow) score += 2.5
    else if (rapidReplies >= 2) score += 1.2

    scored.push({
      id: `q${i}-${m.sender}`,
      text,
      sender: m.sender,
      date: dateKey(m.date),
      monthLabel: new Intl.DateTimeFormat('en', { month: 'long' }).format(m.date),
      score,
    })
  }

  // balanced mix across the two main senders, then overall top 45
  const topSenders = senders.slice(0, 2)
  const perSender = topSenders.map((s) =>
    scored.filter((c) => c.sender === s).sort((a, b) => b.score - a.score).slice(0, 24),
  )
  const pool = (perSender.length ? perSender.flat() : scored)
    .sort((a, b) => b.score - a.score)
    .slice(0, 45)

  const seen = new Set<string>()
  return pool.filter((c) => {
    const key = c.text.toLowerCase().slice(0, 60)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// --------------------------- per-day highlight ------------------------------

/**
 * Auto-pick the "nice message of the day" — one per active day.
 *
 * Eligibility (gates):
 *   - a real sentence: 20–200 squashed chars, ≥ 3 words, contains letters
 *   - no links, no media placeholders, no system notices (already filtered)
 *   - not a bare laughter/emoji burst — it should read like a quotable line
 *
 * Score (ties broken by score, then length):
 *   +2.0  a laugh/emoji reply lands within 2 minutes from the other person
 *         (it landed — the funniest line of the day usually does)
 *   +1.2  two or more rapid replies within 2 minutes (started a burst)
 *   +1.0  asks a question ("?" — conversations, not broadcasts)
 *   +0.4  per "!" up to 3 (energy, capped so shouting doesn't win)
 *   +0..1 length sweet-spot: peaks around 60–140 chars (readable on a card)
 *
 * Fallback for chatty-but-shallow days (only "ok ok haha"): the longest
 * message with ≥ 2 words. Days with only media/emoji are skipped.
 */
function scoreDayHighlight(text: string, laughFollow: boolean, rapidReplies: number): number {
  let score = 0
  if (laughFollow) score += 2
  else if (rapidReplies >= 2) score += 1.2
  if (text.includes('?')) score += 1
  const exclam = Math.min((text.match(/!/g) ?? []).length, 3)
  if (exclam > 0) score += exclam * 0.4
  const len = text.length
  // length sweet-spot: 1 at ~100 chars, fading to 0 at the 20/200 gates
  score += Math.max(0, 1 - Math.abs(len - 100) / 110)
  return score
}

function pickDayHighlights(messages: RawMessage[]): DayMessage[] {
  interface Best {
    score: number
    text: string
    sender: string
  }
  const bestByDay = new Map<string, Best>()

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    if (!m.text) continue // media placeholders
    const text = m.text.replace(/\s+/g, ' ').trim()
    if (text.length < 20 || text.length > 200) continue
    if (URL_RE.test(text)) continue
    if (!/[a-z]/i.test(text)) continue
    const words = text.split(' ')
    if (words.length < 3) continue
    if (new RegExp(LAUGH_RE.source, 'i').test(text) && words.length < 5) continue

    // did it land? laughter/emoji from the other person within 2 minutes
    let laughFollow = false
    let rapidReplies = 0
    for (let j = i + 1; j < messages.length; j++) {
      const dt = (messages[j].date.getTime() - m.date.getTime()) / 60000
      if (dt > 2) break
      if (messages[j].sender !== m.sender) rapidReplies++
      if (messages[j].text && new RegExp(LAUGH_RE.source, 'i').test(messages[j].text)) laughFollow = true
    }

    const score = scoreDayHighlight(text, laughFollow, rapidReplies) + Math.min(text.length, 200) / 1e4
    const day = dateKey(m.date)
    const cur = bestByDay.get(day)
    if (!cur || score > cur.score) bestByDay.set(day, { score, text, sender: m.sender })
  }

  // fallback: chatty-but-shallow days get their longest 2+ word line
  if (bestByDay.size === 0) return []
  const longestByDay = new Map<string, { text: string; sender: string }>()
  for (const m of messages) {
    if (!m.text) continue
    const text = m.text.replace(/\s+/g, ' ').trim()
    if (text.length < 12 || URL_RE.test(text)) continue
    if (text.split(' ').length < 2) continue
    const day = dateKey(m.date)
    const cur = longestByDay.get(day)
    if (!cur || text.length > cur.text.length) longestByDay.set(day, { text, sender: m.sender })
  }

  const out: DayMessage[] = []
  for (const [day, best] of bestByDay) {
    out.push({ date: day, sender: best.sender, text: best.text })
    longestByDay.delete(day)
  }
  for (const [day, fb] of longestByDay) out.push({ date: day, sender: fb.sender, text: fb.text })
  return out.sort((a, b) => (a.date < b.date ? -1 : 1))
}

// ------------------------------ main entry ---------------------------------

export function parseWhatsAppChat(raw: string, options: ParseOptions = {}): ParsedChatResult {
  const clean = sanitizeRaw(raw)
  const lines = clean.split('\n')

  // 1st pass: match timestamp lines to detect date order before building dates
  const matched = lines.map((line) => {
    const trimmed = line.trim()
    if (!trimmed) return null
    const m = matchLine(trimmed)
    return m ? { line: m } : null
  })
  const fmt: 'dmY' | 'mdY' =
    options.dateFormat && options.dateFormat !== 'auto'
      ? options.dateFormat
      : detectFormat(matched.filter(Boolean).map((x) => x!.line))

  // 2nd pass: build the message list, appending multi-line continuations
  const messageLines: Array<{ type: 'msg' | 'cont'; text: string }> = []
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    const m = matchLine(trimmed)
    if (m) messageLines.push({ type: 'msg', text: trimmed })
    else messageLines.push({ type: 'cont', text: trimmed })
  }

  const messages2: RawMessage[] = []
  let id2 = 0
  for (const ml of messageLines) {
    if (ml.type === 'cont') {
      if (messages2.length === 0) continue
      const last = messages2[messages2.length - 1]
      if (last.isMedia) continue
      last.text += `\n${ml.text}`
      continue
    }
    const lm = matchLine(ml.text)!
    const split = splitSender(lm.rest)
    if (!split) continue
    const isMedia = MEDIA_RE.test(split.text)
    messages2.push({
      id: id2++,
      date: buildDate(lm, fmt),
      sender: split.sender,
      text: isMedia ? '' : split.text,
      isMedia,
    })
  }

  const finalMessages = messages2

  // year filter
  const yearFilter = options.year ?? 'all'
  const filtered =
    yearFilter === 'all' ? finalMessages : finalMessages.filter((m) => m.date.getFullYear() === yearFilter)

  // ---- stats ----
  const total = filtered.length
  const bySenderCounts = new Map<string, number>()
  for (const m of filtered) bySenderCounts.set(m.sender, (bySenderCounts.get(m.sender) ?? 0) + 1)
  const messagesBySender: Record<string, SenderStat> = {}
  for (const [sender, count] of bySenderCounts) {
    messagesBySender[sender] = { count, percent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0 }
  }
  const topSenders = [...bySenderCounts.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s)

  // sessions (new session = gap > 4 h since previous message)
  const startedBySender: Record<string, number> = {}
  for (let i = 0; i < filtered.length; i++) {
    const prev = i > 0 ? filtered[i - 1] : null
    const isNewSession = !prev || filtered[i].date.getTime() - prev.date.getTime() > 4 * 3600 * 1000
    if (isNewSession) startedBySender[filtered[i].sender] = (startedBySender[filtered[i].sender] ?? 0) + 1
  }

  // daily counts
  const dailyCounts: Record<string, number> = {}
  for (const m of filtered) {
    const k = dateKey(m.date)
    dailyCounts[k] = (dailyCounts[k] ?? 0) + 1
  }
  const sortedDays = Object.entries(dailyCounts)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => b.count - a.count)

  // hourly
  const hourlyCounts = new Array<number>(24).fill(0)
  let lateNight = 0
  for (const m of filtered) {
    hourlyCounts[m.date.getHours()]++
    const h = m.date.getHours()
    if (h >= 23 || h <= 3) lateNight++
  }
  const lateNightPercent = total > 0 ? Math.round((lateNight / total) * 1000) / 10 : 0

  const streak = longestStreak(Object.keys(dailyCounts))
  const mediaCount = filtered.filter((m) => m.isMedia).length

  const sortedByDate = [...filtered].sort((a, b) => a.date.getTime() - b.date.getTime())
  const first = sortedByDate[0] ?? null
  const last = sortedByDate[sortedByDate.length - 1] ?? null
  const years = [...new Set(filtered.map((m) => m.date.getFullYear()))].sort()

  const buildResult = (extra: Partial<ParsedChatResult>): ParsedChatResult => ({
    totalMessages: total,
    messagesBySender,
    topSenders,
    startedConversationsBySender: startedBySender,
    longestStreakDays: streak.days,
    longestStreakStart: streak.start,
    longestStreakEnd: streak.end,
    busiestDay: sortedDays[0] ?? null,
    topSpikeDays: sortedDays.slice(0, 10),
    dailyCounts,
    hourlyCounts,
    lateNightPercent,
    medianReplyMinutesBySender: medianReplies(filtered),
    mediaCount,
    topEmojis: countEmojis(filtered),
    topWords: countWords(filtered),
    topLaughs: countLaughs(filtered),
    firstMessageDate: first ? dateKey(first.date) : null,
    firstMessageSnippet: first ? first.text.replace(/\s+/g, ' ').trim().slice(0, 140) || null : null,
    candidateQuotes: scoreQuoteCandidates(filtered),
    detectedFormat: fmt,
    dateRangeStart: first ? dateKey(first.date) : null,
    dateRangeEnd: last ? dateKey(last.date) : null,
    years,
    dayHighlights: pickDayHighlights(filtered),
    ...extra,
  })

  if (!first) {
    return buildResult({
      candidateQuotes: [],
      firstMessageDate: null,
      firstMessageSnippet: null,
    })
  }
  return buildResult({})
}
