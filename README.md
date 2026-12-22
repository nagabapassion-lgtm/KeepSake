# Wrapped & Vault

Turn an exported WhatsApp chat into a private, interactive New Year gift — a **friendship wrapped**, a **2026 commit heatmap**, a **"who said it?"** game, and your New Year letter. Managed from a private studio, opened by one unguessable link.

```
Chat .txt  ──parsed 100% in your browser──▶  sanitized stats, quotes, letter, photos
                                                │
                       /admin (studio)         │          /w/:slug (friend's phone)
                       import · curate · write  │  ───▶   passcode gate → 4 acts → keepsake PNG
```

## Quick start (zero setup)

```bash
npm install
npm run dev
```

No env vars needed — the app boots in **demo mode**: click **Enter demo admin**, use **Load sample chat** or open **/w/demo**. Everything lives in your browser's localStorage.

> Going live with Supabase + sharing with friends? Follow **[GO-LIVE-CHECKLIST.md](./GO-LIVE-CHECKLIST.md)** — ~20 minutes, start to finish.

## Configure Supabase (go live)

1. Create a project at [database.new](https://database.new).
2. SQL editor → paste `supabase/schema.sql` → run. (Tables, RLS, public RPCs, and the `wrapped-photos` bucket are created.)
3. Authentication → add yourself as a user (email/password). Disable email confirmations if you just want one private admin.
4. Copy `.env.example` to `.env.local` and fill:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

5. `npm run dev` — the studio now requires your email login; demo banner disappears.

## Deploy (Vercel)

```bash
npx vercel
```

- Framework preset: **Vite**. Build `npm run build`, output `dist`.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- `vercel.json` already rewrites `/w/*` and `/admin/*` to the SPA.

Any static host works — upload `dist/` with the same rewrite rule.

## Privacy model

- Raw `.txt` exports are parsed in browser memory, then stored in your **private vault** (`chat_uploads` table, owner-only via row level security) so you can re-import them later. They are never exposed on any public link or RPC.
- Only the sanitized JSON payload (stats, curated quotes, letter, theme, compressed photo URLs) is sent to your friend's browser.
- Photos are canvas-compressed to ≤1200px / ~0.82 quality before leaving the browser.
- The friend's keepsake photo never leaves their browser; PNG export uses `html-to-image` locally.

## Project map

```
src/
  lib/
    chatParser.ts      # full WhatsApp parser (Android/iOS, multi-line, DD/MM vs MM/DD)
    statsMap.ts         # parser result -> persisted me/friend stats
    sampleData.ts       # deterministic sample chat + /w/demo builder
    repository.tsx      # Supabase + localStorage fallback (auto-detected)
    imageCompress.ts    # canvas resize/compress
    themes.ts           # aurora / porcelain / obsidian / editorial / evergreen tokens
  components/viewer/   # PasscodeGate, WrappedDeck, CommitHeatmap, QuoteQuiz, LetterView, KeepsakeCard…
  components/admin/    # DashboardList, WrappedStudio (6 tabs), PhonePreview
supabase/schema.sql    # tables + RLS + SECURITY DEFINER RPCs + storage policies
scripts/test-parser.mts
AGENTS.md              # change log — every agent appends here after changes
```

## Tests

```bash
npm run test:parser   # 29 parser assertions: formats, media, system lines, median, emojis…
```

## The four acts (viewer)

1. **Friendship wrapped** — 5 swipeable story cards (totals, split ratio, who texts first, reply medians, peak hours, streaks, emojis).
2. **Year in commits** — 7×53 GitHub-style 2026 heatmap shaded by real daily volume; annotated days hold memories; Dec 31 is the New Year finale tile.
3. **Who said it?** — 5–7 curated quotes with dates, reveal notes and a score.
4. **Letter & keepsake** — your New Year letter, photos, song, theme switcher, and the "add your photo & save PNG" card.
