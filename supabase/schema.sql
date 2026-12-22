-- ============================================================================
-- Wrapped & Vault — Supabase schema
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

-- Raw chat sources uploaded by owners. NOT exposed through any public RPC —
-- row level security keeps them strictly owner-only. One row per wrapped
-- (unique wrapped_id): re-importing replaces the stored source.
create table if not exists public.chat_uploads (
  id         uuid primary key default gen_random_uuid(),
  wrapped_id uuid not null unique,
  owner_id   uuid not null references auth.users (id) on delete cascade,
  filename   text not null default '',
  content    text not null,
  messages   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_uploads_owner_idx on public.chat_uploads (owner_id);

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
alter table public.chat_uploads enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.wrappeds to authenticated;
grant select, delete on table public.replies to authenticated;
grant select, insert, update, delete on table public.chat_uploads to authenticated;
revoke all on table public.wrappeds from anon;
revoke all on table public.replies from anon;
revoke all on table public.chat_uploads from anon;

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

drop policy if exists "owner_all_chat_uploads" on public.chat_uploads;
create policy "owner_all_chat_uploads"
  on public.chat_uploads
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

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
create or replace function public.unlock_wrapped(p_slug text, p_passcode text default null)
returns jsonb
language plpgsql
stable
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
