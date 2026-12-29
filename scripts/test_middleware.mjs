// Middleware verification: load the REAL middleware.ts (Node 24 type stripping),
// stub global fetch to serve dist/index.html, and check the injected output.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = join(fileURLToPath(import.meta.url), '..')
const root = join(__dirname, '..')

const html = readFileSync(join(root, 'dist/index.html'), 'utf8')

// stub fetch: serve the static shell for /index.html, fail otherwise
globalThis.fetch = async (input) => {
  const u = input instanceof URL ? input.href : typeof input === 'string' ? input : input.url
  if (new URL(u).pathname === '/index.html') return new Response(html, { headers: { 'content-type': 'text/html' } })
  throw new Error('network unreachable')
}

const mw = await import(pathToFileURL(join(root, 'middleware.ts')).href)

// --- case 1: no supabase env (generic title, absolute image) ---------------
const req = new Request('https://my-app.vercel.app/w/maya-9x2k?utm=x')
const res = await mw.default(req)
const out = await res.text()
console.log('status:', res.status, '| ct:', res.headers.get('content-type'))

const checks = []
function check(name, ok) { checks.push([name, ok]); console.log(ok ? 'PASS' : 'FAIL', '-', name) }

check('og:image absolute', out.includes('content="https://my-app.vercel.app/og-image.png"'))
check('twitter:image absolute', out.includes(`<meta name="twitter:image" content="https://my-app.vercel.app/og-image.png" />`))
check('og:url injected', out.includes('content="https://my-app.vercel.app/w/maya-9x2k"'))
check('canonical injected', out.includes('rel="canonical"'))
check('title stays generic (no env)', out.includes('<meta property="og:title" content="A wrapped, for you" />'))
check('shell intact (root div)', out.includes('<div id="root">'))
check('shell intact (bundled assets)', /<script[^>]+src="\/assets\//.test(out))
check('no relative og left', !out.includes('content="/og-image.png"'))

// --- case 2: supabase env present -> personalized title ---------------------
globalThis.fetch = async (input) => {
  const u = input instanceof URL ? input.href : typeof input === 'string' ? input : input.url
  if (new URL(u).pathname === '/index.html') return new Response(html, { headers: { 'content-type': 'text/html' } })
  if (u.includes('/rpc/get_wrapped_meta'))
    return new Response(JSON.stringify({ exists: true, requires_passcode: true, friend_name: 'Maya Okonkwo' }))
  throw new Error('network unreachable')
}
process.env.VITE_SUPABASE_URL = 'https://sb.example.co'
process.env.VITE_SUPABASE_ANON_KEY = 'anon-key'
const res2 = await mw.default(new Request('https://my-app.vercel.app/w/maya-9x2k'))
const out2 = await res2.text()
check('personalized og:title', out2.includes('<meta property="og:title" content="A wrapped, for Maya" />'))
check('personalized <title>', out2.includes('<title>A wrapped, for Maya</title>'))
check('name html-escaped/first-word only', !out2.includes('Okonkwo'))

// --- case 3: RPC failure -> fail open to generic ----------------------------
globalThis.fetch = async (input) => {
  const u = input instanceof URL ? input.href : typeof input === 'string' ? input : input.url
  if (new URL(u).pathname === '/index.html') return new Response(html)
  throw new Error('rpc down')
}
const res3 = await mw.default(new Request('https://my-app.vercel.app/w/other-slug'))
const out3 = await res3.text()
check('rpc down -> still absolute image', out3.includes('content="https://my-app.vercel.app/og-image.png"'))
check('rpc down -> generic title', out3.includes('<meta property="og:title" content="A wrapped, for you" />'))

const failed = checks.filter(([, ok]) => !ok)
console.log(failed.length === 0 ? 'ALL MIDDLEWARE CHECKS PASSED' : `${failed.length} CHECKS FAILED`)
process.exit(failed.length === 0 ? 0 : 1)
