# KeepSake

Turn an exported WhatsApp chat into a private, interactive New Year gift — a **friendship keepsake**, a **2026 commit heatmap**, a **"who said it?"** game, and your New Year letter. Managed from a private studio, opened by one unguessable link.

```
Chat .txt  ──parsed 100% in your browser──▶  sanitized stats, quotes, letter, photos
                                                │
                       /admin (studio)         │          /w/:slug (friend's phone)
                       import · curate · write  │  ───▶   passcode gate → 4 acts → keepsake PNG
```

## Quick start

The app runs on Supabase — connect it first (~5 minutes, see **[GO-LIVE-CHECKLIST.md](./GO-LIVE-CHECKLIST.md)**):

```bash
npm install
cp .env.example .env.local   # fill VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

Without the env vars the app shows a setup screen instead of running (there is no demo/localStorage mode anymore).

> Going live + sharing with friends? Follow **[GO-LIVE-CHECKLIST.md](./GO-LIVE-CHECKLIST.md)** — ~20 minutes, start to finish.

## Configure Supabase (go live)

1. Create a project at [database.new](https://database.new).
2. SQL editor → paste `supabase/schema.sql` → run. (Tables, RLS, public RPCs, and the `wrapped-photos` bucket are created.)
3. Authentication → add yourself as a user (email/password). Disable email confirmations if you just want one private admin.
4. Copy `.env.example` to `.env.local` and fill:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

5. `npm run dev` — the studio requires your email login.

## Deploy (Vercel)

```bash
npx vercel
```

- Framework preset: **Vite**. Build `npm run build`, output `dist`.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- `vercel.json` already rewrites `/w/*` and `/admin/*` to the SPA.

Any static host works — upload `dist/` with the same rewrite rule.

## Privacy model

- Raw `.txt` exports are parsed **in your browser and never leave it** — nothing is stored server-side (no table, no bucket, no RPC ever sees the chat text; the raw text lives only in the studio tab's session while it is open). Only the curated result (stats, annotations, quiz, letter, photos) is saved, owner-only via row level security.
- Only the sanitized JSON payload (stats, curated quotes, letter, theme, compressed photo URLs) is sent to your friend's browser.
- Photos are canvas-compressed to ≤1200px / ~0.82 quality before leaving the browser.
- The friend's keepsake photo never leaves their browser; PNG export renders on a canvas locally.

## Project map

```
src/
  lib/
    chatParser.ts      # full WhatsApp parser (Android/iOS, multi-line, DD/MM vs MM/DD)
    statsMap.ts         # parser result -> persisted me/friend stats
    repository.tsx      # Supabase-only repo (RPC wire-format normalization lives here)
    imageCompress.ts    # canvas resize/compress
    themes.ts           # aurora / porcelain / obsidian / editorial / evergreen tokens
  components/viewer/   # PasscodeGate, WrappedDeck, CommitHeatmap, QuoteQuiz, LetterView, KeepsakeCard…
  components/admin/    # DashboardList, WrappedStudio (6 tabs), PhonePreview
supabase/schema.sql    # tables + RLS + SECURITY DEFINER RPCs + storage policies
scripts/test-parser.mts
scripts/mock-supabase-server.mjs   # dev-only harness: friend-journey E2E without a live project
AGENTS.md              # change log — every agent appends here after changes
```

## Tests

```bash
npm run test:parser   # 34 parser assertions: formats, media, system lines, median, emojis…
```

## The four acts (viewer)

1. **Friendship keepsake** — 5 centered story cards you swipe (or tap the arrows): totals, split ratio, who texts first, reply medians, peak hours, streaks, emojis.
2. **Year in commits** — 7×53 GitHub-style 2026 heatmap shaded by real daily volume; annotated days hold memories; Dec 31 is the New Year finale tile.
3. **Who said it?** — 5–7 curated quotes with dates, reveal notes and a score.
4. **Letter & keepsake** — your New Year letter, photos, song, theme switcher, and the "add your photo & save PNG" card.
