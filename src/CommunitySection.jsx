import { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { fmtTime } from './lib/profile.js';
import { useAuth } from './context/AuthContext.jsx';
import { cleanText, safeFileExtension, safePublicUrl, validateUpload } from './lib/contentValidation.js';

function Avatar({ url, name, size = 40 }) {
  const safeUrl = safePublicUrl(url);
  return (
    <div className="av" style={{ width: size, height: size }}>
      {safeUrl ? <img src={safeUrl} alt={name || ''} loading="lazy" /> : <span className="av-fallback" aria-hidden="true">{(name || '?').slice(0, 1).toUpperCase()}</span>}
    </div>
  );
}

function Media({ url, type, unavailable = false }) {
  const safeUrl = safePublicUrl(url);
  if (!safeUrl) return unavailable ? <p className="msg-media-error">Вложение недоступно.</p> : null;
  if (type === 'image') return <a className="msg-media-link" href={safeUrl} target="_blank" rel="noreferrer noopener"><img className="msg-media img" src={safeUrl} alt="" loading="lazy" /></a>;
  if (type === 'video') return <video className="msg-media video" src={safeUrl} controls preload="metadata" />;
  if (type === 'audio') return <audio className="msg-media audio" src={safeUrl} controls preload="metadata" />;
  return <a className="msg-media-link" href={safeUrl} target="_blank" rel="noreferrer noopener">Файл</a>;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="provider-icon">
      <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.2-2 2.9l3.2 2.5c1.9-1.8 3-4.4 3-7.5 0-.7-.1-1.4-.2-2H12z"/>
      <path fill="#34A853" d="M12 22c2.7 0 5-0.9 6.6-2.5l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.2H3.1v2.6C4.8 19.6 8.1 22 12 22z"/>
      <path fill="#FBBC05" d="M6.4 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.2.3-1.7V7.7H3.1C2.4 9 2 10.5 2 12s.4 3 1.1 4.3l3.3-2.6z"/>
      <path fill="#4285F4" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 3 14.7 2 12 2 8.1 2 4.8 4.4 3.1 7.7l3.3 2.6c.8-2.4 3-4.2 5.6-4.2z"/>
    </svg>
  );
}
function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="provider-icon" fill="currentColor">
      <path d="M12 2C6.5 2 2 6.6 2 12.2c0 4.5 2.9 8.4 6.9 9.8.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.5-1.1-1.5-.9-.7.1-.7.1-.7 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.4 1.1 3 .8.1-.7.4-1.1.7-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.5-1.3.1-2.8 0 0 .9-.3 2.8 1 .8-.2 1.7-.4 2.6-.4s1.8.1 2.6.4c2-1.3 2.8-1 2.8-1 .6 1.5.2 2.5.1 2.8.7.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5 4-1.4 6.9-5.2 6.9-9.8C22 6.6 17.5 2 12 2z"/>
    </svg>
  );
}
function isPermissionError(error) {
  return error?.code === '42501' || /permission denied|row-level security/i.test(error?.message || '');
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="provider-icon" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 6h16v12H4z"/>
      <path d="m4 7 8 7 8-7"/>
    </svg>
  );
}

export function CommunitySection({ section, dmTargetId, setDmTargetId, onOpenAuth, onOpenTerms, onOpenPrivacy }) {
  const {
    supabaseConfigured, user, profile, loading, error, setError, isOwner,
    signInGoogle, signInGithub, signInWithEmail, signUpWithEmail,
    signOut, setProfile,
  } = useAuth();
  const [tab, setTab] = useState(section === 'profile' ? 'profile' : section === 'dm' ? 'dm' : section === 'auth' ? 'auth' : 'forum');
  const [profilesMap, setProfilesMap] = useState({});
  const [selectedProfileId, setSelectedProfileId] = useState(null);

  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [consentNotice, setConsentNotice] = useState('');

  const [forum, setForum] = useState([]);
  const [forumText, setForumText] = useState('');
  const [forumBusy, setForumBusy] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [dmMessages, setDmMessages] = useState([]);
  const [dmText, setDmText] = useState('');
  const [dmBusy, setDmBusy] = useState(false);
  const [dmFile, setDmFile] = useState(null);
  const dmEndRef = useRef(null);

  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const mediaRecRef = useRef(null);
  const recChunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStreamRef = useRef(null);

  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    setTab(section === 'profile' ? 'profile' : section === 'dm' ? 'dm' : section === 'auth' ? 'auth' : 'forum');
  }, [section]);
  useEffect(() => {
    if (user && tab === 'auth') setTab('profile');
  }, [user, tab]);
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
    try {
      const { data, error: profileError } = await supabase.from('public_profiles').select('id,username,display_name,avatar_url,banner_url').eq('id', id).maybeSingle();
      if (profileError || !data) return null;
      upsertProfiles([data]);
      return data;
    } catch {
      return null;
    }
  };

  const loadForum = async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase
      .from('forum_messages')
      .select('id,user_id,body,created_at')
      .order('created_at', { ascending: false })
      .limit(80);
    if (err) {
      if (isPermissionError(err)) {
        setForum([]);
        setError('');
      } else {
        setError(err.message);
      }
      return;
    }
    const rows = (data || []).reverse();
    setForum(rows);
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
      const { data: profs } = await supabase.from('public_profiles').select('id,username,display_name,avatar_url,banner_url').in('id', otherIds);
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

  const resolveDmMedia = async (messages) => Promise.all((messages || []).map(async (message) => {
    if (!message.media_url || !supabase) return { ...message, display_media_url: '' };
    if (/^https?:\/\//i.test(message.media_url)) return { ...message, display_media_url: message.media_url };
    try {
      const { data, error: signedError } = await supabase.storage.from('chat-media').createSignedUrl(message.media_url, 3600);
      return { ...message, display_media_url: signedError ? '' : data?.signedUrl || '' };
    } catch {
      return { ...message, display_media_url: '' };
    }
  }));

  const loadDmMessages = async (convId) => {
    if (!supabase || !convId) return;
    const { data, error: err } = await supabase
      .from('direct_messages')
      .select('id,conversation_id,sender_id,body,media_url,media_type,created_at')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (err) { setError(err.message); return; }
    setDmMessages(await resolveDmMedia(data || []));
  };

  useEffect(() => {
    if (!supabaseConfigured || !supabase || !user || tab !== 'forum') return undefined;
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
  }, [supabaseConfigured, user?.id, tab]); // eslint-disable-line

  useEffect(() => {
    if (!supabaseConfigured || !supabase || !user) return;
    loadConversations();
  }, [supabaseConfigured, user?.id]); // eslint-disable-line

  useEffect(() => {
    if (!supabaseConfigured || !supabase || !activeConv?.id) return;
    loadDmMessages(activeConv.id);
    const ch = supabase
      .channel(`dm_${activeConv.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `conversation_id=eq.${activeConv.id}` }, async (payload) => {
        const [row] = await resolveDmMedia([payload.new]);
        setDmMessages((prev) => (prev.some((message) => message.id === row.id) ? prev : [...prev, row]));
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
    const text = cleanText(forumText, 1000);
    if (!text || !supabase || !user) return;
    setForumBusy(true); setError('');
    const { error: err } = await supabase.from('forum_messages').insert({ user_id: user.id, body: text });
    if (err) setError(err.message); else setForumText('');
    setForumBusy(false);
  };

  const uploadChatMedia = async (file, kind, conversationId) => {
    const path = `${conversationId}/${user.id}/${kind}-${Date.now()}.${safeFileExtension(file)}`;
    const { error: upErr } = await supabase.storage.from('chat-media').upload(path, file, { upsert: false, contentType: file.type || undefined });
    if (upErr) throw upErr;
    return path;
  };

  const sendDm = async (e) => {
    e?.preventDefault?.();
    if (!supabase || !user || !activeConv?.id) return;
    const text = cleanText(dmText, 2000);
    if (!text && !dmFile) return;
    setDmBusy(true); setError('');
    try {
      let media_url = null;
      let media_type = null;
      if (dmFile) {
        media_type = dmFile.type.startsWith('image/') ? 'image' : dmFile.type.startsWith('video/') ? 'video' : dmFile.type.startsWith('audio/') ? 'audio' : 'file';
        media_url = await uploadChatMedia(dmFile, media_type, activeConv.id);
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
            const validation = validateUpload(file, { kind: 'audio', maxBytes: 25 * 1024 * 1024 });
            if (validation) throw new Error(validation);
            setDmBusy(true);
            const media_url = await uploadChatMedia(file, 'audio', activeConv.id);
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

  const pickFile = async (e, kind) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validation = validateUpload(file, { kind, maxBytes: kind === 'video' ? 50 * 1024 * 1024 : 15 * 1024 * 1024 });
    if (validation) { setError(validation); return; }
    setError('');
    setDmFile(file);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!supabase || !user || !profile || profile.localOnly) return;
    setSavingProfile(true); setError(''); setProfileMsg('');
    try {
      const displayName = cleanText(editName, 60) || profile.display_name;
      const username = cleanText(editUsername, 24).toLowerCase() || profile.username;
      if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error('Логин: от 3 до 24 символов, только латиница, цифры и _.');
      const patch = { display_name: displayName, username };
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
    if (!isOwner || !supabase || !user || !file || profile?.localOnly) return;
    const validation = validateUpload(file, { kind: 'image', maxBytes: 5 * 1024 * 1024 });
    if (validation) { setError(validation); return; }
    setError(''); setProfileMsg('');
    try {
      const path = `${user.id}/${field}-${Date.now()}.${safeFileExtension(file)}`;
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

  const checkLegalConsent = () => {
    if (!acceptedTerms || !acceptedPrivacy) {
      setConsentNotice('Перед входом примите Пользовательское соглашение и Политику конфиденциальности.');
      return false;
    }
    setConsentNotice('');
    return true;
  };

  const onProviderSignIn = async (signIn) => {
    if (!checkLegalConsent()) return;
    setAuthBusy(true);
    try { await signIn(); } finally { setAuthBusy(false); }
  };

  const onEmailAuth = async (e) => {
    e.preventDefault();
    if (!checkLegalConsent()) return;
    const em = cleanText(email, 254).toLowerCase();
    const pw = password;
    if (!em || !pw) return;
    setAuthBusy(true); setAuthMsg(''); setError('');
    try {
      if (authMode === 'signup') {
        const { data, error: err } = await signUpWithEmail(em, pw);
        if (err) return;
        if (data?.user && !data?.session) setAuthMsg('Письмо отправлено. Подтвердите email, затем войдите.');
      } else {
        const { error: err } = await signInWithEmail(em, pw);
        if (err) return;
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const selectedProfile = selectedProfileId ? (profilesMap[selectedProfileId] || null) : null;
  const canChangeUsername = !!profile && !profile.username_changed;

  return (
    <section className="content-section" id={section === 'profile' ? 'profile' : section === 'auth' ? 'auth' : section === 'dm' ? 'dm' : 'chat'} aria-labelledby="community-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>Сообщество</span></p>
        <h2 className="section-title" id="community-title">{section === 'profile' ? 'Профиль' : section === 'auth' ? 'Вход' : section === 'dm' ? 'Личные сообщения' : 'Обсуждение'}</h2>
      </div>

      {!supabaseConfigured && tab === 'auth' && (
        <div className="panel note-panel">
          <p className="panel-title">Supabase не подключён</p>
          <p className="panel-text">Вход, профили и чат включатся после настройки <code>.env</code> и <code>supabase/schema.sql</code>.</p>
        </div>
      )}

      {supabaseConfigured && !user && tab === 'auth' && (
        <div className="panel auth-panel auth-panel-rich">
          <p className="panel-title">{authMode === 'signup' ? 'Регистрация' : 'Вход'}</p>
          <p className="panel-text">Войдите через Google, GitHub или email.</p>

          <div className="auth-consents">
            <div className="consent-row">
              <label><input type="checkbox" aria-label="Согласие с Пользовательским соглашением" checked={acceptedTerms} onChange={(e) => { setAcceptedTerms(e.target.checked); setConsentNotice(''); }} /><span>Согласен с</span></label>
              <button type="button" className="cookie-link" onClick={onOpenTerms}>Пользовательское соглашение</button>
            </div>
            <div className="consent-row">
              <label><input type="checkbox" aria-label="Согласие с Политикой конфиденциальности" checked={acceptedPrivacy} onChange={(e) => { setAcceptedPrivacy(e.target.checked); setConsentNotice(''); }} /><span>Согласен с</span></label>
              <button type="button" className="cookie-link" onClick={onOpenPrivacy}>Политику конфиденциальности</button>
            </div>
          </div>
          {consentNotice ? <p className="consent-error" role="alert">{consentNotice}</p> : null}

          <div className="auth-providers">
            <button type="button" className="auth-provider-btn" onClick={() => onProviderSignIn(signInGoogle)} disabled={authBusy || loading}>
              <GoogleIcon />
              <span>Продолжить с Google</span>
            </button>
            <button type="button" className="auth-provider-btn" onClick={() => onProviderSignIn(signInGithub)} disabled={authBusy || loading}>
              <GitHubIcon />
              <span>Продолжить с GitHub</span>
            </button>
          </div>

          <div className="auth-divider"><span>или email</span></div>

          <form className="auth-email-form" onSubmit={onEmailAuth}>
            <label className="owner-field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
            </label>
            <label className="owner-field">
              <span>Пароль</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} maxLength={128} required />
            </label>
            <button type="submit" className="ig-btn primary auth-submit" disabled={authBusy || loading}>
              <MailIcon />
              <span>{authBusy ? '...' : (authMode === 'signup' ? 'Создать аккаунт' : 'Войти по email')}</span>
            </button>
          </form>

          <button type="button" className="auth-switch" onClick={() => { setAuthMode((m) => m === 'signup' ? 'login' : 'signup'); setAuthMsg(''); setError(''); }}>
            {authMode === 'signup' ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Регистрация'}
          </button>

          {loading ? <p className="panel-text">Загрузка...</p> : null}
          {authMsg ? <p className="panel-text auth-msg" role="status">{authMsg}</p> : null}
          {error ? <p className="owner-error" role="status">{error}</p> : null}
        </div>
      )}

      {!user && tab === 'profile' && (
        <div className="panel profile-guest-panel">
          <Avatar url={null} name="Профиль" size={72} />
          <div>
            <p className="panel-title">Ваш профиль</p>
            <p className="panel-text">
              {loading ? 'Проверяем сессию…' : 'Войдите, чтобы открыть и настроить профиль.'}
            </p>
          </div>
          {!loading ? <button type="button" className="ig-btn primary" onClick={onOpenAuth}>Войти</button> : null}
        </div>
      )}

      {!user && tab !== 'auth' && tab !== 'profile' && (
        <div className="panel note-panel">
          <p className="panel-title">Раздел сообщества</p>
          <p className="panel-text">Войдите, чтобы открыть чат и личные сообщения.</p>
          <button type="button" className="ig-btn primary" onClick={onOpenAuth}>Войти</button>
        </div>
      )}

      {supabaseConfigured && user && (
        <div className="community-layout">
          <div className="community-tabs">
            <button type="button" className={`filter-chip ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>Профиль</button>
            <button type="button" className={`filter-chip ${tab === 'forum' ? 'active' : ''}`} onClick={() => setTab('forum')}>Общий чат</button>
            <button type="button" className={`filter-chip ${tab === 'dm' ? 'active' : ''}`} onClick={() => { setTab('dm'); if (!conversations.length) loadConversations(); }}>Личные сообщения</button>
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
                            <Media url={m.display_media_url} type={m.media_type} unavailable={!!m.media_url} />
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
            profile.localOnly ? (
              <div className="panel profile-unavailable">
                <div className="profile-head">
                  <Avatar url={profile.avatar_url} name={profile.display_name || profile.username} size={72} />
                  <div className="profile-head-meta">
                    <p className="profile-display">{profile.display_name || 'Пользователь'}</p>
                    <p className="profile-username">@{profile.username || 'user'}</p>
                  </div>
                </div>
                <p className="panel-text">Профиль загружен временно. Таблица profiles недоступна, редактирование отключено.</p>
              </div>
            ) : (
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

              {isOwner ? (
                <div className="profile-media-row">
                  <label className="ig-btn">
                    Аватар
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value=''; if (f) uploadProfileImage(f, 'avatars', 'avatar_url'); }} />
                  </label>
                  <label className="ig-btn">
                    Баннер
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value=''; if (f) uploadProfileImage(f, 'banners', 'banner_url'); }} />
                  </label>
                </div>
              ) : null}
              {profileMsg ? <p className="panel-text">{profileMsg}</p> : null}
            </div>
            )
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
