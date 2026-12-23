// Parser smoke tests — run with: npm run test:parser
import { parseWhatsAppChat, sanitizeRaw } from '../src/lib/chatParser.ts'

let failures = 0
function check(name: string, cond: boolean, detail?: unknown) {
  if (cond) console.log(`  PASS  ${name}`)
  else {
    failures++
    console.log(`  FAIL  ${name}`, detail ?? '')
  }
}

// --- 1. Android international (DD/MM/YYYY, 24h) --------------------------
const android = `12/05/2026, 21:34 - Maya: did you watch the episode yet
12/05/2026, 21:36 - Alex: not yet, was saving it for the weekend honestly
12/05/2026, 21:36 - Alex: but MAYBE I can be convinced to start tonight
12/05/2026, 21:37 - Maya: hahaha no pressure at all
13/05/2026, 22:19 - Maya: <Media omitted>
14/05/2026, 10:02 - Alex: good morning to the most chaotic person I know
14/05/2026, 10:05 - Maya: good morning to the most CHAOTIC person?? that is YOUR title
14/05/2026, 10:05 - Maya: I am merely comic relief in this friendship
14/05/2026, 10:06 - Alex: lmao ok
15/05/2026, 23:41 - Alex: I know it's late but the lab results came in and they're INSANE
16/05/2026, 00:12 - Maya: why are we both awake right now
16/05/2026, 00:12 - Maya: this is becoming a genuine problem for both of us`
{
  const r = parseWhatsAppChat(android, { year: 'all' })
  check('android: total = 12', r.totalMessages === 12, r.totalMessages)
  check('android: detectedFormat = dmY', r.detectedFormat === 'dmY')
  check('android: senders', r.topSenders.includes('Maya') && r.topSenders.includes('Alex'))
  check('android: mediaCount = 1', r.mediaCount === 1)
  check('android: streak days', r.longestStreakDays === 5, r.longestStreakDays)
  check('android: late-night counted', r.lateNightPercent > 0, r.lateNightPercent)
  check('android: laughs tracked', r.topLaughs.some((l) => ['haha', 'lmao', 'lol'].includes(l.word)))
  check('android: candidates exist', r.candidateQuotes.length >= 3, r.candidateQuotes.length)
  check('android: multi-line first message', r.firstMessageSnippet?.includes('did you watch the episode yet'))
}

// --- 2. Android US (MM/DD/YY, 12h with day > 12 ---------------------------
const androidUS = `5/14/26, 9:34 PM - Maya: check this out https://open.spotify.com
5/14/26, 9:41 PM - Alex: sending it right back, you will love this one`
{
  const r = parseWhatsAppChat(androidUS, { year: 'all' })
  check('androidUS: detectedFormat = mdY (day 14 in 2nd slot)', r.detectedFormat === 'mdY')
  check('androidUS: month = May', r.dailyCounts['2026-05-14'] === 2, Object.keys(r.dailyCounts))
  check('androidUS: URL quote excluded', !r.candidateQuotes.some((c) => c.text.includes('spotify')))
}

// --- 3. iOS bracket format with seconds + 12h ------------------------------
const ios = `[14/05/2026, 21:34:12] Maya: the reservation is at eight but knowing us we'll be there at nine
[14/05/2026, 21:35:03] Alex: nine is generous, remember the birthday dinner
[14/05/2026, 21:35:40] Maya: I refuse to acknowledge the birthday dinner incident
[14/05/2026, 21:36:00] Alex: image omitted`
{
  const r = parseWhatsAppChat(ios, { year: 'all' })
  check('ios: total = 4 (media counts as a message)', r.totalMessages === 4, r.totalMessages)
  check('ios: mediaCount = 1', r.mediaCount === 1)
  check('ios: seconds parsed', r.dateRangeStart === '2026-05-14' && r.dateRangeEnd === '2026-05-14')
  const hour = Object.entries(r.hourlyCounts).filter(([, c]) => c > 0).map(([h]) => Number(h))
  check('ios: hour = 21 (24h clock, no meridiem)', hour.every((h) => h === 21), hour)
}

// --- 4. iOS 12h US order + invisible marks --------------------------------
const iosUS = sanitizeRaw(
  '\u200e[5/14/26, 9:34\u202fPM] Maya: reminder that I owe you exactly one smoothie\n\u200f[5/14/26, 9:35 AM] Alex: we both know you will never pay that smoothie',
).replace(/9:35 AM/, '9:35\u202fAM')
{
  const r = parseWhatsAppChat(iosUS, { year: 'all' })
  check('iosUS: detectedFormat = mdY', r.detectedFormat === 'mdY')
  check('iosUS: narrow-nbsp handled', r.totalMessages === 2, r.totalMessages)
  const hours = r.hourlyCounts.map((c, h) => (c > 0 ? h : -1)).filter((h) => h >= 0)
  check('iosUS: PM -> 21, AM -> 9', hours.includes(21) && hours.includes(9), hours)
}

// --- 5. System notices filtered --------------------------------------------
const systemChat = `12/05/2026, 20:00 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
12/05/2026, 20:00 - Maya: hi!
13/05/2026, 08:00 - Maya changed their phone number to a new number
14/05/2026, 09:00 - You deleted this message.
14/05/2026, 09:30 - This message was deleted
15/05/2026, 10:00 - Maya: missed voice call
15/05/2026, 10:01 - Alex: hello??`
{
  const r = parseWhatsAppChat(systemChat, { year: 'all' })
  check('system: only 2 real messages survive', r.totalMessages === 2, r.totalMessages)
  check('system: no senders from notices', Object.keys(r.messagesBySender).length === 2)
}

// --- 6. Multi-line continuation -------------------------------------------
const multiline = `12/05/2026, 21:00 - Maya: planning the weekend:
saturday market
then the coast road
maybe the lighthouse
12/05/2026, 21:04 - Alex: bold of you to assume I will be awake before noon`
{
  const r = parseWhatsAppChat(multiline, { year: 'all' })
  check('multiline: message 1 has 3 continuation lines', r.totalMessages === 2 && r.firstMessageSnippet?.includes('lighthouse'), r.firstMessageSnippet)
  check('multiline: snippet collapsed to one line', !r.firstMessageSnippet?.includes('\n'))
}

// --- 7. Median reply logic + >24h exclusion rule -------------------------
const medianChat = [
  '01/01/2026, 18:00 - Maya: p1',
  '01/01/2026, 18:10 - Alex: r1',
  '02/01/2026, 19:00 - Maya: p2',
  '02/01/2026, 19:05 - Alex: r2',
  '03/01/2026, 20:00 - Maya: p3',
  '03/01/2026, 20:01 - Alex: r3',
].join('\n')
{
  const r = parseWhatsAppChat(medianChat, { year: 'all' })
  // Alex reply gaps: 10, 5, 1 -> median 5
  check('median: Alex = 5', r.medianReplyMinutesBySender['Alex'] === 5, r.medianReplyMinutesBySender)
  // Maya's replies are 25h+ later (gap > 24h rule) -> excluded
  check('median: Maya excluded (>24h rule)', r.medianReplyMinutesBySender['Maya'] === null, r.medianReplyMinutesBySender)
}

// --- 8. Year filter --------------------------------------------------------
const twoYears = `12/05/2025, 21:00 - Maya: old year
12/05/2026, 21:00 - Maya: current year`
{
  const r = parseWhatsAppChat(twoYears, { year: 2026 })
  check('year filter keeps 2026 only', r.totalMessages === 1 && r.years.length === 1)
  const all = parseWhatsAppChat(twoYears, { year: 'all' })
  check('all-time keeps both', all.totalMessages === 2 && all.years.length === 2)
}

// --- 9. Emoji counting ------------------------------------------------------
const emojiChat = `12/05/2026, 21:00 - Maya: this is fine 🔥🔥
12/05/2026, 21:01 - Alex: this is fine 🔥`
{
  const r = parseWhatsAppChat(emojiChat, { year: 'all' })
  check('emoji: 🔥 counted 3x', r.topEmojis[0]?.emoji === '🔥' && r.topEmojis[0]?.count === 3, r.topEmojis)
}

// --- 10. Top words exclude stopwords & laughter ---------------------------
{
  const r = parseWhatsAppChat(android, { year: 'all' })
  const words = r.topWords.map((w) => w.word)
  check('words: no stopwords', !words.some((w) => ['this', 'that', 'with', 'just', 'person', 'know', 'your', 'yet'].includes(w)), words)
  check('words: no laughter terms', !words.some((w) => ['haha', 'lmao', 'lol'].includes(w)), words)
}

// --- 11. Per-day auto highlight picks ---------------------------------------
const highlightChat = `12/05/2026, 21:00 - Maya: what time does the night market open this weekend
12/05/2026, 21:01 - Alex: seven but honestly by the time we get there it will be eight
12/05/2026, 21:02 - Maya: hahahaha ok ok
13/05/2026, 22:00 - Alex: omg ok ok ok
13/05/2026, 22:01 - Maya: what
13/05/2026, 22:02 - Maya: what what
14/05/2026, 09:00 - Maya: check this out https://example.com/very/long/link
14/05/2026, 09:01 - Alex: sending you the full itinerary for our trip tomorrow morning`
{
  const r = parseWhatsAppChat(highlightChat, { year: 'all' })
  const byDay = new Map(r.dayHighlights.map((h) => [h.date, h]))
  check('highlights: one per active day', r.dayHighlights.length === 3, r.dayHighlights.map((h) => h.date))
  check(
    'highlights: laughter-followed line wins the day',
    byDay.get('2026-05-12')?.text === 'seven but honestly by the time we get there it will be eight',
    byDay.get('2026-05-12'),
  )
  check(
    'highlights: shallow day falls back to its longest line',
    byDay.get('2026-05-13')?.text === 'omg ok ok ok',
    byDay.get('2026-05-13'),
  )
  check(
    'highlights: URL messages never win',
    byDay.get('2026-05-14')?.text === 'sending you the full itinerary for our trip tomorrow morning',
    byDay.get('2026-05-14'),
  )
  check('highlights: sender attributed', byDay.get('2026-05-12')?.sender === 'Alex' && byDay.get('2026-05-14')?.sender === 'Alex')
}

console.log(failures === 0 ? '\nAll parser tests passed.' : `\n${failures} test(s) FAILED.`)
process.exit(failures === 0 ? 0 : 1)
