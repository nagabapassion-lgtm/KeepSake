# AGENTS.md — change log & working rules

Every agent (human or AI) that changes this project **must append an entry below**
before finishing its turn. Keep entries short, factual, and newest-first.

**Entry format:**

```
## YYYY-MM-DD · <agent name> · <one-line summary>
- change 1 (file paths)
- change 2
- follow-ups / known gaps, if any
```

**House rules (apply to every agent):**

1. Never commit `.env.local`, `node_modules/`, `dist/`, or raw chat exports.
2. Raw chat text may be stored in `chat_uploads` (owner-only, RLS-enforced) — never
   in the public `wrappeds.payload`, never in a public RPC response.
3. `wrappeds.payload` is what a friend's browser receives: keep it free of raw
   messages, phone numbers, or anything the owner did not curate.
4. After changes: `npx tsc -b` must pass, `npm run build` must pass,
   `npm run test:parser` must pass.
5. Supabase schema changes go in `supabase/schema.sql` (idempotent — safe to re-run)
   and need a note in the entry telling owners to re-run it.
6. Supabase env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are REQUIRED —
   without them the app shows a setup screen. There is no demo/localStorage mode.
7. The public RPCs return **snake_case** keys (`requires_passcode`, `friend_name`…).
   `repository.tsx` normalizes them to the camelCase app types — keep that mapping in
   sync if you touch `supabase/schema.sql` RPC output shapes.
8. To E2E-test the friend journey without a live project:
   `node scripts/mock-supabase-server.mjs` + `.env.local` pointing at
   `http://localhost:54321` (slugs: `maya-test` passcode `spring2026`, `no-lock`).
9. Append your entry to this file. Do not rewrite or reorder previous entries.

---

## 2026-12-23 · session-agent (Z.ai) · brand favicon + OG share card, auto day-highlight messages, sans-first typography, centered floating deck
- **Favicon + share metadata** (`index.html`, `public/`): the uploaded keepsake SVG is now the real favicon — shipped as `favicon.svg` + `favicon-16/32.png` + `favicon.ico` (16/32/48) + `apple-touch-icon.png` (180) + `icon-192/512.png` + `site.webmanifest` (theme #2563eb, app names). Full WhatsApp/OpenGraph/Twitter card wired (og:title/description/image 1200×630 with dimensions+alt) — `og-image.png` is a generated share card (logo, wordmark, tagline, faint commit-grid motif). **After deploy make og:image absolute — see the new step 3.1b in GO-LIVE-CHECKLIST.md** (WhatsApp only reliably renders absolute URLs).
- **Commit grid auto-messages** (parser → studio → viewer): `parseWhatsAppChat` now returns `dayHighlights` — one auto-picked "nice message of the day" per active day. Criteria (documented in `chatParser.ts`): eligible = 20–200 chars, ≥3 words, letters, no links, no media, not a bare laugh; scored by laughter/emoji reply landing within 2 min (+2), reply bursts (+1.2), questions (+1), capped exclamations, 60–140-char readability sweet-spot; shallow days fall back to their longest 2-word line. Applying an import in the studio now seeds one annotation per day (`seedDayAnnotations` in `statsMap.ts` — existing manual annotations always win) with `auto: true` + the sender's nickname; the grid tab shows the count + "clear auto picks", and the friend's DaySheet renders them as an accent-bordered quote with "— <nickname>, that day". Parser tests extended 29→34.
- **Typography — sans first**: Inter everywhere human-readable (eyebrows, labels, hints, notes, buttons in viewer + admin); JetBrains Mono now reserved for machine data only (heatmap grid internals, counts/dates/slug/URL/passcode fields, the keepsake receipt, the studio's computed snapshot). Files touched: every viewer component + admin tabs/layouts + pages.
- **Viewer deck rework** (`WrappedDeck.tsx`, `WrappedExperience.tsx`, `index.css`): fixed the real centering bug — the stage wrapper was `min-h-full`, so the deck's `h-full` chain collapsed and cards + arrows sat pinned to the top (exactly the user's screenshot). The experience shell is now a flex column (`flex h-full flex-col`, scroll area `flex-1 min-h-0`), so act 1 truly centers. Cards are floating (`.wv-float-card` layered elevation + accent halo) and swiping lands a small transition (360 ms strip slide + per-card scale 0.93→1 / fade 0.4→1). Act header is centered and pushed down (`pt-[calc(env(safe-area-inset-top,0px)+14px)]`). Verified E2E on the mock (card centerY 411/viewport 844, arrows fully visible) + VLM visual pass on both light/dark themes.
- Mock harness: `mock-supabase-server.mjs` payload now carries an `auto: true` day highlight so the quote rendering is E2E-testable.
- Verified: `tsc -b` clean, `npm run build` green, `npm run test:parser` 34/34, favicon/og/manifest served 200 by the dev server. **No schema changes — nothing to re-run.**
- Known follow-ups (not built): QR share code, per-wrapped OG images, brute-force throttle on the passcode RPC, "opened" analytics.

## 2026-12-23 · session-agent (Z.ai) · passcode-gate fix, theme painting fix, card deck redesign, demo mode removed
- **Fixed the "link isn't available" passcode bug** (root cause, `repository.tsx`): the SQL RPCs return snake_case keys (`requires_passcode`, `friend_name`, `hero_teaser`, `hero_photo`) but the client read camelCase — so `requiresPasscode` was always `undefined`, the passcode gate NEVER rendered, and the viewer fell straight into the "not available" screen. `getMeta`/`unlock` now normalize both spellings (+ theme-id guard against unknown ids). **No schema re-run needed — this works against the database you already have.** The gate now says "enter the passcode they shared with you" and hardens the input (no autocapitalize/spellcheck).
- **Fixed "the theme doesn't come out the way it is being previewed / some themes are invisible"** (`ThemeScope.tsx`): act content never painted the theme background, so light themes (Porcelain, Editorial) rendered dark ink on the phone shell's black — invisible. ThemeScope now always paints `bg-[var(--wv-bg)]` + `text-[var(--wv-fg)]` itself, so every theme looks identical on the admin preview and on the friend's phone.
- **Act 1 redesigned as centered swipeable cards** (`WrappedDeck.tsx`): the "first words" are centered inside a real card (rounded, bordered, shadowed), one card at a time, swipe or keyboard arrows as before — plus always-visible arrow buttons (‹ ›) and dots at the bottom; the last card's arrow becomes the accent "continue" button into Act 2.
- **Demo mode removed entirely** (user is live on Supabase): deleted `LocalRepository`/localStorage fallback, `sampleData.ts`, `/w/demo`, "Enter demo admin", "Load sample chat", demo banners/links in `AdminLayout`/`DashboardList`/`HomePage`/`LoginGate`/`ChatImportTab`; `main.tsx` gates the app behind `RequireSupabase` — missing env vars now show a setup screen instead of a demo.
- New dev-only harness `scripts/mock-supabase-server.mjs` (mirrors the real RPC wire format incl. snake_case + CORS for supabase-js `content-profile` header) — used to E2E-verify the whole friend journey: gate renders → wrong passcode rejected → correct unlocks → centered cards + arrows → heatmap + day sheets + finale tile → quiz 3/3 → letter + theme switcher (real backgrounds) → reply "Sent".
- Verified: `tsc -b` clean, `npm run build` green, `npm run test:parser` 29/29, viewer + admin browser pass. **No schema changes — nothing to re-run.**
- Known follow-ups (not built): QR share code, per-wrapped OG images, brute-force throttle on the passcode RPC, "opened" analytics.

## 2026-12-23 · session-agent (Z.ai) · New Year rebrand, blue/clay/glass UI, 5 themes, chat vault, preview fixes
- Adopted the GitHub repo state first (password recovery, session handling, error states, lucide-react pin 1.94.0) — no work was lost.
- Rebranded the occasion from Christmas to Happy New Year: finale tile pinned to Dec 31 (`CommitHeatmap.tsx` — no Christmas lock anymore), letter/keepsake/reply copy, sample data dates and messages, OG tags in `index.html`.
- New theme system (`src/lib/themes.ts`, `src/types/wrapped.ts`): five high-contrast themes — **Aurora** (deep indigo + ice blue, default), **Porcelain** (clay white + cobalt), Obsidian, Editorial, Evergreen. Old saved ids still resolve. Every pair verified against WCAG: fg/bg 13.4–17.2:1 (AAA), buttons 4.6–10.6:1 (AA), muted labels ≥ 5:1. Letter act theme switcher now offers all five.
- App chrome rebranded to blue + clay white + glassmorphism: `src/index.css` (`.wv-glass`, `.wv-btn-primary`, `.wv-input`), `AdminLayout`, `LoginGate`, `PasswordRecovery`, `HomePage`, `PhoneShell`, dashboard, studio, all tabs.
- Admin mobile fixes: dashboard table → stacked glass cards under md; studio phone preview now ALWAYS visible (stacked below the editor on small screens, scaled to fit); sticky glass admin header; killed a horizontal overflow bug (CSS grid items needed `min-w-0` so the tab row no longer stretches the page).
- "Open preview" bug fixed: `/w/:slug` now falls back to an owner preview for drafts (`ViewerPage.tsx`) — the link always works for the signed-in owner, friends only after publish. Passcode note added to the publish tab (save before testing the gate).
- Chat uploads are now stored in the database: new `chat_uploads` table (owner-only RLS, one row per wrapped) in `supabase/schema.sql`; repository methods + vault status UI in the import tab; localStorage fallback in demo mode with a quota guard. **Owners must re-run `supabase/schema.sql` to get the new table.**
- Stats tab now explains itself: "What this tab is for" panel, per-section guidance, 5-theme picker, clearer read-only snapshot.
- Known follow-ups (not built): QR share code, per-wrapped OG share images, brute-force throttle on the passcode RPC, "opened" analytics.

## 2026-12-22 · session-agent (Z.ai) · delivered initial build
- Full app scaffold: viewer (4 acts), admin studio (6 tabs), parser, sample data, repository dual mode, schema.sql, vercel.json, README, GO-LIVE-CHECKLIST.md, parser test suite.

## 2026-12-22 · repo commits by owner · pushed to github.com/nagabapassion-lgtm/Our-Wrapped
- `4e97a65` feat: add core functionality for Wrapped & Vault application (the delivered build, synced to git).
- `c0e701c` feat: enhance admin functionality with password recovery and error handling — `PasswordRecovery.tsx` (new), `LoginGate`, `AdminPage`, `AdminLayout`, `DashboardList`, `WrappedStudio`, `PhotosTab`, `repository.tsx` (Session-based auth, `getSession`/`resetPassword`/`updatePassword`, auth loading + recovery mode), `supabase.ts` (env trimming), `schema.sql` (grants + RPC param order), `vite.config.ts` (optimizeDeps), `package.json` (lucide-react pinned to 1.94.0).
