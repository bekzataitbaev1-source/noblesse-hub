import { useEffect, useMemo, useRef, useState } from 'react';
import { AmbientBackground } from './AmbientBackground.jsx';
import { NoblesseLogo } from './NoblesseLogo.jsx';
import { InstagramCard } from './InstagramCard.jsx';
import { JohnDiary } from './JohnDiary.jsx';
import { EntitiesSection } from './EntitiesSection.jsx';
import { ArsenalSection } from './ArsenalSection.jsx';
import { MusicSection } from './MusicSection.jsx';
import { BouquetSection } from './BouquetSection.jsx';
import { GuideSection } from './GuideSection.jsx';
import { CreatorSection } from './CreatorSection.jsx';
import { GamesSection } from './GamesSection.jsx';
import { CommunitySection } from './CommunitySection.jsx';
import { CookieBanner } from './CookieBanner.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useSiteContent } from './lib/useSiteContent.js';
import { soundtrack } from './data/soundtrack.js';
import { supabase } from './lib/supabase.js';
import { cleanText, safePublicUrl } from './lib/contentValidation.js';
import gsap from 'gsap';

function renderLegalBody(text) {
  const blocks = String(text || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, i) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const heading = lines[0]?.startsWith('## ') ? lines[0].slice(3).trim() : null;
    const rest = heading ? lines.slice(1) : lines;
    return (
      <div className="legal-block" key={i}>
        {heading ? <h3 className="legal-heading">{heading}</h3> : null}
        {rest.map((line, j) => <p key={j}>{line.replace(/^[-*]\s+/, '• ')}</p>)}
      </div>
    );
  });
}

function LegalModal({ kind, onClose, t }) {
  if (!kind) return null;
  const isTerms = kind === 'terms';
  const title = t(isTerms ? 'legal.termsTitle' : 'legal.privacyTitle');
  const body = t(isTerms ? 'legal.termsBody' : 'legal.privacyBody');
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-panel legal-modal-panel">
        <div className="modal-head">
          <h2 className="modal-title">{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </div>
        <div className="modal-body legal-body">
          {renderLegalBody(body)}
        </div>
      </div>
    </div>
  );
}

function OwnerEditor({ t, content, save, saving, onClose }) {
  const [draft, setDraft] = useState({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setDraft({
      'brand.logoText': t('brand.logoText'),
      'brand.favicon': t('brand.favicon'),
      'home.menuBrand': t('home.menuBrand'),
      'home.menuSeries': t('home.menuSeries'),
      'home.menuCommunity': t('home.menuCommunity'),
      'home.footerInstagramUrl': t('home.footerInstagramUrl'),
      'home.footerInstagramLabel': t('home.footerInstagramLabel'),
      'legal.ownerName': t('legal.ownerName'),
      'legal.termsTitle': t('legal.termsTitle'),
      'legal.privacyTitle': t('legal.privacyTitle'),
      'legal.termsBody': t('legal.termsBody'),
      'legal.privacyBody': t('legal.privacyBody'),
    });
  }, [content, t]);

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  const onSave = async (e) => {
    e.preventDefault();
    setMsg(''); setErr('');
    const cleaned = Object.fromEntries(Object.entries(draft).map(([key, value]) => [
      key,
      cleanText(value, key.endsWith('Body') ? 50000 : key.includes('Url') || key === 'brand.favicon' ? 2048 : 300),
    ]));
    cleaned['brand.favicon'] = safePublicUrl(cleaned['brand.favicon']) || '/favicon.svg';
    cleaned['home.footerInstagramUrl'] = safePublicUrl(cleaned['home.footerInstagramUrl']) || 'https://instagram.com/7bakii';
    const { error } = await save(cleaned);
    if (error) setErr(error.message || 'Не удалось сохранить.');
    else setMsg('Сохранено.');
  };

  const fields = [
    ['brand.logoText', 'Текст логотипа (NOBLESSE)', 'input'],
    ['brand.favicon', 'Favicon / иконка (URL или /favicon.svg)', 'input'],
    ['home.menuBrand', 'Название в меню', 'input'],
    ['home.menuSeries', 'Название раздела сериала', 'input'],
    ['home.menuCommunity', 'Название раздела сообщества', 'input'],
    ['home.footerInstagramUrl', 'Ссылка Instagram (футер)', 'input'],
    ['home.footerInstagramLabel', 'Подпись Instagram (aria)', 'input'],
    ['legal.ownerName', 'Владелец (для документов)', 'input'],
    ['legal.termsTitle', 'Заголовок соглашения', 'input'],
    ['legal.termsBody', 'Текст соглашения', 'textarea'],
    ['legal.privacyTitle', 'Заголовок политики', 'input'],
    ['legal.privacyBody', 'Текст политики', 'textarea'],
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Редактирование сайта" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-panel owner-editor-panel">
        <div className="modal-head">
          <h2 className="modal-title">Редактирование сайта</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </div>
        <form className="modal-body owner-editor-body" onSubmit={onSave}>
          {fields.map(([key, label, kind]) => (
            <label className="owner-field" key={key}>
              <span>{label}</span>
              {kind === 'textarea'
                ? <textarea value={draft[key] ?? ''} onChange={(e) => set(key, e.target.value)} maxLength={key.endsWith('Body') ? 50000 : 300} rows={10} />
                : <input value={draft[key] ?? ''} onChange={(e) => set(key, e.target.value)} maxLength={key.includes('Url') || key === 'brand.favicon' ? 2048 : 300} />}
            </label>
          ))}
          {err ? <p className="owner-error" role="status">{err}</p> : null}
          {msg ? <p className="panel-text" role="status">{msg}</p> : null}
          <div className="owner-row">
            <button type="submit" className="ig-btn primary" disabled={saving}>{saving ? 'Сохранение...' : 'Сохранить в базу'}</button>
            <button type="button" className="ig-btn" onClick={onClose}>Закрыть</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const { user, isOwner } = useAuth();
  const site = useSiteContent();
  const t = site.t;

  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState('home');
  const [legal, setLegal] = useState(null);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [dmTargetId, setDmTargetId] = useState(null);
  const [ownerEditorOpen, setOwnerEditorOpen] = useState(false);
  const [introPhase, setIntroPhase] = useState(() => {
    const reduceMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reduceMotion ? 'done' : 'logo';
  });
  const logoRef = useRef(null);
  const cardRef = useRef(null);

  const audioRef = useRef(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [musicError, setMusicError] = useState('');
  const [catalogMusic, setCatalogMusic] = useState([]);
  const [musicCatalogAvailable, setMusicCatalogAvailable] = useState(false);
  const musicTracksRef = useRef(soundtrack);
  const startTrackRef = useRef(() => {});

  const reloadMusicCatalog = async () => {
    if (!supabase) { setCatalogMusic([]); setMusicCatalogAvailable(false); return; }
    try {
      const { data, error } = await supabase.from('music_items').select('id,slug,title,artist,note,status,tags,audio_url,cover_url,is_placeholder,sort_order').order('sort_order', { ascending: true });
      if (error) throw error;
      setCatalogMusic(data || []);
      setMusicCatalogAvailable(true);
    } catch {
      setCatalogMusic([]);
      setMusicCatalogAvailable(false);
    }
  };

  useEffect(() => {
    if (section === 'music') reloadMusicCatalog();
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps

  const tracks = useMemo(() => {
    if (!musicCatalogAvailable) return soundtrack;
    return catalogMusic.map((item) => ({
      id: item.slug,
      title: item.title,
      artist: item.artist || 'Noblesse Studio',
      note: item.note || '',
      src: safePublicUrl(item.audio_url),
      placeholder: !!item.is_placeholder,
    }));
  }, [catalogMusic, musicCatalogAvailable]);

  musicTracksRef.current = tracks;

  useEffect(() => { if (trackIndex >= tracks.length) setTrackIndex(0); }, [trackIndex, tracks.length]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); setLegal(null); setCookieSettingsOpen(false); setOwnerEditorOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const favicon = t('brand.favicon') || '/favicon.svg';
    let link = document.querySelector("link[rel~='icon']");
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = favicon;
    document.title = t('brand.logoText') || 'NOBLESSE';
  }, [t]);

  useEffect(() => {
    if (introPhase !== 'logo') return undefined;
    const logo = logoRef.current;
    if (!logo) {
      setIntroPhase('rest');
      return undefined;
    }

    gsap.set(logo, { autoAlpha: 0, y: 14, scale: 0.985 });
    const tween = gsap.to(logo, {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      duration: 1.7,
      ease: 'power2.inOut',
      onComplete: () => setIntroPhase('rest'),
    });
    return () => tween.kill();
  }, [introPhase]);

  useEffect(() => {
    if (introPhase !== 'rest') return undefined;
    const rest = [cardRef.current, ...document.querySelectorAll('[data-intro-rest]')]
      .filter((element, index, list) => element && list.indexOf(element) === index);

    if (!rest.length) {
      setIntroPhase('done');
      return undefined;
    }

    gsap.set(rest, { autoAlpha: 0, y: 10 });
    const tween = gsap.to(rest, {
      autoAlpha: 1,
      y: 0,
      duration: 0.8,
      stagger: 0.08,
      ease: 'power2.out',
      onComplete: () => setIntroPhase('done'),
    });
    return () => tween.kill();
  }, [introPhase]);

  const startTrack = (index) => {
    const audio = audioRef.current;
    const track = tracks[index];
    if (!audio || !track?.src) {
      setPlaying(false);
      setMusicError('Трек недоступен.');
      return;
    }

    if (audio.getAttribute('src') !== track.src) {
      audio.src = track.src;
      audio.load();
      setCurrentTime(0);
      setDuration(0);
    }
    setTrackIndex(index);
    setMusicError('');

    const playRequest = audio.play();
    if (playRequest && typeof playRequest.then === 'function') {
      playRequest
        .then(() => setPlaying(true))
        .catch((error) => {
          setPlaying(false);
          setMusicError(error?.name === 'NotAllowedError'
            ? 'Нажмите «Играть», чтобы разрешить воспроизведение.'
            : `Не удалось запустить трек: ${track.src}`);
        });
    } else {
      setPlaying(true);
    }
  };
  startTrackRef.current = startTrack;

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => { setDuration(audio.duration || 0); setMusicError(''); };
    const onEnd = () => {
      const currentTracks = musicTracksRef.current;
      if (!currentTracks.length) { setPlaying(false); return; }
      const currentIndex = currentTracks.findIndex((track) => track.src === audio.getAttribute('src'));
      if (currentIndex < 0 || currentTracks[currentIndex]?.placeholder) { setPlaying(false); return; }
      startTrackRef.current((currentIndex + 1) % currentTracks.length);
    };
    const onError = () => {
      setPlaying(false);
      setMusicError(`Не удалось загрузить трек: ${audio.getAttribute('src') || 'неизвестный путь'}`);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('error', onError);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePlay = () => {
    const audio = audioRef.current;
    if (playing && audio) {
      audio.pause();
      setPlaying(false);
      return;
    }
    startTrack(trackIndex);
  };

  const playTrack = (index) => {
    if (index === trackIndex && playing) {
      audioRef.current?.pause();
      setPlaying(false);
      return;
    }
    startTrack(index);
  };

  const selectTrack = (index) => {
    if (!tracks.length || index < 0 || index >= tracks.length) return;
    if (playing) startTrack(index);
    else {
      setTrackIndex(index);
      setCurrentTime(0);
      setDuration(0);
      setMusicError('');
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
    }
  };

  const seek = (value) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Number(value);
    setCurrentTime(Number(value));
  };
  const prevTrack = () => { if (tracks.length) selectTrack((trackIndex - 1 + tracks.length) % tracks.length); };
  const nextTrack = () => { if (tracks.length) selectTrack((trackIndex + 1) % tracks.length); };

  const openSection = (id) => {
    setSection(id);
    setMenuOpen(false);
    if (id === 'home') {
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else {
      window.location.hash = id;
    }
    window.requestAnimationFrame(() => {
      if (id === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const map = { entities: 'entities', arsenal: 'arsenal', diary: 'diary', guide: 'guide', music: 'music', bouquet: 'bouquet', games: 'games', creator: 'creator', chat: 'chat', profile: 'profile', dm: 'dm', auth: 'auth' };
      const el = document.getElementById(map[id] || id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  useEffect(() => {
    const allowed = new Set(['home', 'entities', 'arsenal', 'diary', 'guide', 'music', 'bouquet', 'games', 'creator', 'chat', 'profile', 'dm', 'auth']);
    const applyHash = () => {
      const rawHash = (window.location.hash || '').replace('#', '').trim().toLowerCase();
      const rawPath = (window.location.pathname || '').replace(/^\/+|\/+$/g, '').trim().toLowerCase();
      const raw = allowed.has(rawHash) ? rawHash : (allowed.has(rawPath) ? rawPath : '');
      if (raw) setSection(raw);
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const openDirectMessages = (targetId) => {
    setDmTargetId(targetId || null);
    openSection('chat');
  };

  const logoText = t('brand.logoText') || 'NOBLESSE';

  return (
    <div className={`app ${introPhase !== 'done' ? `intro-${introPhase}` : ''}`}>
      <AmbientBackground />
      <audio ref={audioRef} preload="none" />

      <button type="button" className={`menu-toggle ${menuOpen ? 'open' : ''}`} aria-label="Открыть меню" aria-expanded={menuOpen} aria-controls="side-menu" onClick={() => setMenuOpen(v => !v)} data-intro-rest>
        <span /><span /><span />
      </button>

      {isOwner && (
        <button type="button" className="owner-edit-btn" onClick={() => setOwnerEditorOpen(true)} data-intro-rest aria-label="Редактировать сайт">
          Редактировать
        </button>
      )}

      <div className={`menu-scrim ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <aside id="side-menu" className={`side-menu ${menuOpen ? 'open' : ''}`} aria-label="Меню">
        <div className="side-menu-inner">
          <p className="side-menu-brand">{t('home.menuBrand') || logoText}</p>
          <nav className="side-nav" aria-label="Разделы">
            <button type="button" className={`side-link ${section === 'home' ? 'active' : ''}`} onClick={() => openSection('home')}>Главная</button>
            <div className="side-group">
              <p className="side-group-title">{t('home.menuSeries')}</p>
              <button type="button" className={`side-link sub ${section === 'entities' ? 'active' : ''}`} onClick={() => openSection('entities')}>Сущности</button>
              <button type="button" className={`side-link sub ${section === 'arsenal' ? 'active' : ''}`} onClick={() => openSection('arsenal')}>Арсенал</button>
              <button type="button" className={`side-link sub ${section === 'diary' ? 'active' : ''}`} onClick={() => openSection('diary')}>Дневник Джона</button>
            </div>
            <div className="side-group">
              <p className="side-group-title">Noblesse Studio</p>
              <button type="button" className={`side-link sub ${section === 'guide' ? 'active' : ''}`} onClick={() => openSection('guide')}>Путеводитель</button>
              <button type="button" className={`side-link sub ${section === 'music' ? 'active' : ''}`} onClick={() => openSection('music')}>Музыка</button>
              <button type="button" className={`side-link sub ${section === 'bouquet' ? 'active' : ''}`} onClick={() => openSection('bouquet')}>Букет</button>
              <button type="button" className={`side-link sub ${section === 'games' ? 'active' : ''}`} onClick={() => openSection('games')}>Игры</button>
              <button type="button" className={`side-link sub ${section === 'creator' ? 'active' : ''}`} onClick={() => openSection('creator')}>Создатель / Владелец</button>
            </div>
            <div className="side-group">
              <p className="side-group-title">{t('home.menuCommunity')}</p>
              <button type="button" className={`side-link sub ${section === 'profile' ? 'active' : ''}`} onClick={() => openSection('profile')}>Профиль</button>
              <button type="button" className={`side-link sub ${section === 'chat' ? 'active' : ''}`} onClick={() => openSection('chat')}>Общий чат</button>
              <button type="button" className={`side-link sub ${section === 'dm' ? 'active' : ''}`} onClick={() => openSection('dm')}>Личные сообщения</button>
              {!user ? <button type="button" className={`side-link sub ${section === 'auth' ? 'active' : ''}`} onClick={() => openSection('auth')}>Войти</button> : null}
            </div>
          </nav>
        </div>
      </aside>

      <main className="page" aria-label="Noblesse">
        <section className="hero">
          <div className="hero-inner">
            <div className="brand-block" ref={logoRef}>
              <NoblesseLogo text={logoText} />
            </div>
            <div className="profile-block" ref={cardRef}>
              <InstagramCard />
            </div>
          </div>
        </section>

        {section === 'entities' && <EntitiesSection />}
        {section === 'arsenal' && <ArsenalSection />}
        {section === 'diary' && <JohnDiary />}
        {section === 'guide' && <GuideSection isOwner={isOwner} user={user} />}
        {section === 'creator' && <CreatorSection isOwner={isOwner} onNavigate={openSection} />}
        {section === 'games' && <GamesSection isOwner={isOwner} user={user} />}
        {section === 'music' && (
          <MusicSection
            tracks={tracks}
            isOwner={isOwner}
            user={user}
            managedItems={catalogMusic}
            onCatalogChanged={reloadMusicCatalog}
            trackIndex={trackIndex}
            playing={playing}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            error={musicError}
            onPlayTrack={playTrack}
            onToggle={togglePlay}
            onPrev={prevTrack}
            onNext={nextTrack}
            onSeek={seek}
            onVolume={setVolume}
          />
        )}

        {section === 'bouquet' && <BouquetSection />}
        {(section === 'chat' || section === 'profile' || section === 'dm' || section === 'auth') && (
          <CommunitySection
            section={section}
            dmTargetId={dmTargetId}
            setDmTargetId={setDmTargetId}
            onOpenDM={openDirectMessages}
            onOpenProfile={() => openSection('profile')}
            onOpenAuth={() => openSection('auth')}
            onOpenTerms={() => setLegal('terms')}
            onOpenPrivacy={() => setLegal('privacy')}
          />
        )}

        <footer className="site-footer" aria-label="Низ страницы" data-intro-rest>
          <div className="footer-inner">
            <button type="button" className="footer-link" onClick={() => setLegal('terms')}>{t('legal.termsTitle')}</button>
            <button type="button" className="footer-link" onClick={() => setLegal('privacy')}>{t('legal.privacyTitle')}</button>
            <button type="button" className="footer-link" onClick={() => setCookieSettingsOpen(true)}>Cookie</button>
            <a className="footer-ig" href={t('home.footerInstagramUrl')} target="_blank" rel="noreferrer noopener" aria-label={t('home.footerInstagramLabel') || 'Instagram'}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6"/>
                <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6"/>
                <circle cx="17.3" cy="6.7" r="1" fill="currentColor"/>
              </svg>
            </a>
          </div>
        </footer>
      </main>

      <LegalModal kind={legal} onClose={() => setLegal(null)} t={t} />
      {ownerEditorOpen && isOwner && (
        <OwnerEditor t={t} content={site.content} save={site.save} saving={site.saving} onClose={() => setOwnerEditorOpen(false)} />
      )}
      <CookieBanner
        onOpenPrivacy={() => { setCookieSettingsOpen(false); setLegal('privacy'); }}
        settingsOpen={cookieSettingsOpen}
        onOpenSettings={() => setCookieSettingsOpen(true)}
        onCloseSettings={() => setCookieSettingsOpen(false)}
      />
    </div>
  );
}
