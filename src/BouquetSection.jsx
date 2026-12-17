import { useEffect, useRef, useState } from 'react';

const PHRASES = [
  'You are beautiful',
  'You are the most beautiful',
  'You make the dark feel warm',
  'Every moment with you blooms',
  'My moon, my heart, my calm',
];

const AUDIO_FILE = 'My Moon My Man (Cover) (www.lightaudio.ru).mp3';
const AUDIO_SRC = `/audio/${encodeURIComponent(AUDIO_FILE)}`;
const NAME = 'Amina';
const NAME_CHARS = ['A', 'm', 'i', 'n', 'a'];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function makePalette() {
  return [
    { name: 'burgundy', petals: ['#8f1832', '#b32646', '#d4556f', '#f0a0b2'], center: '#ffd6a8', glow: 'rgba(210,60,90,0.55)' },
    { name: 'rose', petals: ['#a82652', '#d34b74', '#f08aa8', '#ffd0dc'], center: '#ffe6b8', glow: 'rgba(240,120,160,0.5)' },
    { name: 'peach', petals: ['#b85a45', '#d98962', '#f2bf8f', '#ffe2c8'], center: '#fff0c8', glow: 'rgba(255,185,130,0.5)' },
    { name: 'cream', petals: ['#b08a7a', '#d8b8a8', '#f3e2d6', '#fff7f1'], center: '#ffd88f', glow: 'rgba(255,230,200,0.45)' },
  ];
}

function buildScene(W, H) {
  const cx = W * 0.5;
  const baseY = H * 0.84;
  const scale = Math.min(W, H) * 0.00105;
  const palettes = makePalette();

  // Cone/wrap
  const cone = { cx, baseY, topY: baseY - 220 * scale, halfW: 150 * scale, topW: 52 * scale };

  // Stems
  const stems = [];
  const stemCount = 9;
  for (let i = 0; i < stemCount; i++) {
    const t = i / (stemCount - 1);
    const topX = cx + (t - 0.5) * 210 * scale;
    const topY = baseY - (250 + Math.sin(t * Math.PI) * 130) * scale;
    const rootX = cx + (t - 0.5) * 55 * scale;
    const rootY = baseY - 40 * scale;
    const ctrlX = lerp(rootX, topX, 0.45) + (t - 0.5) * 50 * scale;
    const ctrlY = lerp(rootY, topY, 0.45);
    stems.push({ rootX, rootY, ctrlX, ctrlY, topX, topY, width: 2.2 * scale + rand(0, 0.8), hue: pick(['#4f7a55', '#6a9468', '#3f6a4a']) });
  }

  // Leaves
  const leaves = [];
  for (let i = 0; i < 18; i++) {
    const s = stems[Math.floor(rand(0, stems.length))];
    const p = rand(0.2, 0.78);
    const bx = quad(s.rootX, s.ctrlX, s.topX, p);
    const by = quad(s.rootY, s.ctrlY, s.topY, p);
    const side = i % 2 === 0 ? -1 : 1;
    const len = rand(34, 62) * scale;
    const ang = -Math.PI / 2 + side * rand(0.35, 0.95) + (s.topX - s.rootX) * 0.002;
    leaves.push({ x: bx, y: by, len, ang, w: len * 0.32, color: pick(['#567a56', '#75986a', '#44664a']), delay: rand(0.15, 0.55) });
  }

  // Flowers
  const flowers = [];
  const positions = [
    { x: cx, y: baseY - 365 * scale, r: 54, pal: 0, kind: 'rose' },
    { x: cx - 105 * scale, y: baseY - 320 * scale, r: 44, pal: 1, kind: 'rose' },
    { x: cx + 110 * scale, y: baseY - 315 * scale, r: 44, pal: 2, kind: 'rose' },
    { x: cx - 58 * scale, y: baseY - 255 * scale, r: 36, pal: 3, kind: 'dahlia' },
    { x: cx + 62 * scale, y: baseY - 250 * scale, r: 36, pal: 0, kind: 'dahlia' },
    { x: cx - 150 * scale, y: baseY - 255 * scale, r: 32, pal: 2, kind: 'tulip' },
    { x: cx + 150 * scale, y: baseY - 250 * scale, r: 32, pal: 1, kind: 'tulip' },
    { x: cx, y: baseY - 235 * scale, r: 30, pal: 3, kind: 'rose' },
  ];
  positions.forEach((p, idx) => {
    const palette = palettes[p.pal % palettes.length];
    const petals = [];
    const layers = p.kind === 'tulip' ? 3 : 5;
    for (let layer = 0; layer < layers; layer++) {
      const count = p.kind === 'tulip' ? 7 + layer * 2 : 8 + layer * 3;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.2;
        const rr = p.r * (0.28 + layer * 0.18) * (0.85 + rand(0, 0.2));
        const ch = pick([...NAME_CHARS, '*', '+', '%', '@', '#', '·', '•']);
        petals.push({
          a,
          rr,
          char: ch,
          layer,
          size: Math.max(7, p.r * (0.2 - layer * 0.015)),
          color: palette.petals[Math.min(layer, palette.petals.length - 1)],
          rot: rand(-0.5, 0.5),
        });
      }
    }
    flowers.push({
      x: p.x,
      y: p.y,
      r: p.r * scale,
      palette,
      kind: p.kind,
      petals,
      phase: rand(0, Math.PI * 2),
      delay: 0.45 + idx * 0.12,
      sway: rand(0.6, 1.1),
    });
  });

  // Tiny filler sparkles/berries
  const fillers = [];
  for (let i = 0; i < 60; i++) {
    const a = rand(-Math.PI, 0);
    const rad = rand(40, 190) * scale;
    fillers.push({
      x: cx + Math.cos(a) * rad * 0.85,
      y: baseY - 290 * scale + Math.sin(a) * rad * 0.55,
      char: pick(['*', '+', '·', '✦', '•', NAME_CHARS[i % NAME_CHARS.length]]),
      size: rand(7, 11) * scale * 1.2,
      color: pick(['#ffd9a8', '#ffc5cf', '#ff8ea5', '#fff1d6']),
      phase: rand(0, Math.PI * 2),
      delay: rand(0.5, 1.3),
    });
  }

  // Butterflies
  const butterflies = [];
  const bColors = [
    { body: '#3a1218', wingA: '#ffb0c2', wingB: '#d84e6f', edge: '#ffdce4', glow: 'rgba(255,150,170,0.7)' },
    { body: '#3a1a14', wingA: '#ffd3a8', wingB: '#d98a55', edge: '#fff0d6', glow: 'rgba(255,200,140,0.65)' },
    { body: '#2a171a', wingA: '#f2c0d0', wingB: '#a93657', edge: '#ffeaf0', glow: 'rgba(255,140,170,0.6)' },
    { body: '#2f1d14', wingA: '#ffe0b8', wingB: '#c06a52', edge: '#fff5df', glow: 'rgba(255,210,150,0.6)' },
  ];
  for (let i = 0; i < 4; i++) {
    butterflies.push({
      t: rand(0, Math.PI * 2),
      speed: rand(0.22, 0.34) * (i % 2 === 0 ? 1 : -1),
      rx: rand(120, 220) * scale,
      ry: rand(70, 130) * scale,
      cxOff: rand(-40, 40) * scale,
      cyOff: rand(-320, -230) * scale,
      size: rand(14, 20) * scale,
      phase: rand(0, Math.PI * 2),
      color: bColors[i % bColors.length],
      bob: rand(8, 18) * scale,
    });
  }

  return { W, H, cx, baseY, scale, cone, stems, leaves, flowers, fillers, butterflies };
}

function quad(p0, p1, p2, t) {
  const it = 1 - t;
  return it * it * p0 + 2 * it * t * p1 + t * t * p2;
}

function drawBackground(ctx, S, time) {
  const { W, H, cx, baseY } = S;
  ctx.clearRect(0, 0, W, H);

  const g = ctx.createRadialGradient(cx, H * 0.35, 10, cx, H * 0.45, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#3a121b');
  g.addColorStop(0.35, '#1a090d');
  g.addColorStop(1, '#070405');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // warm glow
  const glow = ctx.createRadialGradient(cx, baseY - H * 0.28, 20, cx, baseY - H * 0.2, H * 0.42);
  glow.addColorStop(0, `rgba(255,170,120,${0.16 + Math.sin(time * 0.8) * 0.02})`);
  glow.addColorStop(0.45, 'rgba(170,40,60,0.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // subtle vignette
  const v = ctx.createRadialGradient(cx, H * 0.45, Math.min(W, H) * 0.2, cx, H * 0.5, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

function drawCone(ctx, S, p) {
  const { cone } = S;
  const open = easeOut(p);
  const yTop = lerp(cone.baseY - 20, cone.topY, open);
  const halfTop = lerp(20, cone.topW, open);
  const halfBot = lerp(30, cone.halfW, easeOut(clamp(p * 1.1, 0, 1)));

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cone.cx - halfBot, cone.baseY);
  ctx.lineTo(cone.cx - halfTop, yTop);
  ctx.lineTo(cone.cx + halfTop, yTop);
  ctx.lineTo(cone.cx + halfBot, cone.baseY);
  ctx.closePath();
  const g = ctx.createLinearGradient(cone.cx, yTop, cone.cx, cone.baseY);
  g.addColorStop(0, 'rgba(74,22,32,0.95)');
  g.addColorStop(0.5, 'rgba(42,12,18,0.96)');
  g.addColorStop(1, 'rgba(20,7,10,0.98)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,140,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // wrap lines
  ctx.strokeStyle = 'rgba(255,190,170,0.18)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cone.cx + i * halfBot * 0.22, cone.baseY - 2);
    ctx.lineTo(cone.cx + i * halfTop * 0.22, yTop + 2);
    ctx.stroke();
  }
  // ribbon/name
  ctx.font = `${Math.max(10, S.scale * 12)}px "IBM Plex Mono", monospace`;
  ctx.fillStyle = 'rgba(255,210,190,0.42)';
  ctx.textAlign = 'center';
  ctx.fillText('A m i n a', cone.cx, lerp(cone.baseY - 10, cone.baseY - 45, open));
  ctx.restore();
}

function drawStems(ctx, S, time, p) {
  const grow = easeOut(clamp((p - 0.08) / 0.35, 0, 1));
  ctx.save();
  ctx.lineCap = 'round';
  S.stems.forEach((s, i) => {
    const gp = clamp(grow * 1.15 - i * 0.03, 0, 1);
    if (gp <= 0) return;
    const sway = Math.sin(time * 1.2 + i * 0.5) * 6 * S.scale * (0.4 + grow);
    const tx = quad(s.rootX, s.ctrlX + sway, s.topX + sway * 1.6, gp);
    const ty = quad(s.rootY, s.ctrlY, s.topY, gp);
    const cx = quad(s.rootX, s.ctrlX + sway * 0.5, s.topX + sway, gp * 0.6);
    const cy = quad(s.rootY, s.ctrlY, s.topY, gp * 0.6);
    ctx.strokeStyle = s.hue;
    ctx.lineWidth = s.width;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(s.rootX, s.rootY);
    ctx.quadraticCurveTo(cx, cy, tx, ty);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawLeaves(ctx, S, time, p) {
  const lp = clamp((p - 0.2) / 0.4, 0, 1);
  ctx.save();
  S.leaves.forEach((l, i) => {
    const t = easeOut(clamp((lp - l.delay * 0.4) / 0.6, 0, 1));
    if (t <= 0) return;
    const sway = Math.sin(time * 1.4 + i * 0.4) * 0.08;
    const ang = l.ang + sway;
    const len = l.len * t;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(ang);
    ctx.fillStyle = l.color;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -l.w * 0.55 * t, len, 0);
    ctx.quadraticCurveTo(len * 0.45, l.w * 0.55 * t, 0, 0);
    ctx.fill();
    // vein as text
    ctx.fillStyle = 'rgba(255,225,210,0.35)';
    ctx.font = `${Math.max(7, 9 * S.scale)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Amina'.slice(0, 3), len * 0.45, 0);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawFlowers(ctx, S, time, p) {
  const breathe = 1 + Math.sin(time * 1.1) * 0.015;
  S.flowers.forEach((f, idx) => {
    const fp = easeOut(clamp((p - f.delay) / 0.45, 0, 1));
    if (fp <= 0) return;
    const swayX = Math.sin(time * 0.9 + f.phase) * 5 * S.scale;
    const swayY = Math.cos(time * 1.1 + f.phase) * 3 * S.scale;
    const x = f.x + swayX;
    const y = f.y + swayY;
    const r = f.r * (0.35 + fp * 0.72) * breathe;

    // glow
    const glow = ctx.createRadialGradient(x, y, r * 0.1, x, y, r * 2.2);
    glow.addColorStop(0, f.palette.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // petals made of chars
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < f.petals.length; i++) {
      const pet = f.petals[i];
      const layerOpen = clamp((fp - pet.layer * 0.08) / 0.8, 0, 1);
      if (layerOpen <= 0) continue;
      const spin = time * 0.18 * (idx % 2 === 0 ? 1 : -1);
      const a = pet.a + spin + Math.sin(time * 0.7 + pet.a) * 0.04;
      const rr = pet.rr * S.scale * layerOpen;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr * 0.9;
      const alpha = 0.35 + layerOpen * 0.65;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pet.color;
      ctx.font = `${Math.max(7, pet.size * S.scale * 1.1)}px "IBM Plex Mono", monospace`;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + pet.rot + Math.sin(time + i) * 0.03);
      ctx.fillText(pet.char, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // center
    const coreR = r * (0.2 + 0.18 * fp);
    const cg = ctx.createRadialGradient(x - coreR * 0.2, y - coreR * 0.2, coreR * 0.1, x, y, coreR);
    cg.addColorStop(0, '#fff3cf');
    cg.addColorStop(1, f.palette.center);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Amina ring
    ctx.fillStyle = 'rgba(60,20,20,0.45)';
    ctx.font = `${Math.max(7, 9 * S.scale)}px "IBM Plex Mono", monospace`;
    const name = NAME;
    for (let i = 0; i < name.length; i++) {
      const a = (i / name.length) * Math.PI * 2 - time * 0.35;
      ctx.fillText(name[i], x + Math.cos(a) * coreR * 0.75, y + Math.sin(a) * coreR * 0.75);
    }
  });
}

function drawFillers(ctx, S, time, p) {
  const fp = clamp((p - 0.6) / 0.5, 0, 1);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  S.fillers.forEach((f) => {
    const a = 0.2 + 0.8 * fp;
    const tw = (Math.sin(time * 2 + f.phase) + 1) * 0.5;
    ctx.globalAlpha = a * (0.35 + tw * 0.65);
    ctx.fillStyle = f.color;
    ctx.font = `${f.size}px "IBM Plex Mono", monospace`;
    ctx.fillText(f.char, f.x + Math.sin(time + f.phase) * 2, f.y + Math.cos(time * 0.8 + f.phase) * 2);
  });
  ctx.restore();
}

function drawButterfly(ctx, b, x, y, time) {
  const flap = Math.sin(time * 7.5 + b.phase);
  const wingW = b.size * (0.55 + Math.abs(flap) * 0.55);
  const wingH = b.size * 0.85;
  const tilt = flap * 0.35;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.8 + b.phase) * 0.15);

  // glow
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, b.size * 1.8);
  g.addColorStop(0, b.color.glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, b.size * 1.8, 0, Math.PI * 2);
  ctx.fill();

  const drawWing = (side) => {
    ctx.save();
    ctx.scale(side, 1);
    // upper wing
    ctx.beginPath();
    ctx.moveTo(0, -b.size * 0.1);
    ctx.bezierCurveTo(wingW * 0.2, -wingH, wingW * 1.1, -wingH * 0.6, wingW, -b.size * 0.05);
    ctx.bezierCurveTo(wingW * 0.95, wingH * 0.15, wingW * 0.25, wingH * 0.15, 0, b.size * 0.15);
    const wg = ctx.createLinearGradient(0, -wingH, wingW, wingH * 0.2);
    wg.addColorStop(0, b.color.wingA);
    wg.addColorStop(1, b.color.wingB);
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = b.color.edge;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // lower wing
    ctx.beginPath();
    ctx.moveTo(0, b.size * 0.05);
    ctx.bezierCurveTo(wingW * 0.25, b.size * 0.1, wingW * 0.95, b.size * 0.25, wingW * 0.75, wingH * 0.75);
    ctx.bezierCurveTo(wingW * 0.35, wingH * 0.95, wingW * 0.1, wingH * 0.55, 0, b.size * 0.25);
    const wg2 = ctx.createLinearGradient(0, 0, wingW, wingH);
    wg2.addColorStop(0, b.color.wingB);
    wg2.addColorStop(1, b.color.wingA);
    ctx.fillStyle = wg2;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.strokeStyle = b.color.edge;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // pattern spots
    ctx.fillStyle = 'rgba(255,245,235,0.55)';
    ctx.beginPath(); ctx.arc(wingW * 0.55, -wingH * 0.35 + tilt * 2, b.size * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(wingW * 0.45, wingH * 0.45, b.size * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  drawWing(-1);
  drawWing(1);

  // body
  ctx.strokeStyle = b.color.body;
  ctx.lineWidth = Math.max(1.2, b.size * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -b.size * 0.45);
  ctx.quadraticCurveTo(tilt * 2, 0, 0, b.size * 0.55);
  ctx.stroke();

  // antennae
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -b.size * 0.4);
  ctx.quadraticCurveTo(-b.size * 0.2, -b.size * 0.75, -b.size * 0.28, -b.size * 0.85);
  ctx.moveTo(0, -b.size * 0.4);
  ctx.quadraticCurveTo(b.size * 0.2, -b.size * 0.75, b.size * 0.28, -b.size * 0.85);
  ctx.stroke();

  ctx.restore();
}

function drawButterflies(ctx, S, time, p) {
  const alpha = clamp((p - 0.35) / 0.35, 0, 1);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  S.butterflies.forEach((b, i) => {
    const t = time * b.speed + b.t;
    // circular/figure-8 path around bouquet
    const x = S.cx + b.cxOff + Math.cos(t) * b.rx + Math.sin(t * 0.7 + i) * 18 * S.scale;
    const y = S.baseY + b.cyOff + Math.sin(t * 1.1) * b.ry + Math.sin(time * 1.6 + b.phase) * b.bob;
    drawButterfly(ctx, b, x, y, time);
  });
  ctx.restore();
}

export function BouquetSection() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const sceneRef = useRef(null);
  const startRef = useRef(0);
  const lastRef = useRef(0);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const reducedRef = useRef(false);
  const triedAutoRef = useRef(false);

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phraseVisible, setPhraseVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioNote, setAudioNote] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setReducedMotion(media.matches); reducedRef.current = media.matches; };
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
      }, 420);
    }, 3400);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
  }, [muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onPlay = () => { setPlaying(true); setAudioNote(''); };
    const onPause = () => setPlaying(false);
    const onError = () => {
      setPlaying(false);
      setAudioNote(`Audio file missing. Copy MP3 to public/audio/${AUDIO_FILE}`);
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

  const sizeCanvas = () => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return null;
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(420, Math.floor(Math.min(w * 1.35, window.innerHeight * 0.72, 760)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const key = `${w}x${h}x${dpr}`;
    const prev = sizeRef.current.key;
    if (prev !== key) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { w, h, dpr, key, ctx };
      sceneRef.current = buildScene(w, h);
    }
    return sizeRef.current;
  };

  const ensureAudioSrc = () => {
    const audio = audioRef.current;
    if (!audio) return null;
    if (!audio.getAttribute('src')) {
      audio.src = AUDIO_SRC;
      audio.loop = true;
      audio.preload = 'none';
      audio.load();
    }
    return audio;
  };

  const tryPlayAudio = async (fromGesture) => {
    const audio = ensureAudioSrc();
    if (!audio || !audio.paused) return;
    try {
      await audio.play();
    } catch (err) {
      if (fromGesture) {
        setAudioNote(err?.name === 'NotAllowedError' ? 'Tap sound to enable audio.' : `Audio file missing. Copy MP3 to public/audio/${AUDIO_FILE}`);
      }
    }
  };

  useEffect(() => {
    // try autoplay on enter; if blocked, start on first user gesture
    triedAutoRef.current = false;
    const timer = window.setTimeout(() => { tryPlayAudio(false); }, 250);

    const unlock = () => {
      if (triedAutoRef.current) return;
      triedAutoRef.current = true;
      tryPlayAudio(true);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    startRef.current = performance.now();
    lastRef.current = 0;

    const frame = (now) => {
      const s = sizeCanvas();
      if (!s || !sceneRef.current) { rafRef.current = window.requestAnimationFrame(frame); return; }
      const { ctx, w, h } = s;
      const S = sceneRef.current;
      // throttle to ~60fps and skip when tab hidden
      if (document.hidden) { rafRef.current = window.requestAnimationFrame(frame); return; }
      if (now - lastRef.current < 16) { rafRef.current = window.requestAnimationFrame(frame); return; }
      lastRef.current = now;

      const t = (now - startRef.current) / 1000;
      const buildP = reducedRef.current ? 1 : clamp(t / 4.8, 0, 1);

      drawBackground(ctx, S, t);
      drawCone(ctx, S, buildP);
      drawStems(ctx, S, t, buildP);
      drawLeaves(ctx, S, t, buildP);
      drawFillers(ctx, S, t, buildP);
      drawFlowers(ctx, S, t, buildP);
      drawButterflies(ctx, S, t, buildP);

      // caption inside canvas bottom fade (subtle)
      ctx.save();
      const vg = ctx.createLinearGradient(0, h - 90, 0, h);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(7,4,5,0.35)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, h - 90, w, 90);
      ctx.restore();

      if (reducedRef.current) {
        // draw once for reduced motion then stop
        return;
      }
      rafRef.current = window.requestAnimationFrame(frame);
    };

    rafRef.current = window.requestAnimationFrame(frame);
    const onResize = () => { sizeRef.current.key = ''; sizeCanvas(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.cancelAnimationFrame(rafRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = () => {
    startRef.current = performance.now();
    lastRef.current = 0;
    sizeRef.current.key = '';
    sizeCanvas();
    if (reducedRef.current) {
      // force one redraw
      const s = sizeRef.current;
      if (s?.ctx && sceneRef.current) {
        drawBackground(s.ctx, sceneRef.current, 99);
        drawCone(s.ctx, sceneRef.current, 1);
        drawStems(s.ctx, sceneRef.current, 99, 1);
        drawLeaves(s.ctx, sceneRef.current, 99, 1);
        drawFillers(s.ctx, sceneRef.current, 99, 1);
        drawFlowers(s.ctx, sceneRef.current, 99, 1);
        drawButterflies(s.ctx, sceneRef.current, 99, 1);
      }
    }
  };

  const toggleSound = async () => {
    const audio = ensureAudioSrc();
    if (!audio) return;
    if (audio.paused) {
      try {
        audio.muted = false;
        setMuted(false);
        await audio.play();
      } catch (err) {
        setAudioNote(err?.name === 'NotAllowedError' ? 'Tap again to allow sound.' : `Audio file missing. Copy MP3 to public/audio/${AUDIO_FILE}`);
      }
      return;
    }
    setMuted((m) => !m);
  };

  return (
    <section className="content-section bouquet-section" id="bouquet" aria-labelledby="bouquet-title">
      <div className="bouquet-head">
        <p className="section-kicker"><span className="k-line" aria-hidden="true" /><span>NOBLESSE STUDIO</span></p>
        <h2 className="section-title bouquet-title" id="bouquet-title">Bouquet</h2>
      </div>

      <div className="bouquet-stage" ref={wrapRef}>
        <div className="bouquet-topbar">
          <span className="bouquet-for">for Amina</span>
          <div className="bouquet-actions">
            <button type="button" className="bouquet-icon-btn" onClick={replay} aria-label="Replay animation" title="Replay">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M20 12a8 8 0 1 1-2.34-5.66" />
                <path d="M20 4v6h-6" />
              </svg>
            </button>
            <button type="button" className="bouquet-icon-btn" onClick={toggleSound} aria-label={playing && !muted ? 'Mute sound' : 'Play sound'} title={playing && !muted ? 'Sound on' : 'Sound off'}>
              {playing && !muted ? (
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M4 9v6h3l4 4V5L7 9H4z" />
                  <path d="M16 9a4 4 0 0 1 0 6" />
                  <path d="M19 6a8 8 0 0 1 0 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M4 9v6h3l4 4V5L7 9H4z" />
                  <path d="M16 9l5 5M21 9l-5 5" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <canvas ref={canvasRef} className="bouquet-canvas" aria-label="Animated bouquet of flowers with butterflies for Amina" role="img" />

        <div className="bouquet-phrases" aria-live="polite">
          <p className={`bouquet-phrase ${phraseVisible ? 'is-visible' : ''}`}>{PHRASES[phraseIndex]}</p>
        </div>
      </div>

      {audioNote ? <p className="bouquet-audio-note" role="status">{audioNote}</p> : null}
      <audio ref={audioRef} preload="none" playsInline />
    </section>
  );
}
