# Noblesse - Supabase setup

## 1) Project + env
1. Create Supabase project: https://supabase.com
2. Copy Project URL + non public key (Project Settings -> API).
3. Create .env in Noblesse/:

`env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_PUBLIC_KEY
`

For Vercel/Netlify set same vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.

## 2) SQL
Run in SQL Editor (in this order):
1. supabase/schema.sql (profiles/forum/dm/storage + RLS)
2. supabase/site_content.sql (site content table + owner-only RLS)

## 3) Auth providers
In Supabase Authentication -> Providers enable:
- Google (OAuth client id/secret from Google Cloud; redirect URI: https://YOUR_PROJECT.supabase.co/auth/v1/callback)
- GitHub (OAuth app callback: https://YOUR_PROJECT.supabase.co/auth/v1/callback)
- Email (enable email provider; confirm-email setting as you prefer)

Authentication -> URL Configuration:
- Site URL: your production URL (example https://noblesse-hub.netlify.app)
- Redirect URLs: http://127.0.0.1:4175, http://localhost:4173, Netlify/Vercel URLs

## 4) Owner mode
1. Sign in once on site (Google/GitHub/Email).
2. In SQL Editor run (replace email):

`sql
insert into public.site_owners (user_id)
select id from auth.users where email = 'OWNER_EMAIL_HERE'
on conflict (user_id) do nothing;
`

After that owner sees Редактировать button and can save site content into public.site_content.

## Notes
- Username can be changed once (DB trigger + UI).
- Do not commit .env.
- For deploy use SPA rewrite to /index.html (ercel.json included).
