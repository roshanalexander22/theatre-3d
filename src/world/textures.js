// Procedural canvas textures for Theatre 3D:
// acoustic carpet, fluted walnut slats, acoustic fabric wall panels, row markers,
// illuminated cinema ribbon signage, travertine, bar shelving, multiplex exterior & city sky.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { rng } from './layout.js';

export const FONT = '"Inter Variable", "Inter", system-ui, sans-serif';
export const FONT_DISPLAY = '"Archivo Variable", "Archivo", "Arial Black", sans-serif';
let ANISO = 8;
export function setAnisotropy(a) { ANISO = a; }

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function font(ctx, weight, size, family = FONT, spacing = 0) {
  ctx.font = `${weight} ${size}px ${family}`;
  try { ctx.letterSpacing = spacing + 'px'; } catch (e) { /* older browsers */ }
}
export function tex(c, { srgb = true, repeat = false, mips = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = ANISO;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

// ---------------------------------------------------------------------------------------------
// Cinema Prism Emblem
// ---------------------------------------------------------------------------------------------
export const EMBLEM_COLORS = ['#ef4136', '#8b3ff0', '#ffd21f', '#f7931e', '#22c38e', '#2f80ed'];
export function drawEmblem(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s / 100, s / 100);
  const ribbons = [
    [-34, -40, 30, -18], [-26, -14, 38, 8], [-36, 10, 28, 32], [-22, 34, 30, 54],
  ];
  ribbons.forEach(([x0, y0, x1, y1], i) => {
    c.save();
    c.beginPath();
    c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x1 - 10, y1 + 16); c.lineTo(x0 - 10, y0 + 16); c.closePath();
    c.fillStyle = EMBLEM_COLORS[i]; c.fill();
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (let k = 0; k < 7; k++) c.fillRect(x0 + 4 + k * 9, y0 + 4 + k * 3.2, 3, 3);
    c.restore();
  });
  c.beginPath();
  c.moveTo(22, -46); c.lineTo(36, -46); c.lineTo(30, 58); c.lineTo(16, 58); c.closePath();
  c.fillStyle = EMBLEM_COLORS[4]; c.fill();
  c.beginPath(); c.arc(40, 30, 11.5, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  c.lineWidth = 2.4; c.strokeStyle = '#1b2236'; c.stroke();
  c.beginPath();
  c.moveTo(36.5, 24.5); c.lineTo(46, 30); c.lineTo(36.5, 35.5); c.closePath();
  c.fillStyle = '#1b2236'; c.fill();
  c.restore();
}

// ---------------------------------------------------------------------------------------------
// Cinema Textures
// ---------------------------------------------------------------------------------------------
export function carpetTexture(tint = '#1b1d26', accent = '#2e2436', seed = 17) {
  const N = 512;
  const cv = canvas(N, N), c = cv.getContext('2d');
  const R = rng(seed);
  c.fillStyle = tint;
  c.fillRect(0, 0, N, N);
  // Subtle geometric cinema carpet weave
  c.strokeStyle = accent;
  c.lineWidth = 2;
  const step = 64;
  for (let y = 0; y < N; y += step) {
    for (let x = 0; x < N; x += step) {
      c.beginPath();
      c.moveTo(x, y + step / 2);
      c.lineTo(x + step / 2, y);
      c.lineTo(x + step, y + step / 2);
      c.lineTo(x + step / 2, y + step);
      c.closePath();
      c.stroke();
    }
  }
  for (let i = 0; i < 16000; i++) {
    c.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.06})`;
    c.fillRect(R() * N, R() * N, 1.5, 1.5);
  }
  return tex(cv, { repeat: true });
}

export function acousticPanelTexture() {
  const W = 512, H = 512;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const R = rng(33);
  c.fillStyle = '#161820';
  c.fillRect(0, 0, W, H);
  // Acoustic perforated ribs
  for (let x = 0; x < W; x += 32) {
    c.fillStyle = 'rgba(255,255,255,0.03)';
    c.fillRect(x, 0, 14, H);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(x + 28, 0, 4, H);
  }
  for (let y = 0; y < H; y += 128) {
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(0, y, W, 3);
  }
  for (let i = 0; i < 8000; i++) {
    c.fillStyle = `rgba(255,255,255,${R() * 0.03})`;
    c.fillRect(R() * W, R() * H, 1.5, 1.5);
  }
  return tex(cv, { repeat: true });
}

export function ribbonTexture(label = 'BOOKMYSHOW 3D · 4K ATMOS') {
  const W = 2048, H = 128;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a3a2f'); g.addColorStop(0.5, '#19c79a'); g.addColorStop(1, '#0a3a2f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(225,255,245,0.75)';
  c.lineWidth = 2.5;
  const step = 64;
  for (let x = -step; x < W + step; x += step) {
    c.beginPath();
    c.moveTo(x, H / 2); c.lineTo(x + step / 2, 16); c.lineTo(x + step, H / 2); c.lineTo(x + step / 2, H - 16); c.closePath();
    c.stroke();
  }
  for (let y = 0; y < H; y += 3) { c.fillStyle = 'rgba(0,0,0,0.14)'; c.fillRect(0, y, W, 1); }
  c.fillStyle = 'rgba(210,255,240,0.95)'; c.fillRect(0, 0, W, 4); c.fillRect(0, H - 4, W, 4);
  for (let x = 220; x < W; x += 1024) {
    c.fillStyle = '#061f1a'; c.fillRect(x - 16, 20, 580, H - 40);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    font(c, 800, 34, FONT, 4);
    c.fillStyle = '#eafff7';
    c.fillText(label.toUpperCase().slice(0, 34), x + 274, H / 2 + 2);
  }
  const t = tex(cv, { repeat: true });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function marqueeTexture(title = 'VANITHA CINEPLEX · RGB LASER 4K 3D ATMOS') {
  const W = 2048, H = 256;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#140c24'); g.addColorStop(0.5, '#2b123a'); g.addColorStop(1, '#121830');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#f3c34b'; c.lineWidth = 6; c.strokeRect(12, 12, W - 24, H - 24);
  drawEmblem(c, 130, H / 2, 130);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  font(c, 800, 58, FONT_DISPLAY, 3);
  c.fillStyle = '#fff5da';
  c.fillText(CONFIG.event.headline + ' · ' + CONFIG.event.subhead, 230, H * 0.38);
  font(c, 600, 34, FONT, 2);
  c.fillStyle = '#22c38e';
  c.fillText(title, 230, H * 0.72);
  return tex(cv);
}

export function rowBadgeTexture(label, accent = '#3ee08f') {
  const N = 128;
  const cv = canvas(N, N), c = cv.getContext('2d');
  c.fillStyle = '#090b10';
  c.fillRect(0, 0, N, N);
  c.strokeStyle = accent;
  c.lineWidth = 8;
  c.strokeRect(10, 10, N - 20, N - 20);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 800, 62, FONT);
  c.fillStyle = '#ffffff';
  c.fillText(label, N / 2, N / 2 + 3);
  return tex(cv);
}

export function stagePromptTexture(text = 'All eyes this way please') {
  const W = 1024, H = 128;
  const cv = canvas(W, H), c = cv.getContext('2d');
  c.clearRect(0, 0, W, H);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 600, 42, FONT, 4);
  c.fillStyle = 'rgba(180, 224, 255, 0.9)';
  c.shadowColor = 'rgba(90, 180, 255, 0.9)';
  c.shadowBlur = 16;
  c.fillText(text.toUpperCase(), W / 2, H / 2);
  return tex(cv);
}

export function exitSignTexture() {
  const W = 256, H = 128;
  const cv = canvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#041f12';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#3ee08f';
  c.lineWidth = 6;
  c.strokeRect(8, 8, W - 16, H - 16);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 800, 64, FONT, 8);
  c.fillStyle = '#6dffb5';
  c.fillText('EXIT', W / 2, H / 2 + 2);
  return tex(cv);
}

// ---------------------------------------------------------------------------------------------
// Materials for VIP / Exterior / Lights (preserved from Stadium 3D)
// ---------------------------------------------------------------------------------------------
export function travertineTexture() {
  const W = 1024, H = 1024;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const R = rng(31);
  const rowsN = 4, colsN = 2;
  for (let j = 0; j < rowsN; j++) for (let i = 0; i < colsN; i++) {
    const off = j % 2 ? W / colsN / 2 : 0;
    const x = i * (W / colsN) + off, y = j * (H / rowsN);
    const l = 74 + R() * 8;
    for (const ox of [0, -W]) {
      c.fillStyle = `hsl(${36 + R() * 4},${24 + R() * 8}%,${l}%)`;
      c.fillRect(x + ox, y, W / colsN, H / rowsN);
    }
  }
  for (let k = 0; k < 900; k++) {
    const y = R() * H, x = R() * W, len = 40 + R() * 260;
    c.strokeStyle = `rgba(${R() > 0.5 ? '150,120,80' : '255,250,235'},${0.06 + R() * 0.14})`;
    c.lineWidth = 0.6 + R() * 2.2;
    c.beginPath(); c.moveTo(x, y);
    c.bezierCurveTo(x + len * 0.3, y + (R() - 0.5) * 6, x + len * 0.6, y + (R() - 0.5) * 6, x + len, y + (R() - 0.5) * 4);
    c.stroke();
  }
  for (let k = 0; k < 2200; k++) { c.fillStyle = `rgba(120,95,60,${R() * 0.25})`; c.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 1.4); }
  c.strokeStyle = 'rgba(90,72,50,0.55)'; c.lineWidth = 2;
  for (let j = 0; j <= rowsN; j++) { c.beginPath(); c.moveTo(0, j * H / rowsN); c.lineTo(W, j * H / rowsN); c.stroke(); }
  for (let j = 0; j < rowsN; j++) for (let i = 0; i <= colsN; i++) {
    const off = j % 2 ? W / colsN / 2 : 0;
    c.beginPath(); c.moveTo(i * W / colsN + off, j * H / rowsN); c.lineTo(i * W / colsN + off, (j + 1) * H / rowsN); c.stroke();
  }
  return tex(cv, { repeat: true });
}

export function roofStoneTexture() {
  const N = 1024;
  const cv = canvas(N, N), c = cv.getContext('2d');
  const R = rng(57);
  c.fillStyle = '#33292d'; c.fillRect(0, 0, N, N);
  for (let i = 0; i < 400; i++) {
    const x = R() * N, y = R() * N, rad = 10 + R() * 120;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.05 + R() * 0.12;
    g.addColorStop(0, R() > 0.5 ? `rgba(140,115,125,${a})` : `rgba(20,16,22,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { c.fillStyle = g; c.fillRect(x - rad + ox, y - rad + oy, rad * 2, rad * 2); }
  }
  for (let k = 0; k < 140; k++) {
    let x = R() * N, y = R() * N;
    c.strokeStyle = `rgba(12,10,16,${0.35 + R() * 0.4})`;
    c.lineWidth = 0.8 + R() * 1.6;
    c.beginPath(); c.moveTo(x, y);
    const n = 4 + Math.floor(R() * 8);
    for (let s = 0; s < n; s++) { x += (R() - 0.5) * 60; y += (R() - 0.5) * 60; c.lineTo(x, y); }
    c.stroke();
  }
  for (let i = 0; i < 24000; i++) { c.fillStyle = `rgba(${R() > 0.5 ? '210,190,210' : '15,12,20'},${R() * 0.1})`; c.fillRect(R() * N, R() * N, 1.5, 1.5); }
  return tex(cv, { repeat: true });
}

export function woodSlatTexture() {
  const W = 1024, H = 1024;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const R = rng(5);
  const n = 32;
  for (let i = 0; i < n; i++) {
    const x = (i / n) * W, w = W / n;
    c.fillStyle = `hsl(${24 + R() * 6},${48 + R() * 10}%,${28 + R() * 8}%)`;
    c.fillRect(x, 0, w, H);
    for (let k = 0; k < 14; k++) {
      c.strokeStyle = `rgba(40,18,6,${0.1 + R() * 0.2})`;
      c.lineWidth = 0.6 + R();
      const gx = x + R() * w;
      c.beginPath(); c.moveTo(gx, 0); c.bezierCurveTo(gx + 3, H * 0.3, gx - 3, H * 0.6, gx + 1, H); c.stroke();
    }
    c.fillStyle = 'rgba(10,4,2,0.75)'; c.fillRect(x + w - 3, 0, 3, H);
  }
  return tex(cv, { repeat: true });
}

export function barShelfTexture() {
  const W = 2048, H = 1024;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const R = rng(77);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a2412'); g.addColorStop(1, '#1d1108');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const shelves = 4;
  for (let sIdx = 0; sIdx < shelves; sIdx++) {
    const y1 = (sIdx + 1) * (H / shelves) - 30;
    const bl = c.createLinearGradient(0, y1 - H / shelves + 30, 0, y1);
    bl.addColorStop(0, 'rgba(255,190,110,0.15)'); bl.addColorStop(1, 'rgba(255,200,120,0.85)');
    c.fillStyle = bl; c.fillRect(0, y1 - H / shelves + 34, W, H / shelves - 34);
    let x = 20;
    while (x < W - 30) {
      const bw = 26 + R() * 26, bh = 110 + R() * 110;
      const hue = [30, 18, 45, 120, 0, 200][Math.floor(R() * 6)];
      const lig = 20 + R() * 45;
      c.fillStyle = `hsla(${hue},${50 + R() * 40}%,${lig}%,0.92)`;
      c.beginPath();
      c.moveTo(x, y1); c.lineTo(x, y1 - bh * 0.62);
      c.quadraticCurveTo(x, y1 - bh * 0.75, x + bw * 0.35, y1 - bh * 0.8);
      c.lineTo(x + bw * 0.35, y1 - bh); c.lineTo(x + bw * 0.65, y1 - bh); c.lineTo(x + bw * 0.65, y1 - bh * 0.8);
      c.quadraticCurveTo(x + bw, y1 - bh * 0.75, x + bw, y1 - bh * 0.62); c.lineTo(x + bw, y1); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,240,215,0.5)'; c.fillRect(x + bw * 0.18, y1 - bh * 0.6, 3, bh * 0.5);
      c.fillStyle = 'rgba(245,235,215,0.8)'; c.fillRect(x + 3, y1 - bh * 0.42, bw - 6, bh * 0.16);
      x += bw + 6 + R() * 10;
    }
    c.fillStyle = '#c99a5e'; c.fillRect(0, y1, W, 10);
    c.fillStyle = 'rgba(255,220,160,0.9)'; c.fillRect(0, y1 + 10, W, 3);
  }
  return tex(cv);
}

export function glowTexture() {
  const N = 128;
  const cv = canvas(N, N), c = cv.getContext('2d');
  const g = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, N, N);
  return tex(cv, { srgb: false });
}

export function beamTexture() {
  const W = 128, H = 256;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / (W - 1), v = 1 - y / (H - 1);
    const edge = Math.pow(Math.sin(u * Math.PI), 2.0);
    const a = edge * Math.pow(v, 1.35) * 255;
    const i = (y * W + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a;
  }
  c.putImageData(img, 0, 0);
  return tex(cv, { srgb: false });
}

export function skyTexture(mode = 'dusk') {
  const W = 2048, H = 1024;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H / 2);
  if (mode === 'dusk') {
    g.addColorStop(0, '#0a1228'); g.addColorStop(0.45, '#24294c'); g.addColorStop(0.75, '#68486c'); g.addColorStop(0.92, '#cf8064'); g.addColorStop(1, '#f4bc84');
  } else {
    g.addColorStop(0, '#02040a'); g.addColorStop(0.7, '#08101c'); g.addColorStop(1, '#151822');
  }
  c.fillStyle = g; c.fillRect(0, 0, W, H / 2);
  c.fillStyle = mode === 'dusk' ? '#241a24' : '#06070a'; c.fillRect(0, H / 2, W, H / 2);
  if (mode === 'dusk') {
    const sg = c.createRadialGradient(W * 0.72, H / 2, 0, W * 0.72, H / 2, 420);
    sg.addColorStop(0, 'rgba(255,210,145,0.88)'); sg.addColorStop(1, 'rgba(255,160,100,0)');
    c.fillStyle = sg; c.fillRect(0, 0, W, H / 2);
  }
  const R = rng(3);
  for (let i = 0; i < (mode === 'dusk' ? 220 : 900); i++) {
    const y = R() * H * 0.36;
    c.fillStyle = `rgba(255,255,255,${R() * (mode === 'dusk' ? 0.5 : 0.8) * (1 - y / (H * 0.4))})`;
    c.fillRect(R() * W, y, 1.4, 1.4);
  }
  const t = tex(cv);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

export function cityGroundTexture() {
  const N = 2048;
  const cv = canvas(N, N), c = cv.getContext('2d');
  const em = canvas(N, N), e = em.getContext('2d');
  const R = rng(99);
  const SIZE = 1200;
  const M = (m) => N / 2 + (m / SIZE) * N;
  c.fillStyle = '#121318'; c.fillRect(0, 0, N, N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  // Plaza around multiplex
  const pg = c.createRadialGradient(N / 2, N / 2, 20, N / 2, N / 2, 240);
  pg.addColorStop(0, '#2a222c'); pg.addColorStop(1, 'rgba(18,19,24,0)');
  c.fillStyle = pg; c.fillRect(0, 0, N, N);
  // City street grid
  for (let k = -SIZE / 2; k <= SIZE / 2; k += 72) {
    if (Math.abs(k) < 55) continue;
    for (const ctx of [c, e]) {
      ctx.strokeStyle = ctx === c ? 'rgba(65,68,78,0.9)' : 'rgba(255,175,90,0.32)';
      ctx.lineWidth = ctx === c ? 10 : 2.5;
      ctx.beginPath(); ctx.moveTo(M(k), 0); ctx.lineTo(M(k), N); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, M(k)); ctx.lineTo(N, M(k)); ctx.stroke();
    }
  }
  // Glowing radial boulevards leading to the cinema plaza
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    for (const [ctx, w, col] of [[c, 16, 'rgba(90,82,95,0.8)'], [e, 5, 'rgba(255,140,45,0.75)'], [e, 2, 'rgba(110,230,255,0.7)']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(M(Math.cos(a) * 32), M(Math.sin(a) * 32));
      ctx.lineTo(M(Math.cos(a) * 580), M(Math.sin(a) * 580));
      ctx.stroke();
    }
  }
  // Ring promenade
  for (const [ctx, w, col] of [[c, 18, 'rgba(95,88,92,1)'], [e, 4, 'rgba(255,195,120,0.85)']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(N / 2, N / 2, (95 / SIZE) * N, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 0; i < 14000; i++) {
    const x = R() * N, y = R() * N;
    const dx = x - N / 2, dy = y - N / 2;
    if (dx * dx + dy * dy < ((85 / SIZE) * N) ** 2) continue;
    e.fillStyle = `rgba(255,${185 + R() * 65},${115 + R() * 115},${R() * 0.75})`;
    e.fillRect(x, y, 1.5, 1.5);
  }
  return { map: tex(c), emissiveMap: tex(e), size: SIZE };
}

export function buildingTexture() {
  const W = 256, H = 512;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const R = rng(13);
  c.fillStyle = '#181a22'; c.fillRect(0, 0, W, H);
  for (let y = 8; y < H; y += 16) for (let x = 6; x < W; x += 14) {
    const on = R() < 0.36;
    c.fillStyle = on ? `rgba(255,${190 + R() * 55},${125 + R() * 90},${0.6 + R() * 0.4})` : 'rgba(38,40,48,0.9)';
    c.fillRect(x, y, 8, 9);
  }
  return tex(cv, { repeat: true });
}

// Illuminated cinema entrance doorway header plaque
export function doorHeaderTexture(theatreName, screenBadge = '4K LASER ATMOS') {
  const W = 1024, H = 220;
  const cv = canvas(W, H), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#0c0d14'); g.addColorStop(0.5, '#191424'); g.addColorStop(1, '#0b0e18');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#d2a35a'; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 800, 28, FONT, 4);
  c.fillStyle = '#f3c34b';
  c.fillText(screenBadge.toUpperCase(), W / 2, H * 0.31);
  font(c, 800, 40, FONT_DISPLAY, 1);
  c.fillStyle = '#ffffff';
  const shortT = theatreName.length > 38 ? theatreName.slice(0, 36) + '…' : theatreName;
  c.fillText(shortT.toUpperCase(), W / 2, H * 0.67);
  return tex(cv);
}

// Custom procedural Movie Poster painted onto the holographic 3D ticket
export function drawMoviePoster(cv, movie, badge = '4K 3D') {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = 150, H = 220;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);

  const [bg0, bg1, gold, accent] = movie.posterPalette || ['#071e26', '#0d545e', '#f3c34b', '#3effd8'];
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, bg0); bg.addColorStop(0.55, bg1); bg.addColorStop(1, '#06070c');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);

  // Atmospheric radial aura
  const orb = c.createRadialGradient(W * 0.5, H * 0.36, 4, W * 0.5, H * 0.36, 62);
  orb.addColorStop(0, accent);
  orb.addColorStop(0.4, gold + '66');
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = orb; c.fillRect(0, 0, W, H);

  // Poster motif artwork
  c.save();
  if (movie.motif === 'pyramid') {
    c.fillStyle = '#071118';
    for (let t = 0; t < 5; t++) {
      const w = 110 - t * 18;
      c.fillRect(W / 2 - w / 2, H * 0.54 - t * 13, w, 14);
    }
    c.fillStyle = accent;
    c.fillRect(W / 2 - 7, H * 0.54 - 5 * 13 + 3, 14, 11);
  } else if (movie.motif === 'eclipse') {
    c.beginPath(); c.arc(W / 2, H * 0.38, 30, 0, Math.PI * 2);
    c.strokeStyle = gold; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(W / 2, H * 0.38, 25, 0, Math.PI * 2);
    c.fillStyle = '#090712'; c.fill();
  } else {
    c.translate(W / 2, H * 0.38);
    for (let r = 0; r < 3; r++) {
      c.rotate(0.4);
      c.strokeStyle = r % 2 ? gold : accent; c.lineWidth = 2;
      c.strokeRect(-22 + r * 5, -22 + r * 5, 44 - r * 10, 44 - r * 10);
    }
  }
  c.restore();

  // Bottom shadow gradient for legible title
  const bot = c.createLinearGradient(0, H * 0.48, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(0.45, 'rgba(5,7,12,0.85)'); bot.addColorStop(1, '#04050a');
  c.fillStyle = bot; c.fillRect(0, 0, W, H);

  // Format pill
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.beginPath(); c.roundRect(12, 10, W - 24, 18, 5); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 700, 8.5, FONT, 1);
  c.fillStyle = '#f8fafc';
  c.fillText(badge.slice(0, 18), W / 2, 19);

  // Title & subtitle
  font(c, 900, 19, FONT_DISPLAY, 0.5);
  c.fillStyle = gold;
  c.fillText(movie.shortTitle, W / 2, H - 52);

  font(c, 700, 8, FONT, 1.4);
  c.fillStyle = '#e2e8f0';
  c.fillText(movie.subtitle.slice(0, 22), W / 2, H - 34);

  font(c, 600, 7.5, FONT, 0.5);
  c.fillStyle = 'rgba(255,255,255,0.62)';
  c.fillText(`${movie.certificate} · ${movie.language}`.slice(0, 24), W / 2, H - 17);

  // Thin foil border
  c.strokeStyle = 'rgba(255,255,255,0.28)';
  c.lineWidth = 1.5;
  c.strokeRect(1, 1, W - 2, H - 2);
}
