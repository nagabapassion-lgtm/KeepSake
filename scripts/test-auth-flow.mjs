// Studio auth harness: boots the mock Supabase (GoTrue emulation) and checks
// the sign-up / sign-in / session / refresh / logout wire contract that
// supabase-js relies on — the multi-user "add owners" path.
//
//   node scripts/test-auth-flow.mjs
//
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const PORT = 54329
const BASE = `http://localhost:${PORT}`
const MOCK_SERVER = fileURLToPath(new URL('./mock-supabase-server.mjs', import.meta.url))

const proc = spawn('node', [MOCK_SERVER], {
  env: { ...process.env, MOCK_PORT: String(PORT) },
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 600))

const checks = []
function check(name, ok) {
  checks.push([name, ok])
  console.log(ok ? 'PASS' : 'FAIL', '-', name)
}
async function hit(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', apikey: 'test-anon-key', ...opts.headers },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

try {
  // --- sign up: fresh user gets a full session -------------------------------
  const su = await hit('/auth/v1/signup', { body: { email: 'newowner@vault.test', password: 'supersecret1' } })
  check('signup returns 200', su.status === 200)
  check('signup returns access_token', typeof su.body?.access_token === 'string' && su.body.access_token.length > 0)
  check('signup returns refresh_token', typeof su.body?.refresh_token === 'string')
  check('signup user.email echoed', su.body?.user?.email === 'newowner@vault.test')
  check('signup user role authenticated', su.body?.user?.role === 'authenticated')

  // --- duplicate signup -------------------------------------------------------
  const dup = await hit('/auth/v1/signup', { body: { email: 'newowner@vault.test', password: 'supersecret1' } })
  check('duplicate signup -> 422', dup.status === 422)
  check('duplicate message', dup.body?.msg === 'User already registered')

  // --- confirmation-required signup (no session in response) ------------------
  const cf = await hit('/auth/v1/signup', { body: { email: 'needs+confirm@vault.test', password: 'supersecret1' } })
  check('confirm-mode signup -> 200 without session', cf.status === 200 && !cf.body?.access_token)
  check('confirm-mode still returns user', cf.body?.user?.email === 'needs+confirm@vault.test')

  // --- short password ---------------------------------------------------------
  const short = await hit('/auth/v1/signup', { body: { email: 'tiny@vault.test', password: 'abc' } })
  check('short password -> 400', short.status === 400)

  // --- password grant ----------------------------------------------------------
  const bad = await hit('/auth/v1/token?grant_type=password', { body: { email: 'newowner@vault.test', password: 'wrong' } })
  check('wrong password -> 400', bad.status === 400)
  check('wrong password message', bad.body?.msg === 'Invalid login credentials')

  const seeded = await hit('/auth/v1/token?grant_type=password', { body: { email: 'nagabapassion@gmail.com', password: 'spring2026' } })
  check('seeded site admin signs in', seeded.status === 200 && typeof seeded.body?.access_token === 'string')

  // --- usage dashboard gating (mirrors the site_admins seed in schema.sql) -----
  const denied = await hit('/rest/v1/rpc/get_usage_stats', {
    body: {},
    headers: { Authorization: `Bearer ${su.body.access_token}` }, // fresh signup = not a site admin
  })
  check('usage stats denied for a non-admin', denied.status === 200 && denied.body?.allowed === false)

  const adminStats = await hit('/rest/v1/rpc/get_usage_stats', {
    body: {},
    headers: { Authorization: `Bearer ${seeded.body.access_token}` },
  })
  check('usage stats allowed for the site admin', adminStats.status === 200 && adminStats.body?.allowed === true)

  // --- /auth/v1/user with the bearer token ------------------------------------
  const who = await hit('/auth/v1/user', { headers: { Authorization: `Bearer ${su.body.access_token}` } })
  check('user endpoint resolves token', who.status === 200 && who.body?.email === 'newowner@vault.test')

  const badWho = await hit('/auth/v1/user', { headers: { Authorization: 'Bearer not-a-token' } })
  check('bad token -> 401', badWho.status === 401)

  // --- refresh token grant ------------------------------------------------------
  const rf = await hit('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: su.body.refresh_token } })
  check('refresh grant returns a new session', rf.status === 200 && typeof rf.body?.access_token === 'string')
  check('refresh token is rotated', rf.body?.refresh_token !== su.body.refresh_token)

  // --- logout revokes the presented session -------------------------------------
  const lo = await hit('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${rf.body.access_token}` } })
  check('logout -> 204', lo.status === 204)
  const after = await hit('/auth/v1/user', { headers: { Authorization: `Bearer ${rf.body.access_token}` } })
  check('revoked token no longer resolves', after.status === 401)
} finally {
  proc.kill()
}

const failed = checks.filter(([, ok]) => !ok)
console.log(failed.length === 0 ? 'ALL AUTH-FLOW CHECKS PASSED' : `${failed.length} CHECKS FAILED`)
process.exit(failed.length === 0 ? 0 : 1)
