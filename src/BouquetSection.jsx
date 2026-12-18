import React, { useEffect, useRef, useState } from 'react';
import { BOUQUET_FRAME_DATA } from './bouquetFrameData.js';
import './styles.css';

const PHRASES = [
  'Ты красивая',
  'You are beautiful',
  'Eres hermosa',
  'Tu es belle',
  'Sei bellissima',
  'Du bist schön',
  'Sen güzelsin',
  'あなたは美しい',
  '당신은 아름다워요',
  '你很美',
  'أنت جميلة',
  'Сен әдемісің',
];

const AUDIO_FILE = `/audio/${encodeURIComponent('My Moon My Man (Cover) (www.lightaudio.ru).mp3')}`;

const isFullBouquetTab = () =>
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('bouquet') === 'full';

// Параметры анимации из приложенного файла.
const LOOP = true;
const SPEED = 0.6;
const STAGGER = 0.7;
const SCRAMBLE = true;
const SHIMMER = true;
const HOLD = 6;
const BRIGHT = 1.9;

const BOUQUET_PHRASES = [
  'Ты красивая', 'You are beautiful', 'Eres hermosa', 'Tu es belle',
  'Du bist schön', 'Sei bellissima', 'Você é linda', 'Сен әдемісің', 'Sen çok güzelsin',
  '你很美', 'あなたは美しい', '당신은 아름다워요', 'Είσαι όμορφη', 'Jesteś piękna', 'Je bent mooi',
  'Ти красива', 'Jsi krásná', 'Olet kaunis', 'Du är vacker', 'Ești frumoasă',
];

const COLS = 400;
const ROWS = 159;
const K = 28;
const M = 25310;
const N = COLS * ROWS;
const KT = [
  0.0, 0.1189, 0.2379, 0.425, 0.5739, 0.7595, 0.9635, 1.1721, 1.3756, 1.597, 1.7475, 1.9773,
  2.221, 2.473, 2.7296, 3.0509, 3.3637, 3.6986, 4.0396, 4.4696, 4.8448, 5.2038, 5.5394, 5.8803,
  6.2195, 6.4821, 6.8516, 7.198,
];
const DUR = KT[K - 1];
const ASPECT = COLS / (ROWS * 2);

export function BouquetSection() {
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const startRef = useRef(performance.now());
  const rafRef = useRef(null);
  const hiddenAtRef = useRef(0);
  const replayRef = useRef(null);
  const resizeRef = useRef(null);
  const zoomRef = useRef(1);

  const [zoomed, setZoomed] = useState(false);
  const [isFullTab] = useState(isFullBouquetTab);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phraseVisible, setPhraseVisible] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [renderError, setRenderError] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseVisible(false);
      setTimeout(() => {
        setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
        setPhraseVisible(true);
      }, 900);
    }, 4200);
    return () => clearInterval(interval);
  }, []);

  const tryPlayAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      setAudioError('');
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const toggleAudio = async (e) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        setAudioError('');
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setAudioError('Не удалось запустить аудио');
      }
    }
  };

  useEffect(() => {
    tryPlayAudio();
    const handleFirstInteraction = () => {
      const audio = audioRef.current;
      if (audio && audio.paused) {
        tryPlayAudio();
      }
      window.removeEventListener('pointerdown', handleFirstInteraction);
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    return () => window.removeEventListener('pointerdown', handleFirstInteraction);
  }, []);

  const handleReplay = () => {
    replayRef.current?.();
  };

  const handleZoom = () => {
    const next = !zoomed;
    setZoomed(next);
    zoomRef.current = next ? 3 : 1;
    resizeRef.current?.();
  };

  const openFullTab = () => {
    const url = new URL(window.location.href);
    const basePath = url.pathname.replace(/\/+$/, '');
    if (!basePath.endsWith('/bouquet')) url.pathname = `${basePath}/bouquet`;
    url.searchParams.set('bouquet', 'full');
    url.hash = 'bouquet';
    const next = window.open(url.toString(), '_blank');
    if (next) next.opener = null;
  };

  const handleExit = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('bouquet');
    url.hash = 'bouquet';
    window.location.assign(url.toString());
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const host = canvas.parentElement;
    if (!ctx || !host) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fullMode = isFullBouquetTab();
    if (fullMode) {
      document.body.classList.add('bouquet-full-mode');
      if (window.location.hash !== '#bouquet') window.location.hash = 'bouquet';
    }

    const styles = new Array(32768);
    const isWide = (ch) => /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch);
    const style = (k) =>
      styles[k] ||
      (styles[k] = `rgb(${((k >> 10) & 31) * 8 + 4},${((k >> 5) & 31) * 8 + 4},${(k & 31) * 8 + 4})`);
    const hash = (n) => {
      const x = Math.sin(n * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    let W = 0;
    let H = 0;
    let cw = 0;
    let lh = 0;
    let fs = 0;
    let dpr = 2;
    let cellIdx;
    let P;
    let glyph;
    let wide;
    let lut;
    let first;
    let jit;
    let SC;
    let disposed = false;
    let loaded = false;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const fit = fullMode
        ? Math.min(rect.width, rect.height * ASPECT)
        : Math.max(rect.width, rect.height * ASPECT);
      W = fit * zoomRef.current;
      H = W / ASPECT;
      cw = W / COLS;
      lh = cw * 2;
      fs = cw / 0.6;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      host.scrollLeft = Math.max(0, (W - rect.width) / 2);
      host.scrollTop = Math.max(0, (H - rect.height) / 2);
      if (loaded && prefersReduced) {
        const play = (DUR + STAGGER) / SPEED;
        draw(ctx, DUR + STAGGER, play, 1);
      }
    };

    const buildText = () => {
      const tok = (n) => {
        const w = n % 2 === 0 ? 'Amina' : BOUQUET_PHRASES[(n >> 1) % BOUQUET_PHRASES.length];
        return Array.from(w.replace(/ /g, '·') + '·');
      };
      glyph = new Array(M);
      wide = new Uint8Array(M);
      let counter = 0;
      let cur = [];
      let pos = 0;
      let prev = -2;
      for (let m = 0; m < M; m++) {
        const i = cellIdx[m];
        if (i !== prev + 1 || i % COLS === 0) {
          cur = tok(counter++);
          pos = 0;
        }
        if (pos >= cur.length) {
          cur = tok(counter++);
          pos = 0;
        }
        glyph[m] = cur[pos++];
        wide[m] = isWide(glyph[m]) ? 1 : 0;
        prev = i;
      }
    };

    const buildExtras = () => {
      const R = 60;
      const n = Math.ceil((DUR + 2) * R) + 2;
      lut = new Uint8Array(n);
      for (let i = 0, a = 0; i < n; i++) {
        const tt = i / R;
        while (a < K - 2 && KT[a + 1] <= tt) a++;
        lut[i] = a;
      }
      first = new Float32Array(M);
      jit = new Float32Array(M);
      for (let m = 0; m < M; m++) {
        jit[m] = hash(m + 1);
        first[m] = DUR;
        for (let k = 0; k < K; k++) {
          const q = P[k * M + m];
          if (Math.max((q >> 10) & 31, (q >> 5) & 31, q & 31) >= 3) {
            first[m] = KT[k];
            break;
          }
        }
      }
      SC = Array.from('AaMmIiNnAmina·:;+*<>=-_/|ТыкрасиваYouBeautifulEresTuBelle');
    };

    const load = async () => {
      const bin = Uint8Array.from(atob(BOUQUET_FRAME_DATA), (c) => c.charCodeAt(0));
      const ds = new DecompressionStream('deflate');
      const u = new Uint8Array(
        await new Response(new Blob([bin]).stream().pipeThrough(ds)).arrayBuffer()
      );
      const mb = Math.ceil(N / 8);
      cellIdx = new Uint32Array(M);
      let m = 0;
      for (let i = 0; i < N; i++) {
        if (u[i >> 3] & (128 >> (i & 7))) cellIdx[m++] = i;
      }
      const hi = u.subarray(mb, mb + K * M);
      const lo = u.subarray(mb + K * M, mb + 2 * K * M);
      P = new Uint16Array(K * M);
      for (let k = 0; k < K; k++) {
        for (let j = 0; j < M; j++) {
          const o = k * M + j;
          if (k) {
            hi[o] = (hi[o] + hi[o - M]) & 255;
            lo[o] = (lo[o] + lo[o - M]) & 255;
          }
          P[o] = (hi[o] << 8) | lo[o];
        }
      }
      buildText();
      buildExtras();
    };

    const draw = (g, t, rt, master) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = master;
      g.font = `bold ${fs}px "Courier New", ui-monospace, monospace`;
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      const sw = ((rt * 0.2) % 1.6) - 0.3;
      const tick = Math.floor(rt * 14);
      let last = -1;
      for (let m = 0; m < M; m++) {
        let tc = t - jit[m] * STAGGER;
        if (tc <= 0) continue;
        if (tc > DUR) tc = DUR;
        const a = lut[Math.min(lut.length - 1, (tc * 60) | 0)];
        let f = (tc - KT[a]) / (KT[a + 1] - KT[a]);
        f = f < 0 ? 0 : f > 1 ? 1 : f;
        f = f * f * (3 - 2 * f);
        const p0 = P[a * M + m];
        const p1 = P[(a + 1) * M + m];
        const i = cellIdx[m];
        const c = i % COLS;
        const row = (i / COLS) | 0;
        let mul = BRIGHT;
        if (SHIMMER) {
          const dd = (c / COLS + (row / ROWS) * 0.5) / 1.5;
          const x = (dd - sw) / 0.07;
          mul *= 0.9 + 0.1 * Math.sin(rt * 2.1 + jit[m] * 40) + 0.55 * Math.exp(-x * x);
        }
        const r = (((p0 >> 10) & 31) * (1 - f) + ((p1 >> 10) & 31) * f) * 8 * mul;
        const gg = (((p0 >> 5) & 31) * (1 - f) + ((p1 >> 5) & 31) * f) * 8 * mul;
        const b = ((p0 & 31) * (1 - f) + (p1 & 31) * f) * 8 * mul;
        if (r < 20 && gg < 20 && b < 20) continue;
        const key =
          ((Math.min(255, r) >> 3) << 10) |
          ((Math.min(255, gg) >> 3) << 5) |
          (Math.min(255, b) >> 3);
        if (key !== last) {
          g.fillStyle = style(key);
          last = key;
        }
        let ch = glyph[m];
        let wd = wide[m];
        if (SCRAMBLE) {
          const age = tc - first[m];
          if (age < 0.35 + 0.5 * ((jit[m] * 7.3) % 1)) {
            ch = SC[((((m * 7 + tick) * 2654435761) >>> 0) % SC.length)];
            wd = 0;
          }
        }
        if (wd) g.fillText(ch, (c + 0.5) * cw, (row + 0.5) * lh, cw * 1.3);
        else g.fillText(ch, (c + 0.5) * cw, (row + 0.5) * lh);
      }
      g.globalAlpha = 1;
    };

    const frame = (now) => {
      let rt = (now - startRef.current) / 1000;
      let master = 1;
      const play = (DUR + STAGGER) / SPEED;
      const cyc = play + HOLD + 1;
      if (LOOP) rt %= cyc;
      else rt = Math.min(rt, play + HOLD);
      if (rt > play + HOLD) master = 1 - (rt - play - HOLD);
      draw(ctx, Math.min(rt * SPEED, DUR + STAGGER), rt, master);
      if (!disposed && !document.hidden) rafRef.current = requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(frame);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = performance.now();
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      } else {
        if (hiddenAtRef.current) {
          startRef.current += performance.now() - hiddenAtRef.current;
          hiddenAtRef.current = 0;
        }
        if (loaded) {
          if (prefersReduced) {
            const play = (DUR + STAGGER) / SPEED;
            draw(ctx, DUR + STAGGER, play, 1);
          } else {
            startLoop();
          }
        }
      }
    };

    resizeRef.current = resize;

    replayRef.current = () => {
      startRef.current = performance.now();
      setRenderError('');
      if (loaded) {
        if (prefersReduced) {
          const play = (DUR + STAGGER) / SPEED;
          draw(ctx, DUR + STAGGER, play, 1);
        } else {
          startLoop();
        }
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);

    load()
      .then(() => {
        if (disposed) return;
        loaded = true;
        resize();
        startRef.current = performance.now();
        if (prefersReduced) {
          const play = (DUR + STAGGER) / SPEED;
          draw(ctx, DUR + STAGGER, play, 1);
        } else {
          startLoop();
        }
      })
      .catch(() => {
        if (!disposed) setRenderError('Не удалось загрузить букет');
      });

    return () => {
      disposed = true;
      loaded = false;
      resizeRef.current = null;
      replayRef.current = null;
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (fullMode) document.body.classList.remove('bouquet-full-mode');
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  return (
    <section className="bouquet-section" aria-label="Bouquet">
      <audio
        ref={audioRef}
        src={AUDIO_FILE}
        loop
        playsInline
        preload="auto"
        onError={() => setAudioError('Аудиофайл не найден')}
      />

      <div className="bouquet-stage">
        <canvas ref={canvasRef} className="bouquet-canvas" />
      </div>

      <div className="bouquet-controls">
        <button type="button" className="bouquet-btn" onClick={handleReplay} title="Повторить анимацию">
          ↻ Replay
        </button>
        <button type="button" className="bouquet-btn" onClick={toggleAudio} title="Звук">
          {isPlaying ? '🔊 Звук вкл' : '🔇 Включить звук'}
        </button>
        <button type="button" className={`bouquet-btn ${zoomed ? 'is-active' : ''}`} onClick={handleZoom} title="Увеличить текст букета">
          {zoomed ? '− Свернуть' : '⛶ Приблизить'}
        </button>
        <button type="button" className="bouquet-btn" onClick={openFullTab} title="Открыть весь букет в отдельной вкладке">
          ⧉ Весь цветок
        </button>
        {isFullTab && (
          <button type="button" className="bouquet-btn" onClick={handleExit} title="Выйти из отдельной вкладки">
            × Выйти
          </button>
        )}
      </div>

      {(audioError || renderError) && (
        <div className="bouquet-audio-error">{audioError || renderError}</div>
      )}

      <div className="bouquet-phrase-wrap">
        <p className={`bouquet-phrase ${phraseVisible ? 'is-visible' : ''}`}>
          {PHRASES[phraseIndex]}
        </p>
      </div>
    </section>
  );
}
