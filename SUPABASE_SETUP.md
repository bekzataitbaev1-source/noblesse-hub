# Noblesse — Supabase / Google OAuth

## 1) Supabase проект
1. Создай проект на https://supabase.com
2. Скопируй `Project URL` и `anon public key` (Project Settings -> API).
3. Создай файл `.env` в корне `Noblesse/`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_PUBLIC_KEY
```

4. Перезапусти `npm run dev`.

## 2) SQL схема
1. В Supabase открой SQL Editor.
2. Вставь и выполни `supabase/schema.sql`.
3. Проверь таблицы: `profiles`, `forum_messages`, `direct_conversations`, `direct_messages`.
4. Проверь Storage buckets: `avatars`, `banners`, `chat-media`.

## 3) Google OAuth (только Gmail/Google)
1. В Google Cloud Console создай OAuth Client ID (Web application).
2. В Authorized redirect URI добавь:
   - `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
3. В Supabase: Authentication -> Providers -> Google -> Enable.
4. Вставь Google `Client ID` и `Client Secret`.
5. В Supabase Authentication -> URL Configuration:
   - Site URL: `http://localhost:4173` (для локальной разработки)
   - Redirect URLs: добавь локальный URL и production URL.
6. Вход/регистрация на сайте: кнопка "Войти через Google".

## 4) Примечания
- Смена логина (`@username`) доступна 1 раз (ограничение в БД + в UI).
- Без `.env` сайт работает в безопасном локальном режиме: музыка/контент/куки доступны, облачный вход и чат выключены.
- Для голосовых/видео браузер запросит разрешение только после нажатия кнопки записи/выбора медиа.
