/* Cock & Balls: Billiards Coop — game.js */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

/* ======================= constants ======================= */
const L = 1000, W = 500, RAIL = 58, R = 12.2;
const HEAD_X = L / 4, FOOT_X = L * 3 / 4;
const CORNER_GAP = 40, SIDE_GAP = 30;
const POCKETS = [
  { x: -8, y: -8, r: 27, side: false }, { x: L + 8, y: -8, r: 27, side: false },
  { x: -8, y: W + 8, r: 27, side: false }, { x: L + 8, y: W + 8, r: 27, side: false },
  { x: L / 2, y: -14, r: 24, side: true }, { x: L / 2, y: W + 14, r: 24, side: true }
];
const JAWS = [];
(function buildJaws() {
  const jr = 9;
  // corner jaws
  [[0, 0, 1, 1], [L, 0, -1, 1], [0, W, 1, -1], [L, W, -1, -1]].forEach(([cx, cy, sx, sy]) => {
    JAWS.push({ x: cx + sx * CORNER_GAP, y: cy - sy * jr * 0.9, r: jr });
    JAWS.push({ x: cx - sx * jr * 0.9, y: cy + sy * CORNER_GAP, r: jr });
  });
  // side jaws
  [0, W].forEach(cy => { const sy = cy === 0 ? -1 : 1;
    JAWS.push({ x: L / 2 - SIDE_GAP, y: cy - sy * jr * 0.8, r: jr });
    JAWS.push({ x: L / 2 + SIDE_GAP, y: cy - sy * jr * 0.8, r: jr });
  });
})();
const BALL_COLORS = { 1: '#e8b51a', 2: '#1f4fb5', 3: '#c8202a', 4: '#5b2a86', 5: '#e8701a', 6: '#1c7a3c', 7: '#7a1e26', 8: '#141414' };
for (let i = 9; i <= 15; i++) BALL_COLORS[i] = BALL_COLORS[i - 8];
const FELTS = {
  emerald: { name: 'Classic Emerald', base: '#1d6b3c', dark: '#0f4224', light: '#2c8550' },
  barn: { name: 'Strawberry Barn Red', base: '#8e2430', dark: '#5a121b', light: '#a83642' },
  sage: { name: 'Sage Meadow', base: '#6f8a62', dark: '#46593c', light: '#8aa47a' },
  midnight: { name: 'Midnight Coop', base: '#1f2f55', dark: '#101a33', light: '#2e4272' }
};
const AVATARS = {
  zaa: 'img/avatar_zaa.webp', cameron: 'img/avatar_cameron.webp', nando: 'img/avatar_nando.webp',
  buff: 'img/avatar_buff.webp', laced: 'img/avatar_laced.webp', crested: 'img/avatar_crested.webp'
};
const AVATAR_KEYS = Object.keys(AVATARS);
const DEFAULTS = [
  { name: 'Zaa', avatar: 'zaa' }, { name: 'Cameron', avatar: 'cameron' },
  { name: 'Buff', avatar: 'buff' }, { name: 'Laced', avatar: 'laced' }
];
const groupOf = id => id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe';

/* ======================= persisted prefs ======================= */
const prefs = Object.assign({ felt: 'emerald', speckle: false, mute: false, names: DEFAULTS.map(d => d.name), avatars: DEFAULTS.map(d => d.avatar), where: 'local', type: 'versus', count: 2, ai: 'chill' },
  JSON.parse(localStorage.getItem('cockballs_prefs') || '{}'));
function savePrefs() { try { localStorage.setItem('cockballs_prefs', JSON.stringify(prefs)); } catch (e) {} }

/* ======================= audio ======================= */
const Snd = {
  ctx: null, muted: prefs.mute,
  init() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  noise(dur) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; },
  tone(freq, dur, type, gain, slide, delay) {
    if (this.muted || !this.ctx) return; const c = this.ctx, t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  },
  burst(dur, freq, gain, type, delay) {
    if (this.muted || !this.ctx) return; const c = this.ctx, t = c.currentTime + (delay || 0);
    const n = this.noise(dur), f = c.createBiquadFilter(), g = c.createGain(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(c.destination); n.start(t);
  },
  strike(p) { this.burst(0.07, 1800, 0.25 + p * 0.4); this.tone(220, 0.08, 'triangle', 0.15 + p * 0.2, 120); },
  clack(v) { const g = Math.min(0.6, 0.08 + v / 1800); this.burst(0.045, 3200, g, 'highpass'); this.tone(1400 + Math.random() * 400, 0.04, 'sine', g * 0.5, 900); },
  cushion(v) { const g = Math.min(0.4, 0.05 + v / 2500); this.tone(120, 0.12, 'sine', g, 70); this.burst(0.06, 500, g * 0.6, 'lowpass'); },
  pocket() { this.tone(180, 0.18, 'sine', 0.35, 60); this.burst(0.12, 700, 0.2, 'lowpass', 0.05); this.tone(90, 0.2, 'triangle', 0.2, 50, 0.1); },
  cluck() { [0, 0.11, 0.2].forEach((d, i) => this.tone(700 - i * 90, 0.07, 'square', 0.06, 420 - i * 60, d)); },
  bawk() { this.tone(520, 0.12, 'sawtooth', 0.12, 900); this.tone(900, 0.28, 'sawtooth', 0.14, 300, 0.12); this.tone(300, 0.2, 'square', 0.05, 200, 0.3); },
  crow() { this.tone(420, 0.25, 'sawtooth', 0.12, 700); this.tone(700, 0.3, 'sawtooth', 0.12, 640, 0.22); this.tone(640, 0.25, 'sawtooth', 0.11, 520, 0.5); this.tone(500, 0.6, 'sawtooth', 0.12, 330, 0.72); }
};

/* ======================= textures ======================= */
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
let bgCanvas = null, tableCanvas = null, tableKey = '';

function paintBackdrop(w, h) {
  const c = mkCanvas(w, h), g = c.getContext('2d'), rnd = rng(7);
  const pw = Math.max(46, Math.round(w / 9));
  for (let x = 0, i = 0; x < w; x += pw, i++) {
    const base = 58 + Math.floor(rnd() * 22);
    const grd = g.createLinearGradient(x, 0, x + pw, 0);
    grd.addColorStop(0, 'rgb(' + (base + 18) + ',' + (base - 8) + ',' + (base - 26) + ')');
    grd.addColorStop(0.5, 'rgb(' + (base + 8) + ',' + (base - 14) + ',' + (base - 30) + ')');
    grd.addColorStop(1, 'rgb(' + (base - 10) + ',' + (base - 26) + ',' + (base - 36) + ')');
    g.fillStyle = grd; g.fillRect(x, 0, pw, h);
    // grain streaks
    for (let k = 0; k < 26; k++) {
      const gx = x + rnd() * pw; g.strokeStyle = 'rgba(' + (rnd() > 0.5 ? '30,16,6' : '150,100,50') + ',' + (0.08 + rnd() * 0.16) + ')';
      g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath(); g.moveTo(gx, 0);
      for (let y = 0; y < h; y += 40) g.lineTo(gx + Math.sin(y * 0.01 + k) * 3 + (rnd() - 0.5) * 2, y);
      g.stroke();
    }
    // knots
    if (rnd() > 0.45) { const ky = rnd() * h, kx = x + pw * (0.3 + rnd() * 0.4); for (let r = 12; r > 1; r -= 2.2) { g.strokeStyle = 'rgba(35,18,6,' + (0.18 + (12 - r) * 0.03) + ')'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx, ky, r * 0.55, r, 0.2, 0, Math.PI * 2); g.stroke(); } }
    // plank gap + nail heads
    g.fillStyle = 'rgba(10,5,2,.75)'; g.fillRect(x + pw - 2, 0, 2.5, h);
    g.fillStyle = 'rgba(255,200,130,.07)'; g.fillRect(x, 0, 1.5, h);
  }
  // warm lamp glow from top
  const lg = g.createRadialGradient(w / 2, -h * 0.1, 10, w / 2, h * 0.2, Math.max(w, h) * 0.9);
  lg.addColorStop(0, 'rgba(255,190,100,.28)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
  // string lights
  g.strokeStyle = 'rgba(20,12,6,.9)'; g.lineWidth = 2; g.beginPath();
  const n = Math.max(6, Math.round(w / 70));
  for (let i = 0; i <= n; i++) { const x = (i / n) * w, y = 14 + Math.sin(i * Math.PI) * 0 + ((i % 2) ? 26 : 10); if (i === 0) g.moveTo(x, y); else g.quadraticCurveTo(x - w / n / 2, y + 14, x, y); }
  g.stroke();
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w, y = ((i % 2) ? 26 : 10) + 8;
    const halo = g.createRadialGradient(x, y + 8, 1, x, y + 8, 46); halo.addColorStop(0, 'rgba(255,210,120,.55)'); halo.addColorStop(0.4, 'rgba(255,170,70,.18)'); halo.addColorStop(1, 'rgba(255,150,50,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(x, y + 8, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a2a18'; g.fillRect(x - 3, y - 6, 6, 6);
    const bg = g.createRadialGradient(x - 2, y + 5, 1, x, y + 8, 8); bg.addColorStop(0, '#fff6d0'); bg.addColorStop(0.5, '#ffc860'); bg.addColorStop(1, '#d9822a');
    g.fillStyle = bg; g.beginPath(); g.ellipse(x, y + 8, 5.5, 8, 0, 0, Math.PI * 2); g.fill();
  }
  // vignette
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  return c;
}

function woodPattern(g, x, y, w, h, vertical, seed) {
  const rnd = rng(seed);
  const grd = vertical ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, '#7a4524'); grd.addColorStop(0.35, '#9a5a2e'); grd.addColorStop(0.7, '#6e3b1d'); grd.addColorStop(1, '#4e2812');
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let k = 0; k < 34; k++) {
    const off = rnd(); const dark = rnd() > 0.4;
    g.strokeStyle = dark ? 'rgba(40,18,6,' + (0.12 + rnd() * 0.25) + ')' : 'rgba(220,150,80,' + (0.08 + rnd() * 0.14) + ')';
    g.lineWidth = 0.5 + rnd() * 1.8; g.beginPath();
    if (vertical) { const gx = x + off * w; g.moveTo(gx, y); for (let yy = y; yy < y + h; yy += 30) g.lineTo(gx + Math.sin(yy * 0.013 + k) * 2.5, yy); }
    else { const gy = y + off * h; g.moveTo(x, gy); for (let xx = x; xx < x + w; xx += 30) g.lineTo(xx, gy + Math.sin(xx * 0.011 + k) * 2.5); }
    g.stroke();
  }
  g.restore();
}

function paintTable(feltKey) {
  const S = 1.4; // bake scale
  const ow = L + RAIL * 2, oh = W + RAIL * 2;
  const c = mkCanvas(Math.round(ow * S), Math.round(oh * S)), g = c.getContext('2d');
  g.scale(S, S); g.translate(RAIL, RAIL);
  const F = FELTS[feltKey] || FELTS.emerald, rnd = rng(42);
  // outer shadow
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
  g.fillStyle = '#3a200f'; roundRect(g, -RAIL, -RAIL, ow, oh, 30); g.fill(); g.restore();
  // rails wood
  g.save(); roundRect(g, -RAIL, -RAIL, ow, oh, 30); g.clip();
  woodPattern(g, -RAIL, -RAIL, ow, RAIL, false, 3); // top
  woodPattern(g, -RAIL, W, ow, RAIL, false, 5); // bottom
  woodPattern(g, -RAIL, 0, RAIL, W, true, 7); // left
  woodPattern(g, L, 0, RAIL, W, true, 9); // right
  // corners
  woodPattern(g, -RAIL, -RAIL, RAIL, RAIL, false, 11); woodPattern(g, L, -RAIL, RAIL, RAIL, false, 12);
  woodPattern(g, -RAIL, W, RAIL, RAIL, false, 13); woodPattern(g, L, W, RAIL, RAIL, false, 14);
  // outer bevel highlight
  g.strokeStyle = 'rgba(255,210,140,.35)'; g.lineWidth = 3; roundRect(g, -RAIL + 3, -RAIL + 3, ow - 6, oh - 6, 27); g.stroke();
  g.strokeStyle = 'rgba(20,8,2,.6)'; g.lineWidth = 3; roundRect(g, -RAIL + 9, -RAIL + 9, ow - 18, oh - 18, 24); g.stroke();
  // inner rail bevel around cushion
  const cush = 20;
  g.restore();
  // felt
  g.fillStyle = F.base; g.fillRect(-cush, -cush, L + cush * 2, W + cush * 2);
  // cushions (felt-covered rubber) drawn as bevel band
  const drawCushion = () => {
    g.save();
    // top cushion segments with gaps for pockets
    const seg = (x0, y0, x1, y1) => { g.fillStyle = F.dark; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
    seg(CORNER_GAP - 6, -cush, L / 2 - SIDE_GAP + 4, 0);
    seg(L / 2 + SIDE_GAP - 4, -cush, L - CORNER_GAP + 6, 0);
    seg(CORNER_GAP - 6, W, L / 2 - SIDE_GAP + 4, W + cush);
    seg(L / 2 + SIDE_GAP - 4, W, L - CORNER_GAP + 6, W + cush);
    seg(-cush, CORNER_GAP - 6, 0, W - CORNER_GAP + 6);
    seg(L, CORNER_GAP - 6, L + cush, W - CORNER_GAP + 6);
    g.restore();
  };
  drawCushion();
  // woven micro-grain
  g.save(); g.beginPath(); g.rect(-cush, -cush, L + cush * 2, W + cush * 2); g.clip();
  const img = g.getImageData(0, 0, 1, 1); // noop to keep structure
  for (let i = 0; i < 9000; i++) {
    const x = -cush + rnd() * (L + cush * 2), y = -cush + rnd() * (W + cush * 2);
    const a = rnd();
    g.fillStyle = a > 0.5 ? 'rgba(255,255,230,' + (0.03 + rnd() * 0.06) + ')' : 'rgba(0,0,0,' + (0.05 + rnd() * 0.08) + ')';
    if (a > 0.5) g.fillRect(x, y, 1.6, 0.8); else g.fillRect(x, y, 0.8, 1.6);
  }
  // weave lines
  g.strokeStyle = 'rgba(255,255,255,.025)'; g.lineWidth = 0.6;
  for (let x = -cush; x < L + cush; x += 4) { g.beginPath(); g.moveTo(x, -cush); g.lineTo(x, W + cush); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.05)';
  for (let y = -cush; y < W + cush; y += 4) { g.beginPath(); g.moveTo(-cush, y); g.lineTo(L + cush, y); g.stroke(); }
  // chalk dust smudges
  for (let i = 0; i < 9; i++) {
    const x = rnd() * L, y = rnd() * W, r = 14 + rnd() * 30;
    const cg = g.createRadialGradient(x, y, 0, x, y, r); cg.addColorStop(0, 'rgba(150,190,230,.07)'); cg.addColorStop(1, 'rgba(150,190,230,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // overhead lamp spotlight vignette
  const sp = g.createRadialGradient(L / 2, W / 2, 60, L / 2, W / 2, L * 0.62);
  sp.addColorStop(0, 'rgba(255,236,180,.20)'); sp.addColorStop(0.45, 'rgba(255,220,150,.05)'); sp.addColorStop(0.8, 'rgba(0,0,0,.16)'); sp.addColorStop(1, 'rgba(0,0,0,.42)');
  g.fillStyle = sp; g.fillRect(-cush, -cush, L + cush * 2, W + cush * 2);
  g.restore();
  // cushion inner edge shading
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(CORNER_GAP - 6, 0); g.lineTo(L / 2 - SIDE_GAP + 4, 0); g.moveTo(L / 2 + SIDE_GAP - 4, 0); g.lineTo(L - CORNER_GAP + 6, 0);
  g.moveTo(CORNER_GAP - 6, W); g.lineTo(L / 2 - SIDE_GAP + 4, W); g.moveTo(L / 2 + SIDE_GAP - 4, W); g.lineTo(L - CORNER_GAP + 6, W);
  g.moveTo(0, CORNER_GAP - 6); g.lineTo(0, W - CORNER_GAP + 6); g.moveTo(L, CORNER_GAP - 6); g.lineTo(L, W - CORNER_GAP + 6); g.stroke();
  // cushion top highlight
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(CORNER_GAP - 6, -cush + 4); g.lineTo(L / 2 - SIDE_GAP + 4, -cush + 4); g.moveTo(L / 2 + SIDE_GAP - 4, -cush + 4); g.lineTo(L - CORNER_GAP + 6, -cush + 4); g.stroke();
  // head string (baulk line) & spots
  g.save(); g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,250,230,.22)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(HEAD_X, 0); g.lineTo(HEAD_X, W); g.stroke(); g.restore();
  [[HEAD_X, W / 2], [FOOT_X, W / 2], [L / 2, W / 2]].forEach(([x, y]) => { g.fillStyle = 'rgba(255,250,230,.55)'; g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); });
  // head spot ring
  g.strokeStyle = 'rgba(255,250,230,.25)'; g.lineWidth = 1; g.beginPath(); g.arc(HEAD_X, W / 2, 7, 0, Math.PI * 2); g.stroke();

  // pockets: leather-netted holes
  POCKETS.forEach(p => {
    const pr = p.r + 6;
    // leather rim
    const lg = g.createRadialGradient(p.x - 4, p.y - 4, pr * 0.5, p.x, p.y, pr + 8);
    lg.addColorStop(0, '#1a0d06'); lg.addColorStop(0.72, '#2a160b'); lg.addColorStop(0.86, '#5a3418'); lg.addColorStop(1, '#3a200e');
    g.fillStyle = lg; g.beginPath(); g.arc(p.x, p.y, pr + 7, 0, Math.PI * 2); g.fill();
    // stitching
    g.save(); g.setLineDash([3, 3]); g.strokeStyle = 'rgba(230,190,120,.55)'; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y, pr + 4, 0, Math.PI * 2); g.stroke(); g.restore();
    // hole
    const hg = g.createRadialGradient(p.x, p.y + 3, 2, p.x, p.y, pr);
    hg.addColorStop(0, '#000'); hg.addColorStop(0.75, '#070403'); hg.addColorStop(1, '#1c100a');
    g.fillStyle = hg; g.beginPath(); g.arc(p.x, p.y, pr - 1, 0, Math.PI * 2); g.fill();
    // net mesh
    g.save(); g.beginPath(); g.arc(p.x, p.y, pr - 1, 0, Math.PI * 2); g.clip();
    g.strokeStyle = 'rgba(190,160,110,.22)'; g.lineWidth = 0.8;
    for (let k = -pr; k < pr; k += 5) { g.beginPath(); g.moveTo(p.x + k, p.y - pr); g.lineTo(p.x + k + pr, p.y + pr); g.stroke(); g.beginPath(); g.moveTo(p.x + k, p.y - pr); g.lineTo(p.x + k - pr, p.y + pr); g.stroke(); }
    // straw hint
    g.strokeStyle = 'rgba(220,180,90,.25)'; for (let k = 0; k < 5; k++) { const a = k * 1.3; g.beginPath(); g.moveTo(p.x + Math.cos(a) * pr * 0.4, p.y + pr * 0.5); g.lineTo(p.x + Math.cos(a) * pr * 0.9, p.y + pr * 0.8); g.stroke(); }
    g.restore();
  });

  // diamond sights (pearl)
  const diamond = (x, y, ang) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 3;
    const dg = g.createLinearGradient(-4, -6, 4, 6); dg.addColorStop(0, '#fffaf0'); dg.addColorStop(0.5, '#efe0c0'); dg.addColorStop(1, '#b89a68');
    g.fillStyle = dg; g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 0); g.lineTo(0, 7); g.lineTo(-4.5, 0); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(-1, -2, 1.2, 2, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  for (let i = 1; i <= 3; i++) {
    diamond(L / 8 * i, -RAIL / 2 - 8, 0); diamond(L / 2 + L / 8 * i, -RAIL / 2 - 8, 0);
    diamond(L / 8 * i, W + RAIL / 2 + 8, 0); diamond(L / 2 + L / 8 * i, W + RAIL / 2 + 8, 0);
  }
  for (let i = 1; i <= 3; i++) { diamond(-RAIL / 2 - 8, W / 4 * i, Math.PI / 2); diamond(L + RAIL / 2 + 8, W / 4 * i, Math.PI / 2); }

  // brass corner castings with rivets
  const brass = (cx, cy, sx, sy) => {
    g.save();
    const x0 = sx > 0 ? -RAIL : L, y0 = sy > 0 ? -RAIL : W;
    g.beginPath();
    const bx = sx > 0 ? -RAIL : L + RAIL, by = sy > 0 ? -RAIL : W + RAIL;
    g.moveTo(bx, by - sy * 46); g.lineTo(bx, by - sy * 22); g.quadraticCurveTo(bx, by, bx + sx * 22, by); g.lineTo(bx + sx * 46, by);
    g.lineTo(bx + sx * 46, by - sy * 0); g.lineTo(bx + sx * 0, by); g.closePath();
    // simpler: L-shaped plate
    g.beginPath();
    const ix = sx > 0 ? -RAIL + 4 : L + RAIL - 4, iy = sy > 0 ? -RAIL + 4 : W + RAIL - 4;
    g.moveTo(ix, iy); g.lineTo(ix + sx * 50, iy); g.lineTo(ix + sx * 50, iy + sy * 12); g.lineTo(ix + sx * 12, iy + sy * 12); g.lineTo(ix + sx * 12, iy + sy * 50); g.lineTo(ix, iy + sy * 50); g.closePath();
    const bg = g.createLinearGradient(ix, iy, ix + sx * 50, iy + sy * 50); bg.addColorStop(0, '#f1d58a'); bg.addColorStop(0.5, '#c49a45'); bg.addColorStop(1, '#7d5a1e');
    g.fillStyle = bg; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4; g.fill(); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(60,35,8,.7)'; g.lineWidth = 1; g.stroke();
    [[sx * 38, sy * 6], [sx * 6, sy * 38], [sx * 6, sy * 6]].forEach(([dx, dy]) => {
      const rx = ix + dx, ry = iy + dy; const rg = g.createRadialGradient(rx - 1, ry - 1, 0.5, rx, ry, 3.2);
      rg.addColorStop(0, '#fff0b8'); rg.addColorStop(1, '#6e4e18'); g.fillStyle = rg; g.beginPath(); g.arc(rx, ry, 3, 0, Math.PI * 2); g.fill();
    });
    g.restore();
  };
  brass(0, 0, 1, 1); brass(L, 0, -1, 1); brass(0, W, 1, -1); brass(L, W, -1, -1);
  // side pocket brass plates
  [0, W].forEach(cy => {
    const sy = cy === 0 ? -1 : 1; const py = cy === 0 ? -RAIL + 4 : W + RAIL - 16;
    const bg = g.createLinearGradient(0, py, 0, py + 12); bg.addColorStop(0, '#e9c878'); bg.addColorStop(1, '#8a6524');
    [-1, 1].forEach(s => { g.fillStyle = bg; roundRect(g, L / 2 + s * (SIDE_GAP + 12) - 9, py, 18, 12, 3); g.fill(); g.fillStyle = '#6e4e18'; g.beginPath(); g.arc(L / 2 + s * (SIDE_GAP + 12), py + 6, 2.4, 0, Math.PI * 2); g.fill(); });
  });
  return c;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ======================= game state ======================= */
const G = {
  screen: 'lobby',
  where: prefs.where, type: prefs.type, count: prefs.count, ai: prefs.ai,
  players: [], // {name, avatar, side, ai, seat}
  balls: [],
  phase: 'aim', // aim | moving | place | over
  isBreak: true, open: true,
  groups: [null, null],
  shooter: 0,
  nextPtr: [0, 0],
  ballInHand: false, kitchen: false,
  winner: null, wins: [0, 0],
  aim: 0, power: 0,
  message: 'Drag on the table to aim',
  matchType: 'versus',
  shot: null,
  cueAnim: 0, strikeT: 0,
  particles: [],
  remoteAim: null,
  aiTimer: 0, aiPlan: null,
  rackNo: 0
};
const isAuthority = () => !(G.where === 'online' && Net.role === 'guest');

function sideMembers(side) { return G.players.map((p, i) => i).filter(i => G.players[i].side === side); }
function teamName(side) {
  const m = sideMembers(side).map(i => G.players[i].name);
  if (!m.length) return '';
  if (G.matchType === 'coop' && side === 0) return m.length > 1 ? 'TEAM ' + m.join(' & ').toUpperCase() : m[0].toUpperCase();
  return m.length > 1 ? 'Team ' + m.join(' & ') : m[0];
}

function newBall(id, x, y) { return { id, x, y, vx: 0, vy: 0, pocketed: false, sink: 0, px: x, py: y, rot: Math.random() * 6 }; }
function rack() {
  const balls = [newBall(0, HEAD_X, W / 2)];
  const ids = [[1], [9, 2], [3, 8, 10], [11, 7, 12, 5], [6, 13, 14, 4, 15]];
  // ensure back-row corners: one solid one stripe -> 6 and 15 ok. 
  const dx = R * 2 * Math.sqrt(3) / 2 + 0.3, dy = R * 2 + 0.3;
  ids.forEach((row, i) => row.forEach((id, j) => balls.push(newBall(id, FOOT_X + i * dx, W / 2 + (j - i / 2) * dy))));
  G.balls = balls;
}
function cueBall() { return G.balls[0]; }

function buildPlayers(list, matchType) {
  G.matchType = matchType;
  G.players = list.map((p, i) => ({ name: p.name, avatar: p.avatar, seat: p.seat, ai: !!p.ai, side: 0 }));
  if (matchType === 'coop') {
    G.players.forEach(p => p.side = 0);
    G.players.push({ name: 'Nando', avatar: 'nando', seat: -1, ai: true, side: 1 });
  } else {
    const n = G.players.length;
    G.players.forEach((p, i) => { p.side = n === 2 ? i : (i % 2); });
    if (n === 1) { G.players[0].side = 0; G.players.push({ name: 'Nando', avatar: 'nando', seat: -1, ai: true, side: 1 }); }
  }
}

function startMatch(list, matchType, keepWins) {
  buildPlayers(list, matchType);
  if (!keepWins) G.wins = [0, 0];
  newRack(0);
  G.screen = 'game';
  $('#lobby').classList.add('hidden'); $('#game').classList.remove('hidden');
  $('#endOverlay').classList.add('hidden'); $('#menuOverlay').classList.add('hidden');
  resize();
  updateHud();
  netBroadcastState(true);
}
function newRack(breakerSide) {
  rack();
  G.phase = 'place'; G.isBreak = true; G.open = true; G.groups = [null, null];
  G.winner = null; G.ballInHand = true; G.kitchen = true; G.power = 0; G.rackNo++;
  G.nextPtr = [0, 0];
  const mem = sideMembers(breakerSide);
  G.shooter = mem[0];
  G.message = G.players[G.shooter].name + ': drag the cue ball to place it, then aim & break!';
  G.aiTimer = 0; G.aiPlan = null;
}

/* ======================= physics ======================= */
const events = { first: null, pocketed: [], railBalls: new Set(), cushionAfter: false, anyContact: false };
function resetEvents() { events.first = null; events.pocketed = []; events.railBalls = new Set(); events.cushionAfter = false; events.anyContact = false; }

function strike(angle, power) {
  if (G.phase !== 'aim') return;
  const cb = cueBall();
  if (cb.pocketed) return;
  const speed = 260 + power * 2100;
  cb.vx = Math.cos(angle) * speed; cb.vy = Math.sin(angle) * speed;
  G.aim = angle; G.phase = 'moving'; G.ballInHand = false; G.strikeT = 0.18;
  resetEvents();
  Snd.strike(power);
  puff(cb.x - Math.cos(angle) * R, cb.y - Math.sin(angle) * R);
  G.message = '';
}

function stepPhysics(dt) {
  const balls = G.balls;
  const maxV = Math.max(...balls.map(b => Math.hypot(b.vx, b.vy)), 1);
  const subs = Math.max(2, Math.min(24, Math.ceil(maxV * dt / (R * 0.5))));
  const h = dt / subs;
  for (let s = 0; s < subs; s++) {
    for (const b of balls) {
      if (b.pocketed) { if (b.sink > 0) b.sink = Math.max(0, b.sink - h * 3); continue; }
      b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        const dec = 150 + sp * 0.55; // rolling friction
        const ns = Math.max(0, sp - dec * h);
        b.vx *= ns / sp; b.vy *= ns / sp;
        if (ns < 3) { b.vx = 0; b.vy = 0; }
        b.rot += sp * h / R;
      }
    }
    // ball collisions
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.pocketed || b.pocketed) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < R * 2 && d > 0) {
        const nx = dx / d, ny = dy / d, overlap = R * 2 - d;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2; b.x += nx * overlap / 2; b.y += ny * overlap / 2;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) {
          const e = 0.96, imp = -(1 + e) * rv / 2;
          a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
          if (a.id === 0 || b.id === 0) { if (events.first === null) events.first = a.id === 0 ? b.id : a.id; }
          events.anyContact = true;
          const v = Math.abs(rv); if (v > 25) { Snd.clack(v); if (v > 300) sparkle((a.x + b.x) / 2, (a.y + b.y) / 2, 3); }
        }
      }
    }
    for (const b of balls) { if (!b.pocketed) { collideCushions(b); checkPockets(b); } }
    // jaw collisions
    for (const b of balls) {
      if (b.pocketed) continue;
      for (const jw of JAWS) {
        const dx = b.x - jw.x, dy = b.y - jw.y, d = Math.hypot(dx, dy), rr = R + jw.r;
        if (d < rr && d > 0) {
          const nx = dx / d, ny = dy / d; b.x = jw.x + nx * rr; b.y = jw.y + ny * rr;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; if (-vn > 40) Snd.cushion(-vn); }
        }
      }
    }
  }
}
function inCornerMouthX(b) { return b.y < CORNER_GAP - R * 0.6 || b.y > W - (CORNER_GAP - R * 0.6); }
function inCornerMouthY(b) { return b.x < CORNER_GAP - R * 0.6 || b.x > L - (CORNER_GAP - R * 0.6); }
function inSideMouth(b) { return Math.abs(b.x - L / 2) < SIDE_GAP - R * 0.5; }
const REST_C = 0.78;
function collideCushions(b) {
  let hit = 0;
  if (b.x < R && !(inCornerMouthX(b))) { b.x = R; if (b.vx < 0) { hit = -b.vx; b.vx = -b.vx * REST_C; } }
  if (b.x > L - R && !(inCornerMouthX(b))) { b.x = L - R; if (b.vx > 0) { hit = b.vx; b.vx = -b.vx * REST_C; } }
  if (b.y < R && !(inCornerMouthY(b) || inSideMouth(b))) { b.y = R; if (b.vy < 0) { hit = -b.vy; b.vy = -b.vy * REST_C; } }
  if (b.y > W - R && !(inCornerMouthY(b) || inSideMouth(b))) { b.y = W - R; if (b.vy > 0) { hit = b.vy; b.vy = -b.vy * REST_C; } }
  if (hit > 0) {
    if (b.id !== 0) events.railBalls.add(b.id); if (events.first !== null) events.cushionAfter = true;
    if (hit > 40) Snd.cushion(hit);
  }
  // escaped far outside -> swallow
  if (b.x < -R * 2 || b.x > L + R * 2 || b.y < -R * 2 || b.y > W + R * 2) sinkBall(b);
}
function checkPockets(b) {
  for (const p of POCKETS) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < p.r + R * 0.35) {
      // only if beyond cushion line or very near
      sinkBall(b, p); return;
    }
  }
}
function sinkBall(b, p) {
  if (b.pocketed) return;
  b.pocketed = true; b.sink = 1; b.vx = 0; b.vy = 0;
  if (p) { b.px = p.x; b.py = p.y; } else { b.px = b.x; b.py = b.y; }
  events.pocketed.push(b.id);
  Snd.pocket();
  featherBurst(b.px, b.py);
}
function moving() { return G.balls.some(b => !b.pocketed && (b.vx !== 0 || b.vy !== 0)); }

/* ======================= rules ======================= */
function remaining(side) {
  const grp = G.groups[side];
  if (!grp) return [];
  return G.balls.filter(b => !b.pocketed && groupOf(b.id) === grp);
}
function evaluateShot() {
  const shooter = G.players[G.shooter], side = shooter.side, other = 1 - side;
  const pocketed = events.pocketed.slice();
  const objPocketed = pocketed.filter(id => id !== 0);
  const cueIn = pocketed.includes(0) || cueBall().pocketed;
  const eightIn = pocketed.includes(8);
  const wasBreak = G.isBreak;
  let foul = false, foulReason = '', result = null; // 'win' | 'loss'
  const myGroupBefore = G.groups[side];
  const onEightBefore = myGroupBefore && !G.balls.some(b => b.id !== 8 && groupOf(b.id) === myGroupBefore && (!b.pocketed || objPocketed.includes(b.id)));

  if (events.first === null) { foul = true; foulReason = 'No ball hit'; }
  if (cueIn) { foul = true; foulReason = 'Scratch'; }

  if (wasBreak) {
    if (!foul && objPocketed.filter(i => i !== 8).length === 0 && events.railBalls.size < 4) { foul = true; foulReason = 'Weak break'; }
  } else if (events.first !== null) {
    if (G.open) { if (events.first === 8) { foul = true; foulReason = 'Hit the 8 first'; } }
    else if (onEightBefore) { if (events.first !== 8) { foul = true; foulReason = 'Must hit the 8 first'; } }
    else if (groupOf(events.first) !== myGroupBefore) { foul = true; foulReason = 'Wrong ball first'; }
  }

  // 8 ball on break: spot it
  if (wasBreak && eightIn) { respot(8); }
  if (!wasBreak && eightIn) {
    if (onEightBefore && !foul && !cueIn) result = 'win';
    else result = 'loss';
  }
  if (!wasBreak && cueIn && onEightBefore && eightIn) result = 'loss';

  // group assignment (after break, open table, legal pocket of solid/stripe)
  let assigned = false;
  if (!wasBreak && G.open && !foul && !eightIn) {
    const firstObj = objPocketed.find(id => id !== 8);
    if (firstObj !== undefined) {
      const grp = groupOf(firstObj);
      G.groups[side] = grp; G.groups[other] = grp === 'solid' ? 'stripe' : 'solid'; G.open = false; assigned = true;
    }
  }
  G.isBreak = false;

  // did shooter legally pocket own ball?
  let kept = false;
  if (!foul && !result) {
    if (wasBreak) kept = objPocketed.length > 0;
    else if (assigned) kept = true;
    else if (G.groups[side]) kept = objPocketed.some(id => groupOf(id) === G.groups[side]);
    else kept = objPocketed.some(id => id !== 8);
  }

  // combo / reaction
  const nObj = objPocketed.filter(i => !(wasBreak && i === 8)).length;
  if (nObj >= 2) { banner('COMBO x' + nObj + '!'); react('Cluck yeah! 🐔'); Snd.cluck(); }
  else if (nObj === 1 && !result) { react(['Nice shot! 🎯', 'Egg-cellent!', 'Cluck yeah! 🐔'][Math.floor(Math.random() * 3)]); if (Math.random() < 0.5) Snd.cluck(); }

  if (result) {
    const winSide = result === 'win' ? side : other;
    endGame(winSide, result === 'win' ? '' : (eightIn ? (cueIn ? 'Scratched on the 8-ball!' : 'Pocketed the 8-ball too early!') : 'Lost on the 8-ball'));
    return;
  }

  // cue ball restore
  if (cueIn) { const cb = cueBall(); cb.pocketed = false; cb.sink = 0; cb.vx = 0; cb.vy = 0; placeCueDefault(); }

  // advance rotation for shooting side
  const mem = sideMembers(side);
  G.nextPtr[side] = (G.nextPtr[side] + 1) % mem.length;
  if (kept && mem.length === 1) G.nextPtr[side] = 0;
  let nextSide;
  if (kept) { nextSide = side; G.shooter = mem.length === 1 ? mem[0] : mem[G.nextPtr[side]]; if (mem.length === 1) G.nextPtr[side] = 0; }
  else {
    nextSide = other; const om = sideMembers(other); G.shooter = om[G.nextPtr[other]];
  }
  if (foul) {
    G.ballInHand = true; G.kitchen = false; G.phase = 'place';
    Snd.bawk(); banner('FOWL BALL!'); react('Bawk! Foul!');
    G.message = foulReason + '! ' + G.players[G.shooter].name + ': ball in hand — drag the cue ball';
  } else {
    G.ballInHand = false; G.phase = 'aim';
    G.message = kept ? G.players[G.shooter].name + ' keeps the table!' : G.players[G.shooter].name + "'s turn";
  }
  if (assigned) { toast(teamName(side) + ': ' + (G.groups[side] === 'solid' ? 'SOLIDS' : 'STRIPES') + ' · ' + teamName(other) + ': ' + (G.groups[other] === 'solid' ? 'SOLIDS' : 'STRIPES')); }
  G.power = 0;
  updateHud();
  netBroadcastState(true);
}
function placeCueDefault() {
  const cb = cueBall();
  let x = HEAD_X, y = W / 2;
  for (let k = 0; k < 60; k++) { if (!overlaps(x, y, 0)) break; x += R * 2.1; if (x > L - R) { x = HEAD_X - R * 2.1 * k; } }
  cb.x = x; cb.y = y;
}
function respot(id) {
  const b = G.balls.find(q => q.id === id); b.pocketed = false; b.sink = 0; b.vx = 0; b.vy = 0;
  let x = FOOT_X, y = W / 2;
  while (overlaps(x, y, id) && x < L - R) x += R * 2.05;
  b.x = x; b.y = y;
}
function overlaps(x, y, ignoreId) { return G.balls.some(b => b.id !== ignoreId && !b.pocketed && Math.hypot(b.x - x, b.y - y) < R * 2.02); }
function validCuePos(x, y) {
  if (x < R || x > L - R || y < R || y > W - R) return false;
  if (G.kitchen && x > HEAD_X) return false;
  return !overlaps(x, y, 0);
}
function endGame(winSide, why) {
  G.phase = 'over'; G.winner = winSide; G.wins[winSide]++;
  const humans = sideMembers(winSide).some(i => !G.players[i].ai);
  const title = teamName(winSide) + ' wins!';
  $('#endTitle').textContent = (humans ? '🏆 ' : '🐓 ') + title;
  $('#endSub').textContent = (why ? why + ' ' : '') + 'Wins — ' + teamName(0) + ' ' + G.wins[0] + ' : ' + G.wins[1] + ' ' + teamName(1);
  $('#endOverlay').classList.remove('hidden');
  if (humans) Snd.crow(); else Snd.bawk();
  banner(humans ? 'WINNER!' : 'COCK-A-DOODLE!');
  featherBurst(L / 2, W / 2, 40);
  const guestRematch = G.where === 'online' && Net.role === 'guest';
  $('#btnRematch2').textContent = guestRematch ? '🔄 Ask for Rematch' : '🔄 Rematch';
  updateHud();
  netBroadcastState(true);
}
function rematch() {
  if (!isAuthority()) { Net.sendToHost({ t: 'rematchReq' }); toast('Rematch requested!'); return; }
  const loserSide = G.winner === null ? 0 : 1 - G.winner;
  // alternate breaker
  $('#endOverlay').classList.add('hidden');
  newRack(G.winner === null ? 0 : loserSide);
  updateHud(); netBroadcastState(true);
}

/* ======================= AI ======================= */
function legalTargetsFor(side) {
  const grp = G.groups[side];
  const objs = G.balls.filter(b => b.id !== 0 && !b.pocketed);
  if (G.isBreak) return objs.filter(b => b.x === Math.min(...objs.map(o => o.x)));
  if (G.open || !grp) return objs.filter(b => b.id !== 8);
  const mine = objs.filter(b => groupOf(b.id) === grp);
  return mine.length ? mine : objs.filter(b => b.id === 8);
}
function clearLine(x1, y1, x2, y2, ignoreIds, radius) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 0.001) return true;
  const ux = dx / len, uy = dy / len;
  for (const b of G.balls) {
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const px = b.x - x1, py = b.y - y1, t = px * ux + py * uy;
    if (t < 0 || t > len) continue;
    const perp = Math.abs(px * uy - py * ux);
    if (perp < radius) return false;
  }
  return true;
}
function planAI() {
  const shooter = G.players[G.shooter], side = shooter.side, cb = cueBall();
  const targets = legalTargetsFor(side);
  let best = null;
  for (const t of targets) for (const p of POCKETS) {
    const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy);
    const gx = t.x - dx / d * R * 2, gy = t.y - dy / d * R * 2;
    if (gx < R * 0.5 || gx > L - R * 0.5 || gy < R * 0.5 || gy > W - R * 0.5) continue;
    const cdx = gx - cb.x, cdy = gy - cb.y, cd = Math.hypot(cdx, cdy);
    if (cd < 1) continue;
    const cosCut = (cdx * dx + cdy * dy) / (cd * d);
    if (cosCut < 0.2) continue;
    if (!clearLine(cb.x, cb.y, gx, gy, [0, t.id], R * 2)) continue;
    if (!clearLine(t.x, t.y, p.x, p.y, [t.id], R * 2)) continue;
    const score = cosCut * 2 - cd / 900 - d / 1200;
    if (!best || score > best.score) best = { score, angle: Math.atan2(cdy, cdx), power: Math.min(0.85, 0.32 + (cd + d) / 1800) };
  }
  const err = G.ai === 'sharp' ? 0.012 : 0.045;
  if (G.isBreak) return { angle: Math.atan2(FOOT_X * 0 + (W / 2 - cb.y), FOOT_X - cb.x) + (Math.random() - 0.5) * 0.02, power: 0.95 };
  if (best) return { angle: best.angle + (Math.random() - 0.5) * 2 * err, power: best.power + Math.random() * 0.1 };
  // fallback: hit nearest legal target
  let nt = null;
  for (const t of targets) { const d = Math.hypot(t.x - cb.x, t.y - cb.y); if (!nt || d < nt.d) nt = { t, d }; }
  if (!nt) return { angle: 0, power: 0.4 };
  return { angle: Math.atan2(nt.t.y - cb.y, nt.t.x - cb.x) + (Math.random() - 0.5) * err * 2, power: 0.5 };
}
function aiPlaceCue() {
  const cb = cueBall();
  let best = null;
  for (let k = 0; k < 40; k++) {
    const x = R + 6 + Math.random() * (G.kitchen ? HEAD_X - R - 10 : L - 2 * R - 12), y = R + 6 + Math.random() * (W - 2 * R - 12);
    if (!validCuePos(x, y)) continue;
    const ox = cb.x, oy = cb.y; cb.x = x; cb.y = y;
    const plan = planAI(); cb.x = ox; cb.y = oy;
    const s = plan.score || 0;
    if (!best) best = { x, y };
    if (plan && !best.done) { best = { x, y }; }
  }
  if (best) { cb.x = best.x; cb.y = best.y; }
}
function updateAI(dt) {
  if (!isAuthority() || G.screen !== 'game' || G.phase === 'over' || G.phase === 'moving') return;
  const p = G.players[G.shooter]; if (!p || !p.ai) return;
  G.aiTimer += dt;
  if (G.phase === 'place') {
    if (G.aiTimer > 0.9) { aiPlaceCue(); G.phase = 'aim'; G.kitchen = false; G.aiTimer = 0; netBroadcastState(true); }
    return;
  }
  if (G.phase === 'aim') {
    if (!G.aiPlan) G.aiPlan = planAI();
    // animate aim toward plan
    let d = G.aiPlan.angle - G.aim; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    G.aim += d * Math.min(1, dt * 4);
    G.power = Math.min(G.aiPlan.power, G.power + dt * 0.8);
    if (G.aiTimer > 1.8) { const a = G.aiPlan.angle; G.aiPlan = null; G.aiTimer = 0; strike(a, Math.max(0.2, G.power)); G.power = 0; netBroadcastState(true); }
  }
}

/* ======================= particles ======================= */
function featherBurst(x, y, n) {
  n = n || 14;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 160;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.9 + Math.random() * 0.5, age: 0, kind: Math.random() < 0.6 ? 'feather' : 'spark', rot: Math.random() * 6, col: ['#f6e7c8', '#e8c27a', '#ffffff', '#d9a85a', '#c8553a'][Math.floor(Math.random() * 5)] });
  }
}
function sparkle(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; G.particles.push({ x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.35, age: 0, kind: 'spark', rot: 0, col: '#fff4c8' }); } }
function puff(x, y) { for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; G.particles.push({ x, y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.5, age: 0, kind: 'chalk', rot: 0, col: '#9fc0e8' }); } }
function updateParticles(dt) {
  for (const p of G.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'feather' ? 90 : 20) * dt; p.vx *= 0.98; p.rot += dt * 5; }
  G.particles = G.particles.filter(p => p.age < p.life);
}

/* ======================= rendering ======================= */
const canvas = $('#table'), ctx = canvas.getContext('2d');
const view = { scale: 1, ox: 0, oy: 0, portrait: false, dpr: 1, cw: 0, ch: 0 };
function resize() {
  const stage = $('#stage');
  const cw = stage.clientWidth, ch = stage.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  view.cw = cw; view.ch = ch; view.dpr = dpr;
  view.portrait = ch >= cw * 0.95;
  const ow = L + RAIL * 2, oh = W + RAIL * 2;
  const padR = view.portrait ? 44 : 58, pad = 6;
  const availW = cw - padR - pad, availH = ch - pad * 2;
  if (view.portrait) view.scale = Math.min(availW / oh, availH / ow);
  else view.scale = Math.min(availW / ow, availH / oh);
  const usedW = (view.portrait ? oh : ow) * view.scale, usedH = (view.portrait ? ow : oh) * view.scale;
  view.ox = pad + (availW - usedW) / 2; view.oy = pad + (availH - usedH) / 2;
  bgCanvas = paintBackdrop(Math.round(cw * dpr), Math.round(ch * dpr));
  tableKey = '';
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

function applyWorldTransform() {
  const s = view.scale * view.dpr;
  if (view.portrait) { ctx.translate(view.ox * view.dpr, view.oy * view.dpr); ctx.scale(s, s); ctx.translate(RAIL, RAIL + L); ctx.rotate(-Math.PI / 2); }
  else { ctx.translate((view.ox + RAIL * view.scale) * view.dpr, (view.oy + RAIL * view.scale) * view.dpr); ctx.scale(s, s); }
}
function screenToWorld(px, py) {
  if (view.portrait) { const y = (px - view.ox) / view.scale - RAIL; const x = L - ((py - view.oy) / view.scale - RAIL); return { x, y }; }
  return { x: (px - view.ox) / view.scale - RAIL, y: (py - view.oy) / view.scale - RAIL };
}

function drawBall(b) {
  let x = b.x, y = b.y, sc = 1, alpha = 1;
  if (b.pocketed) { if (b.sink <= 0) return; x = b.x + (b.px - b.x) * (1 - b.sink); y = b.y + (b.py - b.y) * (1 - b.sink); sc = 0.3 + 0.7 * b.sink; alpha = b.sink; }
  ctx.save(); ctx.globalAlpha = alpha;
  if (!b.pocketed) { // contact shadow
    ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(x + 3.5, y + 4.5, R * 1.05, R * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.translate(x, y); ctx.scale(sc, sc);
  const id = b.id;
  const base = id === 0 ? '#f7f1e3' : BALL_COLORS[id];
  const stripe = id > 8;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  // base sphere shading
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.15);
  if (stripe) { g.addColorStop(0, '#fffdf6'); g.addColorStop(0.7, '#f1eadb'); g.addColorStop(1, '#b8ad98'); }
  else { g.addColorStop(0, lighten(base, 0.45)); g.addColorStop(0.55, base); g.addColorStop(1, darken(base, 0.55)); }
  ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  if (stripe) {
    ctx.save(); ctx.rotate(b.rot * 0.3);
    const sg = ctx.createLinearGradient(0, -R * 0.55, 0, R * 0.55); sg.addColorStop(0, darken(base, 0.25)); sg.addColorStop(0.5, base); sg.addColorStop(1, darken(base, 0.35));
    ctx.fillStyle = sg; ctx.fillRect(-R, -R * 0.55, R * 2, R * 1.1);
    ctx.restore();
    // re-shade
    const sh = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.2, 0, 0, R * 1.1); sh.addColorStop(0, 'rgba(255,255,255,.25)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = sh; ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  if (prefs.speckle && id !== 0) { // speckled egg sheen
    ctx.fillStyle = 'rgba(90,50,20,.28)';
    const rnd = rng(id * 31 + 5); for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.ellipse((rnd() - 0.5) * R * 1.6, (rnd() - 0.5) * R * 1.6, 0.6 + rnd() * 0.9, 0.4 + rnd() * 0.7, rnd() * 3, 0, Math.PI * 2); ctx.fill(); }
  }
  // bounce light
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(R * 0.35, R * 0.45, R * 0.4, R * 0.22, -0.6, 0, Math.PI * 2); ctx.fill();
  // medallion
  if (id !== 0) {
    ctx.fillStyle = '#fbf7ec'; ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.6; ctx.stroke();
    if (id === 8) { // tiny golden rooster crest
      ctx.fillStyle = '#d9a52a'; ctx.beginPath(); ctx.moveTo(-3.2, -2.2); ctx.lineTo(-2, -4.6); ctx.lineTo(-0.8, -2.8); ctx.lineTo(0.3, -5); ctx.lineTo(1.4, -2.8); ctx.lineTo(2.6, -4.4); ctx.lineTo(3.2, -2.2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold ' + (R * 0.62) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(id), 0, id === 8 ? 1.2 : 0.6);
  } else {
    ctx.fillStyle = 'rgba(200,40,40,.0)';
  }
  // specular highlight
  const hl = ctx.createRadialGradient(-R * 0.38, -R * 0.42, 0, -R * 0.38, -R * 0.42, R * 0.45);
  hl.addColorStop(0, 'rgba(255,255,255,.95)'); hl.addColorStop(0.4, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(-R * 0.38, -R * 0.42, R * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // rim
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, R * sc, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}
function lighten(hex, a) { const c = hexToRgb(hex); return 'rgb(' + c.map(v => Math.round(v + (255 - v) * a)).join(',') + ')'; }
function darken(hex, a) { const c = hexToRgb(hex); return 'rgb(' + c.map(v => Math.round(v * (1 - a))).join(',') + ')'; }
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }

function predictAim(angle) {
  const cb = cueBall();
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let bestT = Infinity, hitBall = null, wallN = null;
  for (const b of G.balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ox = cb.x - b.x, oy = cb.y - b.y, rr = R * 2;
    const bq = ox * dx + oy * dy, cq = ox * ox + oy * oy - rr * rr;
    const disc = bq * bq - cq;
    if (disc < 0) continue;
    const t = -bq - Math.sqrt(disc);
    if (t > 0 && t < bestT) { bestT = t; hitBall = b; }
  }
  // walls
  const walls = [];
  if (dx > 0) walls.push((L - R - cb.x) / dx); else if (dx < 0) walls.push((R - cb.x) / dx);
  if (dy > 0) walls.push((W - R - cb.y) / dy); else if (dy < 0) walls.push((R - cb.y) / dy);
  const wt = Math.min(...walls.filter(t => t > 0));
  if (wt < bestT) { bestT = wt; hitBall = null; }
  const gx = cb.x + dx * bestT, gy = cb.y + dy * bestT;
  return { gx, gy, hitBall, dx, dy };
}

function drawCue(cb, angle, pull) {
  ctx.save(); ctx.translate(cb.x, cb.y); ctx.rotate(angle + Math.PI);
  const start = R + 8 + pull;
  const len = view.portrait ? 250 : 330;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.moveTo(start + 4, 4); ctx.lineTo(start + len + 4, 4 - 5); ctx.lineTo(start + len + 4, 4 + 8); ctx.lineTo(start + 4, 7); ctx.closePath(); ctx.fill();
  // tip chalk blue
  ctx.fillStyle = '#4d86c9'; ctx.fillRect(start, -2.6, 4, 5.2);
  // ferrule brass
  const fg = ctx.createLinearGradient(0, -3, 0, 3); fg.addColorStop(0, '#f4dc96'); fg.addColorStop(1, '#9a7428');
  ctx.fillStyle = fg; ctx.fillRect(start + 4, -2.8, 9, 5.6);
  // shaft with wood grain
  const sg = ctx.createLinearGradient(0, -4, 0, 5); sg.addColorStop(0, '#f1d3a0'); sg.addColorStop(0.45, '#d9ad6e'); sg.addColorStop(1, '#9a6a34');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(start + 13, -3); ctx.lineTo(start + len * 0.62, -5); ctx.lineTo(start + len * 0.62, 5); ctx.lineTo(start + 13, 3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,60,20,.35)'; ctx.lineWidth = 0.6;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(start + 14, -1.5 + k * 1.4); ctx.lineTo(start + len * 0.62, -2.5 + k * 2.2); ctx.stroke(); }
  // feathered wrap detail near joint
  ctx.fillStyle = '#b98a48';
  // butt
  const bg = ctx.createLinearGradient(0, -6, 0, 6); bg.addColorStop(0, '#5a2e18'); bg.addColorStop(0.5, '#3a1c0e'); bg.addColorStop(1, '#1e0e06');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(start + len * 0.62, -5); ctx.lineTo(start + len, -7); ctx.lineTo(start + len, 7); ctx.lineTo(start + len * 0.62, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9b46a'; ctx.fillRect(start + len * 0.62, -5.2, 3, 10.4);
  // wrap rings
  ctx.fillStyle = 'rgba(230,200,140,.55)'; for (let k = 0; k < 4; k++) ctx.fillRect(start + len * 0.68 + k * 14, -5.6 - k * 0.15, 2, 11.4);
  // butt cap
  ctx.fillStyle = '#111'; ctx.fillRect(start + len - 4, -7, 4, 14);
  if (pull > 2) { ctx.shadowColor = 'rgba(255,200,90,' + Math.min(0.9, pull / 60) + ')'; ctx.shadowBlur = 14; ctx.strokeStyle = 'rgba(255,210,110,.0)'; ctx.stroke(); }
  ctx.restore();
}

function draw() {
  const dpr = view.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (bgCanvas && bgCanvas.width && bgCanvas.height) ctx.drawImage(bgCanvas, 0, 0); else { ctx.fillStyle = '#2a1a0e'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  if (G.screen !== 'game') return;
  ctx.save(); applyWorldTransform();
  if (tableKey !== prefs.felt) { tableCanvas = paintTable(prefs.felt); tableKey = prefs.felt; }
  ctx.drawImage(tableCanvas, -RAIL, -RAIL, L + RAIL * 2, W + RAIL * 2);

  const cb = cueBall();
  const shooter = G.players[G.shooter];
  const myTurnControl = canControl();
  const showAim = (G.phase === 'aim') && cb && !cb.pocketed;
  // kitchen shading during break placement
  if (G.phase === 'place' && G.kitchen) { ctx.fillStyle = 'rgba(255,230,160,.08)'; ctx.fillRect(0, 0, HEAD_X, W); }

  // aim guide
  let aimAngle = G.aim, aimPower = G.power;
  if (!myTurnControl && G.remoteAim) { aimAngle = G.remoteAim.a; }
  if (showAim) {
    const pr = predictAim(aimAngle);
    ctx.save(); ctx.setLineDash([7, 6]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.moveTo(cb.x + Math.cos(aimAngle) * R, cb.y + Math.sin(aimAngle) * R); ctx.lineTo(pr.gx, pr.gy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(pr.gx, pr.gy, R, 0, Math.PI * 2); ctx.stroke();
    if (pr.hitBall) {
      const tx = pr.hitBall.x - pr.gx, ty = pr.hitBall.y - pr.gy, tl = Math.hypot(tx, ty) || 1;
      ctx.strokeStyle = 'rgba(255,220,120,.9)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(pr.hitBall.x + tx / tl * R, pr.hitBall.y + ty / tl * R); ctx.lineTo(pr.hitBall.x + tx / tl * (R + 46), pr.hitBall.y + ty / tl * (R + 46)); ctx.stroke();
      // cue deflection (tangent)
      const nx = tx / tl, ny = ty / tl; let t2x = pr.dx - (pr.dx * nx + pr.dy * ny) * nx, t2y = pr.dy - (pr.dx * nx + pr.dy * ny) * ny; const t2l = Math.hypot(t2x, t2y);
      if (t2l > 0.05) { ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(pr.gx, pr.gy); ctx.lineTo(pr.gx + t2x / t2l * 34, pr.gy + t2y / t2l * 34); ctx.stroke(); ctx.setLineDash([]); }
    }
    ctx.restore();
    // cue stick
    let pull = aimPower * 70;
    if (G.strikeT > 0) pull = -6;
    if (shooter && shooter.ai && G.aiPlan) pull = G.power * 70;
    drawCue(cb, aimAngle, pull);
  }

  // balls
  const sorted = G.balls.slice().sort((a, b) => (a.pocketed ? -1 : 0) - (b.pocketed ? -1 : 0));
  sorted.forEach(drawBall);

  // ball in hand highlight
  if (G.phase === 'place' && !cb.pocketed) {
    const ok = validCuePos(cb.x, cb.y);
    ctx.strokeStyle = ok ? 'rgba(140,255,160,.95)' : 'rgba(255,90,80,.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(cb.x, cb.y, R + 9 + Math.sin(performance.now() / 200) * 2, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(cb.x, cb.y, R + 16, 0, Math.PI * 2); ctx.globalAlpha = 0.08; ctx.fill(); ctx.globalAlpha = 1;
    // hand icon hint
    ctx.fillStyle = ok ? '#bfffd0' : '#ffb0a8'; ctx.font = 'bold 13px Trebuchet MS'; ctx.textAlign = 'center'; ctx.save(); ctx.translate(cb.x, cb.y); if (view.portrait) ctx.rotate(Math.PI / 2); ctx.fillText(myTurnControl ? 'drag me' : '', 0, -R - 18); ctx.restore();
  }

  // particles
  for (const p of G.particles) {
    const a = 1 - p.age / p.life; ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.kind === 'feather') { ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = 'rgba(120,80,30,.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); }
    else if (p.kind === 'spark') { ctx.fillStyle = p.col; ctx.beginPath(); for (let k = 0; k < 4; k++) { const an = k * Math.PI / 2; ctx.lineTo(Math.cos(an) * 4, Math.sin(an) * 4); ctx.lineTo(Math.cos(an + 0.78) * 1.5, Math.sin(an + 0.78) * 1.5); } ctx.fill(); }
    else { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(0, 0, 3 * a + 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
}

/* ======================= control rights ======================= */
function canControl() {
  if (G.screen !== 'game' || G.phase === 'over' || G.phase === 'moving') return false;
  const p = G.players[G.shooter]; if (!p || p.ai) return false;
  if (G.where === 'online') return p.seat === Net.seat;
  return true;
}

/* ======================= HUD ======================= */
function miniBall(id, gone) {
  const c = id === 0 ? '#fff' : BALL_COLORS[id];
  const stripe = id > 8;
  const bg = stripe ? 'linear-gradient(180deg,#f6f0e2 0 25%, ' + c + ' 25% 75%, #f6f0e2 75%)' : 'radial-gradient(circle at 35% 30%, ' + lighten(c, 0.5) + ', ' + c + ' 60%, ' + darken(c, 0.4) + ')';
  return '<i class="mini' + (gone ? ' gone' : '') + '" style="background:' + bg + '"></i>';
}
function renderTeam(el, side) {
  const mem = sideMembers(side);
  const active = G.phase !== 'over' && G.players[G.shooter] && G.players[G.shooter].side === side;
  el.classList.toggle('active', active);
  const portraits = mem.map(i => { const p = G.players[i]; const shooter = i === G.shooter && G.phase !== 'over'; return '<div class="pf' + (shooter ? ' shooter' : (active ? '' : ' dim')) + '"><img src="' + AVATARS[p.avatar] + '" alt="' + esc(p.name) + '"></div>'; }).join('');
  const grp = G.groups[side];
  let rack = '', label = '';
  if (grp) {
    const ids = grp === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
    rack = ids.map(id => miniBall(id, G.balls.find(b => b.id === id).pocketed)).join('');
    const left = remaining(side).length;
    label = (grp === 'solid' ? 'SOLIDS' : 'STRIPES') + (left === 0 ? ' · ON THE 8-BALL' : ' · ' + left + ' left');
  } else if (G.groups[1 - side]) { rack = miniBall(8, false); label = ''; }
  else { label = G.isBreak ? 'BREAK' : 'OPEN TABLE'; }
  if (grp && remaining(side).length === 0) rack += miniBall(8, G.balls[8] ? G.balls.find(b => b.id === 8).pocketed : false);
  let shot = '';
  if (G.phase === 'over') shot = G.winner === side ? 'Winner!' : '';
  else if (active) shot = mem.length > 1 || G.matchType === 'coop' ? G.players[G.shooter].name + "'s shot" : 'Shooting';
  else shot = 'Waiting';
  if (G.where === 'online' && mem.some(i => G.players[i].seat === Net.seat)) shot += ' · you';
  el.innerHTML = '<div class="portraits">' + portraits + '</div><div class="tinfo"><div class="tname">' + esc(teamName(side)) + '</div><div class="tshot">' + esc(shot) + '</div><div class="rack">' + rack + '</div><div class="grp">' + label + '</div></div>';
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function updateHud() {
  if (!G.players.length) return;
  renderTeam($('#teamA'), 0); renderTeam($('#teamB'), 1);
  const s = G.players[G.shooter];
  let tl = '';
  if (G.phase === 'over') tl = 'Game over';
  else if (G.isBreak && G.phase !== 'moving') tl = 'Break shot';
  else if (G.phase === 'place') tl = 'Ball in hand';
  else if (G.phase === 'moving') tl = 'Rolling…';
  else tl = s ? s.name + ' to shoot' : '';
  $('#turnLabel').textContent = tl;
  $('#winsLabel').textContent = G.wins[0] + ' – ' + G.wins[1];
  let msg = G.message;
  if (G.where === 'online' && s && !s.ai && s.seat !== Net.seat && G.phase !== 'moving' && G.phase !== 'over') msg = 'Watching ' + s.name + '…';
  else if (s && s.ai && G.phase !== 'moving' && G.phase !== 'over') msg = s.name + ' is lining up a shot…';
  else if (G.phase === 'aim' && canControl() && !G.message) msg = 'Drag on the table to aim · pull the power gauge down & release to shoot';
  $('#msgLine').textContent = msg || '';
  $('#btnShoot').disabled = !canControl() || G.phase !== 'aim';
  const nd = $('#netDot');
  if (G.where === 'online') { nd.classList.remove('hidden'); } else nd.classList.add('hidden');
}
function banner(text) { const b = $('#banner'); b.textContent = text; b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), 1500); }
function react(text) { const r = $('#react'); r.querySelector('span').textContent = text; r.classList.remove('hidden'); r.style.animation = 'none'; void r.offsetWidth; r.style.animation = ''; clearTimeout(react.t); react.t = setTimeout(() => r.classList.add('hidden'), 2200); }
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3200); }

/* ======================= input ======================= */
let drag = null;
canvas.addEventListener('pointerdown', e => {
  Snd.init();
  if (G.screen !== 'game') return;
  const rect = canvas.getBoundingClientRect();
  const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  if (!canControl()) return;
  canvas.setPointerCapture(e.pointerId);
  if (G.phase === 'place') {
    const cb = cueBall();
    drag = { kind: 'place', dx: cb.x - w.x, dy: cb.y - w.y };
    if (Math.hypot(cb.x - w.x, cb.y - w.y) > R * 3) { drag.dx = 0; drag.dy = 0; moveCue(w.x, w.y); }
    return;
  }
  if (G.phase === 'aim') { drag = { kind: 'aim' }; aimAt(w); }
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  const rect = canvas.getBoundingClientRect();
  const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  if (drag.kind === 'place') moveCue(w.x + drag.dx, w.y + drag.dy);
  else if (drag.kind === 'aim') aimAt(w);
});
function endDrag(e) {
  if (!drag) return;
  if (drag.kind === 'place') {
    const cb = cueBall();
    if (validCuePos(cb.x, cb.y)) { G.phase = 'aim'; G.message = G.players[G.shooter].name + ': aim and shoot'; updateHud(); sendPlace(true); netBroadcastState(true); }
    else { G.message = 'Place the cue ball on an open spot' + (G.kitchen ? ' behind the head string' : ''); updateHud(); }
  }
  drag = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
function moveCue(x, y) {
  const cb = cueBall();
  cb.x = Math.max(R, Math.min(L - R, x)); cb.y = Math.max(R, Math.min(W - R, y));
  sendPlace(false);
}
function aimAt(w) {
  const cb = cueBall();
  if (Math.hypot(w.x - cb.x, w.y - cb.y) < R * 0.8) return;
  G.aim = Math.atan2(w.y - cb.y, w.x - cb.x);
  sendAim();
}
// power gauge
const track = $('#powerTrack');
let powerDrag = false;
function powerFromEvent(e) {
  const r = track.getBoundingClientRect();
  return Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
}
track.addEventListener('pointerdown', e => { Snd.init(); if (!canControl() || G.phase !== 'aim') return; powerDrag = true; track.setPointerCapture(e.pointerId); G.power = powerFromEvent(e); updatePower(); sendAim(); });
track.addEventListener('pointermove', e => { if (!powerDrag) return; G.power = powerFromEvent(e); updatePower(); sendAim(); });
track.addEventListener('pointerup', e => {
  if (!powerDrag) return; powerDrag = false;
  const p = powerFromEvent(e);
  if (p < 0.12) { G.power = 0; updatePower(); sendAim(); toast('Shot cancelled'); return; }
  G.power = p; doShoot(G.aim, p); G.power = 0; updatePower();
});
track.addEventListener('pointercancel', () => { powerDrag = false; G.power = 0; updatePower(); });
$('#btnShoot').addEventListener('click', () => { Snd.init(); if (!canControl() || G.phase !== 'aim') return; doShoot(G.aim, G.power > 0.05 ? G.power : 0.55); G.power = 0; updatePower(); });
function updatePower() {
  const pct = G.power * 100;
  $('#powerFill').style.height = 'calc(' + pct + '% - 6px)';
  $('#powerKnob').style.bottom = 'calc(' + pct + '% - ' + (pct / 100 * 16) + 'px)';
}
function doShoot(angle, power) {
  if (G.phase !== 'aim') return;
  if (isAuthority()) { strike(angle, power); netBroadcastState(true); }
  else Net.sendToHost({ t: 'shot', a: angle, p: power });
}

/* ======================= main loop ======================= */
let last = performance.now(), hudTick = 0, snapTick = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.screen === 'game') {
    if (isAuthority()) {
      if (G.phase === 'moving') {
        stepPhysics(dt);
        if (!moving()) { G.balls.forEach(b => { if (b.pocketed) b.sink = 0; }); evaluateShot(); }
        snapTick += dt; if (snapTick > 0.05) { snapTick = 0; netBroadcastState(false); }
      }
      updateAI(dt);
    } else {
      // guest: animate sinking
      G.balls.forEach(b => { if (b.pocketed && b.sink > 0) b.sink = Math.max(0, b.sink - dt * 3); });
    }
    if (G.strikeT > 0) G.strikeT -= dt;
    updateParticles(dt);
    hudTick += dt; if (hudTick > 0.25) { hudTick = 0; updateHud(); }
  }
  try { draw(); } catch (e) { if (!window.__drawErr) { window.__drawErr = 1; console.error(e); } }
}

/* ======================= networking ======================= */
let lobby = { players: [], type: 'versus', ai: 'chill', started: false }; // host's online lobby
function netBroadcastState(full) {
  if (G.where !== 'online' || Net.role !== 'host' || G.screen !== 'game') return;
  const pkt = {
    t: 'snap', full: !!full,
    b: G.balls.map(b => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.pocketed ? 1 : 0, Math.round(b.px), Math.round(b.py)]),
    ph: G.phase, sh: G.shooter, gr: G.groups, op: G.open ? 1 : 0, br: G.isBreak ? 1 : 0, bih: G.ballInHand ? 1 : 0, ki: G.kitchen ? 1 : 0,
    w: G.winner, wins: G.wins, aim: G.aim, msg: G.message, mt: G.matchType, np: G.nextPtr,
    pl: G.players
  };
  Net.broadcast(pkt);
}
function applySnap(d) {
  if (G.screen !== 'game') { G.screen = 'game'; $('#lobby').classList.add('hidden'); $('#game').classList.remove('hidden'); resize(); }
  G.players = d.pl; G.matchType = d.mt;
  if (G.balls.length !== d.b.length) rack();
  d.b.forEach((a, i) => { const b = G.balls[i]; const wasP = b.pocketed; b.x = a[0]; b.y = a[1]; b.pocketed = !!a[2]; if (b.pocketed && !wasP) { b.sink = 1; b.px = a[3]; b.py = a[4]; featherBurst(a[3], a[4]); Snd.pocket(); } if (!b.pocketed) b.sink = 0; });
  const prevPhase = G.phase;
  G.phase = d.ph; G.shooter = d.sh; G.groups = d.gr; G.open = !!d.op; G.isBreak = !!d.br; G.ballInHand = !!d.bih; G.kitchen = !!d.ki;
  G.wins = d.wins; G.message = d.msg; G.nextPtr = d.np;
  if (d.full) G.aim = d.aim;
  if (d.w !== null && d.w !== undefined) { if (G.winner !== d.w || $('#endOverlay').classList.contains('hidden')) { G.winner = d.w; showGuestEnd(); } }
  else { G.winner = null; $('#endOverlay').classList.add('hidden'); }
  updateHud();
}
function showGuestEnd() {
  const winSide = G.winner;
  $('#endTitle').textContent = '🏆 ' + teamName(winSide) + ' wins!';
  $('#endSub').textContent = 'Wins — ' + teamName(0) + ' ' + G.wins[0] + ' : ' + G.wins[1] + ' ' + teamName(1);
  $('#endOverlay').classList.remove('hidden');
  $('#btnRematch2').textContent = '🔄 Ask for Rematch';
}
let lastAimSent = 0;
function sendAim() {
  if (G.where !== 'online') return;
  const now = performance.now(); if (now - lastAimSent < 50) return; lastAimSent = now;
  if (Net.role === 'guest') Net.sendToHost({ t: 'aim', a: G.aim, p: G.power });
  else Net.broadcast({ t: 'aimv', a: G.aim, p: G.power, seat: Net.seat });
}
function sendPlace(done) {
  if (G.where !== 'online') return;
  const cb = cueBall();
  if (Net.role === 'guest') Net.sendToHost({ t: 'place', x: cb.x, y: cb.y, done: !!done });
  else netBroadcastState(false);
}

function lobbyPacket() { return { t: 'lobby', players: lobby.players, type: lobby.type, ai: lobby.ai, code: Net.code }; }
function renderRoomLobby() {
  $('#lobbySetup').classList.add('hidden'); $('#roomLobby').classList.remove('hidden');
  $('#roomCodeShow').textContent = Net.code || '----';
  const isHost = Net.role === 'host';
  const players = isHost ? lobby.players : lobby.players;
  $('#rosterCount').textContent = '(' + players.length + '/4)';
  $('#roster').innerHTML = players.map((p, i) => '<div class="prow ' + (lobby.type === 'versus' ? (players.length === 2 ? (i === 0 ? 'teamA' : 'teamB') : (i % 2 === 0 ? 'teamA' : 'teamB')) : 'teamA') + '"><img src="' + AVATARS[p.avatar] + '" alt=""><input data-seat="' + p.seat + '" maxlength="12" value="' + esc(p.name) + '"' + ((isHost || p.seat === Net.seat) ? '' : ' disabled') + '><button class="btn small-btn avbtn" data-seat="' + p.seat + '"' + ((isHost || p.seat === Net.seat) ? '' : ' disabled') + '>🎭</button><span class="tag">' + (p.seat === 0 ? 'HOST' : 'P' + (p.seat + 1)) + (p.seat === Net.seat ? ' · you' : '') + '</span></div>').join('')
    + (players.length < 4 ? '<div class="prow empty"><span class="tag">Waiting for player… (share code ' + esc(Net.code || '') + ')</span></div>' : '');
  bindRosterInputs();
  const rs = $('#roomSettings');
  const n = players.length;
  const desc = lobby.type === 'coop' ? '🤝 Co-op: all ' + n + ' players vs Nando (Rooster AI)' : (n === 2 ? '⚔️ Versus: 1v1' : n === 3 ? '⚔️ Versus: 2v1 teams' : '⚔️ Versus: 2v2 Scotch Doubles');
  if (isHost) {
    rs.innerHTML = '<div class="seg" id="roomTypeSeg"><button data-rtype="versus" class="' + (lobby.type === 'versus' ? 'on' : '') + '">⚔️ Versus</button><button data-rtype="coop" class="' + (lobby.type === 'coop' ? 'on' : '') + '">🤝 Co-op vs Nando</button></div><p class="status">' + desc + '</p>';
    $$('#roomTypeSeg button').forEach(b => b.onclick = () => { lobby.type = b.dataset.rtype; Net.broadcast(lobbyPacket()); renderRoomLobby(); });
    $('#btnStartOnline').classList.toggle('hidden', n < 2);
  } else {
    rs.innerHTML = '<p class="status">' + desc + ' · waiting for the host to start</p>';
    $('#btnStartOnline').classList.add('hidden');
  }
}
function bindRosterInputs() {
  $$('#roster input').forEach(inp => {
    inp.onchange = () => {
      const seat = +inp.dataset.seat, name = inp.value.trim().slice(0, 12) || 'Player';
      setRosterName(seat, name, null);
    };
  });
  $$('#roster .avbtn').forEach(btn => btn.onclick = () => {
    const seat = +btn.dataset.seat; const p = lobby.players.find(q => q.seat === seat); if (!p) return;
    const next = AVATAR_KEYS[(AVATAR_KEYS.indexOf(p.avatar) + 1) % AVATAR_KEYS.length];
    setRosterName(seat, null, next);
  });
}
function setRosterName(seat, name, avatar) {
  const apply = () => { const p = lobby.players.find(q => q.seat === seat); if (p) { if (name) p.name = name; if (avatar) p.avatar = avatar; } };
  if (Net.role === 'host') { apply(); Net.broadcast(lobbyPacket()); renderRoomLobby(); }
  else Net.sendToHost({ t: 'profile', name, avatar });
}
function setNetStatus(s) {
  const txt = s.text || '';
  $('#onlineStatus').textContent = txt; $('#roomStatus').textContent = txt;
  const nd = $('#netDot');
  nd.textContent = s.state === 'connected' || s.state === 'hosting' ? '● online' : '● ' + s.state;
  nd.classList.toggle('bad', !(s.state === 'connected' || s.state === 'hosting'));
  if (s.state === 'disconnected') { toast(txt); }
}
Net.on('status', setNetStatus);
Net.on('join', ({ seat }) => { /* wait for hello */ });
Net.on('leave', ({ seat }) => {
  lobby.players = lobby.players.filter(p => p.seat !== seat);
  Net.broadcast(lobbyPacket());
  if (G.screen === 'game') { toast('A player left the room.'); $('#netDot').textContent = '● player left'; $('#netDot').classList.add('bad'); }
  else renderRoomLobby();
});
Net.on('welcome', d => { Net.seat = d.seat; Net.sendToHost({ t: 'hello' }); });
Net.on('message', ({ from, data }) => {
  if (!data || !data.t) return;
  if (Net.role === 'host') {
    if (data.t === 'hello') { if (!lobby.players.some(p => p.seat === from) && lobby.players.length < 4) { const dflt = DEFAULTS[from] || DEFAULTS[0]; lobby.players.push({ seat: from, name: dflt.name, avatar: dflt.avatar }); } lobby.players.sort((a, b) => a.seat - b.seat); Net.broadcast(lobbyPacket()); renderRoomLobby(); }
    else if (data.t === 'profile') { const p = lobby.players.find(q => q.seat === from); if (p) { if (data.name) p.name = String(data.name).slice(0, 12); if (data.avatar && AVATARS[data.avatar]) p.avatar = data.avatar; } Net.broadcast(lobbyPacket()); renderRoomLobby(); }
    else if (data.t === 'aim') { const s = G.players[G.shooter]; if (s && s.seat === from) { G.aim = data.a; G.power = data.p; Net.broadcast({ t: 'aimv', a: data.a, p: data.p }); } }
    else if (data.t === 'shot') { const s = G.players[G.shooter]; if (s && s.seat === from && G.phase === 'aim') { strike(data.a, data.p); netBroadcastState(true); } }
    else if (data.t === 'place') { const s = G.players[G.shooter]; if (s && s.seat === from && (G.phase === 'place')) { const cb = cueBall(); cb.x = data.x; cb.y = data.y; if (data.done && validCuePos(cb.x, cb.y)) { G.phase = 'aim'; G.message = s.name + ': aim and shoot'; } netBroadcastState(true); } }
    else if (data.t === 'emote') { showEmote(from, data.text); Net.broadcast({ t: 'emotev', seat: from, text: data.text }); }
    else if (data.t === 'rematchReq') { toast(seatName(from) + ' wants a rematch!'); if (G.phase === 'over') $('#endSub').textContent += ' · ' + seatName(from) + ' wants a rematch!'; }
  } else {
    if (data.t === 'lobby') { lobby = { players: data.players, type: data.type, ai: data.ai }; Net.code = data.code; if (G.screen !== 'game') renderRoomLobby(); }
    else if (data.t === 'start') { G.where = 'online'; lobby = data.lobby; startMatch(lobby.players.map(p => ({ name: p.name, avatar: p.avatar, seat: p.seat })), lobby.type, false); }
    else if (data.t === 'snap') applySnap(data);
    else if (data.t === 'aimv') { G.remoteAim = { a: data.a }; const s = G.players[G.shooter]; if (s && s.seat !== Net.seat) { G.aim = data.a; G.power = data.p || 0; updatePower(); } }
    else if (data.t === 'emotev') showEmote(data.seat, data.text);
    else if (data.t === 'lobbyBack') { backToLobby(true); }
  }
});
function seatName(seat) { const p = (G.players.find(q => q.seat === seat)) || lobby.players.find(q => q.seat === seat); return p ? p.name : 'A player'; }
function showEmote(seat, text) { toast(seatName(seat) + ': ' + text); Snd.cluck(); }

/* ======================= lobby UI ======================= */
const lobbyNames = prefs.names.slice(), lobbyAvatars = prefs.avatars.slice();
function renderLobby() {
  $$('#whereSeg button').forEach(b => b.classList.toggle('on', b.dataset.where === G.where));
  $$('#typeSeg button').forEach(b => b.classList.toggle('on', b.dataset.type === G.type));
  $$('#countSeg button').forEach(b => b.classList.toggle('on', +b.dataset.count === G.count));
  $$('#aiSeg button').forEach(b => b.classList.toggle('on', b.dataset.ai === G.ai));
  const solo = G.where === 'solo', online = G.where === 'online';
  $('#countRow').classList.toggle('hidden', solo || online);
  $('#typeSeg').parentElement && $('#typeSeg').classList.toggle('hidden', solo);
  $('#typeSeg').previousElementSibling.classList.toggle('hidden', solo);
  $('#aiRow').classList.toggle('hidden', !(solo || G.type === 'coop'));
  $('#localActions').classList.toggle('hidden', online);
  $('#onlineActions').classList.toggle('hidden', !online);
  $('#namesNum').textContent = solo ? '3' : (online ? '3' : '4');
  const n = solo ? 1 : online ? 4 : G.count;
  const nl = $('#nameList');
  nl.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const row = document.createElement('div'); row.className = 'prow';
    row.innerHTML = '<img src="' + AVATARS[lobbyAvatars[i]] + '" alt=""><input maxlength="12" value="' + esc(lobbyNames[i]) + '" aria-label="Player ' + (i + 1) + ' name"><button class="btn small-btn avbtn" title="Change portrait">🎭</button><span class="tag">P' + (i + 1) + '</span>';
    const inp = row.querySelector('input'); inp.onchange = () => { lobbyNames[i] = inp.value.trim().slice(0, 12) || DEFAULTS[i].name; prefs.names = lobbyNames.slice(); savePrefs(); renderPreview(); };
    row.querySelector('.avbtn').onclick = () => { lobbyAvatars[i] = AVATAR_KEYS[(AVATAR_KEYS.indexOf(lobbyAvatars[i]) + 1) % AVATAR_KEYS.length]; prefs.avatars = lobbyAvatars.slice(); savePrefs(); renderLobby(); };
    nl.appendChild(row);
  }
  if (online) $('#namesBlock .step').innerHTML = '<span class="num">3</span> Default names <small class="hint">(edit in the room too)</small>';
  renderPreview();
  const vh = $('#versusHint');
  if (online) vh.textContent = '1v1 · 2v1 · 2v2 teams';
  else if (G.count === 2) vh.textContent = '1v1 Classic 8-Ball';
  else if (G.count === 3) vh.textContent = '2v1 Teams';
  else vh.textContent = '2v2 Scotch Doubles';
}
function renderPreview() {
  const el = $('#teamPreview');
  const nm = i => esc(lobbyNames[i]);
  if (G.where === 'solo') { el.innerHTML = '<b class="a">' + nm(0) + '</b> vs <b class="b">Nando (Rooster AI)</b>'; return; }
  if (G.where === 'online') {
    el.innerHTML = G.type === 'coop' ? '🤝 Everyone who joins teams up and rotates shots vs <b class="b">Nando (Rooster AI)</b>. Host a room, share the 4-letter code, then tap Start Match.' : '⚔️ 2 players: 1v1 · 3 players: 2v1 teams · 4 players: 2v2 teams (alternating shots). Host a room and share the code or invite link!';
    return;
  }
  if (G.type === 'coop') { el.innerHTML = '🤝 <b class="a">TEAM ' + Array.from({ length: G.count }, (_, i) => nm(i).toUpperCase()).join(' & ') + '</b> rotate shots vs <b class="b">NANDO (ROOSTER AI)</b>'; return; }
  if (G.count === 2) el.innerHTML = '⚔️ <b class="a">' + nm(0) + '</b> vs <b class="b">' + nm(1) + '</b>';
  else if (G.count === 3) el.innerHTML = '⚔️ <b class="a">Team ' + nm(0) + ' & ' + nm(2) + '</b> vs <b class="b">' + nm(1) + '</b> (2v1)';
  else el.innerHTML = '⚔️ <b class="a">Team ' + nm(0) + ' & ' + nm(2) + '</b> vs <b class="b">Team ' + nm(1) + ' & ' + nm(3) + '</b> (alternating shots)';
}
$$('#whereSeg button').forEach(b => b.onclick = () => { G.where = b.dataset.where; prefs.where = G.where; savePrefs(); renderLobby(); });
$$('#typeSeg button').forEach(b => b.onclick = () => { G.type = b.dataset.type; prefs.type = G.type; savePrefs(); renderLobby(); });
$$('#countSeg button').forEach(b => b.onclick = () => { G.count = +b.dataset.count; prefs.count = G.count; savePrefs(); renderLobby(); });
$$('#aiSeg button').forEach(b => b.onclick = () => { G.ai = b.dataset.ai; prefs.ai = G.ai; savePrefs(); renderLobby(); });
function localList() { return Array.from({ length: G.count }, (_, i) => ({ name: lobbyNames[i], avatar: lobbyAvatars[i], seat: i })); }
$('#btnStartLocal').onclick = () => {
  Snd.init();
  if (G.where === 'solo') startMatch([{ name: lobbyNames[0], avatar: lobbyAvatars[0], seat: 0 }], 'solo', false);
  else startMatch(localList(), G.type, false);
};
$('#btnHost').onclick = () => {
  Snd.init();
  Net.host();
  lobby = { players: [{ seat: 0, name: lobbyNames[0], avatar: lobbyAvatars[0] }], type: G.type, ai: G.ai };
  renderRoomLobby();
};
$('#btnJoin').onclick = () => {
  Snd.init();
  const code = $('#joinCode').value.trim().toUpperCase();
  if (code.length !== 4) { $('#onlineStatus').textContent = 'Enter the 4-character room code.'; return; }
  Net.join(code); lobby = { players: [], type: 'versus', ai: 'chill' };
  renderRoomLobby();
  $('#roomStatus').textContent = 'Connecting to room ' + code + '…';
};
$('#btnCopyLink').onclick = async () => {
  const url = location.origin + location.pathname + '?room=' + Net.code;
  try { await navigator.clipboard.writeText(url); toast('Invite link copied!'); $('#roomStatus').textContent = 'Invite link copied! Send it to your flock.'; }
  catch (e) { prompt('Copy this invite link:', url); }
};
$('#btnStartOnline').onclick = () => {
  if (Net.role !== 'host' || lobby.players.length < 2) return;
  G.where = 'online'; G.ai = lobby.ai;
  Net.locked = true;
  Net.broadcast({ t: 'start', lobby });
  startMatch(lobby.players.map(p => ({ name: p.name, avatar: p.avatar, seat: p.seat })), lobby.type, false);
};
function backToLobby(keepNet) {
  G.screen = 'lobby';
  $('#game').classList.add('hidden'); $('#lobby').classList.remove('hidden');
  $('#endOverlay').classList.add('hidden'); $('#menuOverlay').classList.add('hidden');
  if (!keepNet) { Net.close(); $('#roomLobby').classList.add('hidden'); $('#lobbySetup').classList.remove('hidden'); }
  else { renderRoomLobby(); }
  renderLobby();
}
$('#btnLeaveRoom').onclick = () => backToLobby(false);
$('#btnQuit').onclick = () => { if (G.where === 'online' && Net.role === 'host') Net.broadcast({ t: 'lobbyBack' }); backToLobby(G.where === 'online' && Net.role !== null && false); };
$('#btnQuit2').onclick = () => $('#btnQuit').onclick();
$('#btnRematch').onclick = () => { $('#menuOverlay').classList.add('hidden'); rematch(); };
$('#btnRematch2').onclick = rematch;
$('#btnMenu').onclick = () => $('#menuOverlay').classList.remove('hidden');
$('#btnCloseMenu').onclick = () => $('#menuOverlay').classList.add('hidden');
$('#btnEmote').onclick = () => $('#emoteBar').classList.toggle('hidden');
$$('#emoteBar button').forEach(b => b.onclick = () => {
  const text = b.dataset.emote; $('#emoteBar').classList.add('hidden');
  const me = G.where === 'online' ? seatName(Net.seat) : '';
  toast((me ? me + ': ' : '') + text); Snd.cluck();
  if (G.where === 'online') { if (Net.role === 'host') Net.broadcast({ t: 'emotev', seat: 0, text }); else Net.sendToHost({ t: 'emote', text }); }
});
function setMute(m) { prefs.mute = m; Snd.muted = m; savePrefs(); ['#btnMute', '#btnMuteLobby'].forEach(s => $(s).textContent = s === '#btnMute' ? (m ? '🔇' : '🔊') : (m ? '🔇 Muted' : '🔊 Sound')); }
$('#btnMute').onclick = () => setMute(!Snd.muted);
$('#btnMuteLobby').onclick = () => setMute(!Snd.muted);
function renderFeltSegs() {
  ['#feltSeg', '#feltSeg2'].forEach(sel => {
    $(sel).innerHTML = Object.entries(FELTS).map(([k, f]) => '<button data-felt="' + k + '" class="' + (prefs.felt === k ? 'on' : '') + '"><span class="felt-chip"><i style="background:' + f.base + '"></i>' + f.name + '</span></button>').join('');
    $$(sel + ' button').forEach(b => b.onclick = () => { prefs.felt = b.dataset.felt; savePrefs(); renderFeltSegs(); });
  });
}
$('#speckleToggle').checked = prefs.speckle; $('#speckleToggle2').checked = prefs.speckle;
$('#speckleToggle').onchange = e => { prefs.speckle = e.target.checked; $('#speckleToggle2').checked = prefs.speckle; savePrefs(); };
$('#speckleToggle2').onchange = e => { prefs.speckle = e.target.checked; $('#speckleToggle').checked = prefs.speckle; savePrefs(); };

/* ======================= boot ======================= */
renderFeltSegs(); setMute(prefs.mute); renderLobby();
const roomParam = new URLSearchParams(location.search).get('room');
if (roomParam && /^[A-Za-z0-9]{4}$/.test(roomParam)) {
  G.where = 'online'; renderLobby();
  $('#joinCode').value = roomParam.toUpperCase();
  $('#onlineStatus').textContent = 'Invite for room ' + roomParam.toUpperCase() + ' — tap Join Room!';
}
resize();
requestAnimationFrame(loop);

/* debug/testing hooks */
window.CB = {
  G, strike: (a, p) => { strike(a, p); }, evaluateShot, startMatch, rematch, validCuePos,
  state: () => ({ phase: G.phase, shooter: G.shooter, groups: G.groups.slice(), open: G.open, isBreak: G.isBreak, winner: G.winner, ballInHand: G.ballInHand, players: G.players.map(p => ({ name: p.name, side: p.side, ai: p.ai })), moving: moving(), balls: G.balls.map(b => ({ id: b.id, x: b.x, y: b.y, pocketed: b.pocketed })) }),
  setCue: (x, y) => { cueBall().x = x; cueBall().y = y; },
  pocketBall: id => { const b = G.balls.find(q => q.id === id); sinkBall(b, POCKETS[0]); },
  events
};
})();
