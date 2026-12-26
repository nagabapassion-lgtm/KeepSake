-- ============================================================================
-- KeepSake — Supabase schema
-- Run this whole file in the Supabase SQL editor (or `supabase db push`).
-- Safe to re-run: it uses IF NOT EXISTS / OR REPLACE everywhere.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- tables
-- ----------------------------------------------------------------------------

create table if not exists public.wrappeds (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  slug          text not null unique,
  friend_name   text not null default '',
  status        text not null default 'draft' check (status in ('draft', 'published')),
  passcode_hash text,
  has_passcode  boolean not null default false,
  payload       jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists wrappeds_slug_key on public.wrappeds (slug);

create table if not exists public.replies (
  id         uuid primary key default gen_random_uuid(),
  wrapped_id uuid not null references public.wrappeds (id) on delete cascade,
  message    text not null check (char_length(message) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists replies_wrapped_id_idx on public.replies (wrapped_id);

-- NOTE: raw chat exports are NO LONGER stored in the database. Parsing happens
-- entirely in the owner's browser and the raw text stays in that browser tab
-- (sessionStorage). This re-run DROPS the old chat_uploads table and its data —
-- wrappeds/replies/photos are untouched.
drop table if exists public.chat_uploads;

-- ----------------------------------------------------------------------------
-- Site usage analytics (site owner only). The public RPCs below append
-- anonymous 'unlock' / 'reply' events; get_usage_stats() hands the aggregate
-- ONLY to accounts listed in site_admins — seeded below with the site owner's
-- email, so re-running this file is all it takes.
-- ----------------------------------------------------------------------------

create table if not exists public.site_admins (
  email     text primary key,
  added_at  timestamptz not null default now()
);

-- THE site owner (nagabapassion@gmail.com): the usage dashboard at
-- /admin/usage unlocks for exactly this account. Idempotent — safe on
-- every re-run. To add another admin later, insert their login email the
-- same way.
insert into public.site_admins (email) values ('nagabapassion@gmail.com')
on conflict (email) do nothing;

create table if not exists public.usage_events (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('unlock', 'reply')),
  slug       text not null,
  wrapped_id uuid,
  owner_id   uuid,
  created_at timestamptz not null default now()
);

create index if not exists usage_events_wrapped_idx on public.usage_events (wrapped_id);
create index if not exists usage_events_created_idx on public.usage_events (created_at);

-- ----------------------------------------------------------------------------
-- updated_at trigger
-- ----------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wrappeds_touch on public.wrappeds;
create trigger wrappeds_touch
  before update on public.wrappeds
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security — owner-only access. No anonymous SELECT on wrappeds:
-- slugs, passcode hashes and payloads can never be enumerated.
-- ----------------------------------------------------------------------------

alter table public.wrappeds enable row level security;
alter table public.replies enable row level security;
alter table public.site_admins enable row level security;
alter table public.usage_events enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.wrappeds to authenticated;
grant select, delete on table public.replies to authenticated;
revoke all on table public.wrappeds from anon;
revoke all on table public.replies from anon;
-- analytics: no direct access for anyone (no policies either) — everything
-- goes through the SECURITY DEFINER functions below
revoke all on table public.site_admins from anon, authenticated;
revoke all on table public.usage_events from anon, authenticated;

drop policy if exists "owner_all_wrappeds" on public.wrappeds;
create policy "owner_all_wrappeds"
  on public.wrappeds
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "owner_read_replies" on public.replies;
create policy "owner_read_replies"
  on public.replies
  for select
  to authenticated
  using (
    exists (
      select 1 from public.wrappeds w
      where w.id = replies.wrapped_id and w.owner_id = auth.uid()
    )
  );

drop policy if exists "owner_delete_replies" on public.replies;
create policy "owner_delete_replies"
  on public.replies
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.wrappeds w
      where w.id = replies.wrapped_id and w.owner_id = auth.uid()
    )
  );

-- NOTE: no INSERT policy on replies — inserts happen exclusively through the
-- SECURITY DEFINER RPC below, which validates slug + passcode first.

-- ----------------------------------------------------------------------------
-- Public viewer RPCs (SECURITY DEFINER — they bypass RLS deliberately and
-- expose only the minimum needed by /w/:slug)
-- ----------------------------------------------------------------------------

-- 1) get_wrapped_meta: does a published wrapped exist / need a passcode?
create or replace function public.get_wrapped_meta(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'exists', true,
        'requires_passcode', w.has_passcode,
        'friend_name', w.friend_name,
        'theme', w.payload->>'theme',
        'hero_teaser', coalesce(w.payload->'photos'->'hero'->>'caption', 'Made from our year'),
        'hero_photo', w.payload->'photos'->'hero'->>'url'
      )
      from public.wrappeds w
      where lower(p_slug) = w.slug
        and w.status = 'published'
    ),
    jsonb_build_object('exists', false)
  );
$$;

-- 2) unlock_wrapped: verify the passcode and hand over the full payload.
--    (volatile: it appends a usage event, so it can't be marked stable)
create or replace function public.unlock_wrapped(p_slug text, p_passcode text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  w public.wrappeds;
  v_ok boolean := true;
begin
  select * into w
  from public.wrappeds
  where lower(p_slug) = slug and status = 'published';

  if not found then
    return jsonb_build_object('exists', false);
  end if;

  if w.has_passcode then
    if p_passcode is null or p_passcode = '' then
      -- needs the passcode; tell the caller without leaking anything else
      return jsonb_build_object('exists', true, 'requires_passcode', true, 'payload', null);
    end if;
    v_ok := (w.passcode_hash is not null)
      and (extensions.crypt(p_passcode, w.passcode_hash) = w.passcode_hash);
  end if;

  if not v_ok then
    return jsonb_build_object('exists', true, 'requires_passcode', true, 'payload', null, 'wrong', true);
  end if;

  -- anonymous usage event for the site owner's dashboard (slug only,
  -- never the payload or the passcode)
  insert into public.usage_events (kind, slug, wrapped_id, owner_id)
  values ('unlock', lower(p_slug), w.id, w.owner_id);

  return jsonb_build_object('exists', true, 'requires_passcode', w.has_passcode, 'payload', w.payload, 'wrapped_id', w.id);
end;
$$;

-- 3) submit_wrapped_reply: friend writes a short New Year reply back.
create or replace function public.submit_wrapped_reply(
  p_slug text,
  p_message text,
  p_passcode text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  w public.wrappeds;
  v_ok boolean := true;
begin
  if p_message is null or char_length(trim(p_message)) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  if char_length(p_message) > 1000 then
    return jsonb_build_object('ok', false, 'reason', 'too_long');
  end if;

  select * into w
  from public.wrappeds
  where lower(p_slug) = slug and status = 'published';

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if w.has_passcode then
    if p_passcode is null then
      return jsonb_build_object('ok', false, 'reason', 'passcode_required');
    end if;
    v_ok := (w.passcode_hash is not null)
      and (extensions.crypt(p_passcode, w.passcode_hash) = w.passcode_hash);
  end if;

  if not v_ok then
    return jsonb_build_object('ok', false, 'reason', 'wrong_passcode');
  end if;

  insert into public.replies (wrapped_id, message)
  values (w.id, trim(p_message));

  insert into public.usage_events (kind, slug, wrapped_id, owner_id)
  values ('reply', lower(p_slug), w.id, w.owner_id);

  return jsonb_build_object('ok', true);
end;
$$;

-- 4) hash_passcode: owner-side helper to hash a passcode with pgcrypto.
create or replace function public.hash_passcode(p_plain text)
returns text
language sql
volatile
security definer
set search_path = public, extensions
as $$
  select extensions.crypt(p_plain, extensions.gen_salt('bf'));
$$;

grant execute on function public.get_wrapped_meta(text) to anon, authenticated;
grant execute on function public.unlock_wrapped(text, text) to anon, authenticated;
grant execute on function public.submit_wrapped_reply(text, text, text) to anon, authenticated;
grant execute on function public.hash_passcode(text) to authenticated;

-- 5) get_usage_stats: the site owner's usage dashboard (/admin/usage).
--    Gated on site_admins — everyone else gets {"allowed": false}.
create or replace function public.get_usage_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1 from public.site_admins
      where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    ) then (
      select jsonb_build_object(
        'allowed', true,
        'owners', (select count(distinct owner_id) from public.wrappeds),
        'wrappeds', (select count(*) from public.wrappeds),
        'published', (select count(*) from public.wrappeds where status = 'published'),
        'unlocks', (select count(*) from public.usage_events where kind = 'unlock'),
        'replies', (select count(*) from public.usage_events where kind = 'reply'),
        'unlocks_7d', (
          select count(*) from public.usage_events
          where kind = 'unlock' and created_at > now() - interval '7 days'
        ),
        'rows', (
          select coalesce(jsonb_agg(row_json order by row_json->'created_at' desc), '[]'::jsonb)
          from (
            select jsonb_build_object(
              'slug', w.slug,
              'friend_name', w.friend_name,
              'owner_email', u.email,
              'status', w.status,
              'unlocks', (select count(*) from public.usage_events e where e.wrapped_id = w.id and e.kind = 'unlock'),
              'replies', (select count(*) from public.usage_events e where e.wrapped_id = w.id and e.kind = 'reply'),
              'created_at', w.created_at,
              'last_opened', (select max(e.created_at) from public.usage_events e where e.wrapped_id = w.id)
            ) as row_json
            from public.wrappeds w
            left join auth.users u on u.id = w.owner_id
          ) t
        )
      )
    )
    else jsonb_build_object('allowed', false)
  end;
$$;

grant execute on function public.get_usage_stats() to authenticated;

-- The site owner (nagabapassion@gmail.com) is seeded with the schema — see
-- the insert next to the site_admins table above; nothing to run manually.
-- To grant the dashboard to another account later, insert their login email:
--   insert into public.site_admins (email) values ('<their-login-email>');

-- ----------------------------------------------------------------------------
-- Storage bucket: wrapped-photos
-- Public read via unguessable file names; write/delete strictly per owner.
-- Photos upload to: wrapped-photos/<auth.uid>/<random>.<ext>
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('wrapped-photos', 'wrapped-photos', true)
on conflict (id) do nothing;

drop policy if exists "public read wrapped-photos" on storage.objects;
create policy "public read wrapped-photos"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'wrapped-photos');

drop policy if exists "owner insert wrapped-photos" on storage.objects;
create policy "owner insert wrapped-photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'wrapped-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owner update wrapped-photos" on storage.objects;
create policy "owner update wrapped-photos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'wrapped-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owner delete wrapped-photos" on storage.objects;
create policy "owner delete wrapped-photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'wrapped-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
