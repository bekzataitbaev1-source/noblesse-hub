import { useEffect, useState } from 'react';
import { STORAGE_KEY, OWNER_PIN, defaultProfile } from './profile.js';

const FIELDS = [
  { key: 'avatar', label: 'Аватар (URL или /avatar.jpg)' },
  { key: 'followers', label: 'Подписчики' },
  { key: 'following', label: 'Подписки' },
  { key: 'posts', label: 'Публикации' },
  { key: 'name', label: 'Имя' },
  { key: 'status', label: 'Статус' },
  { key: 'quote', label: 'Цитата' },
];

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile;
    const parsed = JSON.parse(raw);
    return { ...defaultProfile, ...parsed };
  } catch {
    return defaultProfile;
  }
}

export function InstagramCard() {
  const [profile, setProfile] = useState(defaultProfile);
  const [owner, setOwner] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(defaultProfile);
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => { setProfile(loadProfile()); }, []);

  const saveProfile = (next) => {
    setProfile(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  };

  const onAvatarPick = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setDraft((d) => ({ ...d, avatar: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const openOwner = () => {
    setPin('');
    setPinError('');
    if (owner) { setDraft(profile); setEditing((v) => !v); }
    else { setPinOpen(true); }
  };

  const submitPin = (e) => {
    e.preventDefault();
    if (pin.trim() === OWNER_PIN) {
      setOwner(true); setPinOpen(false); setDraft(profile); setEditing(true); setPin(''); setPinError('');
    } else {
      setPinError('Неверный PIN.');
    }
  };

  const saveDraft = (e) => {
    e.preventDefault();
    const clean = {
      ...defaultProfile,
      ...draft,
      followers: String(draft.followers || '').trim() || defaultProfile.followers,
      following: String(draft.following || '').trim() || defaultProfile.following,
      posts: String(draft.posts || '').trim() || defaultProfile.posts,
      avatar: String(draft.avatar || '').trim(),
      name: String(draft.name || '').trim() || defaultProfile.name,
      status: String(draft.status || '').trim() || defaultProfile.status,
      quote: String(draft.quote || '').trim() || defaultProfile.quote,
    };
    saveProfile(clean);
    setEditing(false);
  };

  const resetProfile = () => { saveProfile(defaultProfile); setDraft(defaultProfile); setEditing(false); };

  return (
    <section className="ig-card" aria-label="Профиль Instagram">
      <div className="ig-top">
        <div className="ig-handle">
          <span className="ig-handle-name">{profile.handle}</span>
        </div>
        <button type="button" className="owner-gear" onClick={openOwner} aria-label="Настройки владельца" aria-expanded={pinOpen || editing}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-.9-.5.2-1.1-1.3-2.2-1.1.4-.8-.7.1-1.1h-2.5l-.4 1-.9.2-.9-.8-2.2 1.3.4 1.1-.7.8-1.1-.1v2.5l1 .4.2.9-.8.9 1.3 2.2 1.1-.4.8.7-.1 1.1h2.5l.4-1 .9-.2.9.8 2.2-1.3-.4-1.1.7-.8 1.1.1Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>

      <div className="ig-main">
        <div className="ig-avatar-col">
          <div className="ig-avatar-ring">
            <div className="ig-avatar">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.handle} />
              ) : (
                <div className="avatar-empty" aria-hidden="true" />
              )}
            </div>
            <div className="ig-status"><span>{profile.status}</span></div>
          </div>
        </div>

        <div className="ig-stats">
          <div className="ig-stat"><span className="ig-stat-value">{profile.posts}</span><span className="ig-stat-label">Публикации</span></div>
          <div className="ig-stat"><span className="ig-stat-value">{profile.followers}</span><span className="ig-stat-label">Подписчики</span></div>
          <div className="ig-stat"><span className="ig-stat-value">{profile.following}</span><span className="ig-stat-label">Подписки</span></div>
        </div>
      </div>

      <div className="ig-body">
        <p className="ig-name">{profile.name}</p>
        <p className="ig-quote">"{profile.quote}"</p>
        <a className="ig-link" href={profile.telegramUrl} target="_blank" rel="noreferrer noopener">
          <span>{profile.telegramLabel}</span>
        </a>
      </div>

      <div className="ig-actions">
        <a className="ig-btn primary" href={profile.actionUrl} target="_blank" rel="noreferrer noopener">{profile.actionLabel}</a>
        <a className="ig-btn" href={profile.actionUrl} target="_blank" rel="noreferrer noopener" aria-label="Instagram">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6"/>
            <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6"/>
            <circle cx="17.3" cy="6.7" r="1" fill="currentColor"/>
          </svg>
        </a>
      </div>

      {pinOpen && !owner && (
        <form className="owner-panel" onSubmit={submitPin}>
          <p className="owner-title">Вход</p>
          <label className="owner-field">
            <span>PIN</span>
            <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus />
          </label>
          {pinError ? <p className="owner-error" role="status">{pinError}</p> : null}
          <div className="owner-row">
            <button type="submit" className="ig-btn primary">Войти</button>
            <button type="button" className="ig-btn" onClick={() => setPinOpen(false)}>Отмена</button>
          </div>
        </form>
      )}

      {owner && editing && (
        <form className="owner-panel" onSubmit={saveDraft}>
          <p className="owner-title">Редактирование</p>
          <label className="owner-field">
            <span>Загрузить фото</span>
            <input type="file" accept="image/*" onChange={onAvatarPick} />
          </label>
          {FIELDS.map((f) => (
            <label className="owner-field" key={f.key}>
              <span>{f.label}</span>
              {f.key === 'quote' ? (
                <textarea value={draft[f.key]} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} rows={3} />
              ) : (
                <input value={draft[f.key]} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
              )}
            </label>
          ))}
          <div className="owner-row">
            <button type="submit" className="ig-btn primary">Сохранить</button>
            <button type="button" className="ig-btn" onClick={() => { setDraft(profile); setEditing(false); }}>Закрыть</button>
            <button type="button" className="ig-btn danger" onClick={resetProfile}>Сброс</button>
          </div>
        </form>
      )}
    </section>
  );
}
