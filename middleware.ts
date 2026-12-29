/**
 * Edge Middleware — absolute OpenGraph tags for shared wrapped links.
 *
 * WhatsApp (and most crawlers) only render og:image with an ABSOLUTE URL, and
 * the static build ships a relative one (`/og-image.png`). Instead of asking
 * the owner to hand-edit index.html after every deploy, this middleware serves
 * /w/:slug pages with the tags rewritten for the live origin — plus the
 * friend's name in the title when the wrapped resolves.
 *
 * Notes:
 *  - The fetch target is `/index.html`, which is NOT matched by this
 *    middleware, so the sub-request can never loop back into it.
 *  - Fully fail-open: any error returns the untouched static page.
 *  - Zero config: works on any deploy domain; optional title personalization
 *    reads the same VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY env vars the
 *    app build already uses.
 */

export const config = { matcher: '/w/:path*' }

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Friend name + published check via the public SECURITY DEFINER RPC. */
async function fetchFriendName(origin: string, slug: string): Promise<string | null> {
  const base = process.env.VITE_SUPABASE_URL
  const anon = process.env.VITE_SUPABASE_ANON_KEY
  if (!base || !anon) return null
  try {
    const res = await fetch(`${base}/rest/v1/rpc/get_wrapped_meta`, {
      method: 'POST',
      headers: {
        apikey: anon,
        Authorization: `Bearer ${anon}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_slug: slug.toLowerCase() }),
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return null
    const meta = (await res.json()) as { exists?: boolean; friend_name?: string; friendName?: string }
    if (meta?.exists !== true) return null
    const name = meta.friendName ?? meta.friend_name ?? ''
    return name.trim() ? escapeHtml(name.trim().split(/\s+/)[0]) : null
  } catch {
    return null
  }
}

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const slug = decodeURIComponent(url.pathname.replace(/^\/w\//, '').replace(/\/+$/, ''))

  // the static SPA shell — not matched by this middleware, so no loop
  let html = ''
  try {
    const pageRes = await fetch(new URL('/index.html', url.origin))
    html = await pageRes.text()
  } catch {
    return new Response('index.html unavailable', { status: 502 })
  }

  try {
    const origin = url.origin
    const imageUrl = `${origin}/og-image.png`

    // absolutize every og:image / twitter:image reference to the live origin
    html = html
      .replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${imageUrl}" />`)
      .replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${imageUrl}" />`)

    // canonical url + og:url for this wrapped
    const canonical = `${origin}/w/${encodeURIComponent(slug)}`
    if (/<meta property="og:url" content="[^"]*" \/>/.test(html)) {
      html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`)
    } else {
      html = html.replace('</title>', `</title>\n    <meta property="og:url" content="${canonical}" />`)
    }
    html = html.replace('</title>', `</title>\n    <link rel="canonical" href="${canonical}" />`)

    // personalized title: "A wrapped, for <friend>" (falls back to the static one)
    const friendName = await fetchFriendName(origin, slug)
    if (friendName) {
      const title = `A wrapped, for ${friendName}`
      html = html
        .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
        .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`)
        .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    }

    // the shell must always be revalidated so crawlers read fresh tags
    return new Response(html, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=0, must-revalidate',
      },
    })
  } catch {
    // fail-open: serve the untouched shell
    return new Response(html, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  }
}
