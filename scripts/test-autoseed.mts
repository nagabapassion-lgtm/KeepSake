// restoreAutoHighlights: seeds auto day messages back onto a wrapped that lost them.
// Run: node scripts/test-autoseed.mts
import assert from 'node:assert/strict'
import { restoreAutoHighlights } from '../wrapped-vault/src/lib/autoSeed.ts'
import type { Repository } from '../wrapped-vault/src/lib/repository.ts'
import { createEmptyPayload } from '../wrapped-vault/src/lib/statsMap.ts'
import type { WrappedPayload } from '../wrapped-vault/src/types/wrapped.ts'

const CHAT = [
  '24/02/2026, 09:12 - Maya Okonkwo: good morning!! are you awake yet',
  '24/02/2026, 09:15 - Dee Smith: barely. what time did you sleep',
  '24/02/2026, 09:16 - Maya Okonkwo: three am. the playlist argument needed finishing',
  '24/02/2026, 09:18 - Dee Smith: okay that was worth it honestly 😂',
  '25/02/2026, 10:00 - Maya Okonkwo: I found the photos from the beach trip and I have not recovered',
  '25/02/2026, 10:02 - Dee Smith: send them all right now please',
  '25/02/2026, 10:05 - Maya Okonkwo: 47 photos incoming, prepare yourself for the crab incident 😂',
].join('\n')

const repo = { getChatSource: async () => CHAT } as unknown as Repository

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
const merged1 = await restoreAutoHighlights(repo, 'w1', payload)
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
const merged2 = await restoreAutoHighlights(repo, 'w1', withManual)
assert.ok(merged2)
assert.equal(merged2.length, 2, 'case 2: still two days')
const manual = merged2.find((a) => a.date === '2026-02-24')
assert.equal(manual?.caption, 'handwritten memory', 'case 2: manual annotation untouched')
assert.ok(!manual?.auto, 'case 2: manual not flagged auto')
assert.ok(merged2.find((a) => a.date === '2026-02-25')?.auto, 'case 2: empty day seeded')
console.log('case 2 PASS — manual annotations preserved, empty days seeded')

// --- case 3: nothing to do ----------------------------------------------------
const noSource = { getChatSource: async () => null } as unknown as Repository
assert.equal(await restoreAutoHighlights(noSource, 'w1', payload), null, 'case 3: no source -> null')
const noStats = { ...payload, stats: null }
assert.equal(await restoreAutoHighlights(repo, 'w1', noStats), null, 'case 3: no stats -> null')
console.log('case 3 PASS — graceful no-ops')

console.log('ALL AUTOSEED CHECKS PASSED')
