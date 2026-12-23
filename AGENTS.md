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

## 2026-12-23 · session-agent (Z.ai) · reply card visible below the letter, owner uploads the keepsake photo, WhatsApp OG card automated, auto grid messages self-heal
- **Reply card ("say something back")** was invisible in previews and buried inside the letter card. Now: its own floating card (`ReplyBox.tsx`) rendered **immediately below the letter card** (`LetterView.tsx` moved the slot out of the card), and `WrappedExperience.tsx` renders it in preview modes too — with sending disabled and a "preview — replies send from the live link" pill, so the owner sees the real flow in the studio preview and owner preview. Live links send as before (`submit_wrapped_reply` RPC unchanged). **No schema changes.**
- **Owner uploads the photo for their card** (was: the friend had to pick one): new `payload.photos.friend` (`types/wrapped.ts`) uploaded in the **Letter & publish** tab right below the letter ("photo for their card") via `compressImage` + storage; it fills the keepsake's "you" polaroid (`KeepsakeCard.tsx`), the friend goes straight to *Save as PNG*, and can still swap in their own locally (their local pick wins).
- **WhatsApp share card fixed** — root cause: `og:image` was a **relative** URL and WhatsApp only renders absolute ones (this was a manual post-deploy step nobody had done). New `middleware.ts` (Vercel edge middleware at project root, matcher `/w/:path*`): serves every wrapped link with og:image/twitter:image/og:url/canonical rewritten to the live origin, plus a personalized title "A wrapped, for <friend>" via the public `get_wrapped_meta` RPC (env-guarded, 2.5s timeout, fully fail-open to the static shell — tested: 13/13 checks in `scripts/test_middleware.mjs`). Zero config; index.html comment + GO-LIVE-CHECKLIST 3.1b updated (WhatsApp preview cache: re-share once with `?v=2`). Studio Publish tab gained a **share on whatsapp** button (`wa.me/?text=`).
- **Auto day messages restored for existing wrappeds** — the parser's auto-picked highlights only ever seeded on re-import, so older wrappeds showed none. `src/lib/autoSeed.ts` (`restoreAutoHighlights`) re-parses the vaulted chat source (`repository.getChatSource` — new owner-only getter) and merges seeds under manual annotations, recovering me/friend attribution from the stored `meCount`/`friendCount`. The studio self-heals once per record on open (toast + "press Save to keep them"), and the grid tab has a permanent "restore auto messages" button when no auto picks exist (unit-tested: `scripts/test-autoseed.mts`, 3 cases).
- Verification: `tsc -b` clean, `npm run build` green, `npm run test:parser` 34/34, middleware suite green, autoseed suite green; browser harness screenshots of act 4 (letter → reply card → keepsake), Publish tab (photo uploader + WhatsApp button) and grid tab. **No schema changes — nothing to re-run.**
- Known follow-ups (not built): QR share code, per-wrapped OG images (middleware could swap og:image for the hero photo once WebP-safety is settled), brute-force throttle on the passcode RPC, "opened" analytics.

## 2026-12-23 · session-agent (Z.ai) · SPLIT page redesign — the reference's real pattern (deep top half, hard seam, light bottom half)
- **What the previous round got wrong**: the reference (pixel-analyzed again: `scripts/analyze_reference2.py`) is NOT a flat mid-tone page — it is a **split**: deep saturated tone on the upper half (`#1f3989`), a **hard edge at ~50%**, then a **light tint of the same hue** filling the lower half (`#d7e4f4` drifting to `#dae9fd`), with the dark card (`#121a2c`) floating centered **right over the seam**. The card color was already right; the light lower half was missing entirely.
- **`src/lib/themes.ts`**: `ThemeDef` now carries `bgTop` / `bgBottom` / `bgBottom2` (the split + its gentle drift) and `ink` (ink that reads on the light lower half — dark themes use bgTop, light themes use fg); `bg` kept as an alias of bgTop for the swatch dots (HomePage, StatsTab, DashboardList, LetterView). Aurora = the reference's exact pixels (incl. accent `#85c8f9`, the progress fill, and line `#283450`, the track). `themeVars()` exposes `--wv-bg-top/-bottom/-bottom-2`, `--wv-ink`, `--wv-ink-dim` (32%), `--wv-ink-soft` (74% on bgBottom2).
- **`ThemeScope.tsx` + `index.css`**: the scope now paints the split via `.wv-page-bg` (`linear-gradient(180deg, top 0-50%, bottom 50%, bottom2 100%)` — hard seam). Every themed surface inherits it (phone previews included).
- **Content lives on cards (the reference's rule)**: gate restructured (`PasscodeGate.tsx`) — hero is now a backdrop of the deep upper zone, the friend-name/passcode/unlock content is a floating card centered over the seam; act 2 (`CommitHeatmap.tsx`) and act 3 (`QuoteQuiz.tsx` — question AND score screens) each became one floating card (`wv-float-card max-w-[330px]`, options as `wv-surface` rows); act 4 (`LetterView.tsx`) wraps the letter+closing photo+song+reply in one long card, keepsake keeps its own frame below, reply slot inside the card. Deck: removed the accent halo (reference has none); dots/hints at the bottom now use `--wv-ink/-ink-dim/-ink-soft` so they read on the LIGHT half; act header (`WrappedExperience.tsx`) transparent so the split shows through; viewer loading screen paints the split + a small floating pill (`ViewerPage.tsx`); heatmap annotation dot now matches the panel it sits on (`.wv-cell-annotated` in `index.css`).
- **Tall acts note**: the split is painted by ThemeScope at 50% of the scope's box — single-screen acts (cover, deck, quiz, gate) put the seam at viewport 50% exactly like the reference; act 4's scope is content-height, so the seam (and the ink-styled keepsake/footer chrome) rises into view as the friend scrolls — verified on screenshots.
- Verification: pixel-sampled E2E on the mock (aurora gate/deck/heatmap/quiz/letter + porcelain gate/deck + all 5 themes via the letter switcher): seam at 50%, card centered over it (`#121a2c`/`#ffffff`), accent buttons and ink chrome all resolve; VLM comparison vs the reference screenshot: "faithful reproduction with correct structure and palette". Contrast script rewritten for the split pairs (`scripts/theme_contrast_check.py`) — all 5 themes pass (fg/muted on card, accent on card, button ink on accent, fg+-muted on upper zone, ink on lower zone). `tsc -b` clean, `npm run build` green, `npm run test:parser` 34/34. **No schema changes — nothing to re-run.**
- Known follow-ups (not built): QR share code, per-wrapped OG images, brute-force throttle on the passcode RPC, "opened" analytics.

## 2026-12-23 · session-agent (Z.ai) · theme layering redesign from the reference screenshot (bg ≠ card)
- **Root problem**: card backgrounds were nearly identical to the page background in every theme (aurora `#0b1020` vs `#141b2e`), so the floating cards didn't read as cards. Extracted the exact pattern from the user's reference screenshot (`bg #1f3989`, card `#121a2c`, progress-fill `#7cc6fc`) and applied it to **all five themes** in `src/lib/themes.ts`: page bg = mid-saturated tone of the hue, card = much darker shade (dark themes) / near-white (light themes), accent = bright saturated fill. Aurora now literally uses the reference's extracted colors.
  - aurora `#1f3989`/`#121a2c`/`#7cc6fc` · obsidian `#333e49`/`#0b0f13`/`#4ade80` · evergreen `#1d5c3c`/`#071b12`/`#eac77c` · porcelain `#b9c7e0`/`#ffffff`/`#1b42c8` · editorial `#e0cfae`/`#fffdf6`/`#9c3220`. Heatmap `levels` ramps re-climbed from the new card tones; swatches updated.
- **New theme vars**: `--wv-dim` (fg 24% hairline for dots/dividers ON the page bg — `line` now reserved for card-surface borders/tracks) and `--wv-on-accent` (button ink on accent fills: dark themes keep the reference's dark-ink-on-bright-accent, light themes use white — fixes washed-out accent buttons on porcelain/editorial). All 14 `text-[var(--wv-bg)]` button usages across viewer components swapped to `--wv-on-accent`; `onAccent` added to `ThemeDef`.
- **Surfaces**: `.wv-surface` is now a raised panel (`color-mix(fg 7%, card)`) instead of flat card color; `.wv-float-card` shadow deepened (0 44px 88px); keepsake frame + PNG export switched from `theme.bg` → `theme.card` so the memento floats like the other cards; heatmap scroll-fade follows its panel via `--wv-fade`; act-4 letter theme switcher now re-scopes the whole act (dots row included) so switching to a light theme doesn't leave a royal-blue strip above the letter (`LetterView.tsx` restructure); viewer loading screen matches new aurora.
- Verification: WCAG pair check script (all pairs ≥4.5:1 for fg/muted/accent/button-ink on bg AND card, all 5 themes); E2E on the mock: gate → unlock → deck/heatmap/quiz/letter in aurora + porcelain, letter act in all 5 themes — pixel-sampled every screen (bg/card/panel/CTA hexes match spec) + VLM comparison of the aurora deck vs the reference: MATCH on background family, card separation, accent usage, text readability. `tsc -b` clean, `npm run build` green, `npm run test:parser` 34/34. **No schema changes — nothing to re-run.**
- Known follow-ups (not built): QR share code, per-wrapped OG images, brute-force throttle on the passcode RPC, "opened" analytics.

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

## 2026-12-23 · Copilot CLI · KeepSake rebrand and studio flow cleanup
- Renamed the app across UI, metadata, manifest, README, package metadata, comments, and the WhatsApp share image.
- Removed the act-4 theme switcher; made the New Year PNG phrase more expressive.
- Simplified story cards to horizontal hide/show controls and removed the computed stat snapshot.
- Added numbered current-step guidance and a next-step action to the studio flow.
- No schema changes.

## 2026-12-23 · Copilot CLI · fixed deployment build blockers
- Removed unused lucide-react imports from the chat import UI and home page.
- Verified the production build and parser tests.
- No schema changes.
