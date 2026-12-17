# Noblesse — Supabase setup and security checklist

## 1. Environment variables

Only these browser-visible values belong in `.env`, Netlify, or Vercel:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

`VITE_*` values are compiled into public JavaScript. Never put `service_role`, database passwords, OAuth client secrets, or private API keys in a `VITE_*` variable or client file. Keep OAuth client secrets in Supabase Auth provider settings.

## 2. Run database SQL

Use Supabase SQL Editor in this order:

1. `supabase/schema.sql` — base profiles, forum, conversations, messages, and triggers.
2. `supabase/site_content.sql` — owner-managed site content and owner lookup.
3. `supabase/expansion_security.sql` — strict RLS, public-profile view, private chat media, and guide/music/game catalogs.
4. `supabase/seed_expansion_catalog.sql` — original guide notes, soundtrack metadata, and one clearly marked draft game card.

The expansion migration makes `chat-media` private and converts old public chat-media URLs into storage paths. Verify the migration before exposing the updated app. Public catalog reads use RLS; owner writes require membership in `public.site_owners`.

## 3. Create the first owner

1. Sign in once through the site.
2. Run this SQL after replacing the email:

```sql
insert into public.site_owners (user_id)
select id from auth.users where email = 'OWNER_EMAIL_HERE'
on conflict (user_id) do nothing;
```

The browser can only read the current user's owner row. It cannot grant itself owner access. RLS and Storage policies enforce owner-only catalog writes.

## 4. Configure authentication

In **Authentication → Providers**, enable only providers used by the site:

- Google OAuth callback: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
- GitHub OAuth callback: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
- Email: require verified email for production accounts.

In **Authentication → URL Configuration**, set the production Site URL and allow only required redirect URLs, including local development origins and the Netlify production origin.

In **Authentication → Bot and Abuse Protection**, enable CAPTCHA for sign-up and recovery flows. In **Authentication → Rate Limits**, keep provider limits enabled and set email limits appropriate to project capacity. Do not disable abuse protections to work around provider errors.

The sign-in UI requires both legal consent checkboxes before Email, Google, or GitHub authentication starts. Client checks improve UX; database authorization still relies on RLS.

## 5. Storage buckets

The migration creates or configures:

- `media`, `music`, `games`: public reads for published assets; owner-only insert, update, and delete.
- `avatars`, `banners`: public reads; owner-only file writes under current policy.
- `chat-media`: private; only conversation participants can read attachments, and only the sender can change or delete their own attachment.

Keep uploads within client limits. SQL Storage policies remain the enforcement layer; never rely only on hidden owner controls in React.

## 6. Routine security checks

- Inspect **Authentication → Users** and `public.site_owners` regularly.
- Revoke active sessions and remove unexpected owners when activity looks suspicious.
- Change affected passwords and rotate OAuth/provider keys after suspected compromise.
- Review RLS policies after adding any `public` table or Storage bucket.
- Keep an off-project backup or enable Supabase backups/PITR suitable for project needs. Test restores periodically.
- Check Netlify build logs and browser bundles for accidental secrets. The anon/publishable Supabase key is public by design; RLS must protect every row and object.
- Never commit `.env`; `.env.example` contains variable names only.
