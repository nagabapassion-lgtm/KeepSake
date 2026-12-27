// ---------------------------------------------------------------------------
// Mock Supabase — dev-only E2E harness.
// Mirrors the REAL wire format of supabase/schema.sql (snake_case keys!) so
// the friend journey (/w/:slug -> gate -> passcode -> payload) AND the studio
// auth journey (sign up / sign in / session) can be verified without a live
// project. NOT part of the app; never used in production.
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
//   studio auth   — sign up ANY new email (password 6+); an email containing
//                   "+confirm" signs up WITHOUT a session to exercise the
//                   "check your inbox" flow; seeded sign-in (the SITE ADMIN,
//                   mirrors the site_admins seed in supabase/schema.sql):
//                   nagabapassion@gmail.com / spring2026
// ---------------------------------------------------------------------------
import http from 'node:http'
import { randomUUID } from 'node:crypto'
const PORT = Number(process.env.MOCK_PORT) || 54321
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
  const counts = buildDailyCounts()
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
      activeDays: Object.keys(counts).length,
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
      dailyCounts: counts,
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

// usage events, as appended by the real unlock/reply RPCs (slug only)
const usageEvents = []
// wrappeds rows saved through the studio (REST upsert emulation)
const wrappedRows = new Map()
function logUsage(kind, slug) {
  usageEvents.push({ kind, slug, at: new Date().toISOString() })
}
// pre-seeded history so the usage dashboard has something to show
;[0, 1, 2, 3, 4, 5, 6].forEach((d) => logUsage('unlock', 'maya-test'))
;[0, 1, 2].forEach(() => logUsage('reply', 'maya-test'))
;[0, 1].forEach(() => logUsage('unlock', 'no-lock'))
// backdate them so "last opened" and the 7-day window look real
const cutoff = Date.now() - 6 * 86400000
usageEvents.forEach((e, i) => {
  e.at = new Date(cutoff + (i * 86400000) / 2).toISOString()
})

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  // everything supabase-js actually sends: auth (apikey/Authorization),
  // postgrest (Accept, accept-profile, content-profile, Prefer, x-retry-count),
  // storage + realtime leftovers — reject nothing or the studio breaks
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, apikey, Authorization, X-Client-Info, Prefer, accept-profile, content-profile, content-mode, x-supabase-api-version, schema, x-retry-count',
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...CORS })
  res.end(JSON.stringify(body))
}

// --- studio auth harness (in-memory GoTrue emulation) ------------------------
// Sign up any new email; sign in with the seeded SITE ADMIN:
// nagabapassion@gmail.com / spring2026. Mirrors supabase/schema.sql, where
// get_usage_stats() is gated on the site_admins seed (nagabapassion@gmail.com).
const users = new Map() // email -> { id, email, password }
const accessTokens = new Map() // access_token -> email
const refreshTokens = new Map() // refresh_token -> email
const SITE_ADMINS = new Set(['nagabapassion@gmail.com'])

// seeded owner (= the site admin) so the studio door works out of the box
users.set('nagabapassion@gmail.com', { id: randomUUID(), email: 'nagabapassion@gmail.com', password: 'spring2026' })

function userObject(user) {
  const provider = user.provider ?? 'email'
  return {
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: new Date().toISOString(),
    phone: '',
    confirmed_at: new Date().toISOString(),
    last_sign_in_at: new Date().toISOString(),
    app_metadata: { provider, providers: [provider] },
    user_metadata: { full_name: user.email.split('@')[0] },
    identities: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function sessionFor(user) {
  const access = 'mock-access-' + randomUUID()
  const refresh = 'mock-refresh-' + randomUUID()
  accessTokens.set(access, user.email)
  refreshTokens.set(refresh, user.email)
  return {
    access_token: access,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: refresh,
    user: userObject(user),
  }
}
const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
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

  // auth: in-memory GoTrue emulation (multi-user harness)
  if (url.pathname.startsWith('/auth/v1/')) {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {}
      const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')

      // POST /auth/v1/signup — create a user. Emails containing "+confirm"
      // return WITHOUT a session (email-confirmation mode); everything else
      // signs straight in.
      if (req.method === 'POST' && url.pathname === '/auth/v1/signup') {
        const email = String(body.email ?? '').trim().toLowerCase()
        const password = String(body.password ?? '')
        if (!email || password.length < 6) {
          return json(res, 400, { msg: 'Signup requires an email and a 6+ character password' })
        }
        if (users.has(email)) return json(res, 422, { msg: 'User already registered' })
        const user = { id: randomUUID(), email, password }
        users.set(email, user)
        if (email.includes('+confirm')) return json(res, 200, { user: userObject(user) })
        return json(res, 200, sessionFor(user))
      }

      // POST /auth/v1/token?grant_type=password | refresh_token
      if (req.method === 'POST' && url.pathname === '/auth/v1/token') {
        const grant = url.searchParams.get('grant_type')
        if (grant === 'password') {
          const email = String(body.email ?? '').trim().toLowerCase()
          const user = users.get(email)
          if (!user || user.password !== body.password) {
            return json(res, 400, { msg: 'Invalid login credentials' })
          }
          return json(res, 200, sessionFor(user))
        }
        if (grant === 'refresh_token') {
          const email = refreshTokens.get(String(body.refresh_token ?? ''))
          if (!email) return json(res, 400, { msg: 'Invalid Refresh Token' })
          return json(res, 200, sessionFor(users.get(email)))
        }
        return json(res, 400, { msg: 'unsupported grant_type' })
      }

      // GET /auth/v1/authorize — the OAuth door. Emulates Google/Apple's
      // account chooser: a tiny provider-styled page asking for the email to
      // continue with. Stand-in for a real provider consent screen.
      if (req.method === 'GET' && url.pathname === '/auth/v1/authorize') {
        const provider = url.searchParams.get('provider') ?? ''
        const redirectTo = url.searchParams.get('redirect_to') ?? 'http://localhost:3000/admin'
        if (provider !== 'google' && provider !== 'apple') {
          return json(res, 400, { msg: 'Unsupported provider' })
        }
        const brand =
          provider === 'google'
            ? { name: 'Google', accent: '#1a73e8', bg: '#ffffff', fg: '#3c4043', border: '#dadce0' }
            : { name: 'Apple', accent: '#000000', bg: '#000000', fg: '#f5f5f7', border: '#000000' }
        const apple = provider === 'apple'
        const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Sign in with ${brand.name}</title>
<style>
 body{margin:0;font-family:arial,helvetica,sans-serif;background:#f8f9fa;display:flex;min-height:100vh;align-items:center;justify-content:center}
 .card{width:340px;background:${brand.bg};border:${apple ? 'none' : '1px solid ' + brand.border};border-radius:16px;padding:32px;text-align:center;box-shadow:0 4px 18px rgba(0,0,0,${apple ? '0.25' : '0.08'})}
 h1{font-size:20px;margin:0 0 6px;color:${apple ? brand.fg : '#202124'}}
 p{font-size:13px;color:${apple ? '#a1a1a6' : '#5f6368'};margin:0 0 18px}
 form{display:block}
 input{width:100%;box-sizing:border-box;height:44px;border-radius:8px;border:1px solid ${brand.border};padding:0 12px;font-size:15px;margin-bottom:14px;background:#fff;color:#000;text-align:center}
 button{width:100%;height:44px;border:none;border-radius:8px;background:${apple ? '#333' : brand.accent};color:#fff;font-size:15px;font-weight:600;cursor:pointer}
 .tip{margin-top:14px;font-size:11px;color:${apple ? '#a1a1a6' : '#5f6368'}}
</style></head><body>
<div class="card">
 <h1>${apple ? 'Use your Apple&nbsp;ID to sign in' : 'Sign in with Google'}</h1>
 <p>to continue to KeepSake</p>
 <form action="${`http://localhost:${PORT}/auth/v1/authorize/continue`}" method="get">
  <input name="email" type="email" placeholder="Your ${brand.name} email" required>
  <input type="hidden" name="provider" value="${provider}">
  <input type="hidden" name="redirect_to" value="${redirectTo.replace(/"/g, '&quot;')}">
  <button type="submit">Continue</button>
 </form>
 <p class="tip">Mock provider — any email signs in.</p>
</div>
</body></html>`
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end(html)
      }

      // GET /auth/v1/authorize/continue — provider answered: find-or-create
      // the user, mint the session, and bounce back to the app with implicit-
      // grant hash tokens (what supabase-js's detectSessionInUrl picks up).
      if (req.method === 'GET' && url.pathname === '/auth/v1/authorize/continue') {
        const provider = url.searchParams.get('provider') ?? ''
        const redirectTo = url.searchParams.get('redirect_to') ?? 'http://localhost:3000/admin'
        const email = (url.searchParams.get('email') ?? '').trim().toLowerCase()
        if ((provider !== 'google' && provider !== 'apple') || !email.includes('@')) {
          return json(res, 400, { msg: 'Provider consent needs a provider and an email' })
        }
        let user = users.get(email)
        if (!user) {
          user = { id: randomUUID(), email, password: null, provider } // OAuth accounts: no password
        } else {
          user = { ...user, provider } // first OAuth login links onto the email account
        }
        users.set(email, user)
        const session = sessionFor(user)
        const target =
          `${redirectTo}${redirectTo.includes('#') ? '&' : '#'}access_token=${session.access_token}` +
          `&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer`
        res.writeHead(302, { Location: target, 'Cache-Control': 'no-store' })
        return res.end()
      }

      // GET /auth/v1/user — resolve the bearer token
      if (req.method === 'GET' && url.pathname === '/auth/v1/user') {
        const email = accessTokens.get(bearer)
        if (!email) return json(res, 401, { msg: 'invalid claim: missing sub claim' })
        return json(res, 200, userObject(users.get(email)))
      }

      // POST /auth/v1/logout — revoke the presented token
      if (req.method === 'POST' && url.pathname === '/auth/v1/logout') {
        const email = accessTokens.get(bearer)
        if (email) {
          accessTokens.delete(bearer)
          for (const [token, owner] of refreshTokens) if (owner === email) refreshTokens.delete(token)
        }
        res.writeHead(204, CORS)
        return res.end()
      }

      return json(res, 404, { msg: 'not found' })
    })
    return
  }

  // RPCs — respond EXACTLY like the SQL functions (snake_case keys)
  if (req.method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')) {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {}
      const fn = url.pathname.split('/').pop()
      const rec = DB[(body.p_slug ?? '').toLowerCase()]
      // caller identity — the stand-in for auth.jwt() ->> 'email' in the real RPCs
      const callerEmail = accessTokens.get((req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')) ?? null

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
        logUsage('unlock', (body.p_slug ?? '').toLowerCase())
        return json(res, 200, { exists: true, requires_passcode: !!rec.passcode, payload: rec.payload, wrapped_id: 'w-' + rec.friendName })
      }

      if (fn === 'submit_wrapped_reply') {
        const ok = !!(rec && body.p_message)
        if (ok) logUsage('reply', (body.p_slug ?? '').toLowerCase())
        return json(res, 200, { ok })
      }

      if (fn === 'get_usage_stats') {
        // gated on site_admins, exactly like get_usage_stats() in schema.sql:
        // only the seeded site admin gets the aggregate, everyone else
        // (other owners included) sees the "only for the site owner" note.
        if (!callerEmail || !SITE_ADMINS.has(callerEmail.toLowerCase())) {
          return json(res, 200, { allowed: false })
        }
        const slugOf = (e) => e.slug
        const unlocks = usageEvents.filter((e) => e.kind === 'unlock')
        const replies = usageEvents.filter((e) => e.kind === 'reply')
        const week = unlocks.filter((e) => Date.now() - new Date(e.at).getTime() < 7 * 86400000)
        const rows = Object.entries(DB).map(([slug, r]) => ({
          slug,
          friend_name: r.friendName,
          owner_email: 'nagabapassion@gmail.com',
          status: 'published',
          unlocks: unlocks.filter((e) => slugOf(e) === slug).length,
          replies: replies.filter((e) => slugOf(e) === slug).length,
          created_at: '2026-12-01T10:00:00Z',
          last_opened: [...unlocks].reverse().find((e) => slugOf(e) === slug)?.at ?? null,
        }))
        // a second owner's draft — the dashboard is site-wide
        rows.push({
          slug: 'quiet-one',
          friend_name: 'Jo',
          owner_email: 'jo@vault.test',
          status: 'draft',
          unlocks: 0,
          replies: 0,
          created_at: '2026-12-10T10:00:00Z',
          last_opened: null,
        })
        return json(res, 200, {
          allowed: true,
          owners: 2,
          wrappeds: rows.length,
          published: rows.filter((r) => r.status === 'published').length,
          unlocks: unlocks.length,
          replies: replies.length,
          unlocks_7d: week.length,
          rows,
        })
      }

      if (fn === 'hash_passcode') {
        return json(res, 200, 'mock-bcrypt-hash')
      }

      return json(res, 404, { message: 'unknown rpc ' + fn })
    })
    return
  }

  // REST tables — wrappeds are stored in memory (owner-scoped by the bearer
  // token, mirroring RLS) so the full studio save → dashboard → edit loop
  // can be E2E-tested against the harness
  if (url.pathname.startsWith('/rest/v1/')) {
    const bearer = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')
    const email = accessTokens.get(bearer)
    const user = email ? users.get(email) : null
    const table = url.pathname.replace('/rest/v1/', '').split('?')[0]

    // POST — upsert (wrappeds insert/update from the studio's save)
    if (req.method === 'POST') {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        if (table !== 'wrappeds' || !user) return json(res, 200, [])
        const body = raw ? JSON.parse(raw) : {}
        const rows = Array.isArray(body) ? body : [body]
        for (const r of rows) {
          wrappedRows.set(r.id ?? randomUUID(), {
            owner_id: user.id,
            owner_email: user.email,
            ...r,
            created_at: r.created_at ?? new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
        }
        return json(res, 201, [])
      })
      return
    }

    // GET — owner-scoped list (simple RLS emulation)
    if (req.method === 'GET') {
      if (table === 'wrappeds' && user) {
        const list = [...wrappedRows.values()].filter((r) => r.owner_id === user.id)
        list.sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
        return json(res, 200, list)
      }
      return json(res, 200, [])
    }

    // DELETE — remove a wrapped
    if (req.method === 'DELETE') {
      if (table === 'wrappeds') {
        const id = url.searchParams.get('id')
        if (id) wrappedRows.delete(id.replace(/[^0-9a-f-]/gi, ''))
      }
      return json(res, 204, {})
    }

    return json(res, 200, [])
  }

  json(res, 404, { message: 'not found' })
})

server.listen(PORT, () => console.log(`mock supabase on http://localhost:${PORT} — slugs: ${Object.keys(DB).join(', ')} (passcode "${PASSCODE}") — studio: nagabapassion@gmail.com / spring2026 (site admin)`))
