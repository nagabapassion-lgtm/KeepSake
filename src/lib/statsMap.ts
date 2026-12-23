import type { ParsedChatResult, SpikeAnnotation, WrappedPayload, WrappedStats } from '../types/wrapped'

/** Map a raw parser result onto the me/friend roles that get persisted. */
export function mapParsedStats(
  parsed: ParsedChatResult,
  meName: string,
  friendName: string,
  year: number | 'all',
): WrappedStats {
  const meCount = parsed.messagesBySender[meName]?.count ?? 0
  const friendCount = parsed.messagesBySender[friendName]?.count ?? 0
  const both = meCount + friendCount || 1
  let peakHour = 0
  let peakVal = -1
  parsed.hourlyCounts.forEach((c, h) => {
    if (c > peakVal) {
      peakVal = c
      peakHour = h
    }
  })
  return {
    year,
    totalMessages: parsed.totalMessages,
    meCount,
    friendCount,
    mePercent: Math.round((meCount / both) * 1000) / 10,
    friendPercent: Math.round((friendCount / both) * 1000) / 10,
    meStarted: parsed.startedConversationsBySender[meName] ?? 0,
    friendStarted: parsed.startedConversationsBySender[friendName] ?? 0,
    meReplyMinutes: parsed.medianReplyMinutesBySender[meName] ?? null,
    friendReplyMinutes: parsed.medianReplyMinutesBySender[friendName] ?? null,
    longestStreakDays: parsed.longestStreakDays,
    longestStreakStart: parsed.longestStreakStart,
    longestStreakEnd: parsed.longestStreakEnd,
    busiestDay: parsed.busiestDay?.date ?? null,
    busiestDayCount: parsed.busiestDay?.count ?? 0,
    topSpikeDays: parsed.topSpikeDays,
    dailyCounts: parsed.dailyCounts,
    hourlyCounts: parsed.hourlyCounts,
    peakHour,
    lateNightPercent: parsed.lateNightPercent,
    mediaCount: parsed.mediaCount,
    topEmojis: parsed.topEmojis,
    topWords: parsed.topWords,
    topLaughs: parsed.topLaughs,
    firstMessageDate: parsed.firstMessageDate,
  }
}

/** Blank payload used when creating a new wrapped in the studio. */
export function createEmptyPayload(): WrappedPayload {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    friendName: '',
    meNickname: 'Me',
    friendNickname: 'friend',
    theme: 'aurora',
    stats: null,
    cardOverrides: {},
    annotations: [],
    quiz: [],
    photos: {},
    keepsakeEnabled: true,
    letter: '',
    song: null,
  }
}

/**
 * Seed one auto-picked highlight message per active day (parser's pick),
 * merged on top of whatever the owner already annotated by hand — existing
 * annotations always win, auto picks only fill the empty days.
 */
export function seedDayAnnotations(
  parsed: ParsedChatResult,
  meName: string,
  friendName: string,
  meNick: string,
  friendNick: string,
  existing: SpikeAnnotation[],
): SpikeAnnotation[] {
  const byDate = new Map<string, SpikeAnnotation>()
  for (const a of existing) byDate.set(a.date, a)
  for (const h of parsed.dayHighlights) {
    if (byDate.has(h.date)) continue
    const by = h.sender === meName ? meNick : h.sender === friendName ? friendNick : h.sender.split(' ')[0]
    byDate.set(h.date, { date: h.date, title: '', caption: h.text, auto: true, by })
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
}
