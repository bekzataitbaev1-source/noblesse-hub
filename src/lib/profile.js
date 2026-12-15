export function makeUsername(seed = '') {
  const base = String(seed || 'user')
    .toLowerCase()
    .replace(/@.*/, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18) || 'user';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}_${suffix}`.slice(0, 24);
}

export function profileFromUser(user) {
  const meta = user?.user_metadata || {};
  const email = user?.email || '';
  const name = meta.full_name || meta.name || email.split('@')[0] || 'Пользователь';
  const username = meta.username || makeUsername(meta.preferred_username || email || name);
  return {
    id: user.id,
    username,
    display_name: name,
    avatar_url: meta.avatar_url || meta.picture || '',
    banner_url: '',
    username_changed: false,
  };
}

export function fmtTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

export function safeFileName(name = 'file') {
  return String(name).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80) || 'file';
}
