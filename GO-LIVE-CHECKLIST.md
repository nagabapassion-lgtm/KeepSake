# Go-Live Checklist — Supabase + Friends Access

Follow this top to bottom. At the end your friends open a public link, type a
passcode, and get their keepsake. Total time: ~20 minutes.

---

## Part 1 — Run it in VS Code (needs env vars, 2 minutes)

```bash
npm install        # Node 20+ required
cp .env.example .env.local   # then fill in the two vars from Part 2 first
npm run dev        # opens http://localhost:3000
```

The app runs on Supabase — without the env vars it shows a setup screen
(there is no demo/localStorage mode anymore). Fastest path: do Part 2 first,
then come back and run the app.

To explore the app without touching your real project you can also run the
dev-only mock backend: `node scripts/mock-supabase-server.mjs` + point
`.env.local` at `http://localhost:54321` (see the header comment in that file).

## Part 2 — Connect Supabase (the real backend, ~10 minutes)

### 2.1 Create the project
1. Go to <https://database.new> and create a project (any region; the free tier is fine).

### 2.2 Create tables + security (paste one file)
2. In the Supabase dashboard open **SQL Editor → New query**.
3. Open `supabase/schema.sql` from this repo, copy **the whole file**, paste, **Run**.
4. It creates:
   - `wrappeds` + `replies` tables (Row Level Security: only you can read your rows)
   - `site_admins` + `usage_events` (site analytics — locked, only the aggregate RPC can read them)
   - 5 RPCs (`get_wrapped_meta`, `unlock_wrapped`, `submit_wrapped_reply`, `hash_passcode`, `get_usage_stats`) — the public ones are the *only* doors anonymous visitors have
   - the `wrapped-photos` storage bucket (public read, owner-only write)
   - Chat exports are **not** stored in the database anymore — they are parsed in the browser and stay there.

> Already set up before? **Re-run `supabase/schema.sql`** after pulling this update. It adds the
> analytics tables, and it **DROPS the old `chat_uploads` table** (and the raw chat text in it —
> nothing else is affected; wrappeds, replies and photos are untouched). The file is idempotent
> (safe to re-run).

### 2.3 Create YOUR admin account
5. **Authentication → Users → Add user**: your email + a strong password.
6. **Authentication → Providers → Email**: turn **off** "Confirm email" if you
   only add people you know (instant login); keep it **on** when strangers can
   sign up via the public studio link (see Part 4).

### 2.4 Get your keys
7. **Settings → API**: copy the **Project URL** and the **anon** key (may be called
   "publishable" key in newer dashboards).

### 2.5 Wire the app
8. In the project root create `.env.local` (this exact name — it's already git-ignored):

   ```
   VITE_SUPABASE_URL=https://<your-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your anon / publishable key>
   ```

9. Restart the dev server. `/admin` shows the email + password login —
   sign in and you're live with a real backend.

> The anon key is *meant* to be public (it ships in your deployed JS). Your data is
> protected by RLS + the SECURITY DEFINER RPCs, not by keeping the key secret.
> The `service_role` key, by contrast, must NEVER go in the app.

## Part 3 — Put it online so friends can open it (~5 minutes)

### 3.1 Deploy to Vercel
1. `npx vercel` (from the project folder) → login, confirm defaults
   (framework **Vite**, build `npm run build`, output `dist`).
2. Add the two env vars so the deployed build can reach Supabase:
   - Vercel dashboard → your project → **Settings → Environment Variables**
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Production + Preview)
3. `npx vercel --prod` → you get `https://<your-app>.vercel.app`.
   `vercel.json` already rewrites `/w/*` and `/admin/*` for the SPA — no extra setup.

(Netlify / Cloudflare Pages work too: build `npm run build`, publish `dist`,
add a SPA fallback rule for `/w/*`.)

### 3.1b WhatsApp share card (automatic — no manual edit needed)
`index.html` ships full OpenGraph/Twitter tags and `/og-image.png` (1200×630).
WhatsApp only renders **absolute** image URLs, so `middleware.ts` (Vercel edge
middleware) serves every `/w/:slug` request with the tags rewritten to the live
origin — plus the friend's name in the title ("A keepsake, for Maya").

1. Nothing to configure: the middleware deploys with the project. It only needs
   the same `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` env vars for the
   personalized title (without them the card still works with the generic title).
2. **middleware.ts must sit in the Vercel project root** (next to package.json).
   If you deploy with a different Root Directory, keep it there.
3. WhatsApp caches link previews per URL. After (re)deploying, send the share
   once with a cache-buster (`…/w/<slug>?v=2`) or from the studio's
   **share on whatsapp** button, and validate at
   <https://developers.facebook.com/tools/debug/> (paste the `/w/<slug>` link →
   "Scrape Again").

### 3.2 Send the gift
1. In the studio, finish a keepsake and publish it (tab 6) — you choose the **slug**
   and the **passcode** there.
2. Send your friend two things:
   - the link: `https://<your-app>.vercel.app/w/<slug>`
   - the passcode (send it separately — e.g. link by WhatsApp, passcode by SMS)
3. They open it on their phone, enter the passcode, walk through the four acts,
   and can leave you a reply.
4. Replies land in your studio: dashboard → the keepsake → **Replies**.

### 3.3 Housekeeping
- **Backups**: dashboard → *Export JSON backup* — keep a copy of each keepsake.
  *Import JSON backup* restores it (also the migration path if you change projects).
- **Unpublish/retire**: dashboard → actions → unpublish/ delete. The slug is then free again.
- Data lives in your Supabase project; you can wipe everything from Table Editor.

## Part 4 — Adding more owners (multiple studios, ~2 minutes)

The app is already built for this: every studio account is its **own private
studio**. Keepsakes and photos are protected by Row Level
Security (`auth.uid() = owner_id`), so owners can never see each other's data;
photos land under each user's own storage folder; slugs (`/w/<slug>`) are
unique across everyone.

### 4.1 The easy way — share the studio link
1. Send a friend the studio link (`https://<your-app>.vercel.app/admin`). They
   tap **new here? create an account**, pick email + password, and land in
   their own empty dashboard ("No keepsakes yet").
2. Optional gate: add `VITE_SIGNUP_CODE=<secret>` to `.env.local` and the Vercel
   env vars, redeploy — the sign-up form then asks for that code before it
   creates the account. Honest caveat: the code ships in the public JS bundle,
   so it keeps casual strangers out but is **not** a security boundary.
3. If "Confirm email" is on (Part 2.3), new owners first get a
   "check your inbox" screen, then sign in from the confirmation link.

### 4.2 The private way — invite from the dashboard (no public sign-up)
1. Supabase dashboard → **Authentication → Users → Invite user** (their email):
   they receive a link that lands on `/admin` to set their password.
2. To turn OFF public sign-ups entirely: **Authentication → Sign In / Up →
   Email** → disable "Allow new users to sign up". Anyone who tries the studio's
   create-account form then sees a clear "sign-ups are turned off" message —
   invited users still get in.

### 4.3 What each owner gets
- Their own dashboard, imports and passcodes — zero shared state.
- Their published links live under `/w/<slug>`; if the slug they picked is
  already held by someone else, the studio re-rolls it automatically on save
  and tells them the new link (no raw database errors).
- Deleting their account (dashboard → Supabase auth users) cascades their
  keepsakes, replies and photos.
- Chat imports stay in their browser — see the privacy note in Part 1 of the studio.

## Part 5 — The usage dashboard (only for you, ~1 minute)

The studio header has a **usage** link: `/admin/usage` shows how the site is
being used — every published unlock and friend reply, per keepsake, site-wide,
plus totals (owners, keepsakes, unlocks in the last 7 days, last opened).

1. It is gated on the `site_admins` table — and the schema already seeds
   the site owner (**nagabapassion@gmail.com**). Nothing to run: sign into
   the studio with that account.

2. Open `/admin/usage` — the dashboard unlocks for that account. Everyone
   else (other owners included) sees an "only for the site owner" note. To
   grant it to another account later, run this with their login email:

   ```sql
   insert into public.site_admins (email) values ('<their-login-email>');
   ```

What is tracked: anonymous `unlock` / `reply` events written by the public
RPCs themselves — slug + wrapped id + timestamp, nothing else. No passcodes,
no letters, no chat content, no IP addresses. Deleting a keepsake removes its
row (events stay but reference nothing personal).

## Common pitfalls

| Symptom | Fix |
| --- | --- |
| Setup screen ("The app needs its backend") after adding env vars | `.env.local` misnamed or dev server not restarted |
| `relation "wrappeds" does not exist` | schema.sql wasn't run (2.2) in that project |
| Login rejected right after creating the user | "Confirm email" is still on (2.3) |
| Friend sees "This keepsake isn't available" | keepsake is a draft, or slug typo — republish and compare links |
| Photos don't upload in the studio | not signed in, or schema.sql step was skipped (bucket missing) |
| Usage page says "only for the site owner" | you are not signed in as the seeded site owner (`nagabapassion@gmail.com`) — sign in with it, or add this account via the insert in Part 5 |
| Usage page says "could not load usage analytics" | re-run `supabase/schema.sql` (this update adds the analytics tables + RPC) |
| Wrong passcode forever | passcode is re-set on the Publish tab; re-publish |
| "That invite code is not right" | `VITE_SIGNUP_CODE` is set — share the current code (Part 4.1), or remove the var for open sign-up |
| "Sign-ups are turned off on the backend" | open sign-up disabled in the dashboard — invite instead (Part 4.2) |
| Save says "The link was already taken — re-rolled" | another owner holds that slug; share the new `/w/<slug>` shown in the studio |
