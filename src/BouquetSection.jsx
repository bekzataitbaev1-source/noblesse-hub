import { useEffect, useRef, useState } from 'react';

const PHRASES = [
  'You are beautiful',
  'You are the most beautiful',
  'You make the dark feel warm',
  'Every moment with you blooms',
  'My moon, my heart, my calm',
];

const AUDIO_FILE = 'FINNEAS — My Moon My Man (Cover) (www.lightaudio.ru).mp3';
const AUDIO_SRC = `/audio/${encodeURIComponent(AUDIO_FILE)}`;
const FLOWER_CHARS = ['A', 'm', 'i', 'n', 'a', '.', ':', ',', '-', '=', '+', '*', '#', '%', '@'];

function makeBouquet(width, height) {
  const cx = width * 0.68;
  const cy = height * 0.58;
  const points = [];
  const name = 'Amina';
  const petalLayers = [
    { count: 26, radius: 34, spread: 16, color: '#ffb7c7', size: 18 },
    { count: 34, radius: 58, spread: 18, color: '#ff5f7e', size: 17 },
    { count: 42, radius: 86, spread: 22, color: '#b61f3f', size: 16 },
  ];

  petalLayers.forEach((layer, layerIndex) => {
    for (let i = 0; i < layer.count; i += 1) {
      const a = (Math.PI * 2 * i) / layer.count + layerIndex * 0.18;
      const r = layer.radius + (Math.random() - 0.5) * layer.spread;
      points.push({
        kind: 'petal',
        char: name[i % name.length],
        homeX: cx + Math.cos(a) * r,
        homeY: cy + Math.sin(a) * r * 0.88,
        x: cx,
        y: cy + 80,
        vx: 0,
        vy: 0,
        size: layer.size + Math.random() * 3,
        color: layer.color,
        alpha: 0.92,
        delay: 120 + i * 10 + layerIndex * 120,
        angle: a,
      });
    }
  });

  for (let i = 0; i < 70; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = 18 + Math.random() * 95;
    points.push({
      kind: 'spark',
      char: FLOWER_CHARS[Math.floor(Math.random() * FLOWER_CHARS.length)],
      homeX: cx + Math.cos(a) * r,
      homeY: cy + Math.sin(a) * r * 0.9,
      x: cx,
      y: cy + 60,
      vx: 0,
      vy: 0,
      size: 12 + Math.random() * 6,
      color: i % 3 === 0 ? '#ffd7df' : i % 3 === 1 ? '#ff7f98' : '#d44a67',
      alpha: 0.75,
      delay: 220 + Math.random() * 700,
      angle: a,
    });
  }

  const stemTop = cy + 28;
  const stemBottom = height * 0.93;
  for (let i = 0; i < 28; i += 1) {
    const t = i / 27;
    points.push({
      kind: 'stem',
      char: i % 2 === 0 ? '|' : ':',
      homeX: cx + Math.sin(t * 2.4) * 5,
      homeY: stemTop + (stemBottom - stemTop) * t,
      x: cx,
      y: stemBottom,
      vx: 0,
      vy: 0,
      size: 16,
      color: '#8f5a66',
      alpha: 0.9,
      delay: i * 12,
      angle: 0,
    });
  }

  for (let i = 0; i < 18; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = 0.35 + (i / 18) * 0.35;
    points.push({
      kind: 'leaf',
      char: name[i % name.length],
      homeX: cx + side * (18 + (i % 5) * 7) + Math.sin(i) * 4,
      homeY: stemTop + (stemBottom - stemTop) * t + (i % 3) * 4,
      x: cx,
      y: stemBottom,
      vx: 0,
      vy: 0,
      size: 14,
      color: side < 0 ? '#c86a7d' : '#a9485f',
      alpha: 0.85,
      delay: 260 + i * 18,
      angle: side,
    });
  }

  return { cx, cy, points };
}

function makeButterfly(width, height) {
  const wing = [];
  const rows = 9;
  const cols = 7;
  for (let y = -rows; y <= rows; y += 1) {
    for (let x = 1; x <= cols; x += 1) {
      const nx = x / cols;
      const ny = y / rows;
      const edge = Math.pow(nx, 0.7) + Math.abs(ny) * 0.85;
      if (edge > 1.05) continue;
      const glyph = Math.abs(ny) < 0.18 ? '*' : edge < 0.55 ? '@' : edge < 0.8 ? '+' : '.';
      wing.push({ x, y, glyph, edge });
    }
  }
  return {
    x: width * 0.16,
    y: height * 0.3,
    tx: width * 0.16,
    ty: height * 0.3,
    vx: 0,
    vy: 0,
    wing,
    t: 0,
    landed: false,
  };
}

export function BouquetSection() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const stateRef = useRef(null);

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phraseVisible, setPhraseVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [audioNote, setAudioNote] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const id = window.setInterval(() => {
      setPhraseVisible(false);
      window.setTimeout(() => {
        setPhraseIndex((i) => (i + 1) % PHRASES.length);
        setPhraseVisible(true);
      }, 380);
    }, 3400);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onPlay = () => { setPlaying(true); setAudioNote(''); };
    const onPause = () => setPlaying(false);
    const onError = () => {
      setPlaying(false);
      setAudioNote(`Audio file missing. Copy the MP3 to public/audio/${AUDIO_FILE}`);
    };
    const onCanPlay = () => setAudioNote('');
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('canplay', onCanPlay);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('canplay', onCanPlay);
    };
  }, []);

  const buildScene = () => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(420, Math.floor(Math.min(width * 0.72, 640)));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bouquet = makeBouquet(width, height);
    const butterfly = makeButterfly(width, height);
    stateRef.current = {
      ctx,
      width,
      height,
      bouquet,
      butterfly,
      start: performance.now(),
      bloom: 0,
      revealed: 0,
    };
  };

  const drawFrame = (now) => {
    const state = stateRef.current;
    if (!state) return;
    const { ctx, width, height, bouquet, butterfly } = state;
    const t = (now - state.start) / 1000;

    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createRadialGradient(width * 0.7, height * 0.45, 20, width * 0.7, height * 0.55, width * 0.7);
    bg.addColorStop(0, 'rgba(120, 20, 40, 0.22)');
    bg.addColorStop(0.45, 'rgba(30, 8, 14, 0.08)');
    bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // target path for butterfly
    const approach = Math.min(1, t / 5.2);
    const hover = Math.sin(t * 1.8) * 18;
    const targetX = width * (0.16 + (0.68 - 0.16) * easeOutCubic(approach)) + Math.cos(t * 1.1) * 24 * (1 - approach);
    const targetY = height * (0.28 + (0.42 - 0.28) * easeOutCubic(approach)) + hover - Math.sin(approach * Math.PI) * 40;
    butterfly.x += (targetX - butterfly.x) * 0.035;
    butterfly.y += (targetY - butterfly.y) * 0.035;

    const dx = bouquet.cx - butterfly.x;
    const dy = bouquet.cy - 30 - butterfly.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 110) state.bloom = Math.min(1, state.bloom + 0.008);
    if (reducedMotion) state.bloom = 1;

    // glow behind bouquet
    const glow = ctx.createRadialGradient(bouquet.cx, bouquet.cy, 10, bouquet.cx, bouquet.cy, 170);
    glow.addColorStop(0, `rgba(255, 90, 120, ${0.18 + state.bloom * 0.2})`);
    glow.addColorStop(0.5, `rgba(120, 20, 40, ${0.12 + state.bloom * 0.1})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bouquet.cx, bouquet.cy + 10, 180, 0, Math.PI * 2);
    ctx.fill();

    // bouquet points
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < bouquet.points.length; i += 1) {
      const p = bouquet.points[i];
      const local = clamp((now - state.start - p.delay) / 1400, 0, 1);
      const open = Math.max(local * 0.85, state.bloom);
      const eased = easeOutBack(open);
      p.x = bouquet.cx + (p.homeX - bouquet.cx) * eased;
      p.y = (bouquet.cy + 80) + (p.homeY - (bouquet.cy + 80)) * eased;
      const sway = Math.sin(t * 1.2 + p.angle * 2 + i * 0.03) * (p.kind === 'stem' ? 1.2 : 3.2) * (0.3 + open);
      const alpha = p.alpha * clamp((now - state.start - p.delay) / 500, 0, 1);
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.kind === 'spark' ? 'rgba(255,120,150,0.35)' : 'rgba(255,60,90,0.18)';
      ctx.shadowBlur = p.kind === 'petal' ? 14 : 6;
      ctx.font = `${p.size}px "IBM Plex Mono", monospace`;
      ctx.fillText(p.char, p.x + sway, p.y);
      ctx.restore();
    }

    // name core
    const nameAlpha = clamp((state.bloom - 0.15) / 0.85, 0, 1);
    if (nameAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = nameAlpha;
      ctx.font = '600 42px "Tektur", sans-serif';
      ctx.fillStyle = '#ffe7ec';
      ctx.shadowColor = 'rgba(255,79,120,0.55)';
      ctx.shadowBlur = 24;
      ctx.fillText('Amina', bouquet.cx, bouquet.cy + 8);
      ctx.restore();
    }

    // butterfly
    drawButterfly(ctx, butterfly, t);

    // hint
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#c9aeb5';
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(state.bloom >= 1 ? 'Bloom complete.' : 'The butterfly brings the bloom.', 18, height - 18);
    ctx.restore();

    rafRef.current = window.requestAnimationFrame(drawFrame);
  };

  useEffect(() => {
    buildScene();
    const onResize = () => {
      buildScene();
    };
    window.addEventListener('resize', onResize);
    rafRef.current = window.requestAnimationFrame(drawFrame);
    return () => {
      window.removeEventListener('resize', onResize);
      window.cancelAnimationFrame(rafRef.current);
    };
  }, [reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = () => {
    buildScene();
  };

  const toggleAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      return;
    }
    try {
      if (!audio.getAttribute('src')) {
        audio.src = AUDIO_SRC;
        audio.load();
      }
      await audio.play();
    } catch (err) {
      setPlaying(false);
      if (err?.name === 'NotAllowedError') {
        setAudioNote('Press play to start audio.');
      } else {
        setAudioNote(`Audio file missing. Copy the MP3 to public/audio/${AUDIO_FILE}`);
      }
    }
  };

  return (
    <section className="content-section bouquet-section" id="bouquet" aria-labelledby="bouquet-title">
      <div className="section-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>NOBLESSE STUDIO</span></p>
        <h2 className="section-title" id="bouquet-title">Bouquet</h2>
        <p className="section-lead">A small dark garden: a butterfly, a name, and a bloom.</p>
      </div>

      <div className="bouquet-layout">
        <div className="panel bouquet-stage-panel">
          <div className="bouquet-stage-top">
            <p className="music-now">For Amina</p>
            <div className="bouquet-stage-actions">
              <button type="button" className="ig-btn" onClick={replay}>Replay</button>
            </div>
          </div>
          <div className="bouquet-canvas-wrap" ref={wrapRef}>
            <canvas ref={canvasRef} className="bouquet-canvas" aria-label="Butterfly flying to a blooming Amina bouquet" role="img" />
          </div>
        </div>

        <div className="panel bouquet-side-panel">
          <p className="bouquet-phrase-kicker">A note</p>
          <div className="bouquet-phrase-wrap" aria-live="polite">
            <p className={`bouquet-phrase ${phraseVisible ? 'is-visible' : ''}`}>{PHRASES[phraseIndex]}</p>
          </div>
          <div className="bouquet-phrase-dots" aria-hidden="true">
            {PHRASES.map((phrase, i) => (
              <span key={phrase} className={`bouquet-dot ${i === phraseIndex ? 'active' : ''}`} />
            ))}
          </div>

          <div className="bouquet-audio">
            <p className="music-now">Music</p>
            <h3 className="music-title">My Moon My Man</h3>
            <p className="music-artist">FINNEAS <span className="music-note">· cover</span></p>

            <div className="music-controls bouquet-controls">
              <button type="button" className="ig-btn primary music-play" onClick={toggleAudio} aria-label={playing ? 'Pause music' : 'Play music'}>
                {playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="ig-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Unmute' : 'Mute'}>
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </div>

            <label className="music-volume">
              <span>Volume</span>
              <input className="music-range" type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" />
            </label>

            <p className="bouquet-audio-note" role="status">
              {audioNote ? `${audioNote} ` : ''}
              <span className="bouquet-audio-path">Path: <code>public/audio/{AUDIO_FILE}</code></span>
            </p>
            <audio ref={audioRef} preload="none" />
          </div>
        </div>
      </div>
    </section>
  );
}

function drawButterfly(ctx, b, t) {
  const flap = Math.sin(t * 8.5) * 0.95;
  const size = 8;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px "IBM Plex Mono", monospace`;
  for (let i = 0; i < b.wing.length; i += 1) {
    const p = b.wing[i];
    const fold = 0.35 + (1 - Math.abs(flap)) * 0.65;
    const px = p.x * size * fold;
    const py = p.y * size * 0.72 + Math.sin(t * 8.5 + p.x * 0.2) * 1.5;
    const color = p.edge < 0.45 ? '#ffe2e8' : p.edge < 0.75 ? '#ff8fa6' : '#c74463';
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(255,100,130,0.35)';
    ctx.shadowBlur = 8;
    ctx.fillText(p.glyph, px, py);
    ctx.fillText(p.glyph, -px, py);
  }
  ctx.fillStyle = '#f6d7de';
  ctx.shadowBlur = 6;
  for (let i = -4; i <= 4; i += 1) {
    ctx.fillText(i === -4 || i === 4 ? '.' : '|', 0, i * size * 0.55);
  }
  ctx.restore();
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(x) {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
