-- Noblesse Supabase schema
-- Run in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null default '',
  avatar_url text not null default '',
  banner_url text not null default '',
  username_changed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_username_idx on public.profiles (lower(username));

-- Forum messages
create table if not exists public.forum_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists forum_messages_created_idx on public.forum_messages (created_at desc);

-- Direct conversations
create table if not exists public.direct_conversations (
  id bigint generated always as identity primary key,
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint direct_conversations_pair_check check (user_a <> user_b),
  constraint direct_conversations_pair_unique unique (user_a, user_b)
);

-- Direct messages
create table if not exists public.direct_messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.direct_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_url text,
  media_type text, -- image | video | audio | file
  created_at timestamptz not null default now()
);
create index if not exists direct_messages_conv_idx on public.direct_messages (conversation_id, created_at asc);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

-- Create profile on signup (Google OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_name text;
  uname text;
  suffix text;
begin
  base_name := coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email,''), '@', 1), 'user');
  uname := regexp_replace(lower(split_part(coalesce(new.email, base_name), '@', 1)), '[^a-z0-9_]+', '_', 'g');
  uname := regexp_replace(uname, '^_+|_+$', '', 'g');
  if uname is null or length(uname) < 3 then uname := 'user'; end if;
  uname := left(uname, 18);
  suffix := right(replace(gen_random_uuid()::text, '-', ''), 4);
  uname := uname || '_' || suffix;

  insert into public.profiles (id, username, display_name, avatar_url, banner_url, username_changed)
  values (
    new.id,
    uname,
    left(base_name, 60),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', ''),
    '',
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Enforce one-time username change
create or replace function public.enforce_username_change_limit()
returns trigger
language plpgsql
as $$
begin
  if new.username is distinct from old.username then
    if old.username_changed = true then
      raise exception 'username can only be changed once';
    end if;
    new.username_changed := true;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_username_change_limit on public.profiles;
create trigger trg_username_change_limit
before update on public.profiles
for each row execute function public.enforce_username_change_limit();

-- RLS
alter table public.profiles enable row level security;
alter table public.forum_messages enable row level security;
alter table public.direct_conversations enable row level security;
alter table public.direct_messages enable row level security;

-- profiles policies
grant select on public.profiles to anon, authenticated;

drop policy if exists "profiles select all" on public.profiles;
create policy "profiles select all" on public.profiles
for select using (true);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
for insert with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);

-- forum policies
drop policy if exists "forum select all" on public.forum_messages;
create policy "forum select all" on public.forum_messages
for select using (true);

drop policy if exists "forum insert authed" on public.forum_messages;
create policy "forum insert authed" on public.forum_messages
for insert with check (auth.uid() = user_id);

drop policy if exists "forum delete own" on public.forum_messages;
create policy "forum delete own" on public.forum_messages
for delete using (auth.uid() = user_id);

-- conversation policies
drop policy if exists "conversations select own" on public.direct_conversations;
create policy "conversations select own" on public.direct_conversations
for select using (auth.uid() = user_a or auth.uid() = user_b);

drop policy if exists "conversations insert own" on public.direct_conversations;
create policy "conversations insert own" on public.direct_conversations
for insert with check (auth.uid() = user_a or auth.uid() = user_b);

-- direct messages policies
drop policy if exists "dm select own" on public.direct_messages;
create policy "dm select own" on public.direct_messages
for select using (
  exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid())
  )
);

drop policy if exists "dm insert own" on public.direct_messages;
create policy "dm insert own" on public.direct_messages
for insert with check (
  auth.uid() = sender_id and exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid())
  )
);

-- Storage buckets
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public)
values ('banners', 'banners', true)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', true)
on conflict (id) do nothing;

-- Storage policies (avatars)
drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
for select using (bucket_id = 'avatars');

drop policy if exists "avatars owner write" on storage.objects;
create policy "avatars owner write" on storage.objects
for insert with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "avatars owner update" on storage.objects;
create policy "avatars owner update" on storage.objects
for update using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies (banners)
drop policy if exists "banners public read" on storage.objects;
create policy "banners public read" on storage.objects
for select using (bucket_id = 'banners');

drop policy if exists "banners owner write" on storage.objects;
create policy "banners owner write" on storage.objects
for insert with check (bucket_id = 'banners' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "banners owner update" on storage.objects;
create policy "banners owner update" on storage.objects
for update using (bucket_id = 'banners' and auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies (chat-media)
drop policy if exists "chat media public read" on storage.objects;
create policy "chat media public read" on storage.objects
for select using (bucket_id = 'chat-media');

drop policy if exists "chat media authed write" on storage.objects;
create policy "chat media authed write" on storage.objects
for insert with check (bucket_id = 'chat-media' and auth.role() = 'authenticated');

-- Helper: create/get conversation between two users (ordered pair)
create or replace function public.get_or_create_direct_conversation(other_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  a uuid;
  b uuid;
  cid bigint;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if other_id = auth.uid() then
    raise exception 'cannot message self';
  end if;
  if auth.uid() < other_id then
    a := auth.uid(); b := other_id;
  else
    a := other_id; b := auth.uid();
  end if;

  select id into cid from public.direct_conversations where user_a = a and user_b = b;
  if cid is null then
    insert into public.direct_conversations (user_a, user_b) values (a, b)
    on conflict (user_a, user_b) do nothing;
    select id into cid from public.direct_conversations where user_a = a and user_b = b;
  end if;
  return cid;
end;
$$;

grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
