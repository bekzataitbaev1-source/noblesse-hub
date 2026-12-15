-- Site content (editable by owner)

create table if not exists public.site_content (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.site_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
alter table public.site_owners enable row level security;

grant select on public.site_content to anon, authenticated;
grant select, insert, update, delete on public.site_content to authenticated;
grant select on public.site_owners to authenticated;

drop policy if exists "site_content read all" on public.site_content;
create policy "site_content read all" on public.site_content for select using (true);

drop policy if exists "site_owners read own" on public.site_owners;
create policy "site_owners read own" on public.site_owners
for select to authenticated
using (auth.uid() = user_id);

-- Owner check helper
create or replace function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.site_owners where user_id = auth.uid()
  );
$$;

drop policy if exists "site_content owner insert" on public.site_content;
create policy "site_content owner insert" on public.site_content
for insert to authenticated
with check (public.is_site_owner());

drop policy if exists "site_content owner update" on public.site_content;
create policy "site_content owner update" on public.site_content
for update to authenticated
using (public.is_site_owner())
with check (public.is_site_owner());

drop policy if exists "site_content owner delete" on public.site_content;
create policy "site_content owner delete" on public.site_content
for delete to authenticated
using (public.is_site_owner());

-- Auto-stamp updates
create or replace function public.site_content_stamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_site_content_stamp on public.site_content;
create trigger trg_site_content_stamp
before insert or update on public.site_content
for each row execute function public.site_content_stamp();

-- IMPORTANT:
-- After first Google/GitHub/Email login, add your user as owner in SQL Editor:
-- insert into public.site_owners (user_id)
-- select id from auth.users where email = 'YOUR_EMAIL' limit 1;
