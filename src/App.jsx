import { useEffect, useRef, useState } from 'react';
import { AmbientBackground } from './AmbientBackground.jsx';
import { NoblesseLogo } from './NoblesseLogo.jsx';
import { InstagramCard } from './InstagramCard.jsx';
import { JohnDiary } from './JohnDiary.jsx';
import { EntitiesSection } from './EntitiesSection.jsx';
import { ArsenalSection } from './ArsenalSection.jsx';
import { MusicSection } from './MusicSection.jsx';
import { CommunitySection } from './CommunitySection.jsx';
import { CookieBanner } from './CookieBanner.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useSiteContent } from './lib/useSiteContent.js';
import { soundtrack } from './data/soundtrack.js';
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
    const { error } = await save(draft);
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
                ? <textarea value={draft[key] ?? ''} onChange={(e) => set(key, e.target.value)} rows={10} />
                : <input value={draft[key] ?? ''} onChange={(e) => set(key, e.target.value)} />}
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
    const track = soundtrack[index];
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

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => { setDuration(audio.duration || 0); setMusicError(''); };
    const onEnd = () => {
      const currentIndex = soundtrack.findIndex((track) => track.src === audio.getAttribute('src'));
      startTrack((currentIndex + 1 + soundtrack.length) % soundtrack.length);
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
  const prevTrack = () => selectTrack((trackIndex - 1 + soundtrack.length) % soundtrack.length);
  const nextTrack = () => selectTrack((trackIndex + 1) % soundtrack.length);

  const openSection = (id) => {
    setSection(id);
    setMenuOpen(false);
    window.requestAnimationFrame(() => {
      if (id === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const map = { entities: 'entities', arsenal: 'arsenal', diary: 'diary', music: 'music', chat: 'chat', profile: 'profile' };
      const el = document.getElementById(map[id] || id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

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
              <button type="button" className={`side-link sub ${section === 'music' ? 'active' : ''}`} onClick={() => openSection('music')}>Музыка</button>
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
        {section === 'music' && (
          <MusicSection
            tracks={soundtrack}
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
        {(section === 'chat' || section === 'profile' || section === 'dm' || section === 'auth') && (
          <CommunitySection
            section={section}
            dmTargetId={dmTargetId}
            setDmTargetId={setDmTargetId}
            onOpenDM={openDirectMessages}
            onOpenProfile={() => openSection('profile')}
            onOpenAuth={() => openSection('auth')}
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
