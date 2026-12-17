-- Noblesse content catalogs and security hardening
-- Run after schema.sql and site_content.sql in Supabase SQL Editor.

begin;

create table if not exists public.site_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.guide_locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 90),
  city text not null check (char_length(city) between 1 and 80),
  state text not null check (char_length(state) between 1 and 80),
  latitude numeric(8,5) not null check (latitude between 24 and 50),
  longitude numeric(8,5) not null check (longitude between -126 and -65),
  x_pct numeric(5,2) not null check (x_pct between 0 and 100),
  y_pct numeric(5,2) not null check (y_pct between 0 and 100),
  seasons integer[] not null default '{}',
  episode text not null default '' check (char_length(episode) <= 240),
  case_title text not null default '' check (char_length(case_title) <= 120),
  route_order integer not null default 1 check (route_order between 1 and 9999),
  tooltip text not null default '' check (char_length(tooltip) <= 220),
  hunter_note text not null default '' check (char_length(hunter_note) <= 4000),
  city_facts text not null default '' check (char_length(city_facts) <= 2500),
  location_note text not null default '' check (char_length(location_note) <= 500),
  image_url text not null default '/guide-preview.svg' check (char_length(image_url) <= 2048),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guide_seasons_valid check (cardinality(seasons) <= 15 and seasons <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]::integer[])
);

create table if not exists public.music_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 90),
  title text not null check (char_length(title) between 1 and 100),
  artist text not null default '' check (char_length(artist) <= 100),
  note text not null default '' check (char_length(note) <= 240),
  status text not null default 'development' check (status in ('release','demo','development','placeholder')),
  tags text[] not null default '{}',
  audio_url text not null default '' check (char_length(audio_url) <= 2048),
  cover_url text not null default '' check (char_length(cover_url) <= 2048),
  is_placeholder boolean not null default false,
  sort_order integer not null default 100 check (sort_order between 0 and 9999),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint music_tags_valid check (cardinality(tags) <= 8)
);

create table if not exists public.game_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 90),
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 2500),
  status text not null default 'development' check (status in ('release','demo','development')),
  genre text not null default '' check (char_length(genre) <= 80),
  tags text[] not null default '{}',
  cover_url text not null default '' check (char_length(cover_url) <= 2048),
  launch_url text not null default '' check (char_length(launch_url) <= 2048),
  download_url text not null default '' check (char_length(download_url) <= 2048),
  details_url text not null default '' check (char_length(details_url) <= 2048),
  package_url text not null default '' check (char_length(package_url) <= 2048),
  sort_order integer not null default 100 check (sort_order between 0 and 9999),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint game_tags_valid check (cardinality(tags) <= 8)
);

create index if not exists guide_locations_route_idx on public.guide_locations (route_order);
create index if not exists guide_locations_seasons_idx on public.guide_locations using gin (seasons);
create index if not exists music_items_order_idx on public.music_items (sort_order, title);
create index if not exists game_items_order_idx on public.game_items (sort_order, title);

-- Apply bounds to existing message tables without requiring cleanup of historical rows.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format_check') then
    alter table public.profiles add constraint profiles_username_format_check check (username ~* '^[a-z0-9_]{3,24}$') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_display_name_length_check') then
    alter table public.profiles add constraint profiles_display_name_length_check check (char_length(display_name) <= 60) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'forum_messages_body_length_check') then
    alter table public.forum_messages add constraint forum_messages_body_length_check check (char_length(body) <= 1000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'direct_messages_body_length_check') then
    alter table public.direct_messages add constraint direct_messages_body_length_check check (char_length(body) <= 2000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'direct_messages_media_type_check') then
    alter table public.direct_messages add constraint direct_messages_media_type_check check (media_type is null or media_type in ('image','video','audio','file')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'direct_messages_media_url_length_check') then
    alter table public.direct_messages add constraint direct_messages_media_url_length_check check (media_url is null or char_length(media_url) <= 2048) not valid;
  end if;
end;
$$;

create or replace function public.enforce_message_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor uuid;
  recent_count integer;
begin
  if tg_table_name = 'forum_messages' then
    actor := new.user_id;
    if char_length(new.body) > 1000 then raise exception 'message too long'; end if;
    perform pg_advisory_xact_lock(hashtext(actor::text));
    select count(*) into recent_count from public.forum_messages where user_id = actor and created_at > now() - interval '10 seconds';
    if recent_count >= 4 then raise exception 'message rate limit exceeded'; end if;
  else
    actor := new.sender_id;
    if char_length(new.body) > 2000 then raise exception 'message too long'; end if;
    perform pg_advisory_xact_lock(hashtext(actor::text));
    select count(*) into recent_count from public.direct_messages where sender_id = actor and created_at > now() - interval '10 seconds';
    if recent_count >= 8 then raise exception 'message rate limit exceeded'; end if;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_message_rate_limit() from public, anon, authenticated;
drop trigger if exists trg_forum_rate_limit on public.forum_messages;
create trigger trg_forum_rate_limit before insert on public.forum_messages for each row execute function public.enforce_message_rate_limit();
drop trigger if exists trg_dm_rate_limit on public.direct_messages;
create trigger trg_dm_rate_limit before insert on public.direct_messages for each row execute function public.enforce_message_rate_limit();

-- Keep public profile reads limited to fields intended for display.
create or replace view public.public_profiles as
select id, username, display_name, avatar_url, banner_url
from public.profiles;

create or replace function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.site_owners where user_id = auth.uid());
$$;

revoke all on function public.is_site_owner() from public, anon;
grant execute on function public.is_site_owner() to authenticated;

create or replace function public.can_access_chat_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.direct_messages m
    join public.direct_conversations c on c.id = m.conversation_id
    where m.media_url = object_name
      and (c.user_a = auth.uid() or c.user_b = auth.uid())
  );
$$;

create or replace function public.can_manage_chat_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.direct_messages m
    join public.direct_conversations c on c.id = m.conversation_id
    where m.media_url = object_name
      and m.sender_id = auth.uid()
      and (c.user_a = auth.uid() or c.user_b = auth.uid())
  );
$$;

revoke all on function public.can_access_chat_media(text) from public, anon;
revoke all on function public.can_manage_chat_media(text) from public, anon;
grant execute on function public.can_access_chat_media(text) to authenticated;
grant execute on function public.can_manage_chat_media(text) to authenticated;

-- Enable RLS on every existing public base table, including future app tables.
do $$
declare
  target record;
begin
  for target in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', target.tablename);
  end loop;
end;
$$;

-- Revoke broad table grants; regrant only operations covered by explicit policies.
revoke all on public.profiles from public, anon, authenticated;
revoke all on public.forum_messages from public, anon, authenticated;
revoke all on public.direct_conversations from public, anon, authenticated;
revoke all on public.direct_messages from public, anon, authenticated;
revoke all on public.site_content from public, anon, authenticated;
revoke all on public.site_owners from public, anon, authenticated;
revoke all on public.guide_locations from public, anon, authenticated;
revoke all on public.music_items from public, anon, authenticated;
revoke all on public.game_items from public, anon, authenticated;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id,username,display_name,avatar_url,banner_url) on public.profiles to authenticated;
grant update (username,display_name,avatar_url,banner_url) on public.profiles to authenticated;
grant select (id,user_id,body,created_at) on public.forum_messages to anon, authenticated;
grant insert (user_id,body), update (body), delete on public.forum_messages to authenticated;
grant select (id,user_a,user_b,created_at) on public.direct_conversations to authenticated;
grant select (id,conversation_id,sender_id,body,media_url,media_type,created_at) on public.direct_messages to authenticated;
grant insert (conversation_id,sender_id,body,media_url,media_type), update (body), delete on public.direct_messages to authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
grant usage, select on sequence public.forum_messages_id_seq, public.direct_conversations_id_seq, public.direct_messages_id_seq to authenticated;
revoke all on function public.get_or_create_direct_conversation(uuid) from public, anon;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant select (key, value) on public.site_content to anon, authenticated;
grant insert (key, value), update (key, value), delete on public.site_content to authenticated;
grant select (user_id) on public.site_owners to authenticated;
grant insert, update, delete on public.site_owners to authenticated;
grant select (id,slug,city,state,latitude,longitude,x_pct,y_pct,seasons,episode,case_title,route_order,tooltip,hunter_note,city_facts,location_note,image_url) on public.guide_locations to anon, authenticated;
grant insert (slug,city,state,latitude,longitude,x_pct,y_pct,seasons,episode,case_title,route_order,tooltip,hunter_note,city_facts,location_note,image_url), update (slug,city,state,latitude,longitude,x_pct,y_pct,seasons,episode,case_title,route_order,tooltip,hunter_note,city_facts,location_note,image_url), delete on public.guide_locations to authenticated;
grant select (id,slug,title,artist,note,status,tags,audio_url,cover_url,is_placeholder,sort_order) on public.music_items to anon, authenticated;
grant insert (slug,title,artist,note,status,tags,audio_url,cover_url,is_placeholder,sort_order), update (slug,title,artist,note,status,tags,audio_url,cover_url,is_placeholder,sort_order), delete on public.music_items to authenticated;
grant select (id,slug,title,description,status,genre,tags,cover_url,launch_url,download_url,details_url,package_url,sort_order) on public.game_items to anon, authenticated;
grant insert (slug,title,description,status,genre,tags,cover_url,launch_url,download_url,details_url,package_url,sort_order), update (slug,title,description,status,genre,tags,cover_url,launch_url,download_url,details_url,package_url,sort_order), delete on public.game_items to authenticated;

-- Remove legacy permissive policies before applying the allow-list below.
do $$
declare
  old_policy record;
  unlisted_table record;
begin
  for old_policy in
    select schemaname, tablename, policyname
    from pg_policies
    where (schemaname = 'public' and tablename in ('profiles','forum_messages','direct_conversations','direct_messages','site_content','site_owners','guide_locations','music_items','game_items'))
       or (schemaname = 'storage' and tablename = 'objects')
  loop
    execute format('drop policy %I on %I.%I', old_policy.policyname, old_policy.schemaname, old_policy.tablename);
  end loop;

  for unlisted_table in
    select tablename from pg_tables
    where schemaname = 'public'
      and tablename not in ('profiles','forum_messages','direct_conversations','direct_messages','site_content','site_owners','guide_locations','music_items','game_items')
  loop
    execute format('revoke all on table public.%I from public, anon, authenticated', unlisted_table.tablename);
    for old_policy in select policyname from pg_policies where schemaname = 'public' and tablename = unlisted_table.tablename loop
      execute format('drop policy %I on public.%I', old_policy.policyname, unlisted_table.tablename);
    end loop;
    execute format('create policy deny_unlisted_access on public.%I for all to anon, authenticated using (false) with check (false)', unlisted_table.tablename);
  end loop;
end;
$$;

-- Profiles: private table is self-only; use public_profiles for display names and avatars.
drop policy if exists "profiles select all" on public.profiles;
drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles delete own" on public.profiles;
drop policy if exists "profiles delete deny" on public.profiles;
create policy "profiles delete deny" on public.profiles for delete to authenticated using (false);

-- Public forum posts; each mutation remains tied to the signed-in author.
drop policy if exists "forum select all" on public.forum_messages;
create policy "forum select all" on public.forum_messages for select to anon, authenticated using (true);
drop policy if exists "forum insert authed" on public.forum_messages;
create policy "forum insert own" on public.forum_messages for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "forum update own" on public.forum_messages;
create policy "forum update own" on public.forum_messages for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "forum delete own" on public.forum_messages;
create policy "forum delete own" on public.forum_messages for delete to authenticated using (auth.uid() = user_id);

-- Conversations and private messages are visible only to their two participants.
drop policy if exists "conversations select own" on public.direct_conversations;
create policy "conversations select participants" on public.direct_conversations for select to authenticated using (auth.uid() = user_a or auth.uid() = user_b);
drop policy if exists "conversations insert own" on public.direct_conversations;
drop policy if exists "conversations insert participants" on public.direct_conversations;
create policy "conversations insert deny" on public.direct_conversations for insert to authenticated with check (false);
drop policy if exists "conversations update deny" on public.direct_conversations;
create policy "conversations update deny" on public.direct_conversations for update to authenticated using (false) with check (false);
drop policy if exists "conversations delete deny" on public.direct_conversations;
create policy "conversations delete deny" on public.direct_conversations for delete to authenticated using (false);

drop policy if exists "dm select own" on public.direct_messages;
drop policy if exists "dm select participants" on public.direct_messages;
create policy "dm select participants" on public.direct_messages for select to authenticated using (
  exists (select 1 from public.direct_conversations c where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid()))
);
drop policy if exists "dm insert own" on public.direct_messages;
create policy "dm insert participant sender" on public.direct_messages for insert to authenticated with check (
  auth.uid() = sender_id
  and (media_url is null or (split_part(media_url, '/', 1) = conversation_id::text and split_part(media_url, '/', 2) = auth.uid()::text and array_length(string_to_array(media_url, '/'), 1) = 3 and position('..' in media_url) = 0))
  and exists (select 1 from public.direct_conversations c where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid()))
);
drop policy if exists "dm update own" on public.direct_messages;
create policy "dm update own" on public.direct_messages for update to authenticated using (
  auth.uid() = sender_id and exists (select 1 from public.direct_conversations c where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid()))
) with check (
  auth.uid() = sender_id
  and (media_url is null or (split_part(media_url, '/', 1) = conversation_id::text and split_part(media_url, '/', 2) = auth.uid()::text and array_length(string_to_array(media_url, '/'), 1) = 3 and position('..' in media_url) = 0))
  and exists (select 1 from public.direct_conversations c where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid()))
);
drop policy if exists "dm delete own" on public.direct_messages;
create policy "dm delete own" on public.direct_messages for delete to authenticated using (
  auth.uid() = sender_id and exists (select 1 from public.direct_conversations c where c.id = conversation_id and (c.user_a = auth.uid() or c.user_b = auth.uid()))
);

-- Owners alone can edit site-wide content and public catalogs.
drop policy if exists "site_content read all" on public.site_content;
create policy "site_content public read" on public.site_content for select to anon, authenticated using (true);
drop policy if exists "site_content owner insert" on public.site_content;
create policy "site_content owner insert" on public.site_content for insert to authenticated with check (public.is_site_owner());
drop policy if exists "site_content owner update" on public.site_content;
create policy "site_content owner update" on public.site_content for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
drop policy if exists "site_content owner delete" on public.site_content;
create policy "site_content owner delete" on public.site_content for delete to authenticated using (public.is_site_owner());

drop policy if exists "site_owners read own" on public.site_owners;
create policy "site_owners read own" on public.site_owners for select to authenticated using (auth.uid() = user_id or public.is_site_owner());
drop policy if exists "site_owners owner insert" on public.site_owners;
create policy "site_owners owner insert" on public.site_owners for insert to authenticated with check (public.is_site_owner());
drop policy if exists "site_owners owner update" on public.site_owners;
create policy "site_owners owner update" on public.site_owners for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
drop policy if exists "site_owners owner delete" on public.site_owners;
create policy "site_owners owner delete" on public.site_owners for delete to authenticated using (public.is_site_owner());

-- Catalog reads are public; every write requires a site_owners row.
drop policy if exists "guide_locations public read" on public.guide_locations;
create policy "guide_locations public read" on public.guide_locations for select to anon, authenticated using (true);
drop policy if exists "guide_locations owner insert" on public.guide_locations;
create policy "guide_locations owner insert" on public.guide_locations for insert to authenticated with check (public.is_site_owner());
drop policy if exists "guide_locations owner update" on public.guide_locations;
create policy "guide_locations owner update" on public.guide_locations for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
drop policy if exists "guide_locations owner delete" on public.guide_locations;
create policy "guide_locations owner delete" on public.guide_locations for delete to authenticated using (public.is_site_owner());

drop policy if exists "music_items public read" on public.music_items;
create policy "music_items public read" on public.music_items for select to anon, authenticated using (true);
drop policy if exists "music_items owner insert" on public.music_items;
create policy "music_items owner insert" on public.music_items for insert to authenticated with check (public.is_site_owner());
drop policy if exists "music_items owner update" on public.music_items;
create policy "music_items owner update" on public.music_items for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
drop policy if exists "music_items owner delete" on public.music_items;
create policy "music_items owner delete" on public.music_items for delete to authenticated using (public.is_site_owner());

drop policy if exists "game_items public read" on public.game_items;
create policy "game_items public read" on public.game_items for select to anon, authenticated using (true);
drop policy if exists "game_items owner insert" on public.game_items;
create policy "game_items owner insert" on public.game_items for insert to authenticated with check (public.is_site_owner());
drop policy if exists "game_items owner update" on public.game_items;
create policy "game_items owner update" on public.game_items for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
drop policy if exists "game_items owner delete" on public.game_items;
create policy "game_items owner delete" on public.game_items for delete to authenticated using (public.is_site_owner());

-- Make storage reads public only for public asset buckets. Chat media stays private.
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('media', 'media', true, 5242880),
  ('music', 'music', true, 26214400),
  ('games', 'games', true, 104857600),
  ('chat-media', 'chat-media', false, 52428800),
  ('avatars', 'avatars', true, 5242880),
  ('banners', 'banners', true, 5242880)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit;

update public.direct_messages
set media_url = regexp_replace(media_url, '^https?://[^/]+/storage/v1/object/public/chat-media/', '')
where media_url ~ '^https?://[^/]+/storage/v1/object/public/chat-media/';

revoke all on storage.objects from public, anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;

drop policy if exists "avatars public read" on storage.objects;
create policy "public avatar reads" on storage.objects for select to anon, authenticated using (bucket_id in ('avatars','banners','media','music','games'));
drop policy if exists "avatars owner write" on storage.objects;
drop policy if exists "avatars owner update" on storage.objects;
drop policy if exists "banners public read" on storage.objects;
drop policy if exists "banners owner write" on storage.objects;
drop policy if exists "banners owner update" on storage.objects;
drop policy if exists "chat media public read" on storage.objects;
drop policy if exists "chat media authed write" on storage.objects;
drop policy if exists "catalog assets owner insert" on storage.objects;
drop policy if exists "catalog assets owner update" on storage.objects;
drop policy if exists "catalog assets owner delete" on storage.objects;
drop policy if exists "chat media participant read" on storage.objects;
drop policy if exists "chat media participant insert" on storage.objects;
drop policy if exists "chat media sender update" on storage.objects;
drop policy if exists "chat media sender delete" on storage.objects;

create policy "catalog assets owner insert" on storage.objects for insert to authenticated with check (bucket_id in ('avatars','banners','media','music','games') and public.is_site_owner());
create policy "catalog assets owner update" on storage.objects for update to authenticated using (bucket_id in ('avatars','banners','media','music','games') and public.is_site_owner()) with check (bucket_id in ('avatars','banners','media','music','games') and public.is_site_owner());
create policy "catalog assets owner delete" on storage.objects for delete to authenticated using (bucket_id in ('avatars','banners','media','music','games') and public.is_site_owner());
create policy "chat media participant read" on storage.objects for select to authenticated using (bucket_id = 'chat-media' and public.can_access_chat_media(name));
create policy "chat media participant insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat-media'
  and auth.uid()::text = (storage.foldername(name))[2]
  and exists (
    select 1 from public.direct_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (c.user_a = auth.uid() or c.user_b = auth.uid())
  )
);
create policy "chat media sender update" on storage.objects for update to authenticated using (bucket_id = 'chat-media' and public.can_manage_chat_media(name)) with check (bucket_id = 'chat-media' and public.can_manage_chat_media(name));
create policy "chat media sender delete" on storage.objects for delete to authenticated using (bucket_id = 'chat-media' and public.can_manage_chat_media(name));

-- Enable RLS on the owned catalogs and keep timestamps server-controlled.
create or replace function public.set_content_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

 drop trigger if exists trg_guide_locations_updated_at on public.guide_locations;
create trigger trg_guide_locations_updated_at before update on public.guide_locations for each row execute function public.set_content_updated_at();
drop trigger if exists trg_music_items_updated_at on public.music_items;
create trigger trg_music_items_updated_at before update on public.music_items for each row execute function public.set_content_updated_at();
drop trigger if exists trg_game_items_updated_at on public.game_items;
create trigger trg_game_items_updated_at before update on public.game_items for each row execute function public.set_content_updated_at();

commit;
