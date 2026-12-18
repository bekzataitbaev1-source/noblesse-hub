-- Выполнить в Supabase SQL Editor.
-- Привязывает владельца к GitHub ID, а не к отображаемому имени.

insert into public.site_owners (user_id)
select u.id
from auth.users u
where (
    exists (
      select 1
      from unnest(u.identities) as identity
      where identity->>'provider' = 'github'
        and identity->>'id' = '254833530'
    )
    or lower(coalesce(u.raw_user_meta_data->>'user_name', '')) = 'bekzataitbaev1-source'
  )
  and not exists (
    select 1
    from public.site_owners o
    where o.user_id = u.id
  );
