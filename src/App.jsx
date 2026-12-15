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
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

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
  const { profile: authProfile, isOwner } = useAuth();
  const site = useSiteContent();
  const t = site.t;

  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState('home');
  const [legal, setLegal] = useState(null);
  const [dmTargetId, setDmTargetId] = useState(null);
  const [ownerEditorOpen, setOwnerEditorOpen] = useState(false);
  const [introReady, setIntroReady] = useState(false);
  const heroRef = useRef(null);
  const logoRef = useRef(null);
  const cardRef = useRef(null);
  const introRanRef = useRef(false);

  const audioRef = useRef(null);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [musicError, setMusicError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); setLegal(null); setOwnerEditorOpen(false); } };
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
    if (introRanRef.current) return;
    introRanRef.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const logo = logoRef.current;
    const card = cardRef.current;
    const rest = Array.from(document.querySelectorAll('[data-intro-rest]'));
    if (reduce || !logo) {
      setIntroReady(true);
      return;
    }
    gsap.set(logo, { opacity: 0, y: 16, scale: 0.985 });
    gsap.set(rest, { opacity: 0, y: 10 });
    if (card) gsap.set(card, { opacity: 0, y: 18 });
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
    tl.to(logo, { opacity: 1, y: 0, scale: 1, duration: 0.9 });
    tl.to(rest, { opacity: 1, y: 0, duration: 0.55, stagger: 0.06 }, '-=0.15');
    if (card) tl.to(card, { opacity: 1, y: 0, duration: 0.7 }, '-=0.35');
    tl.add(() => setIntroReady(true));
    return () => tl.kill();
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
  }, [introReady]);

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

  const logoText = t('brand.logoText') || 'NOBLESSE';

  return (
    <div className="app">
      <AmbientBackground />
      <audio ref={audioRef} src={soundtrack[trackIndex]?.src} preload="metadata" />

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
            <button type="button" className="footer-link" onClick={() => setLegal('terms')}>{t('legal.termsTitle')}</button>
            <button type="button" className="footer-link" onClick={() => setLegal('privacy')}>{t('legal.privacyTitle')}</button>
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
      <CookieBanner onOpenPrivacy={() => setLegal('privacy')} />
    </div>
  );
}
