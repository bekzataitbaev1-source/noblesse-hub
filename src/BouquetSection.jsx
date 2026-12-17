import { useEffect, useRef, useState } from 'react';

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

const AUDIO_FILE = 'My Moon My Man (Cover) (www.lightaudio.ru).mp3';
const AUDIO_SRC = `/audio/${encodeURIComponent(AUDIO_FILE)}`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const PALETTES = [
  { petals: ['#6f1428', '#a3223f', '#d24d66', '#f2a7b8'], center: '#ffdca8', glow: 'rgba(214,70,95,0.55)' },
  { petals: ['#8a1f45', '#bf3f68', '#e57a98', '#ffd0dc'], center: '#ffe8b5', glow: 'rgba(236,120,155,0.5)' },
  { petals: ['#a44a3e', '#d07a5a', '#f0b487', '#ffe2c8'], center: '#fff1c8', glow: 'rgba(255,182,130,0.48)' },
  { petals: ['#9b6a5c', '#cfa18f', '#ecd4c6', '#fff8f2'], center: '#ffd98a', glow: 'rgba(255,228,200,0.42)' },
  { petals: ['#7a1633', '#b33252', '#e06a86', '#ffc2cf'], center: '#ffe0a0', glow: 'rgba(225,85,120,0.5)' },
];

const CODE_CHARS = '{}<>/=+*#%&01;:.,-|~^'.split('');
const PETAL_CHARS = ['*', '+', '·', '✦', '%', '#', '@', '=', ':', '•', '✧'];

function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
function hash1(n) { return Math.sin(n * 127.1 + 311.7) * 43758.5453 % 1; }

function buildScene(W, H) {
  const cx = W * 0.5;
  const isPortrait = H > W;
  const scale = Math.min(W * 0.96, H * (isPortrait ? 0.8 : 0.84)) / 540;
  const baseY = H * (isPortrait ? 0.87 : 0.89);
  const topY = baseY - 480 * scale;

  const cone = {
    cx,
    baseY: baseY - 16 * scale,
    topY: baseY - 255 * scale,
    halfBottom: 185 * scale,
    halfTop: 66 * scale,
  };

  // stems
  const stems = [];
  const stemCount = 11;
  for (let i = 0; i < stemCount; i++) {
    const t = stemCount === 1 ? 0.5 : i / (stemCount - 1);
    const spread = (t - 0.5);
    const headX = cx + spread * 300 * scale;
    const headY = topY + Math.abs(spread) * 125 * scale + (i % 2) * 12 * scale;
    const rootX = cx + spread * 44 * scale;
    const rootY = cone.topY + 28 * scale;
    const ctrlX = lerp(rootX, headX, 0.45) + spread * 38 * scale;
    const ctrlY = lerp(rootY, headY, 0.45) - 12 * scale;
    stems.push({ rootX, rootY, ctrlX, ctrlY, headX, headY, w: (1.8 + (1 - Math.abs(spread)) * 1.4) * scale, green: pick(['#4e7a57', '#6f9a6b', '#3f6949', '#5f8a63']) });
  }

  // leaves
  const leaves = [];
  for (let i = 0; i < 28; i++) {
    const s = stems[i % stems.length];
    const p = 0.16 + (i / 28) * 0.64;
    const x = quad(s.rootX, s.ctrlX, s.headX, p);
    const y = quad(s.rootY, s.ctrlY, s.headY, p);
    const side = i % 2 === 0 ? -1 : 1;
    const len = (40 + (i % 6) * 9) * scale;
    leaves.push({ x, y, len, w: len * 0.34, ang: -Math.PI / 2 + side * (0.45 + (i % 4) * 0.15) + (s.headX - s.rootX) * 0.0012, color: pick(['#4f7a55', '#6f9668', '#3f6548', '#7aa06f']), phase: i * 0.37, delay: i * 0.03 });
  }

  // flowers
  const defs = [
    { dx: 0, dy: 0, r: 76, pal: 0 },
    { dx: -120, dy: 38, r: 60, pal: 1 },
    { dx: 122, dy: 42, r: 60, pal: 2 },
    { dx: -60, dy: 100, r: 54, pal: 3 },
    { dx: 64, dy: 102, r: 54, pal: 4 },
    { dx: -172, dy: 110, r: 46, pal: 2 },
    { dx: 176, dy: 114, r: 46, pal: 1 },
    { dx: 0, dy: 152, r: 48, pal: 3 },
    { dx: -100, dy: 172, r: 40, pal: 4 },
    { dx: 104, dy: 176, r: 40, pal: 0 },
    { dx: -36, dy: 58, r: 36, pal: 2 },
    { dx: 42, dy: 62, r: 36, pal: 1 },
  ];

  const flowers = defs.map((d, idx) => {
    const pal = PALETTES[d.pal % PALETTES.length];
    const r = d.r * scale;
    const petals = [];
    const layers = 5;
    for (let layer = 0; layer < layers; layer++) {
      const count = 10 + layer * 4;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.24;
        petals.push({
          a,
          layer,
          baseR: r * (0.18 + layer * 0.19),
          len: r * (0.42 - layer * 0.035),
          w: r * (0.24 - layer * 0.02),
          char: PETAL_CHARS[(idx * 7 + layer * 3 + i) % PETAL_CHARS.length],
          color: pal.petals[Math.min(layer, pal.petals.length - 1)],
          rot: (((idx + i + layer) % 9) - 4) * 0.06,
          jitter: (idx * 13 + i * 7 + layer) * 0.35,
          openDelay: idx * 0.42 + layer * 0.22 + (i % 6) * 0.02,
        });
      }
    }
    return {
      x: cx + d.dx * scale,
      y: topY + 95 * scale + d.dy * scale,
      r,
      pal,
      petals,
      phase: idx * 0.7,
      openDelay: 6.0 + idx * 0.45,
      sway: 0.8 + (idx % 3) * 0.12,
    };
  });

  // filler sparkle chars
  const fillers = [];
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI + Math.random() * Math.PI;
    const rad = (40 + Math.random() * 225) * scale;
    fillers.push({
      x: cx + Math.cos(a) * rad * 0.95,
      y: topY + 175 * scale + Math.sin(a) * rad * 0.6,
      ch: pick(['*', '+', '·', '✦', '•', ':', '×']),
      size: (7 + Math.random() * 7) * scale,
      color: pick(['#ffd9a8', '#ffc5cf', '#ff9aaf', '#fff1d6', '#f2c6a0']),
      phase: Math.random() * Math.PI * 2,
    });
  }

  // butterflies (4) with staged arrival
  const bColors = [
    { body: '#2f1418', a: '#ffbfd0', b: '#d94d72', edge: '#ffe8ee', glow: 'rgba(255,150,175,0.7)' },
    { body: '#351a14', a: '#ffd8ad', b: '#d88756', edge: '#fff1dc', glow: 'rgba(255,200,140,0.65)' },
    { body: '#2a171a', a: '#f0c5d2', b: '#ad3a5c', edge: '#ffeaf0', glow: 'rgba(255,140,170,0.6)' },
    { body: '#311b14', a: '#ffe2bd', b: '#c86e58', edge: '#fff6df', glow: 'rgba(255,210,150,0.62)' },
  ];
  const butterflies = bColors.map((color, i) => ({
    color,
    size: (16 + (i % 2) * 4) * scale,
    phase: Math.random() * Math.PI * 2,
    arrive: i * 1.8,
    travel: 2.8,
    startX: i % 2 === 0 ? -100 * scale : W + 100 * scale,
    startY: H * (0.16 + i * 0.07),
    orbitR: (155 + i * 36) * scale,
    orbitY: (92 + i * 24) * scale,
    orbitCx: cx + (i % 2 === 0 ? -18 : 18) * scale,
    orbitCy: topY + 150 * scale + i * 10 * scale,
    speed: 0.18 + i * 0.03,
    dir: i % 2 === 0 ? 1 : -1,
    bob: (10 + i * 3) * scale,
  }));

  return { W, H, cx, baseY, topY, scale, cone, stems, leaves, flowers, fillers, butterflies };
}

function quad(p0, p1, p2, t) {
  const it = 1 - t;
  return it * it * p0 + 2 * it * t * p1 + t * t * p2;
}

function drawBackground(ctx, S, time) {
  const { W, H, cx, baseY } = S;
  ctx.clearRect(0, 0, W, H);

  const g = ctx.createRadialGradient(cx, H * 0.34, 10, cx, H * 0.46, Math.max(W, H) * 0.72);
  g.addColorStop(0, '#3a121b');
  g.addColorStop(0.35, '#1a090d');
  g.addColorStop(1, '#070405');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const pulse = 0.16 + Math.sin(time * 0.7) * 0.02;
  const glow = ctx.createRadialGradient(cx, baseY - H * 0.3, 20, cx, baseY - H * 0.24, H * 0.45);
  glow.addColorStop(0, `rgba(255,170,120,${pulse})`);
  glow.addColorStop(0.45, 'rgba(170,40,60,0.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const v = ctx.createRadialGradient(cx, H * 0.45, Math.min(W, H) * 0.2, cx, H * 0.52, Math.max(W, H) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

function drawCone(ctx, S, time, p) {
  const appear = smooth((p - 2.0) / 2.6); // step 2
  if (appear <= 0) return;
  const { cone } = S;
  const yTop = lerp(cone.baseY - 20, cone.topY, appear);
  const halfTop = lerp(20, cone.halfTop, appear);
  const halfBot = lerp(30, cone.halfBottom, easeOut(appear * 1.05));

  ctx.save();
  ctx.globalAlpha = 0.25 + appear * 0.75;
  ctx.beginPath();
  ctx.moveTo(cone.cx - halfBot, cone.baseY);
  ctx.lineTo(cone.cx - halfTop, yTop);
  ctx.lineTo(cone.cx + halfTop, yTop);
  ctx.lineTo(cone.cx + halfBot, cone.baseY);
  ctx.closePath();
  const g = ctx.createLinearGradient(cone.cx, yTop, cone.cx, cone.baseY);
  g.addColorStop(0, 'rgba(78,24,34,0.96)');
  g.addColorStop(0.5, 'rgba(44,12,19,0.97)');
  g.addColorStop(1, 'rgba(20,7,10,0.98)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,140,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // clip for code texture
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cone.cx - halfBot + 6, cone.baseY - 4);
  ctx.lineTo(cone.cx - halfTop + 4, yTop + 6);
  ctx.lineTo(cone.cx + halfTop - 4, yTop + 6);
  ctx.lineTo(cone.cx + halfBot - 6, cone.baseY - 4);
  ctx.closePath();
  ctx.clip();
  ctx.font = `${Math.max(8, 10 * S.scale)}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,190,180,0.18)';
  const rows = 18;
  for (let r = 0; r < rows; r++) {
    const ty = lerp(yTop + 10, cone.baseY - 10, r / rows);
    const rowW = lerp(halfTop * 1.6, halfBot * 1.8, r / rows);
    const cols = Math.max(6, Math.floor(rowW / (10 * S.scale)));
    for (let c = 0; c < cols; c++) {
      const tx = cone.cx - rowW / 2 + (c + 0.5) * (rowW / cols);
      const ch = CODE_CHARS[(r * 17 + c * 13) % CODE_CHARS.length];
      ctx.globalAlpha = 0.08 + ((r + c) % 4) * 0.03;
      ctx.fillText(ch, tx, ty);
    }
  }
  ctx.restore();

  // rim lines
  ctx.globalAlpha = 0.22 * appear;
  ctx.strokeStyle = 'rgba(255,195,175,0.35)';
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cone.cx + i * halfBot * 0.2, cone.baseY - 2);
    ctx.lineTo(cone.cx + i * halfTop * 0.2, yTop + 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStems(ctx, S, time, p) {
  const grow = easeOut((p - 3.2) / 3.4); // step 2 continues
  if (grow <= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  S.stems.forEach((s, i) => {
    const gp = clamp(grow * 1.15 - i * 0.04, 0, 1);
    if (gp <= 0) return;
    const sway = Math.sin(time * 0.9 + i * 0.55) * 6 * S.scale * (0.35 + grow);
    const tx = quad(s.rootX, s.ctrlX + sway, s.headX + sway * 1.7, gp);
    const ty = quad(s.rootY, s.ctrlY, s.headY, gp);
    const cxm = quad(s.rootX, s.ctrlX + sway * 0.5, s.headX + sway, gp * 0.6);
    const cym = quad(s.rootY, s.ctrlY, s.headY, gp * 0.6);
    ctx.strokeStyle = s.green;
    ctx.lineWidth = s.w;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(s.rootX, s.rootY);
    ctx.quadraticCurveTo(cxm, cym, tx, ty);
    ctx.stroke();

    // code ticks on stems
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#b7d8b8';
    ctx.font = `${Math.max(6, 7 * S.scale)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ticks = Math.floor(6 * gp);
    for (let k = 1; k <= ticks; k++) {
      const tt = (k / 7) * gp;
      const px = quad(s.rootX, s.ctrlX + sway * 0.5, s.headX + sway, tt);
      const py = quad(s.rootY, s.ctrlY, s.headY, tt);
      ctx.fillText(CODE_CHARS[(i + k * 3) % CODE_CHARS.length], px, py);
    }
  });
  ctx.restore();
}

function drawLeaves(ctx, S, time, p) {
  const lp = easeOut((p - 4.0) / 2.8);
  if (lp <= 0) return;
  ctx.save();
  S.leaves.forEach((l, i) => {
    const t = smooth(clamp((lp * 1.2) - i * 0.015, 0, 1));
    if (t <= 0) return;
    const sway = Math.sin(time * 1.2 + l.phase) * 0.09;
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
    ctx.strokeStyle = 'rgba(210,255,210,0.18)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(235,255,225,0.28)';
    ctx.font = `${Math.max(6, 7 * S.scale)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < 3; k++) {
      ctx.fillText(CODE_CHARS[(i * 2 + k) % CODE_CHARS.length], len * (0.28 + k * 0.2), 0);
    }
    ctx.restore();
  });
  ctx.restore();
}

function drawFlowers(ctx, S, time, p) {
  const appear = smooth((p - 5.6) / 1.2); // buds appear
  if (appear <= 0) return;
  const breathe = 1 + Math.sin(time * 0.75) * 0.018;
  const swayGlobal = Math.sin(time * 0.55) * 0.012;

  S.flowers.forEach((f, idx) => {
    const local = smooth((p - f.openDelay) / 3.6); // slow open per flower
    const bud = smooth((p - (4.8 + idx * 0.35)) / 1.0); // bud visibility
    if (bud <= 0) return;

    const swayX = Math.sin(time * 0.7 + f.phase) * 6 * S.scale;
    const swayY = Math.cos(time * 0.9 + f.phase) * 3 * S.scale;
    const x = f.x + swayX;
    const y = f.y + swayY;
    const r = f.r * (0.55 + bud * 0.45) * breathe;

    // glow
    const glowR = r * (1.8 + local * 0.8);
    const glow = ctx.createRadialGradient(x, y, r * 0.1, x, y, glowR);
    glow.addColorStop(0, f.pal.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.35 + local * 0.55;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // petals: closed -> open
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < f.petals.length; i++) {
      const pet = f.petals[i];
      const layerDelay = pet.openDelay;
      const open = smooth((p - (5.8 + layerDelay)) / 3.2); // 0 closed, 1 open
      const vis = smooth((p - (4.8 + idx * 0.35 + pet.layer * 0.12)) / 0.8);
      if (vis <= 0) continue;

      // closed: petals point up/tight, small radius; open: spread to angle and radius
      const closedA = -Math.PI / 2 + (pet.a * 0.08);
      const a = lerp(closedA, pet.a + swayGlobal * (idx % 2 === 0 ? 1 : -1), easeInOut(open));
      const fold = lerp(0.18, 1, easeInOut(open)); // radius factor
      const lift = lerp(-r * 0.15, 0, easeInOut(open));
      const rr = pet.baseR * S.scale * fold + r * 0.05 * open;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr * 0.85 + lift;
      const pLen = pet.len * S.scale * (0.35 + 0.75 * easeInOut(open));
      const pW = pet.w * S.scale * (0.55 + 0.55 * easeInOut(open));

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + pet.rot + Math.sin(time * 0.6 + pet.jitter) * 0.05 * (0.3 + open));
      ctx.globalAlpha = (0.25 + 0.75 * vis) * (0.75 + open * 0.25);

      // petal shape
      ctx.beginPath();
      ctx.moveTo(0, -pLen * 0.15);
      ctx.bezierCurveTo(pW, -pLen * 0.2, pW * 0.9, -pLen, 0, -pLen);
      ctx.bezierCurveTo(-pW * 0.9, -pLen, -pW, -pLen * 0.2, 0, -pLen * 0.15);
      ctx.fillStyle = pet.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,235,225,0.12)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // code texture on petal
      ctx.fillStyle = 'rgba(255,245,240,0.28)';
      ctx.font = `${Math.max(5, 6.5 * S.scale)}px "IBM Plex Mono", monospace`;
      ctx.fillText(pet.char, 0, -pLen * 0.52);

      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // center
    const coreR = r * lerp(0.16, 0.26, local);
    const cg = ctx.createRadialGradient(x - coreR * 0.2, y - coreR * 0.2, coreR * 0.1, x, y, coreR);
    cg.addColorStop(0, '#fff4d2');
    cg.addColorStop(1, f.pal.center);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    // center code ring
    ctx.fillStyle = 'rgba(70,25,20,0.38)';
    ctx.font = `${Math.max(6, 7.5 * S.scale)}px "IBM Plex Mono", monospace`;
    const ring = ['*', '+', '*', '+', '*', '+', '*', '+'];
    for (let i = 0; i < ring.length; i++) {
      const a = (i / ring.length) * Math.PI * 2 - time * 0.25;
      ctx.fillText(ring[i], x + Math.cos(a) * coreR * 0.68, y + Math.sin(a) * coreR * 0.68);
    }
  });
}

function drawFillers(ctx, S, time, p) {
  const fp = smooth((p - 7.5) / 2.5);
  if (fp <= 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  S.fillers.forEach((f) => {
    const tw = (Math.sin(time * 1.8 + f.phase) + 1) * 0.5;
    ctx.globalAlpha = fp * (0.25 + tw * 0.7);
    ctx.fillStyle = f.color;
    ctx.font = `${f.size}px "IBM Plex Mono", monospace`;
    ctx.fillText(f.ch, f.x + Math.sin(time * 0.7 + f.phase) * 2, f.y + Math.cos(time * 0.6 + f.phase) * 2);
  });
  ctx.restore();
}

function drawFloatingPhrases(ctx, S, time, p) {
  // subtle multilingual "you are beautiful" around bouquet (not bulky)
  const alpha = smooth((p - 8.5) / 2.0) * 0.55;
  if (alpha <= 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.max(9, 11 * S.scale)}px "IBM Plex Mono", monospace`;
  const items = [
    { text: 'You are beautiful', a: -2.35, r: 1.02 },
    { text: 'Tu es belle', a: -0.75, r: 1.04 },
    { text: 'Eres hermosa', a: 0.2, r: 0.98 },
    { text: 'Sei bellissima', a: 1.1, r: 1.0 },
    { text: 'Sen güzelsin', a: 2.1, r: 1.02 },
    { text: '你很美', a: 2.85, r: 0.96 },
  ];
  items.forEach((it, i) => {
    const drift = time * 0.08;
    const a = it.a + drift + Math.sin(time * 0.25 + i) * 0.03;
    const rx = S.cone.halfBottom * 1.35 * it.r;
    const ry = (S.baseY - S.topY) * 0.42 * it.r;
    const x = S.cx + Math.cos(a) * rx;
    const y = S.topY + (S.baseY - S.topY) * 0.42 + Math.sin(a) * ry;
    const tw = (Math.sin(time * 0.5 + i * 1.3) + 1) * 0.5;
    ctx.globalAlpha = alpha * (0.35 + tw * 0.65);
    ctx.fillStyle = i % 2 === 0 ? '#f0c8c8' : '#e8b8a8';
    ctx.fillText(it.text, x, y);
  });
  ctx.restore();
}

function drawButterfly(ctx, b, x, y, time, alpha) {
  const flap = Math.sin(time * 6.8 + b.phase);
  const wingW = b.size * (0.55 + Math.abs(flap) * 0.58);
  const wingH = b.size * 0.86;
  const tilt = flap * 0.35;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.7 + b.phase) * 0.18);
  ctx.globalAlpha = alpha;

  // glow
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, b.size * 1.9);
  g.addColorStop(0, b.color.glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, b.size * 1.9, 0, Math.PI * 2);
  ctx.fill();

  const drawWing = (side) => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, -b.size * 0.1);
    ctx.bezierCurveTo(wingW * 0.2, -wingH, wingW * 1.1, -wingH * 0.6, wingW, -b.size * 0.05);
    ctx.bezierCurveTo(wingW * 0.95, wingH * 0.15, wingW * 0.25, wingH * 0.15, 0, b.size * 0.15);
    const wg = ctx.createLinearGradient(0, -wingH, wingW, wingH * 0.2);
    wg.addColorStop(0, b.color.a);
    wg.addColorStop(1, b.color.b);
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = b.color.edge;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, b.size * 0.05);
    ctx.bezierCurveTo(wingW * 0.25, b.size * 0.1, wingW * 0.95, b.size * 0.25, wingW * 0.75, wingH * 0.75);
    ctx.bezierCurveTo(wingW * 0.35, wingH * 0.95, wingW * 0.1, wingH * 0.55, 0, b.size * 0.25);
    const wg2 = ctx.createLinearGradient(0, 0, wingW, wingH);
    wg2.addColorStop(0, b.color.b);
    wg2.addColorStop(1, b.color.a);
    ctx.fillStyle = wg2;
    ctx.globalAlpha = alpha * 0.92;
    ctx.fill();
    ctx.strokeStyle = b.color.edge;
    ctx.stroke();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = 'rgba(255,245,235,0.55)';
    ctx.beginPath(); ctx.arc(wingW * 0.55, -wingH * 0.35 + tilt * 2, b.size * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(wingW * 0.45, wingH * 0.45, b.size * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(50,15,20,0.25)';
    ctx.beginPath(); ctx.arc(wingW * 0.72, -wingH * 0.05, b.size * 0.07, 0, Math.PI * 2); ctx.fill();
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
  // head
  ctx.fillStyle = b.color.body;
  ctx.beginPath(); ctx.arc(0, -b.size * 0.5, b.size * 0.09, 0, Math.PI * 2); ctx.fill();
  // antennae
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -b.size * 0.45);
  ctx.quadraticCurveTo(-b.size * 0.2, -b.size * 0.78, -b.size * 0.28, -b.size * 0.88);
  ctx.moveTo(0, -b.size * 0.45);
  ctx.quadraticCurveTo(b.size * 0.2, -b.size * 0.78, b.size * 0.28, -b.size * 0.88);
  ctx.stroke();
  ctx.restore();
}

function drawButterflies(ctx, S, time, p) {
  S.butterflies.forEach((b, i) => {
    const arriveP = clamp((p - b.arrive) / b.travel, 0, 1);
    if (arriveP <= 0) return;
    const e = easeInOut(arriveP);

    // target orbit position
    const t = time * b.speed * b.dir + b.phase;
    const orbitX = b.orbitCx + Math.cos(t) * b.orbitR + Math.sin(t * 0.7 + i) * 18 * S.scale;
    const orbitY = b.orbitCy + Math.sin(t * 1.1) * b.orbitY + Math.sin(time * 1.4 + b.phase) * b.bob;

    // from start to orbit
    const x = lerp(b.startX, orbitX, e);
    const y = lerp(b.startY, orbitY, e);

    // alpha fades in as it arrives
    const alpha = smooth(arriveP);
    drawButterfly(ctx, b, x, y, time, alpha);
  });
}

export function BouquetSection() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const sceneRef = useRef(null);
  const startRef = useRef(0);
  const lastRef = useRef(0);
  const sizeRef = useRef({ key: '' });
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
      }, 450);
    }, 3600);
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
      setAudioNote('Audio unavailable. Check: public/audio/My Moon My Man (Cover) (www.lightaudio.ru).mp3');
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
    const isNarrow = w < 700;
    const h = Math.max(520, Math.floor(Math.min(w * (isNarrow ? 1.55 : 0.95), window.innerHeight * (isNarrow ? 0.78 : 0.82), 900)));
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
        setAudioNote(err?.name === 'NotAllowedError' ? 'Tap sound button to enable audio.' : 'Audio unavailable. Check the MP3 file in public/audio/.');
      }
      // autoplay block: silent, will retry on first gesture
    }
  };

  useEffect(() => {
    triedAutoRef.current = false;
    const timer = window.setTimeout(() => { tryPlayAudio(false); }, 350);

    const unlock = () => {
      if (triedAutoRef.current) return;
      triedAutoRef.current = true;
      tryPlayAudio(true);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('click', unlock);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', unlock);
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
      if (document.hidden) { rafRef.current = window.requestAnimationFrame(frame); return; }
      if (now - lastRef.current < 16) { rafRef.current = window.requestAnimationFrame(frame); return; }
      lastRef.current = now;

      const t = (now - startRef.current) / 1000;
      // total timeline ~14s to fully open, then living loop
      const p = reducedRef.current ? 20 : t;

      drawBackground(ctx, S, t);
      drawCone(ctx, S, t, p);
      drawStems(ctx, S, t, p);
      drawLeaves(ctx, S, t, p);
      drawFillers(ctx, S, t, p);
      drawFlowers(ctx, S, t, p);
      drawFloatingPhrases(ctx, S, t, p);
      drawButterflies(ctx, S, t, p);

      // bottom fade
      ctx.save();
      const vg = ctx.createLinearGradient(0, h - 100, 0, h);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(7,4,5,0.4)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, h - 100, w, 100);
      ctx.restore();

      if (reducedRef.current) return; // single frame for reduced motion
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
      const s = sizeRef.current;
      if (s?.ctx && sceneRef.current) {
        const S = sceneRef.current;
        const t = 99;
        drawBackground(s.ctx, S, t);
        drawCone(s.ctx, S, t, 20);
        drawStems(s.ctx, S, t, 20);
        drawLeaves(s.ctx, S, t, 20);
        drawFillers(s.ctx, S, t, 20);
        drawFlowers(s.ctx, S, t, 20);
        drawFloatingPhrases(s.ctx, S, t, 20);
        drawButterflies(s.ctx, S, t, 20);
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
        setAudioNote(err?.name === 'NotAllowedError' ? 'Tap again to allow sound.' : 'Audio unavailable. Check the MP3 file in public/audio/.');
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
          <span className="bouquet-for">for you</span>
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

        <canvas ref={canvasRef} className="bouquet-canvas" aria-label="Animated code bouquet with butterflies" role="img" />

        <div className="bouquet-phrases" aria-live="polite">
          <p className={`bouquet-phrase ${phraseVisible ? 'is-visible' : ''}`}>{PHRASES[phraseIndex]}</p>
        </div>
      </div>

      {audioNote ? <p className="bouquet-audio-note" role="status">{audioNote}</p> : null}
      <audio ref={audioRef} preload="none" playsInline />
    </section>
  );
}
