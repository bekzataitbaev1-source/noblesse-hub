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
import { soundtrack } from './data/soundtrack.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function LegalModal({ kind, onClose }) {
  if (!kind) return null;
  const isTerms = kind === 'terms';
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={isTerms ? 'Пользовательское соглашение' : 'Политика конфиденциальности'} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-panel">
        <div className="modal-head">
          <h2 className="modal-title">{isTerms ? 'Пользовательское соглашение' : 'Политика конфиденциальности'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </div>
        <div className="modal-body">
          {isTerms ? (
            <>
              <p>Используя сайт Noblesse, вы соглашаетесь с правилами ниже.</p>
              <p>1. Сайт предоставляется «как есть» и носит информационный/фанатский характер.</p>
              <p>2. Материалы раздела о сериале собраны для фанатского ознакомления. Права на произведение принадлежат правообладателям.</p>
              <p>3. Пользователь не размещает незаконный контент и не нарушает работу сайта.</p>
              <p>4. Содержание сайта может изменяться без предварительного уведомления.</p>
              <p>5. По вопросам работы сайта используйте контакты, указанные в профиле.</p>
            </>
          ) : (
            <>
              <p>Какие данные обрабатывает сайт Noblesse.</p>
              <p>1. Данные профиля владельца (счётчики, ссылки, цитата), которые он вводит вручную, хранятся только в вашем браузере (localStorage) и не отправляются на сервер этим сайтом.</p>
              <p>2. PIN владельца проверяется локально в браузере и предназначен только для ограничения доступа к редактированию на этом устройстве.</p>
              <p>3. При включённой интеграции Supabase (вход через Google, чат, профиль) данные аккаунта и сообщения обрабатываются Supabase по его правилам и настройкам проекта.</p>
              <p>4. Cookie/localStorage используются для работы настроек сайта и сохранения выбора cookie.</p>
              <p>5. Микрофон/камера/файлы запрашиваются браузером только после действия пользователя (запись голосового, выбор фото/видео).</p>
              <p>6. Очистка данных браузера удаляет локально сохранённые настройки профиля.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { profile: authProfile } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState('home'); // home | entities | arsenal | diary | music | chat | profile
  const [legal, setLegal] = useState(null);
  const [dmTargetId, setDmTargetId] = useState(null);
  const heroRef = useRef(null);
  const logoRef = useRef(null);
  const cardRef = useRef(null);

  // music (persistent)
  const audioRef = useRef(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [musicError, setMusicError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); setLegal(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!heroRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      if (reduce) return;
      gsap.set([logoRef.current, cardRef.current], { willChange: 'transform, opacity' });
      gsap.to(logoRef.current, {
        y: -90,
        opacity: 0.15,
        scale: 0.94,
        ease: 'none',
        scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.6 }
      });
      gsap.to(cardRef.current, {
        y: 140,
        opacity: 0,
        scale: 0.96,
        ease: 'none',
        scrollTrigger: { trigger: heroRef.current, start: 'top top', end: '70% top', scrub: 0.6 }
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  // audio wiring
  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrentTime(a.currentTime || 0);
    const onMeta = () => { setDuration(a.duration || 0); setMusicError(''); };
    const onEnd = () => { setTrackIndex((i) => (i + 1) % soundtrack.length); };
    const onErr = () => { setMusicError('Файл недоступен.'); setPlaying(false); };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnd);
    a.addEventListener('error', onErr);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('ended', onEnd);
      a.removeEventListener('error', onErr);
    };
  }, []);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.load();
    setCurrentTime(0);
    setDuration(0);
    setMusicError('');
    if (playing) {
      const p = a.play();
      if (p && p.catch) p.catch(() => setPlaying(false));
    }
  }, [trackIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else {
      const p = a.play();
      if (p && p.then) p.then(() => { setPlaying(true); setMusicError(''); }).catch(() => { setPlaying(false); setMusicError('Файл недоступен.'); });
      else setPlaying(true);
    }
  };
  const playTrack = (idx) => {
    if (idx === trackIndex) { togglePlay(); return; }
    setTrackIndex(idx);
    setPlaying(true);
    setTimeout(() => { const a = audioRef.current; if (a) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } }, 0);
  };
  const seek = (v) => { const a = audioRef.current; if (!a) return; a.currentTime = Number(v); setCurrentTime(Number(v)); };
  const prevTrack = () => setTrackIndex((i) => (i - 1 + soundtrack.length) % soundtrack.length);
  const nextTrack = () => setTrackIndex((i) => (i + 1) % soundtrack.length);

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

  return (
    <div className="app">
      <AmbientBackground />
      <audio ref={audioRef} src={soundtrack[trackIndex]?.src} preload="metadata" />

      <button type="button" className={`menu-toggle ${menuOpen ? 'open' : ''}`} aria-label="Открыть меню" aria-expanded={menuOpen} aria-controls="side-menu" onClick={() => setMenuOpen(v => !v)}>
        <span /><span /><span />
      </button>

      <div className={`menu-scrim ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <aside id="side-menu" className={`side-menu ${menuOpen ? 'open' : ''}`} aria-label="Меню">
        <div className="side-menu-inner">
          <p className="side-menu-brand">NOBLESSE</p>
          <nav className="side-nav" aria-label="Разделы">
            <button type="button" className={`side-link ${section === 'home' ? 'active' : ''}`} onClick={() => openSection('home')}>Главная</button>
            <div className="side-group">
              <p className="side-group-title">Любимый сериал владельца: Сверхъестественное</p>
              <button type="button" className={`side-link sub ${section === 'entities' ? 'active' : ''}`} onClick={() => openSection('entities')}>Сущности</button>
              <button type="button" className={`side-link sub ${section === 'arsenal' ? 'active' : ''}`} onClick={() => openSection('arsenal')}>Арсенал</button>
              <button type="button" className={`side-link sub ${section === 'diary' ? 'active' : ''}`} onClick={() => openSection('diary')}>Дневник Джона</button>
              <button type="button" className={`side-link sub ${section === 'music' ? 'active' : ''}`} onClick={() => openSection('music')}>Музыка</button>
            </div>
            <div className="side-group">
              <p className="side-group-title">Сообщество</p>
              <button type="button" className={`side-link sub ${section === 'chat' ? 'active' : ''}`} onClick={() => openSection('chat')}>Обсуждение</button>
              <button type="button" className={`side-link sub ${section === 'profile' ? 'active' : ''}`} onClick={() => openSection('profile')}>{authProfile ? 'Профиль' : 'Вход'}</button>
            </div>
          </nav>
        </div>
      </aside>

      <main className="page" aria-label="Noblesse">
        <section className="hero" ref={heroRef}>
          <div className="hero-inner">
            <div className="brand-block" ref={logoRef}>
              <NoblesseLogo />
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
        {(section === 'chat' || section === 'profile') && (
          <CommunitySection
            section={section}
            dmTargetId={dmTargetId}
            setDmTargetId={setDmTargetId}
            onOpenDM={openDirectMessages}
            onOpenProfile={() => openSection('profile')}
          />
        )}

        <footer className="site-footer" aria-label="Низ страницы">
          <div className="footer-inner">
            <button type="button" className="footer-link" onClick={() => setLegal('terms')}>Пользовательское соглашение</button>
            <button type="button" className="footer-link" onClick={() => setLegal('privacy')}>Политика конфиденциальности</button>
            <a className="footer-ig" href="https://instagram.com/7bakii" target="_blank" rel="noreferrer noopener" aria-label="Instagram 7bakii">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6"/>
                <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6"/>
                <circle cx="17.3" cy="6.7" r="1" fill="currentColor"/>
              </svg>
            </a>
          </div>
        </footer>
      </main>

      <LegalModal kind={legal} onClose={() => setLegal(null)} />
      <CookieBanner onOpenPrivacy={() => setLegal('privacy')} />
    </div>
  );
}
