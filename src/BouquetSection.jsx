import React, { useEffect, useRef, useState } from 'react';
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

const CODE_CHARS = ['.', ':', ',', ';', '-', '+', '=', '*', '{', '}', '(', ')', '[', ']', '/', '#'];
const AUDIO_FILE = `/audio/${encodeURIComponent('My Moon My Man (Cover) (www.lightaudio.ru).mp3')}`;

// Плавные кривые (ease) без резких рывков
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// Определяем параметры цветов в букете
const FLOWERS = [
  { angle: -0.52, dist: 1.05, r: 46, hue: [232, 108, 138], delay: 4.4, petals: 6, speed: 0.9 },
  { angle: -0.26, dist: 1.18, r: 54, hue: [244, 152, 168], delay: 4.8, petals: 7, speed: 1.0 },
  { angle: 0.0, dist: 1.24, r: 60, hue: [255, 206, 176], delay: 5.2, petals: 8, speed: 0.85 },
  { angle: 0.25, dist: 1.16, r: 52, hue: [235, 118, 146], delay: 5.6, petals: 7, speed: 0.95 },
  { angle: 0.5, dist: 1.02, r: 45, hue: [214, 92, 128], delay: 6.0, petals: 6, speed: 1.05 },
  { angle: -0.35, dist: 0.88, r: 42, hue: [248, 182, 162], delay: 6.3, petals: 6, speed: 1.0 },
  { angle: -0.08, dist: 0.96, r: 48, hue: [224, 98, 132], delay: 6.7, petals: 7, speed: 0.92 },
  { angle: 0.19, dist: 0.9, r: 44, hue: [252, 198, 184], delay: 7.0, petals: 6, speed: 1.08 },
];

// Бабочки (прилетают первыми)
const BUTTERFLIES = [
  { startX: -1.2, startY: -0.6, orbitR: 1.25, speed: 0.34, phase: 0.0, delay: 0.2, color: [255, 186, 204] },
  { startX: 1.25, startY: -0.45, orbitR: 1.45, speed: -0.28, phase: 2.1, delay: 1.3, color: [255, 222, 168] },
  { startX: 0.8, startY: -1.15, orbitR: 1.05, speed: 0.4, phase: 4.3, delay: 2.3, color: [232, 152, 198] },
];

export function BouquetSection() {
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const startTimeRef = useRef(performance.now());
  const rafRef = useRef(null);

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phraseVisible, setPhraseVisible] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');

  // Плавная смена фраз «ты красивая»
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

  // Логика аудио с безопасным запуском на iPhone/Android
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
    // Пробуем автозапуск при входе
    tryPlayAudio();

    // Подстраховка: первый тап в любом месте экрана запускает музыку на мобильных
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
    startTimeRef.current = performance.now();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawGlyph = (text, x, y, color, alpha, size = 11) => {
      if (alpha <= 0.01) return;
      ctx.fillStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
      ctx.font = `${size}px "JetBrains Mono", "Fira Code", monospace`;
      ctx.fillText(text, x, y);
    };

    // Отрисовка ASCII-конуса (обёртка букета)
    const drawCone = (cx, baseY, scale, progress, breath) => {
      const p = easeOutCubic(progress);
      if (p <= 0.01) return;

      const coneH = 175 * scale * p;
      const topW = 118 * scale;
      const botW = 24 * scale;
      const stepY = 10 * scale;
      const stepX = 7.5 * scale;
      const rows = Math.floor(coneH / stepY);

      for (let r = 0; r <= rows; r++) {
        const t = r / Math.max(1, rows); // 0 = верх, 1 = низ
        const y = baseY - coneH + r * stepY;
        const halfW = (topW * (1 - t) + botW * t) * (1 + breath * 0.015);
        const cols = Math.max(2, Math.floor((halfW * 2) / stepX));

        for (let c = 0; c <= cols; c++) {
          const xNorm = cols > 0 ? (c / cols) * 2 - 1 : 0;
          const x = cx + xNorm * halfW;
          const edge = Math.abs(xNorm);
          const idx = Math.abs((r * 7 + c * 3) % CODE_CHARS.length);
          const ch = edge > 0.86 ? (xNorm < 0 ? '/' : '\\') : CODE_CHARS[idx];
          const shade = 0.45 + 0.55 * (1 - edge * 0.65);
          const col = [
            Math.floor(155 * shade),
            Math.floor(72 * shade),
            Math.floor(92 * shade),
          ];
          drawGlyph(ch, x, y, col, p * (edge > 0.8 ? 0.92 : 0.48), Math.max(8, 10.5 * scale));
        }
      }
    };

    // Отрисовка ASCII-стеблей и листьев
    const drawStems = (cx, baseY, scale, stemProg, t) => {
      const p = easeInOutCubic(stemProg);
      if (p <= 0.01) return [];

      const heads = [];
      FLOWERS.forEach((f, i) => {
        const sway = Math.sin(t * 0.8 + i * 0.9) * 5.5 * scale;
        const startX = cx + Math.sin(f.angle) * 22 * scale;
        const startY = baseY - 125 * scale;
        const len = 140 * scale * f.dist * p;

        const endX = startX + Math.sin(f.angle) * len * 0.72 + sway;
        const endY = startY - Math.cos(f.angle) * len * 0.92;

        const steps = 22;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const bx = startX + (endX - startX) * u + Math.sin(u * Math.PI) * f.angle * 16 * scale;
          const by = startY + (endY - startY) * u;
          const ch = s % 3 === 0 ? '|' : s % 3 === 1 ? '/' : ':';
          drawGlyph(ch, bx, by, [92, 168, 118], 0.78 * p, Math.max(8, 11 * scale));

          // Небольшие листья вдоль стебля
          if ((s === 8 || s === 14) && p > 0.45) {
            const side = s === 8 ? -1 : 1;
            const leafP = clamp01((p - 0.45) / 0.55);
            for (let l = 1; l <= 4; l++) {
              const lx = bx + side * l * 7.5 * scale * leafP;
              const ly = by - l * 3 * scale * leafP + Math.sin(t * 1.1 + i) * 1.5;
              drawGlyph(l === 4 ? '>' : '=', lx, ly, [106, 192, 128], 0.65 * leafP, Math.max(8, 10 * scale));
            }
          }
        }
        heads.push({ x: endX, y: endY, flower: f, index: i });
      });

      return heads;
    };

    // Отрисовка ASCII-цветка (бутон -> плавное раскрытие лепестков)
    const drawFlower = (x, y, flower, openProg, t, scale, idx) => {
      const p = easeInOutCubic(openProg);
      const radius = flower.r * scale * (0.28 + 0.72 * p);
      const swayRot = Math.sin(t * 0.65 + idx * 1.3) * 0.08;
      const cellSize = Math.max(7.5, 9.5 * scale);

      // Мягкое тёплое свечение под цветком
      const glow = ctx.createRadialGradient(x, y, 2, x, y, radius * 1.35);
      glow.addColorStop(0, `rgba(${flower.hue[0]}, ${flower.hue[1]}, ${flower.hue[2]}, ${0.22 * (0.4 + 0.6 * p)})`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Лепестки из плотных кодовых символов
      for (let pet = 0; pet < flower.petals; pet++) {
        const baseAngle = (pet / flower.petals) * Math.PI * 2 + swayRot;
        const spread = 0.25 + 0.75 * p; // сначала закрыты, потом раскрываются
        const angle = baseAngle * spread - (1 - spread) * Math.PI * 0.5;
        const petalLen = radius * (0.85 + 0.2 * Math.sin(t * 1.0 + pet + idx));

        const rings = 6;
        for (let r = 1; r <= rings; r++) {
          const u = r / rings;
          const dist = petalLen * u;
          const widthSpread = Math.sin(u * Math.PI) * (0.48 * spread + 0.14);
          const samples = Math.max(2, Math.floor(2 + u * 5 * p));

          for (let s = -samples; s <= samples; s++) {
            const subAngle = angle + (s / samples) * widthSpread;
            const px = x + Math.cos(subAngle) * dist;
            const py = y + Math.sin(subAngle) * dist * (0.88 + 0.12 * p);
            const charIdx = Math.abs(Math.floor(r * 5 + pet * 3 + s + t * 0.3) % CODE_CHARS.length);
            const ch = u > 0.8 ? '*' : CODE_CHARS[charIdx];
            const alpha = (0.35 + 0.65 * (1 - u * 0.45)) * (0.35 + 0.65 * p);
            drawGlyph(ch, px, py, flower.hue, alpha, cellSize);
          }
        }
      }

      // Светлая серединка бутона
      drawGlyph('@', x - 3, y + 3, [255, 240, 198], 0.7 + 0.3 * p, Math.max(9, 12 * scale));
    };

    // Отрисовка ASCII-бабочки (медленный прилёт и взмахи)
    const drawButterfly = (cx, cy, scale, b, t) => {
      const localT = t - b.delay;
      if (localT < 0) return;

      const arriveP = clamp01(localT / 3.4);
      const easeArr = easeInOutCubic(arriveP);

      const targetAngle = b.phase + t * b.speed;
      const targetX = cx + Math.cos(targetAngle) * 165 * b.orbitR * scale;
      const targetY = cy - 60 * scale + Math.sin(targetAngle * 1.4) * 90 * scale;

      const bx = cx + b.startX * width * 0.48 * (1 - easeArr) + (targetX - cx) * easeArr;
      const by = cy + b.startY * height * 0.42 * (1 - easeArr) + (targetY - cy) * easeArr;

      const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 4.2 + b.phase));
      const ws = 11 * scale;

      ctx.save();
      ctx.translate(bx, by);
      const alpha = Math.min(1, arriveP * 1.2);
      const col = b.color;
      // Левое и правое крылья из символов
      drawGlyph('(', -ws * flap, -2 * scale, col, alpha, Math.max(9, 12 * scale));
      drawGlyph('{', -ws * 1.65 * flap, -6 * scale, col, alpha * 0.9, Math.max(9, 12 * scale));
      drawGlyph('}', ws * 0.75 * flap, -6 * scale, col, alpha * 0.9, Math.max(9, 12 * scale));
      drawGlyph(')', ws * 0.35 * flap, -2 * scale, col, alpha, Math.max(9, 12 * scale));
      drawGlyph('|', -1, 0, [255, 245, 225], alpha, Math.max(8, 10 * scale));
      ctx.restore();
    };

    const render = (now) => {
      const elapsed = prefersReduced ? 12 : (now - startTimeRef.current) / 1000;
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const baseY = height * 0.86;
      const minDim = Math.min(width, height);
      const scale = Math.max(0.68, Math.min(1.38, minDim / 520));
      const breath = Math.sin(elapsed * 0.95);

      // Мягкий фоновый ореол
      const bgGlow = ctx.createRadialGradient(cx, height * 0.46, 10, cx, height * 0.46, minDim * 0.56);
      bgGlow.addColorStop(0, `rgba(148, 36, 64, ${0.24 + breath * 0.04})`);
      bgGlow.addColorStop(0.55, 'rgba(64, 14, 28, 0.14)');
      bgGlow.addColorStop(1, 'rgba(12, 4, 8, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // 1. Бабочки прилетают первыми (сразу и плавно)
      BUTTERFLIES.forEach((b) => drawButterfly(cx, height * 0.48, scale, b, elapsed));

      // 2. Конус и стебли проявляются с задержкой
      const coneProg = clamp01((elapsed - 1.6) / 2.6);
      drawCone(cx, baseY, scale, coneProg, breath);

      const stemProg = clamp01((elapsed - 2.3) / 2.8);
      const heads = drawStems(cx, baseY, scale, stemProg, elapsed);

      // 3. Цветы: сначала закрытые бутоны, затем плавное раскрытие
      heads.forEach(({ x, y, flower, index }) => {
        const openProg = clamp01((elapsed - flower.delay) / (3.2 / flower.speed));
        if (stemProg > 0.72) {
          drawFlower(x, y, flower, openProg, elapsed, scale, index);
        }
      });

      rafRef.current = requestAnimationFrame(render);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      } else {
        rafRef.current = requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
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

      <canvas ref={canvasRef} className="bouquet-canvas" />

      <div className="bouquet-controls">
        <button type="button" className="bouquet-btn" onClick={handleReplay} title="Повторить анимацию">
          ↻ Replay
        </button>
        <button type="button" className="bouquet-btn" onClick={toggleAudio} title="Звук">
          {isPlaying ? '🔊 Звук вкл' : '🔇 Включить звук'}
        </button>
      </div>

      {audioError && <div className="bouquet-audio-error">{audioError}</div>}

      <div className="bouquet-phrase-wrap">
        <p className={`bouquet-phrase ${phraseVisible ? 'is-visible' : ''}`}>
          {PHRASES[phraseIndex]}
        </p>
      </div>
    </section>
  );
}