import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { fmtTime, safeFileName } from './lib/profile.js';
import { useAuth } from './context/AuthContext.jsx';

function Avatar({ url, name, size = 40 }) {
  return (
    <div className="av" style={{ width: size, height: size }}>
      {url ? <img src={url} alt={name || ''} loading="lazy" /> : <span className="av-fallback" aria-hidden="true">{(name || '?').slice(0, 1).toUpperCase()}</span>}
    </div>
  );
}

function Media({ url, type }) {
  if (!url) return null;
  if (type === 'image') return <a className="msg-media-link" href={url} target="_blank" rel="noreferrer noopener"><img className="msg-media img" src={url} alt="" loading="lazy" /></a>;
  if (type === 'video') return <video className="msg-media video" src={url} controls preload="metadata" />;
  if (type === 'audio') return <audio className="msg-media audio" src={url} controls preload="metadata" />;
  return <a className="msg-media-link" href={url} target="_blank" rel="noreferrer noopener">Файл</a>;
}

export function CommunitySection({ section, dmTargetId, setDmTargetId, onOpenDM }) {
  const { supabaseConfigured, user, profile, loading, error, setError, signInGoogle, signOut, refreshProfile, setProfile } = useAuth();
  const [tab, setTab] = useState(section === 'profile' ? 'profile' : 'forum'); // forum | dm | profile
  const [profilesMap, setProfilesMap] = useState({});
  const [selectedProfileId, setSelectedProfileId] = useState(null);

  // forum
  const [forum, setForum] = useState([]);
  const [forumText, setForumText] = useState('');
  const [forumBusy, setForumBusy] = useState(false);

  // dm
  const [conversations, setConversations] = useState([]); // {id, other}
  const [activeConv, setActiveConv] = useState(null); // {id, other}
  const [dmMessages, setDmMessages] = useState([]);
  const [dmText, setDmText] = useState('');
  const [dmBusy, setDmBusy] = useState(false);
  const [dmFile, setDmFile] = useState(null);
  const dmEndRef = useRef(null);

  // voice
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const mediaRecRef = useRef(null);
  const recChunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStreamRef = useRef(null);

  // profile edit
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => { setTab(section === 'profile' ? 'profile' : (tab === 'profile' ? 'forum' : tab)); }, [section]); // eslint-disable-line
  useEffect(() => { if (profile) { setEditName(profile.display_name || ''); setEditUsername(profile.username || ''); } }, [profile]);

  const upsertProfiles = (list) => {
    setProfilesMap((prev) => {
      const next = { ...prev };
      (list || []).forEach((p) => { if (p?.id) next[p.id] = p; });
      return next;
    });
  };

  const loadProfileById = async (id) => {
    if (!supabase || !id) return null;
    if (profilesMap[id]) return profilesMap[id];
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (data) upsertProfiles([data]);
    return data || null;
  };

  const loadForum = async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase
      .from('forum_messages')
      .select('id,user_id,body,created_at,profiles(id,username,display_name,avatar_url)')
      .order('created_at', { ascending: false })
      .limit(80);
    if (err) { setError(err.message); return; }
    const rows = (data || []).reverse();
    setForum(rows);
    upsertProfiles(rows.map((r) => r.profiles).filter(Boolean));
  };

  const loadConversations = async () => {
    if (!supabase || !user) return;
    const { data, error: err } = await supabase
      .from('direct_conversations')
      .select('id,user_a,user_b,created_at')
      .or(`user_a.eq.${user.id},user_b.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(50);
    if (err) { setError(err.message); return; }
    const rows = data || [];
    const otherIds = [...new Set(rows.map((r) => (r.user_a === user.id ? r.user_b : r.user_a)))];
    let others = [];
    if (otherIds.length) {
      const { data: profs } = await supabase.from('profiles').select('*').in('id', otherIds);
      others = profs || [];
      upsertProfiles(others);
    }
    const map = Object.fromEntries(others.map((p) => [p.id, p]));
    const convs = rows.map((r) => {
      const otherId = r.user_a === user.id ? r.user_b : r.user_a;
      return { id: r.id, other: map[otherId] || profilesMap[otherId] || { id: otherId, username: 'user', display_name: 'Пользователь' } };
    });
    setConversations(convs);
    return convs;
  };

  const loadDmMessages = async (convId) => {
    if (!supabase || !convId) return;
    const { data, error: err } = await supabase
      .from('direct_messages')
      .select('id,conversation_id,sender_id,body,media_url,media_type,created_at')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (err) { setError(err.message); return; }
    setDmMessages(data || []);
  };

  useEffect(() => {
    if (!supabaseConfigured || !supabase) return;
    loadForum();
    const ch = supabase
      .channel('forum_messages_rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'forum_messages' }, async (payload) => {
        const row = payload.new;
        let p = profilesMap[row.user_id];
        if (!p) p = await loadProfileById(row.user_id);
        setForum((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, { ...row, profiles: p || null }]));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabaseConfigured]); // eslint-disable-line

  useEffect(() => {
    if (!supabaseConfigured || !supabase || !user) return;
    loadConversations();
  }, [supabaseConfigured, user?.id]); // eslint-disable-line

  useEffect(() => {
    if (!supabaseConfigured || !supabase || !activeConv?.id) return;
    loadDmMessages(activeConv.id);
    const ch = supabase
      .channel(`dm_${activeConv.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `conversation_id=eq.${activeConv.id}` }, (payload) => {
        const row = payload.new;
        setDmMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabaseConfigured, activeConv?.id]); // eslint-disable-line

  useEffect(() => { dmEndRef.current?.scrollIntoView?.({ block: 'end' }); }, [dmMessages.length]);

  const openDirectByUserId = async (otherId) => {
    if (!supabase || !user) { setTab('profile'); return; }
    if (!otherId || otherId === user.id) return;
    setError('');
    const { data, error: err } = await supabase.rpc('get_or_create_direct_conversation', { other_id: otherId });
    if (err) { setError(err.message); return; }
    const convId = data;
    const other = profilesMap[otherId] || (await loadProfileById(otherId)) || { id: otherId, username: 'user', display_name: 'Пользователь' };
    const conv = { id: convId, other };
    setActiveConv(conv);
    setConversations((prev) => {
      const exists = prev.find((c) => c.id === convId);
      if (exists) return prev.map((c) => c.id === convId ? conv : c);
      return [conv, ...prev];
    });
    setTab('dm');
    setSelectedProfileId(null);
    await loadDmMessages(convId);
  };

  useEffect(() => {
    if (dmTargetId && user && supabaseConfigured) {
      openDirectByUserId(dmTargetId).finally(() => setDmTargetId?.(null));
    }
  }, [dmTargetId, user?.id, supabaseConfigured]); // eslint-disable-line

  const sendForum = async (e) => {
    e.preventDefault();
    const text = forumText.trim();
    if (!text || !supabase || !user) return;
    setForumBusy(true); setError('');
    const { error: err } = await supabase.from('forum_messages').insert({ user_id: user.id, body: text });
    if (err) setError(err.message); else setForumText('');
    setForumBusy(false);
  };

  const uploadChatMedia = async (file, kind) => {
    const ext = (file.name || '').split('.').pop() || (kind === 'audio' ? 'webm' : 'bin');
    const path = `${user.id}/${Date.now()}_${safeFileName(file.name || `${kind}.${ext}`)}`;
    const { error: upErr } = await supabase.storage.from('chat-media').upload(path, file, { upsert: false, contentType: file.type || undefined });
    if (upErr) throw upErr;
    const { data } = supabase.storage.from('chat-media').getPublicUrl(path);
    return data.publicUrl;
  };

  const sendDm = async (e) => {
    e?.preventDefault?.();
    if (!supabase || !user || !activeConv?.id) return;
    const text = dmText.trim();
    if (!text && !dmFile) return;
    setDmBusy(true); setError('');
    try {
      let media_url = null;
      let media_type = null;
      if (dmFile) {
        media_type = dmFile.type.startsWith('image/') ? 'image' : dmFile.type.startsWith('video/') ? 'video' : dmFile.type.startsWith('audio/') ? 'audio' : 'file';
        media_url = await uploadChatMedia(dmFile, media_type);
      }
      const { error: err } = await supabase.from('direct_messages').insert({
        conversation_id: activeConv.id,
        sender_id: user.id,
        body: text,
        media_url,
        media_type,
      });
      if (err) throw err;
      setDmText('');
      setDmFile(null);
    } catch (err) {
      setError(err.message || 'Ошибка отправки');
    } finally {
      setDmBusy(false);
    }
  };

  const startRecording = async () => {
    if (!activeConv || !user) return;
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;
      const chunks = [];
      recChunksRef.current = chunks;
      const mr = new MediaRecorder(stream);
      mediaRecRef.current = mr;
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      mr.onstop = async () => {
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
          if (blob.size > 0) {
            const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type || 'audio/webm' });
            setDmBusy(true);
            const media_url = await uploadChatMedia(file, 'audio');
            const { error: err } = await supabase.from('direct_messages').insert({
              conversation_id: activeConv.id,
              sender_id: user.id,
              body: '',
              media_url,
              media_type: 'audio',
            });
            if (err) throw err;
          }
        } catch (err) {
          setError(err.message || 'Не удалось отправить голосовое');
        } finally {
          setDmBusy(false);
          stopRecStream();
        }
      };
      mr.start();
      setRecording(true);
      setRecSec(0);
      recTimerRef.current = setInterval(() => setRecSec((s) => s + 1), 1000);
    } catch (err) {
      setError(err?.name === 'NotAllowedError' ? 'Доступ к микрофону отклонён.' : (err.message || 'Микрофон недоступен'));
      stopRecStream();
    }
  };

  const stopRecStream = () => {
    try { recTimerRef.current && clearInterval(recTimerRef.current); } catch {}
    recTimerRef.current = null;
    try { recStreamRef.current?.getTracks?.().forEach((t) => t.stop()); } catch {}
    recStreamRef.current = null;
    setRecording(false);
  };

  const stopRecording = () => {
    try {
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') mediaRecRef.current.stop();
      else stopRecStream();
    } catch {
      stopRecStream();
    }
  };

  useEffect(() => () => { try { stopRecording(); } catch {} stopRecStream(); }, []); // eslint-disable-line

  const pickFile = async (e, accept) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (accept === 'video' && !file.type.startsWith('video/')) return;
    if (accept === 'image' && !file.type.startsWith('image/')) return;
    setDmFile(file);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!supabase || !user || !profile) return;
    setSavingProfile(true); setError(''); setProfileMsg('');
    try {
      const patch = {
        display_name: String(editName || '').trim().slice(0, 60) || profile.display_name,
        username: String(editUsername || '').trim().slice(0, 24) || profile.username,
      };
      // username can be changed only once; DB enforces too
      const { data, error: err } = await supabase.from('profiles').update(patch).eq('id', user.id).select('*').single();
      if (err) throw err;
      setProfile(data);
      setProfileMsg('Сохранено.');
    } catch (err) {
      setError(err.message || 'Не удалось сохранить');
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadProfileImage = async (file, bucket, field) => {
    if (!supabase || !user || !file) return;
    setError(''); setProfileMsg('');
    try {
      const ext = (file.name || 'jpg').split('.').pop() || 'jpg';
      const path = `${user.id}/${field}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type || undefined });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      const { data: prof, error: err } = await supabase.from('profiles').update({ [field]: data.publicUrl }).eq('id', user.id).select('*').single();
      if (err) throw err;
      setProfile(prof);
      setProfileMsg('Сохранено.');
    } catch (err) {
      setError(err.message || 'Не удалось загрузить файл');
    }
  };

  const selectedProfile = selectedProfileId ? (profilesMap[selectedProfileId] || null) : null;
  const canChangeUsername = !!profile && !profile.username_changed;

  return (
    <section className="content-section" id={section === 'profile' ? 'profile' : 'chat'} aria-labelledby="community-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>Сообщество</span></p>
        <h2 className="section-title" id="community-title">{section === 'profile' ? 'Профиль' : 'Обсуждение'}</h2>
      </div>

      {!supabaseConfigured && (
        <div className="panel note-panel">
          <p className="panel-title">Supabase не подключён</p>
          <p className="panel-text">Вход, профили и чат включатся после настройки <code>.env</code> и <code>supabase/schema.sql</code>.</p>
        </div>
      )}

      {supabaseConfigured && !user && (
        <div className="panel auth-panel">
          <p className="panel-title">Вход</p>
          <p className="panel-text">Вход и регистрация — только через Google.</p>
          <button type="button" className="ig-btn primary" onClick={signInGoogle}>Войти через Google</button>
          {loading ? <p className="panel-text">Загрузка...</p> : null}
          {error ? <p className="owner-error" role="status">{error}</p> : null}
        </div>
      )}

      {supabaseConfigured && user && (
        <div className="community-layout">
          <div className="community-tabs">
            <button type="button" className={`filter-chip ${tab === 'forum' ? 'active' : ''}`} onClick={() => setTab('forum')}>Общий чат</button>
            <button type="button" className={`filter-chip ${tab === 'dm' ? 'active' : ''}`} onClick={() => { setTab('dm'); if (!conversations.length) loadConversations(); }}>Личные сообщения</button>
            <button type="button" className={`filter-chip ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>Профиль</button>
            <div className="community-tabs-spacer" />
            <button type="button" className="filter-chip" onClick={signOut}>Выйти</button>
          </div>

          {error ? <p className="owner-error" role="status">{error}</p> : null}

          {tab === 'forum' && (
            <div className="chat-panel">
              <div className="chat-messages" aria-label="Сообщения форума">
                {forum.length === 0 ? <p className="panel-text">Нет сообщений.</p> : forum.map((m) => {
                  const p = m.profiles || profilesMap[m.user_id] || {};
                  return (
                    <div className="chat-msg" key={m.id}>
                      <button type="button" className="chat-author" onClick={() => { setSelectedProfileId(m.user_id); loadProfileById(m.user_id); }}>
                        <Avatar url={p.avatar_url} name={p.display_name || p.username} size={34} />
                        <span className="chat-author-meta">
                          <span className="chat-author-name">{p.display_name || 'Пользователь'}</span>
                          <span className="chat-author-user">@{p.username || 'user'}</span>
                        </span>
                      </button>
                      <p className="chat-body">{m.body}</p>
                      <span className="chat-time">{fmtTime(m.created_at)}</span>
                    </div>
                  );
                })}
              </div>
              <form className="chat-compose" onSubmit={sendForum}>
                <input className="catalog-search chat-input" value={forumText} onChange={(e) => setForumText(e.target.value)} placeholder="Сообщение" aria-label="Сообщение в общий чат" maxLength={1000} />
                <button type="submit" className="ig-btn primary" disabled={forumBusy || !forumText.trim()}>Отправить</button>
              </form>
            </div>
          )}

          {tab === 'dm' && (
            <div className="dm-layout">
              <div className="dm-list">
                <p className="diary-years-label">Диалоги</p>
                {conversations.length === 0 ? <p className="panel-text">Нет диалогов.</p> : conversations.map((c) => (
                  <button key={c.id} type="button" className={`dm-conv ${activeConv?.id === c.id ? 'active' : ''}`} onClick={() => { setActiveConv(c); loadDmMessages(c.id); }}>
                    <Avatar url={c.other?.avatar_url} name={c.other?.display_name || c.other?.username} size={34} />
                    <span className="dm-conv-meta">
                      <span className="dm-conv-name">{c.other?.display_name || 'Пользователь'}</span>
                      <span className="dm-conv-user">@{c.other?.username || 'user'}</span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="dm-thread">
                {activeConv ? (
                  <>
                    <div className="dm-thread-head">
                      <button type="button" className="chat-author" onClick={() => { setSelectedProfileId(activeConv.other?.id); loadProfileById(activeConv.other?.id); }}>
                        <Avatar url={activeConv.other?.avatar_url} name={activeConv.other?.display_name} size={36} />
                        <span className="chat-author-meta">
                          <span className="chat-author-name">{activeConv.other?.display_name || 'Пользователь'}</span>
                          <span className="chat-author-user">@{activeConv.other?.username || 'user'}</span>
                        </span>
                      </button>
                    </div>
                    <div className="chat-messages dm-messages" aria-label="Личные сообщения">
                      {dmMessages.map((m) => {
                        const mine = m.sender_id === user.id;
                        return (
                          <div className={`chat-msg dm-msg ${mine ? 'mine' : ''}`} key={m.id}>
                            {m.body ? <p className="chat-body">{m.body}</p> : null}
                            <Media url={m.media_url} type={m.media_type} />
                            <span className="chat-time">{fmtTime(m.created_at)}</span>
                          </div>
                        );
                      })}
                      <div ref={dmEndRef} />
                    </div>

                    <form className="chat-compose dm-compose" onSubmit={sendDm}>
                      <input className="catalog-search chat-input" value={dmText} onChange={(e) => setDmText(e.target.value)} placeholder="Сообщение" aria-label="Личное сообщение" maxLength={2000} />
                      <div className="dm-actions">
                        <label className="ig-btn dm-file-btn">
                          Фото
                          <input type="file" accept="image/*" className="sr-file" onChange={(e) => pickFile(e, 'image')} />
                        </label>
                        <label className="ig-btn dm-file-btn">
                          Видео
                          <input type="file" accept="video/*" className="sr-file" onChange={(e) => pickFile(e, 'video')} />
                        </label>
                        {!recording ? (
                          <button type="button" className="ig-btn" onClick={startRecording} disabled={dmBusy}>Голос</button>
                        ) : (
                          <button type="button" className="ig-btn danger" onClick={stopRecording}>Стоп {recSec}s</button>
                        )}
                        <button type="submit" className="ig-btn primary" disabled={dmBusy || (!dmText.trim() && !dmFile)}>Отправить</button>
                      </div>
                      {dmFile ? (
                        <div className="dm-file-note">
                          <span>{dmFile.name}</span>
                          <button type="button" className="filter-chip" onClick={() => setDmFile(null)}>Убрать</button>
                        </div>
                      ) : null}
                    </form>
                  </>
                ) : (
                  <p className="panel-text">Выберите диалог.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && profile && (
            <div className="profile-panel">
              <div className="profile-banner">
                {profile.banner_url ? <img src={profile.banner_url} alt="" className="profile-banner-img" /> : <div className="profile-banner-empty" aria-hidden="true" />}
              </div>
              <div className="profile-head">
                <Avatar url={profile.avatar_url} name={profile.display_name || profile.username} size={84} />
                <div className="profile-head-meta">
                  <p className="profile-display">{profile.display_name || 'Пользователь'}</p>
                  <p className="profile-username">@{profile.username}</p>
                </div>
              </div>

              <form className="profile-form" onSubmit={saveProfile}>
                <label className="owner-field">
                  <span>Ник</span>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={60} />
                </label>
                <label className="owner-field">
                  <span>Логин @{!canChangeUsername ? <span className="muted">(изменён)</span> : null}</span>
                  <input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} maxLength={24} disabled={!canChangeUsername} />
                </label>
                <div className="owner-row">
                  <button type="submit" className="ig-btn primary" disabled={savingProfile}>Сохранить</button>
                </div>
              </form>

              <div className="profile-media-row">
                <label className="ig-btn">
                  Аватар
                  <input type="file" accept="image/*" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value=''; if (f) uploadProfileImage(f, 'avatars', 'avatar_url'); }} />
                </label>
                <label className="ig-btn">
                  Баннер
                  <input type="file" accept="image/*" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value=''; if (f) uploadProfileImage(f, 'banners', 'banner_url'); }} />
                </label>
              </div>
              {profileMsg ? <p className="panel-text">{profileMsg}</p> : null}
            </div>
          )}
        </div>
      )}

      {selectedProfile && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Профиль пользователя" onClick={(e) => { if (e.target === e.currentTarget) setSelectedProfileId(null); }}>
          <div className="modal-panel profile-modal">
            <div className="modal-head">
              <h2 className="modal-title">Профиль</h2>
              <button type="button" className="modal-close" onClick={() => setSelectedProfileId(null)} aria-label="Закрыть">×</button>
            </div>
            <div className="modal-body">
              <div className="profile-head">
                <Avatar url={selectedProfile.avatar_url} name={selectedProfile.display_name || selectedProfile.username} size={72} />
                <div className="profile-head-meta">
                  <p className="profile-display">{selectedProfile.display_name || 'Пользователь'}</p>
                  <p className="profile-username">@{selectedProfile.username || 'user'}</p>
                </div>
              </div>
              {user && selectedProfile.id !== user.id ? (
                <button type="button" className="ig-btn primary" onClick={() => openDirectByUserId(selectedProfile.id)}>Написать сообщение</button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
