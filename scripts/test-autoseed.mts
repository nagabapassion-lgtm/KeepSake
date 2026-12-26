// restoreAutoHighlights: seeds auto day messages back onto a wrapped that lost them.
// Run: npm run test:autoseed  (the ts-resolve register hook resolves the extensionless src imports)
import assert from 'node:assert/strict'
import { restoreAutoHighlights } from '../src/lib/autoSeed.ts'
import { createEmptyPayload } from '../src/lib/statsMap.ts'
import type { WrappedPayload } from '../src/types/wrapped.ts'

const CHAT = [
  '24/02/2026, 09:12 - Maya Okonkwo: good morning!! are you awake yet',
  '24/02/2026, 09:15 - Dee Smith: barely. what time did you sleep',
  '24/02/2026, 09:16 - Maya Okonkwo: three am. the playlist argument needed finishing',
  '24/02/2026, 09:18 - Dee Smith: okay that was worth it honestly 😂',
  '25/02/2026, 10:00 - Maya Okonkwo: I found the photos from the beach trip and I have not recovered',
  '25/02/2026, 10:02 - Dee Smith: send them all right now please',
  '25/02/2026, 10:05 - Maya Okonkwo: 47 photos incoming, prepare yourself for the crab incident 😂',
].join('\n')

const payload: WrappedPayload = {
  ...createEmptyPayload(),
  meNickname: 'Dee',
  friendNickname: 'Maya',
  stats: {
    ...createEmptyPayload().stats!,
    year: 2026,
    totalMessages: 7,
    meCount: 3, // Dee Smith
    friendCount: 4, // Maya Okonkwo
    dailyCounts: { '2026-02-24': 4, '2026-02-25': 3 },
  },
}

// --- case 1: no annotations -> both days get an auto highlight ---------------
const merged1 = restoreAutoHighlights(CHAT, payload)
assert.ok(merged1, 'case 1: merged list returned')
assert.equal(merged1.length, 2, 'case 1: one highlight per active day')
assert.ok(merged1.every((a) => a.auto && a.caption.length > 0), 'case 1: all auto with captions')
const mayaDay = merged1.find((a) => a.date === '2026-02-24')
assert.equal(mayaDay?.by, 'Maya', 'case 1: friend count match -> friend nickname attribution')
const deeDay = merged1.find((a) => a.date === '2026-02-25')
assert.ok(['Maya', 'Dee'].includes(deeDay?.by ?? ''), 'case 1: attribution uses a stored nickname')
console.log('case 1 PASS — seeded both days with attribution')

// --- case 2: manual annotation wins, auto fills the empty day ----------------
const withManual: WrappedPayload = {
  ...payload,
  annotations: [{ date: '2026-02-24', title: 'playlist war', caption: 'handwritten memory' }],
}
const merged2 = restoreAutoHighlights(CHAT, withManual)
assert.ok(merged2)
assert.equal(merged2.length, 2, 'case 2: still two days')
const manual = merged2.find((a) => a.date === '2026-02-24')
assert.equal(manual?.caption, 'handwritten memory', 'case 2: manual annotation untouched')
assert.ok(!manual?.auto, 'case 2: manual not flagged auto')
assert.ok(merged2.find((a) => a.date === '2026-02-25')?.auto, 'case 2: empty day seeded')
console.log('case 2 PASS — manual annotations preserved, empty days seeded')

// --- case 3: nothing to do ----------------------------------------------------
assert.equal(restoreAutoHighlights('', payload), null, 'case 3: no source -> null')
const noStats = { ...payload, stats: null }
assert.equal(restoreAutoHighlights(CHAT, noStats), null, 'case 3: no stats -> null')
console.log('case 3 PASS — graceful no-ops')

console.log('ALL AUTOSEED CHECKS PASSED')

