import { parseWhatsAppChat } from './chatParser'
import { seedDayAnnotations } from './statsMap'
import type { SpikeAnnotation, WrappedPayload } from '../types/wrapped'

/**
 * Restore the parser's auto-picked day highlights onto the commit grid for a
 * keepsake that lost them (auto picks cleared, or created before the feature).
 *
 * Re-parses the raw chat source the owner still has in THIS browser session
 * (see lib/chatSession.ts — nothing is stored in the database) and merges the
 * seeds on top of the current annotations — manual annotations always win,
 * auto picks only fill the empty days.
 *
 * Sender attribution is recovered from the saved stats: the raw sender whose
 * message count matches `meCount` is "me", the other side is the friend.
 *
 * Returns the merged annotation list, or null when there is nothing to do
 * (no stats, no remembered source, or the source failed to parse).
 */
export function restoreAutoHighlights(source: string, payload: WrappedPayload): SpikeAnnotation[] | null {
  const stats = payload.stats
  if (!stats || !source) return null

  const parsed = parseWhatsAppChat(source, { dateFormat: 'auto', year: stats.year })
  if (parsed.totalMessages === 0) return null

  // recover the raw me/friend sender names from the persisted counts
  const senders = Object.entries(parsed.messagesBySender)
  let meName = senders.find(([, st]) => st.count === stats.meCount)?.[0] ?? ''
  let friendName = senders.find(([name, st]) => name !== meName && st.count === stats.friendCount)?.[0] ?? ''
  if (!meName || !friendName) {
    meName = parsed.topSenders[0] ?? ''
    friendName = parsed.topSenders[1] ?? ''
  }
  if (!meName || !friendName || meName === friendName) return null

  return seedDayAnnotations(parsed, meName, friendName, payload.meNickname, payload.friendNickname, payload.annotations)
}
