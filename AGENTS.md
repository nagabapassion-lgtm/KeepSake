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
6. The demo (`/w/demo`) must always work with zero setup.
7. Append your entry to this file. Do not rewrite or reorder previous entries.

---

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
