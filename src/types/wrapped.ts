// ---------------------------------------------------------------------------
// KeepSake — shared types (single source of truth for admin + viewer)
// ---------------------------------------------------------------------------

export type ThemeId = 'aurora' | 'porcelain' | 'obsidian' | 'editorial' | 'evergreen'

export interface SenderStat {
  count: number
  percent: number
}

export interface DayCount {
  date: string // YYYY-MM-DD
  count: number
}

/** Auto-picked "nice message of the day" used to seed grid annotations. */
export interface DayMessage {
  date: string // YYYY-MM-DD
  sender: string // raw sender name from the export
  text: string // squashed, length-capped message body
}

export interface EmojiStat {
  emoji: string
  count: number
}

export interface WordStat {
  word: string
  count: number
}

/** Standout message proposed for the "Who said it?" quiz. */
export interface CandidateQuote {
  id: string
  text: string
  sender: string // raw sender name from the export
  date: string // ISO date
  monthLabel: string // e.g. "March"
  score?: number
}

// --------------------------- parser output ---------------------------------

export interface ParsedChatResult {
  totalMessages: number
  messagesBySender: Record<string, SenderStat>
  topSenders: string[]
  startedConversationsBySender: Record<string, number>
  longestStreakDays: number
  longestStreakStart: string | null
  longestStreakEnd: string | null
  busiestDay: DayCount | null
  topSpikeDays: DayCount[]
  dailyCounts: Record<string, number>
  hourlyCounts: number[]
  lateNightPercent: number
  medianReplyMinutesBySender: Record<string, number | null>
  mediaCount: number
  topEmojis: EmojiStat[]
  topWords: WordStat[]
  topLaughs: WordStat[]
  firstMessageDate: string | null
  firstMessageSnippet: string | null
  candidateQuotes: CandidateQuote[]
  detectedFormat: 'dmY' | 'mdY'
  dateRangeStart: string | null
  dateRangeEnd: string | null
  years: number[]
  /** One auto-selected highlight message per active day (see parser). */
  dayHighlights: DayMessage[]
}

// --------------------------- persisted payload ------------------------------

export interface PhotoAsset {
  url: string
  caption?: string
}

export interface SpikeAnnotation {
  date: string // YYYY-MM-DD
  title: string
  caption?: string
  photoUrl?: string
  /** true = auto-picked day highlight seeded by the parser (editable, removable) */
  auto?: boolean
  /** nickname attribution shown under an auto highlight ("— Free Bird") */
  by?: string
}

export interface QuizItem {
  id: string
  text: string
  sender: 'me' | 'friend'
  date?: string
  monthLabel?: string
  note?: string // reveal note shown after the friend guesses
}

export interface CardOverride {
  headline?: string
  sub?: string
  hidden?: boolean
}

export interface SongLink {
  title: string
  artist: string
  url: string
}

/** Sanitized stats mapped to the me/friend roles. This is what gets persisted. */
export interface WrappedStats {
  year: number | 'all'
  totalMessages: number
  /** days with at least one message in the chosen year (the "days we talked" card) */
  activeDays?: number
  meCount: number
  friendCount: number
  mePercent: number // share of the two-person total
  friendPercent: number
  meStarted: number
  friendStarted: number
  meReplyMinutes: number | null
  friendReplyMinutes: number | null
  longestStreakDays: number
  longestStreakStart: string | null
  longestStreakEnd: string | null
  busiestDay: string | null
  busiestDayCount: number
  topSpikeDays: DayCount[]
  dailyCounts: Record<string, number>
  hourlyCounts: number[]
  peakHour: number
  lateNightPercent: number
  mediaCount: number
  topEmojis: EmojiStat[]
  topWords: WordStat[]
  topLaughs: WordStat[]
  firstMessageDate: string | null
}

export interface WrappedPayload {
  version: 1
  generatedAt: string
  friendName: string
  meNickname: string
  friendNickname: string
  theme: ThemeId
  stats: WrappedStats | null
  cardOverrides: Record<string, CardOverride>
  annotations: SpikeAnnotation[]
  quiz: QuizItem[]
  photos: {
    hero?: PhotoAsset
    closing?: PhotoAsset
    /** the "you" polaroid on the keepsake card — uploaded by the owner */
    friend?: PhotoAsset
  }
  keepsakeEnabled: boolean
  letter: string
  song?: SongLink | null
}

export interface WrappedRecord {
  id: string
  slug: string
  friendName: string
  status: 'draft' | 'published'
  hasPasscode: boolean
  passcodeHash?: string | null
  payload: WrappedPayload
  createdAt: string
  updatedAt: string
}

export interface PublicMeta {
  exists: boolean
  requiresPasscode: boolean
  friendName: string
  theme: ThemeId
  heroTeaser: string
  heroPhoto?: string | null
}

export interface FriendReply {
  id: string
  wrappedId: string
  message: string
  createdAt: string
}

// --------------------------- usage analytics --------------------------------

/** One keepsake's row in the site-owner usage dashboard. */
export interface UsageRow {
  slug: string
  friendName: string
  ownerEmail: string | null
  status: 'draft' | 'published'
  unlocks: number
  replies: number
  createdAt: string | null
  lastOpenedAt: string | null
}

/** Aggregate site usage, returned by the owner-gated get_usage_stats RPC. */
export interface UsageStats {
  allowed: boolean
  owners: number
  wrappeds: number
  published: number
  unlocks: number
  replies: number
  unlocks7d: number
  rows: UsageRow[]
}
