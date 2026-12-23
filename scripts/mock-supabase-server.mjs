// ---------------------------------------------------------------------------
// Mock Supabase — dev-only E2E harness.
// Mirrors the REAL wire format of supabase/schema.sql (snake_case keys!) so
// the friend journey (/w/:slug -> gate -> passcode -> payload) can be verified
// without a live project. NOT part of the app; never used in production.
//
//   node scripts/mock-supabase-server.mjs   (listens on :54321)
//
// Point the dev server at it:
//   .env.local ->  VITE_SUPABASE_URL=http://localhost:54321
//                  VITE_SUPABASE_ANON_KEY=test-anon-key
//
// Fixtures:
//   /w/maya-test  — published, passcode "spring2026", PORCELAIN (light theme)
//   /w/no-lock    — published, no passcode, AURORA
// ---------------------------------------------------------------------------
import http from 'node:http'

const PORT = 54321
const PASSCODE = 'spring2026'

// --- a small realistic payload ---------------------------------------------
function buildDailyCounts() {
  const counts = {}
  let seed = 42
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  for (const m of months) {
    const days = Math.min(28, 8 + Math.floor(rand() * 18))
    for (let d = 1; d <= days; d++) {
      counts[`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = 1 + Math.floor(rand() * 38)
    }
  }
  counts['2026-12-31'] = 24 // finale day
  return counts
}

function payloadFor(friendName, theme, heroUrl) {
  return {
    version: 1,
    generatedAt: '2026-12-20T10:00:00Z',
    friendName,
    meNickname: 'You',
    friendNickname: friendName.split(' ')[0],
    theme,
    stats: {
      year: 2026,
      totalMessages: 18426,
      meCount: 9210,
      friendCount: 9216,
      mePercent: 49.9,
      friendPercent: 50.1,
      meStarted: 152,
      friendStarted: 161,
      meReplyMinutes: 6,
      friendReplyMinutes: 11,
      longestStreakDays: 61,
      longestStreakStart: '2026-07-04',
      longestStreakEnd: '2026-09-02',
      busiestDay: '2026-09-14',
      busiestDayCount: 214,
      topSpikeDays: [{ date: '2026-09-14', count: 214 }],
      dailyCounts: buildDailyCounts(),
      hourlyCounts: [4, 2, 1, 0, 0, 3, 18, 42, 61, 55, 48, 52, 61, 58, 49, 44, 52, 66, 74, 88, 96, 71, 38, 12],
      peakHour: 20,
      lateNightPercent: 7,
      mediaCount: 412,
      topEmojis: [{ emoji: '😂', count: 3120 }, { emoji: '🔥', count: 1442 }, { emoji: '🥲', count: 812 }],
      topWords: [{ word: 'we', count: 214 }, { word: 'exactly', count: 120 }, { word: 'obviously', count: 98 }],
      topLaughs: [{ word: 'hahaha', count: 512 }],
      firstMessageDate: '2026-01-02',
    },
    cardOverrides: {},
    annotations: [
      { date: '2026-09-14', title: 'The 214-message day', caption: 'You know exactly what happened.' },
      // auto-picked day highlight, as seeded by the parser (quote rendering)
      { date: '2026-07-04', title: '', caption: 'we have officially crossed into the ridiculous zone and I could not be prouder', auto: true, by: 'Maya' },
    ],
    quiz: [
      { id: 'q1', text: 'I am merely comic relief in this friendship', sender: 'friend', date: '2026-03-02', monthLabel: 'March', note: 'A classic.' },
      { id: 'q2', text: 'good morning to the most chaotic person I know', sender: 'me', date: '2026-05-14', monthLabel: 'May', note: 'Every single day.' },
      { id: 'q3', text: 'why are we both awake right now', sender: 'friend', date: '2026-08-16', monthLabel: 'August', note: '3am energy.' },
    ],
    photos: { hero: { url: heroUrl, caption: 'the year, roughly' }, closing: { url: heroUrl } },
    keepsakeEnabled: true,
    letter:
      'Happy New Year.\n\nI downloaded our chat because I wanted to see what a year of us actually looks like.\n\nTurns out: 18,426 messages, 61 days in a row, and one 214-message Tuesday.\n\nSame energy next year — deal?',
    song: { title: 'Fairytale of New York', artist: 'The Pogues', url: 'spotify:track:0' },
  }
}

const HERO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#0b1020"/></linearGradient></defs><rect width="480" height="600" fill="url(#g)"/><circle cx="240" cy="260" r="110" fill="none" stroke="#f5f2ec" stroke-width="4" opacity="0.7"/><text x="240" y="276" font-family="monospace" font-size="40" fill="#f5f2ec" text-anchor="middle">2026</text></svg>`

const DB = {
  'maya-test': {
    friendName: 'Maya',
    theme: 'porcelain', // LIGHT theme — proves the background fix
    passcode: PASSCODE,
    payload: payloadFor('Maya', 'porcelain', `http://localhost:${PORT}/storage/v1/object/public/wrapped-photos/mock/hero.svg`),
  },
  'no-lock': {
    friendName: 'Sam',
    theme: 'aurora',
    passcode: null,
    payload: payloadFor('Sam', 'aurora', `http://localhost:${PORT}/storage/v1/object/public/wrapped-photos/mock/hero.svg`),
  },
}

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, apikey, apikey, Authorization, X-Client-Info, Prefer, Accept, content-profile, content-mode, x-supabase-api-version, schema' ,
  })
  res.end(JSON.stringify(body))
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, apikey, apikey, Authorization, X-Client-Info, Prefer, Accept, content-profile, content-mode, x-supabase-api-version, schema' ,
    })
    return res.end()
  }

  const url = new URL(req.url, `http://localhost:${PORT}`)

  // hero image (public storage)
  if (req.method === 'GET' && url.pathname.startsWith('/storage/v1/object/public/')) {
    res.writeHead(200, {
      'Content-Type': 'image/svg+xml',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    })
    return res.end(HERO_SVG)
  }

  // auth: always "no session" for this harness
  if (url.pathname.startsWith('/auth/v1/')) {
    return json(res, 200, {})
  }

  // RPCs — respond EXACTLY like the SQL functions (snake_case keys)
  if (req.method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')) {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {}
      const fn = url.pathname.split('/').pop()
      const rec = DB[(body.p_slug ?? '').toLowerCase()]

      if (fn === 'get_wrapped_meta') {
        if (!rec) return json(res, 200, { exists: false })
        return json(res, 200, {
          exists: true,
          requires_passcode: !!rec.passcode,
          friend_name: rec.friendName,
          theme: rec.theme,
          hero_teaser: 'Made from our year',
          hero_photo: rec.payload.photos.hero.url,
        })
      }

      if (fn === 'unlock_wrapped') {
        if (!rec) return json(res, 200, { exists: false })
        if (rec.passcode) {
          if (!body.p_passcode) return json(res, 200, { exists: true, requires_passcode: true, payload: null })
          if (body.p_passcode !== rec.passcode)
            return json(res, 200, { exists: true, requires_passcode: true, payload: null, wrong: true })
        }
        return json(res, 200, { exists: true, requires_passcode: !!rec.passcode, payload: rec.payload, wrapped_id: 'w-' + rec.friendName })
      }

      if (fn === 'submit_wrapped_reply') {
        return json(res, 200, { ok: !!(rec && body.p_message) })
      }

      if (fn === 'hash_passcode') {
        return json(res, 200, 'mock-bcrypt-hash')
      }

      return json(res, 404, { message: 'unknown rpc ' + fn })
    })
    return
  }

  // REST tables (owner list etc.) — empty for this harness
  if (url.pathname.startsWith('/rest/v1/')) {
    return json(res, 200, [])
  }

  json(res, 404, { message: 'not found' })
})

server.listen(PORT, () => console.log(`mock supabase on http://localhost:${PORT} — slugs: ${Object.keys(DB).join(', ')} (passcode "${PASSCODE}")`))
