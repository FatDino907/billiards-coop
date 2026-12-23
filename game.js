/* Cock & Balls: Billiards Coop — game.js */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

/* ======================= constants ======================= */
const L = 1000, W = 540, RAIL = 44, R = 16.0;
const HEAD_X = L / 4, FOOT_X = L * 3 / 4;
const CORNER_GAP = 48, SIDE_GAP = 36;
const POCKETS = [
  { x: -8, y: -8, r: 33, side: false }, { x: L + 8, y: -8, r: 33, side: false },
  { x: -8, y: W + 8, r: 33, side: false }, { x: L + 8, y: W + 8, r: 33, side: false },
  { x: L / 2, y: -14, r: 29, side: true }, { x: L / 2, y: W + 14, r: 29, side: true }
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
const CHICKENS = [
  ['nando', 'Nando'], ['butterscotch', 'Butterscotch'], ['cedar', 'Cedar'], ['charlotte', 'Charlotte'], ['curly', 'Curly'],
  ['daffodil', 'Daffodil'], ['delilah', 'Delilah'], ['dirty_beak', 'Dirty Beak'], ['edith', 'Edith'], ['eleanor', 'Eleanor'],
  ['elsa', 'Elsa'], ['grace', 'Grace'], ['grandma', 'Grandma'], ['henrietta', 'Henrietta'], ['marceline', 'Marceline'],
  ['ms_becky', 'Ms. Becky'], ['ms_frizzle', 'Ms. Frizzle'], ['nightmare', 'Nightmare'], ['penguin', 'Penguin'],
  ['phoebe', 'Phoebe'], ['pip', 'Pip'], ['pretty_girl', 'Pretty Girl'], ['shortcake', 'Shortcake'], ['willow', 'Willow'], ['yoshi', 'Yoshi']
];
const AVATARS = Object.fromEntries(CHICKENS.map(([k]) => [k, 'img/chickens/' + k + '.webp']));
const CHICKEN_NAMES = Object.fromEntries(CHICKENS);
const AVATAR_KEYS = CHICKENS.map(c => c[0]);
const DEFAULTS = [
  { name: 'Elizabeth', avatar: 'curly' }, { name: 'Cameron', avatar: 'nando' },
  { name: 'Player 3', avatar: 'charlotte' }, { name: 'Player 4', avatar: 'yoshi' }
];
// old human / generic chicken portrait keys from earlier versions -> real chickens
const OLD_AVATAR_MAP = { zaa: 'curly', cameron: 'nando', buff: 'butterscotch', laced: 'delilah', crested: 'phoebe' };
function normAvatar(a, i) {
  if (OLD_AVATAR_MAP[a]) a = OLD_AVATAR_MAP[a];
  return AVATARS[a] ? a : DEFAULTS[(i || 0) % 4].avatar;
}
const avSrc = a => AVATARS[a] || AVATARS[normAvatar(a)];
const chickenName = a => CHICKEN_NAMES[a] || CHICKEN_NAMES[normAvatar(a)];
const groupOf = id => id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe';
// free-for-all colored balls (multiplayer)
const COLOR_HEX = { red: '#e03131', gold: '#f2b705', blue: '#1e88e5', purple: '#9c42e0' };
const COLOR_LABEL = { red: 'RED', gold: 'GOLD', blue: 'BLUE', purple: 'PURPLE' };
const colorsFor = n => n <= 2 ? ['red', 'gold'] : n === 3 ? ['red', 'gold', 'blue'] : ['red', 'gold', 'blue', 'purple'];

/* ======================= persisted prefs ======================= */
const prefs = Object.assign({ felt: 'emerald', speckle: false, mute: false, names: DEFAULTS.map(d => d.name), avatars: DEFAULTS.map(d => d.avatar), where: 'local', type: 'versus', count: 2, ai: 'chill', game: '8' },
  JSON.parse(localStorage.getItem('cockballs_prefs') || '{}'));
if (prefs.game !== '9') prefs.game = '8';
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
  // v4 realistic billiards SFX
  clack(v) { // crisp phenolic resin clack: short bright transient + inharmonic resin ring
    if (this.muted || !this.ctx) return; const c = this.ctx, t = c.currentTime;
    const g0 = Math.min(0.7, 0.06 + v / 1500);
    const n = this.noise(0.02), hp = c.createBiquadFilter(), gn = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 2500;
    gn.gain.setValueAtTime(g0, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    n.connect(hp).connect(gn).connect(c.destination); n.start(t);
    [[3150, 1], [5270, 0.45], [7840, 0.22]].forEach(([f, a], i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * (0.98 + Math.random() * 0.04), t);
      g.gain.setValueAtTime(g0 * a * 0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 - i * 0.012);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.07);
    });
  },
  strike(p) { // leather cue-tip thump
    if (this.muted || !this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.tone(190 + p * 40, 0.09, 'sine', 0.18 + p * 0.3, 85);
    this.burst(0.035, 1400 + p * 1200, 0.12 + p * 0.3, 'bandpass');
    if (p > 0.8) this.burst(0.09, 900, 0.12, 'lowpass', 0.005);
  },
  pocket() { // ball dropping into leather pocket + rolling rattle in the return
    if (this.muted || !this.ctx) return;
    this.tone(150, 0.16, 'sine', 0.38, 55); this.burst(0.08, 600, 0.22, 'lowpass', 0.01);
    this.tone(420, 0.05, 'triangle', 0.12, 260, 0.07);
    [0.2, 0.29, 0.37, 0.46, 0.54].forEach((d, i) => { this.burst(0.05, 380 + i * 40, 0.13 - i * 0.02, 'lowpass', d); this.tone(95 + i * 6, 0.06, 'triangle', 0.08 - i * 0.012, 60, d); });
  },
  winCluck() { // cheerful coop cluck: rising clucks then a happy chirp
    [0, 0.12, 0.23, 0.33].forEach((d, i) => { this.tone(560 + i * 70, 0.08, 'square', 0.05, 380 + i * 60, d); this.tone(1120 + i * 140, 0.06, 'sine', 0.04, 900, d + 0.01); });
    this.tone(900, 0.22, 'sine', 0.07, 1500, 0.46);
  },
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
  // ===== v4 realism pass =====
  // richer walnut woodgrain: long cathedral streaks + fine pores on the rails
  g.save(); roundRect(g, -RAIL, -RAIL, ow, oh, 30); g.clip();
  g.beginPath(); g.rect(-RAIL, -RAIL, ow, oh); g.rect(-cush, -cush, L + cush * 2, W + cush * 2); g.clip('evenodd');
  const wr = rng(77);
  for (let k = 0; k < 150; k++) {
    const horiz = wr() > 0.35;
    g.strokeStyle = wr() > 0.5 ? 'rgba(28,12,4,' + (0.10 + wr() * 0.22) + ')' : 'rgba(214,142,74,' + (0.07 + wr() * 0.16) + ')';
    g.lineWidth = 0.4 + wr() * 1.3;
    if (horiz) { const y0 = wr() > 0.5 ? -RAIL + wr() * RAIL : W + wr() * RAIL; const x0 = -RAIL + wr() * ow * 0.8; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 60, y0 + (wr() - 0.5) * 5, x0 + 140, y0 + (wr() - 0.5) * 5, x0 + 120 + wr() * 160, y0 + (wr() - 0.5) * 3); g.stroke(); }
    else { const x0 = wr() > 0.5 ? -RAIL + wr() * RAIL : L + wr() * RAIL; const y0 = wr() * W * 0.8; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + (wr() - 0.5) * 5, y0 + 50, x0 + (wr() - 0.5) * 5, y0 + 120, x0 + (wr() - 0.5) * 3, y0 + 90 + wr() * 120); g.stroke(); }
  }
  for (let k = 0; k < 900; k++) { const x = -RAIL + wr() * ow, y = -RAIL + wr() * oh; if (x > -cush && x < L + cush && y > -cush && y < W + cush) continue; g.fillStyle = 'rgba(20,8,2,' + (0.08 + wr() * 0.18) + ')'; g.fillRect(x, y, 0.7 + wr() * 1.6, 0.6); }
  // satin varnish sheen across the rails
  const vg2 = g.createLinearGradient(0, -RAIL, 0, W + RAIL); vg2.addColorStop(0, 'rgba(255,225,170,.16)'); vg2.addColorStop(0.18, 'rgba(255,225,170,0)'); vg2.addColorStop(0.85, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = vg2; g.fillRect(-RAIL, -RAIL, ow, oh);
  g.restore();
  // brushed brass on the corner castings (fine horizontal brush lines)
  g.save();
  [[-RAIL, -RAIL, 1, 1], [L + RAIL, -RAIL, -1, 1], [-RAIL, W + RAIL, 1, -1], [L + RAIL, W + RAIL, -1, -1]].forEach(([bx, by, sx, sy]) => {
    g.save(); g.beginPath(); g.rect(sx > 0 ? bx : bx - 54, sy > 0 ? by : by - 54, 54, 54); g.clip();
    for (let k = 0; k < 40; k++) { const yy = (sy > 0 ? by : by - 54) + k * 1.35; g.strokeStyle = k % 2 ? 'rgba(255,245,200,.16)' : 'rgba(70,45,10,.14)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(bx - 60, yy); g.lineTo(bx + 60, yy + 1.5 * sy); g.stroke(); }
    g.restore();
  });
  g.restore();
  // mother-of-pearl iridescence on the diamond sights
  const pearl = (x, y, ang) => { g.save(); g.translate(x, y); g.rotate(ang); const pg = g.createLinearGradient(-4, -7, 4, 7); pg.addColorStop(0, 'rgba(255,190,220,.28)'); pg.addColorStop(0.35, 'rgba(190,240,255,.22)'); pg.addColorStop(0.7, 'rgba(210,255,210,.16)'); pg.addColorStop(1, 'rgba(255,230,170,.25)'); g.fillStyle = pg; g.beginPath(); g.moveTo(0, -6.4); g.lineTo(4, 0); g.lineTo(0, 6.4); g.lineTo(-4, 0); g.closePath(); g.fill(); g.restore(); };
  for (let i = 1; i <= 3; i++) { pearl(L / 8 * i, -RAIL / 2 - 8, 0); pearl(L / 2 + L / 8 * i, -RAIL / 2 - 8, 0); pearl(L / 8 * i, W + RAIL / 2 + 8, 0); pearl(L / 2 + L / 8 * i, W + RAIL / 2 + 8, 0); }
  for (let i = 1; i <= 3; i++) { pearl(-RAIL / 2 - 8, W / 4 * i, Math.PI / 2); pearl(L + RAIL / 2 + 8, W / 4 * i, Math.PI / 2); }
  // tournament felt: fine woven cloth grain (warp & weft threads)
  g.save(); g.beginPath(); g.rect(0, 0, L, W); g.clip();
  const fr = rng(1234);
  for (let y = 0; y < W; y += 1.5) for (let x = 0; x < L; x += 3) { if (fr() < 0.55) { g.fillStyle = 'rgba(255,255,235,' + (0.025 + fr() * 0.05) + ')'; g.fillRect(x + fr(), y, 2.2, 0.7); } }
  for (let x = 0; x < L; x += 1.5) for (let y = 0; y < W; y += 3) { if (fr() < 0.5) { g.fillStyle = 'rgba(0,0,0,' + (0.03 + fr() * 0.06) + ')'; g.fillRect(x, y + fr(), 0.7, 2.2); } }
  // nap direction: subtle lengthwise tonal bands from brushing the cloth
  for (let y = 0; y < W; y += 9) { g.fillStyle = (y / 9) % 2 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.022)'; g.fillRect(0, y, L, 4.5); }
  // soft overhead pool-lamp pool of light (elongated along the table under a two-shade lamp)
  const lamp = g.createRadialGradient(L / 2, W / 2, 40, L / 2, W / 2, L * 0.5); lamp.addColorStop(0, 'rgba(255,244,205,.20)'); lamp.addColorStop(0.5, 'rgba(255,236,180,.08)'); lamp.addColorStop(1, 'rgba(255,230,170,0)');
  g.save(); g.translate(L / 2, W / 2); g.scale(1.25, 0.85); g.translate(-L / 2, -W / 2); g.fillStyle = lamp; g.fillRect(-50, -80, L + 100, W + 160); g.restore();
  const vig = g.createRadialGradient(L / 2, W / 2, L * 0.32, L / 2, W / 2, L * 0.66); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.30)');
  g.fillStyle = vig; g.fillRect(0, 0, L, W);
  // realistic cushion rail shadow falling onto the baize (soft, from the lamp above)
  const cs = 26;
  const band = (x, y, w, h, x0, y0, x1, y1) => { const sg = g.createLinearGradient(x0, y0, x1, y1); sg.addColorStop(0, 'rgba(0,0,0,.40)'); sg.addColorStop(0.35, 'rgba(0,0,0,.17)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(x, y, w, h); };
  band(0, 0, L, cs, 0, 0, 0, cs); band(0, W - cs, L, cs, 0, W, 0, W - cs);
  band(0, 0, cs, W, 0, 0, cs, 0); band(L - cs, 0, cs, W, L, 0, L - cs, 0);
  // thin dark seam where cushion meets slate
  g.strokeStyle = 'rgba(0,0,0,.30)'; g.lineWidth = 1.2; g.strokeRect(0.6, 0.6, L - 1.2, W - 1.2);
  // crisp kitchen (head string) line & foot spot
  g.strokeStyle = 'rgba(255,250,235,.46)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(HEAD_X, 0); g.lineTo(HEAD_X, W); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(FOOT_X + 0.8, W / 2 + 0.9, 3.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,252,240,.92)'; g.beginPath(); g.arc(FOOT_X, W / 2, 3.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,250,235,.38)'; g.lineWidth = 1; g.beginPath(); g.arc(FOOT_X, W / 2, 7.5, 0, Math.PI * 2); g.stroke();
  g.restore();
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
  rackNo: 0,
  colorMode: false, breaker: 0,
  nineMode: false, game: '8', lowestAtShot: 1
};
const isAuthority = () => !(G.where === 'online' && Net.role === 'guest');

function sideMembers(side) { return G.players.map((p, i) => i).filter(i => G.players[i].side === side); }
function teamName(side) {
  const m = sideMembers(side).map(i => G.players[i].name);
  if (!m.length) return '';
  if (G.matchType === 'coop' && side === 0) return m.length > 1 ? 'TEAM ' + m.join(' & ').toUpperCase() : m[0].toUpperCase();
  return m.length > 1 ? 'Team ' + m.join(' & ') : m[0];
}

function newBall(id, x, y, colorGroup) { return { id, x, y, vx: 0, vy: 0, pocketed: false, sink: 0, px: x, py: y, rot: Math.random() * 6, colorGroup: colorGroup || groupOf(id) }; }
function rackColors() {
  const n = G.players.length, cols = colorsFor(n);
  const balls = [newBall(0, HEAD_X, W / 2, 'cue')];
  const dx = R * 2 * Math.sqrt(3) / 2 + 0.3, dy = R * 2 + 0.3;
  let layout, rows;
  if (n <= 2) {
    rows = [1, 2, 3, 4, 5];
    layout = [['red'], ['gold', 'red'], ['gold', 'eight', 'red'], ['red', 'gold', 'red', 'gold'], ['gold', 'red', 'gold', 'red', 'gold']];
  } else if (n === 3) {
    rows = [1, 2, 3, 4, 3];
    layout = [['red'], ['gold', 'blue'], ['blue', 'eight', 'gold'], ['red', 'gold', 'blue', 'red'], ['gold', 'blue', 'red']];
  } else {
    rows = [1, 2, 3, 4, 3];
    layout = [['red'], ['gold', 'blue'], ['purple', 'eight', 'red'], ['gold', 'blue', 'purple', 'gold'], ['blue', 'purple', 'red']];
  }
  let nextId = 1;
  layout.forEach((row, i) => row.forEach((cg, j) => {
    let id;
    if (cg === 'eight') id = 8;
    else { if (nextId === 8) nextId++; id = nextId++; }
    balls.push(newBall(id, FOOT_X + i * dx, W / 2 + (j - (row.length - 1) / 2) * dy, cg));
  }));
  G.balls = balls;
}
function rack() {
  const balls = [newBall(0, HEAD_X, W / 2)];
  const ids = [[1], [9, 2], [3, 8, 10], [11, 7, 12, 5], [6, 13, 14, 4, 15]];
  // ensure back-row corners: one solid one stripe -> 6 and 15 ok. 
  const dx = R * 2 * Math.sqrt(3) / 2 + 0.3, dy = R * 2 + 0.3;
  ids.forEach((row, i) => row.forEach((id, j) => balls.push(newBall(id, FOOT_X + i * dx, W / 2 + (j - i / 2) * dy))));
  G.balls = balls;
}
function cueBall() { return G.balls[0]; }
// authentic 9-ball diamond rack: 1-ball at the front (apex), 9-ball in the center
function rackNine() {
  const balls = [newBall(0, HEAD_X, W / 2)];
  const ids = [[1], [2, 3], [4, 9, 5], [6, 7], [8]];
  const dx = R * 2 * Math.sqrt(3) / 2 + 0.3, dy = R * 2 + 0.3;
  ids.forEach((row, i) => row.forEach((id, j) => balls.push(newBall(id, FOOT_X + i * dx, W / 2 + (j - (row.length - 1) / 2) * dy))));
  G.balls = balls;
}
function lowestNine() { let m = 10; for (const b of G.balls) if (b.id >= 1 && !b.pocketed && b.id < m) m = b.id; return m; }

function buildPlayers(list, matchType) {
  G.matchType = matchType;
  G.players = list.map((p, i) => ({ name: p.name, avatar: normAvatar(p.avatar, i), seat: p.seat, ai: !!p.ai, side: 0, color: null, wins: 0, eliminated: false }));
  if (G.nineMode) {
    G.players.forEach((p, i) => { p.side = i; });
    if (G.players.length === 1) G.players.push({ name: 'Nando', avatar: 'nando', seat: -1, ai: true, side: 1 });
  } else if (G.colorMode) {
    G.players.forEach((p, i) => { p.side = i; });
  } else if (matchType === 'coop') {
    G.players.forEach(p => p.side = 0);
    G.players.push({ name: 'Nando', avatar: 'nando', seat: -1, ai: true, side: 1 });
  } else {
    const n = G.players.length;
    G.players.forEach((p, i) => { p.side = n === 2 ? i : (i % 2); });
    if (n === 1) { G.players[0].side = 0; G.players.push({ name: 'Nando', avatar: 'nando', seat: -1, ai: true, side: 1 }); }
  }
}

function startMatch(list, matchType, keepWins, game) {
  G.game = (game || (G.where === 'online' && lobby.game) || prefs.game) === '9' ? '9' : '8';
  G.nineMode = G.game === '9';
  G.colorMode = !G.nineMode && matchType !== 'solo' && G.where !== 'solo';
  buildPlayers(list, matchType);
  if (!keepWins) { G.wins = [0, 0]; G.players.forEach(p => p.wins = 0); }
  newRack(0);
  G.screen = 'game';
  $('#lobby').classList.add('hidden'); $('#game').classList.remove('hidden');
  $('#endOverlay').classList.add('hidden'); $('#menuOverlay').classList.add('hidden');
  resize();
  updateHud();
  netBroadcastState(true);
}
function newRack(breakerSide) {
  G.phase = 'place'; G.isBreak = true; G.open = true; G.groups = [null, null];
  G.winner = null; G.ballInHand = true; G.kitchen = true; G.power = 0; G.rackNo++;
  G.nextPtr = [0, 0];
  G.lowestAtShot = 1;
  if (G.nineMode) {
    rackNine();
    G.breaker = ((breakerSide % G.players.length) + G.players.length) % G.players.length;
    G.shooter = G.breaker;
  } else if (G.colorMode) {
    G.players.forEach(p => { p.color = null; p.eliminated = false; });
    rackColors();
    G.breaker = ((breakerSide % G.players.length) + G.players.length) % G.players.length;
    G.shooter = G.breaker;
  } else {
    rack();
    const mem = sideMembers(breakerSide);
    G.shooter = mem[0];
  }
  G.message = G.players[G.shooter].name + ': drag the cue ball to place it, then tap Ready' + (G.nineMode ? ' · 9-Ball: hit the 1-ball first' : '');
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
  G.lowestAtShot = lowestNine();
  Snd.strike(power);
  puff(cb.x - Math.cos(angle) * R, cb.y - Math.sin(angle) * R);
  if (power > 0.75) { // chalk-dust puff on hard shots & breaks
    for (let i = 0; i < 10; i++) { const a = angle + Math.PI + (Math.random() - 0.5) * 1.6; G.particles.push({ x: cb.x - Math.cos(angle) * R * 1.2, y: cb.y - Math.sin(angle) * R * 1.2, vx: Math.cos(a) * (20 + Math.random() * 50), vy: Math.sin(a) * (20 + Math.random() * 50), life: 0.55 + Math.random() * 0.3, age: 0, kind: 'chalk', rot: 0, col: i % 3 ? '#a9c8ee' : '#e8f1fb' }); }
  }
  G.message = '';
}

function stepPhysics(dt) {
  const balls = G.balls;
  const maxV = Math.max(...balls.map(b => Math.hypot(b.vx, b.vy)), 1);
  const subs = Math.max(2, Math.min(80, Math.ceil(maxV * dt / (R * 0.4))));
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
          if (a.id === 0 || b.id === 0) { if (events.first === null) { events.first = a.id === 0 ? b.id : a.id; if (G.isBreak) { banner('CRACKED THE EGGS!'); react('Cracked the eggs! 🥚'); } } }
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
  if (b.id !== 0) flockReact('cheer');
}
function moving() { return G.balls.some(b => !b.pocketed && (b.vx !== 0 || b.vy !== 0)); }

/* ======================= rules ======================= */
function remaining(side) {
  const grp = G.groups[side];
  if (!grp) return [];
  return G.balls.filter(b => !b.pocketed && groupOf(b.id) === grp);
}

/* ---------- free-for-all colored balls rules (multiplayer) ---------- */
const ballById = id => G.balls.find(b => b.id === id);
const isColorGroup = cg => !!COLOR_HEX[cg];
function colorsInPlay() { return colorsFor(G.players.length); }
function claimedColors() { return new Set(G.players.filter(p => p.color).map(p => p.color)); }
function colorRemaining(color, includeIds) {
  if (!color) return [];
  return G.balls.filter(b => b.colorGroup === color && (!b.pocketed || (includeIds && includeIds.includes(b.id))));
}
function activePlayers() { return G.players.map((p, i) => i).filter(i => !G.players[i].eliminated); }
function nextActive(from) {
  const n = G.players.length;
  for (let k = 1; k <= n; k++) { const i = (from + k) % n; if (!G.players[i].eliminated) return i; }
  return from;
}
function autoAssignLastColor() {
  const claimed = claimedColors();
  const unclaimed = colorsInPlay().filter(c => !claimed.has(c));
  const unassigned = activePlayers().filter(i => !G.players[i].color);
  if (unassigned.length === 1 && unclaimed.length === 1) {
    G.players[unassigned[0]].color = unclaimed[0];
    return G.players[unassigned[0]].name + ' gets ' + COLOR_LABEL[unclaimed[0]] + '!';
  }
  return null;
}
function evaluateColorShot() {
  const si = G.shooter, shooter = G.players[si];
  const pocketed = events.pocketed.slice();
  const objPocketed = pocketed.filter(id => id !== 0);
  const cueIn = pocketed.includes(0) || cueBall().pocketed;
  const eightIn = pocketed.includes(8);
  const wasBreak = G.isBreak;
  let foul = false, foulReason = '';
  const colorBefore = shooter.color;
  const onEightBefore = !!colorBefore && colorRemaining(colorBefore, objPocketed).length === 0;

  if (events.first === null) { foul = true; foulReason = 'No ball hit'; }
  if (cueIn) { foul = true; foulReason = 'Chicken scratch'; }
  if (wasBreak) {
    if (!foul && objPocketed.filter(i => i !== 8).length === 0 && events.railBalls.size < 4) { foul = true; foulReason = 'Weak break'; }
  } else if (events.first !== null) {
    const fb = ballById(events.first), fg = fb ? fb.colorGroup : null;
    if (!colorBefore) {
      const claimed = claimedColors();
      const unclaimedLeft = colorsInPlay().some(c => !claimed.has(c));
      if (fg === 'eight') { foul = true; foulReason = 'Hit the 8 first'; }
      else if (unclaimedLeft && claimed.has(fg)) { foul = true; foulReason = "Hit another player's color first"; }
    } else if (onEightBefore) { if (events.first !== 8) { foul = true; foulReason = 'Must hit the 8 first'; } }
    else if (fg !== colorBefore) { foul = true; foulReason = 'Wrong ball first'; }
  }

  if (wasBreak && eightIn) respot(8);
  let outcome = null; // 'win' | 'early8'
  if (!wasBreak && eightIn) outcome = (onEightBefore && !foul && !cueIn) ? 'win' : 'early8';
  if (!wasBreak && cueIn && onEightBefore && eightIn) outcome = 'early8';

  // claiming colors (after the break, legal pocket of an unclaimed color by a player without a color)
  const notes = [];
  let claimedNow = false;
  if (!wasBreak && !foul && outcome !== 'early8' && !shooter.color) {
    const claimed = claimedColors();
    for (const id of objPocketed) {
      const b = ballById(id); if (!b || !isColorGroup(b.colorGroup)) continue;
      if (!claimed.has(b.colorGroup)) { shooter.color = b.colorGroup; claimedNow = true; notes.push(shooter.name + ' claimed ' + COLOR_LABEL[b.colorGroup] + '!'); break; }
    }
  }
  if (outcome !== 'win') { const auto = autoAssignLastColor(); if (auto) notes.push(auto); }
  G.isBreak = false;

  let kept = false;
  if (!foul && !outcome) {
    if (wasBreak) kept = objPocketed.some(id => id !== 8);
    else if (claimedNow) kept = true;
    else if (shooter.color) kept = objPocketed.some(id => { const b = ballById(id); return b && b.colorGroup === shooter.color; });
  }

  const nObj = objPocketed.filter(i => !(wasBreak && i === 8)).length;
  if (nObj >= 2) { banner('COMBO x' + nObj + '!'); react('Cluck yeah! 🐔'); Snd.cluck(); }
  else if (nObj === 1 && !outcome) { react(['Nice shot! 🎯', 'Egg-cellent!', 'Cluck yeah! 🐔'][Math.floor(Math.random() * 3)]); if (Math.random() < 0.5) Snd.cluck(); }

  if (outcome === 'win') { endGamePlayer(si, ''); return; }
  if (outcome === 'early8') {
    const why = cueIn ? 'Chicken scratch on the 8-ball!' : (eightIn ? 'Pocketed the 8-ball too early!' : 'Lost on the 8-ball');
    if (G.players.length <= 2) {
      const other = nextActive(si);
      endGamePlayer(other === si ? si : other, shooter.name + ': ' + why);
      return;
    }
    shooter.eliminated = true;
    toast(shooter.name + ' is out (' + (cueIn && eightIn ? 'scratch on the 8-ball' : cueIn ? 'scratch on the 8-ball' : 'early 8-ball') + ')!');
    if (eightIn) respot(8);
    if (cueIn) { const cb = cueBall(); cb.pocketed = false; cb.sink = 0; cb.vx = 0; cb.vy = 0; placeCueDefault(); }
    const auto = autoAssignLastColor(); if (auto) notes.push(auto);
    const act = activePlayers();
    if (act.length <= 1) { endGamePlayer(act.length ? act[0] : si, shooter.name + ' is out — ' + why); return; }
    G.shooter = nextActive(si);
    if (foul) {
      G.ballInHand = true; G.kitchen = false; G.phase = 'place';
      Snd.bawk(); banner(cueIn ? 'CHICKEN SCRATCH!' : 'FOWL BALL!');
      G.message = foulReason + '! ' + G.players[G.shooter].name + ': ball in hand — drag the cue ball, then tap Ready';
    } else {
      G.ballInHand = false; G.phase = 'aim';
      G.message = shooter.name + ' is out! ' + G.players[G.shooter].name + "'s turn";
    }
    if (notes.length) setTimeout(() => toast(notes.join(' · ')), 100);
    G.power = 0; updateHud(); netBroadcastState(true);
    return;
  }

  if (cueIn) { const cb = cueBall(); cb.pocketed = false; cb.sink = 0; cb.vx = 0; cb.vy = 0; placeCueDefault(); }
  G.shooter = kept ? si : nextActive(si);
  if (foul) {
    G.ballInHand = true; G.kitchen = false; G.phase = 'place';
    Snd.bawk(); banner(cueIn ? 'CHICKEN SCRATCH!' : 'FOWL BALL!'); react(cueIn ? 'Chicken scratch! 🐔' : 'Bawk! Foul!'); flockReact('foul');
    G.message = foulReason + '! ' + G.players[G.shooter].name + ': ball in hand — drag the cue ball, then tap Ready';
  } else {
    G.ballInHand = false; G.phase = 'aim';
    G.message = kept ? G.players[G.shooter].name + ' keeps the table!' : G.players[G.shooter].name + "'s turn";
  }
  if (notes.length) toast(notes.join(' · '));
  G.power = 0;
  updateHud();
  netBroadcastState(true);
}
function endGamePlayer(idx, why) {
  G.phase = 'over'; G.winner = idx;
  const w = G.players[idx]; w.wins = (w.wins || 0) + 1;
  $('#endTitle').textContent = '🏆 ' + w.name + ' wins!';
  const ea = $('#endAvatar'); if (ea) { ea.src = avSrc(w.avatar); ea.alt = w.name + ' as ' + chickenName(w.avatar); ea.classList.remove('hidden'); }
  $('#endSub').textContent = (why ? why + ' ' : '') + 'Playing as ' + chickenName(w.avatar) + (w.color ? ' · ' + COLOR_LABEL[w.color] + ' balls' : '') + ' — Wins: ' + G.players.map(p => p.name + ' ' + (p.wins || 0)).join(' · ');
  $('#endOverlay').classList.remove('hidden');
  Snd.crow(); setTimeout(() => Snd.winCluck(), 900); flockReact('win'); banner('WINNER!'); featherBurst(L / 2, W / 2, 40);
  $('#btnRematch2').textContent = (G.where === 'online' && Net.role === 'guest') ? '🔄 Ask for Rematch' : '🔄 Rematch';
  updateHud();
  netBroadcastState(true);
}
function nextPlayerIdx(from) { return (from + 1) % G.players.length; }
function endGameNine(idx, why) {
  G.phase = 'over'; G.winner = idx;
  const w = G.players[idx]; w.wins = (w.wins || 0) + 1;
  $('#endTitle').textContent = (w.ai ? '🐓 ' : '🏆 ') + w.name + ' wins!';
  const ea = $('#endAvatar'); if (ea) { ea.src = avSrc(w.avatar); ea.alt = w.name + ' as ' + chickenName(w.avatar); ea.classList.remove('hidden'); }
  $('#endSub').textContent = (why ? why + ' ' : '') + '9-Ball · Playing as ' + chickenName(w.avatar) + ' — Wins: ' + G.players.map(p => p.name + ' ' + (p.wins || 0)).join(' · ');
  $('#endOverlay').classList.remove('hidden');
  if (w.ai) Snd.bawk(); else { Snd.crow(); setTimeout(() => Snd.winCluck(), 900); }
  flockReact(w.ai ? 'foul' : 'win'); banner(w.ai ? 'COCK-A-DOODLE!' : 'WINNER!'); featherBurst(L / 2, W / 2, 40);
  $('#btnRematch2').textContent = (G.where === 'online' && Net.role === 'guest') ? '🔄 Ask for Rematch' : '🔄 Rematch';
  updateHud();
  netBroadcastState(true);
}
function evaluateNineShot() {
  const si = G.shooter, shooter = G.players[si];
  const pocketed = events.pocketed.slice();
  const objPocketed = pocketed.filter(id => id !== 0);
  const cueIn = pocketed.includes(0) || cueBall().pocketed;
  const nineIn = pocketed.includes(9);
  const wasBreak = G.isBreak;
  const low = G.lowestAtShot || 1;
  let foul = false, foulReason = '';
  if (events.first === null) { foul = true; foulReason = 'No ball hit'; }
  else if (events.first !== low) { foul = true; foulReason = 'Must hit the ' + low + '-ball first'; }
  if (cueIn) { foul = true; foulReason = 'Chicken scratch'; }
  if (wasBreak && !foul && objPocketed.length === 0 && events.railBalls.size < 4) { foul = true; foulReason = 'Weak break'; }
  G.isBreak = false;

  const nObj = objPocketed.length;
  if (nineIn && !foul) {
    if (nObj >= 2) banner('COMBO x' + nObj + '!');
    react(wasBreak ? 'Golden break! 🥚' : 'Sank the 9! 🏆');
    endGameNine(si, wasBreak ? 'Pocketed the 9-ball on the break!' : 'Legally pocketed the 9-ball!');
    return;
  }
  if (nineIn && foul) respot(9); // 9-ball pocketed on a foul is re-spotted

  if (nObj >= 2) { banner('COMBO x' + nObj + '!'); react('Cluck yeah! 🐔'); Snd.cluck(); }
  else if (nObj === 1) { react(['Nice shot! 🎯', 'Egg-cellent!', 'Cluck yeah! 🐔'][Math.floor(Math.random() * 3)]); if (Math.random() < 0.5) Snd.cluck(); }

  const kept = !foul && nObj > 0;
  if (cueIn) { const cb = cueBall(); cb.pocketed = false; cb.sink = 0; cb.vx = 0; cb.vy = 0; placeCueDefault(); }
  G.shooter = kept ? si : nextPlayerIdx(si);
  const lowNow = lowestNine();
  if (foul) {
    G.ballInHand = true; G.kitchen = false; G.phase = 'place';
    Snd.bawk(); banner(cueIn ? 'CHICKEN SCRATCH!' : 'FOWL BALL!'); react(cueIn ? 'Chicken scratch! 🐔' : 'Bawk! Foul!'); flockReact('foul');
    G.message = foulReason + '! ' + G.players[G.shooter].name + ': ball in hand — drag the cue ball, then tap Ready · hit the ' + lowNow + '-ball first';
  } else {
    G.ballInHand = false; G.phase = 'aim';
    G.message = (kept ? G.players[G.shooter].name + ' keeps the table!' : G.players[G.shooter].name + "'s turn") + ' · hit the ' + lowNow + '-ball first';
  }
  G.power = 0;
  updateHud();
  netBroadcastState(true);
}
function evaluateShot() {
  if (G.nineMode) return evaluateNineShot();
  if (G.colorMode) return evaluateColorShot();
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
  if (cueIn) { foul = true; foulReason = 'Chicken scratch'; }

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
    endGame(winSide, result === 'win' ? '' : (eightIn ? (cueIn ? 'Chicken scratch on the 8-ball!' : 'Pocketed the 8-ball too early!') : 'Lost on the 8-ball'));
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
    Snd.bawk(); banner(cueIn ? 'CHICKEN SCRATCH!' : 'FOWL BALL!'); react(cueIn ? 'Chicken scratch! 🐔' : 'Bawk! Foul!'); flockReact('foul');
    G.message = foulReason + '! ' + G.players[G.shooter].name + ': ball in hand — drag the cue ball, then tap Ready';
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
  if (G.kitchen && x > HEAD_X + 0.5) return false;
  return !overlaps(x, y, 0);
}
function endGame(winSide, why) {
  const ea = $('#endAvatar'); if (ea) ea.classList.add('hidden');
  G.phase = 'over'; G.winner = winSide; G.wins[winSide]++;
  const humans = sideMembers(winSide).some(i => !G.players[i].ai);
  const title = teamName(winSide) + ' wins!';
  $('#endTitle').textContent = (humans ? '🏆 ' : '🐓 ') + title;
  $('#endSub').textContent = (why ? why + ' ' : '') + 'Wins — ' + teamName(0) + ' ' + G.wins[0] + ' : ' + G.wins[1] + ' ' + teamName(1);
  $('#endOverlay').classList.remove('hidden');
  if (humans) { Snd.crow(); setTimeout(() => Snd.winCluck(), 900); } else Snd.bawk();
  flockReact(humans ? 'win' : 'foul');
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
  if (G.nineMode) newRack(((G.breaker || 0) + 1) % G.players.length);
  else if (G.colorMode) newRack(((G.breaker || 0) + 1) % G.players.length);
  else newRack(G.winner === null ? 0 : loserSide);
  updateHud(); netBroadcastState(true);
}

/* ======================= AI ======================= */
function legalTargetsFor(side) {
  const grp = G.groups[side];
  if (G.nineMode) { const low = lowestNine(); return G.balls.filter(b => b.id === low && !b.pocketed); }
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


/* ======================= coop scene (v2) ======================= */
const IMG = {};
function loadImg(key, src) { const im = new Image(); im.src = src; IMG[key] = im; }
Object.entries(AVATARS).forEach(([k, src]) => loadImg(k, src));
loadImg('mascot', 'img/mascot.webp');
const flock = {
  mood: 'idle', moodT: 0, say: '', sayWho: 0,
  birds: [
    { key: 'nando', name: 'Nando', phase: 0.0 },
    { key: 'buff', name: 'Buff', phase: 1.7 },
    { key: 'laced', name: 'Laced', phase: 3.1 },
    { key: 'crested', name: 'Crested', phase: 4.6 }
  ]
};
function flockReact(kind) {
  flock.mood = kind; flock.moodT = kind === 'foul' ? 1.8 : 2.2;
  const lines = kind === 'foul' ? ['BAAAWK!', 'Fowl ball!', 'Squawk!!'] : kind === 'win' ? ['Cock-a-doodle-doo!', 'WINNER!', 'Cluck yeah!'] : ['Nice shot!', 'Cluck cluck!', 'Egg-cellent!', 'Bawk bawk!'];
  flock.say = lines[Math.floor(Math.random() * lines.length)];
  flock.sayWho = Math.floor(Math.random() * flock.birds.length);
}
function updateFlock(dt) { if (flock.moodT > 0) { flock.moodT -= dt; if (flock.moodT <= 0) { flock.mood = 'idle'; flock.say = ''; } } }

function tableScreenRect() {
  const ow = L + RAIL * 2, oh = W + RAIL * 2;
  const w = (view.portrait ? oh : ow) * view.scale, h = (view.portrait ? ow : oh) * view.scale;
  return { x: view.ox, y: view.oy, w, h };
}
function worldToScreen(x, y) {
  if (view.portrait) return { x: view.ox + (y + RAIL) * view.scale, y: view.oy + (L - x + RAIL) * view.scale };
  return { x: view.ox + (x + RAIL) * view.scale, y: view.oy + (y + RAIL) * view.scale };
}

function paintCoopExtras(g, w, h) {
  const rnd = rng(99);
  // chicken-wire coop window (top-left area) and another bottom right
  const windowAt = (x, y, ww, hh) => {
    g.save();
    g.fillStyle = '#2a1a0e'; roundRect(g, x - 8, y - 8, ww + 16, hh + 16, 8); g.fill();
    const sky = g.createLinearGradient(0, y, 0, y + hh); sky.addColorStop(0, '#3d5a3a'); sky.addColorStop(1, '#1d2e1c');
    g.fillStyle = sky; g.fillRect(x, y, ww, hh);
    // warm glow through window
    const gl = g.createRadialGradient(x + ww / 2, y + hh / 2, 4, x + ww / 2, y + hh / 2, ww); gl.addColorStop(0, 'rgba(255,200,110,.25)'); gl.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = gl; g.fillRect(x, y, ww, hh);
    // wire mesh (hex-ish diamonds)
    g.strokeStyle = 'rgba(200,200,190,.55)'; g.lineWidth = 1.2;
    g.beginPath(); g.rect(x, y, ww, hh); g.clip();
    for (let k = -hh; k < ww + hh; k += 12) { g.moveTo(x + k, y); g.lineTo(x + k + hh, y + hh); g.moveTo(x + k, y); g.lineTo(x + k - hh, y + hh); }
    g.stroke();
    g.restore();
    // wooden frame
    g.strokeStyle = '#7a4a24'; g.lineWidth = 7; g.strokeRect(x, y, ww, hh);
    g.strokeStyle = 'rgba(255,210,140,.35)'; g.lineWidth = 1.5; g.strokeRect(x - 3, y - 3, ww + 6, hh + 6);
    g.strokeStyle = '#5a3216'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + hh); g.stroke();
  };
  const portrait = h > w;
  if (portrait) { windowAt(w * 0.06, h * 0.025, w * 0.30, h * 0.10); }
  else { windowAt(w * 0.015, h * 0.10, w * 0.085, h * 0.30); windowAt(w * 0.90, h * 0.58, w * 0.085, h * 0.30); }
  // straw wisps along edges
  const straw = (x, y, n, spread) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI, len = 14 + rnd() * 26;
      g.strokeStyle = ['rgba(222,180,90,.75)', 'rgba(190,145,60,.7)', 'rgba(240,205,120,.7)'][i % 3]; g.lineWidth = 1.2 + rnd();
      const sx = x + (rnd() - 0.5) * spread, sy = y + (rnd() - 0.5) * 10;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(a) * len * 0.5, sy + Math.sin(a) * len * 0.3 - 4, sx + Math.cos(a) * len, sy + Math.sin(a) * len * 0.5); g.stroke();
    }
  };
  straw(w * 0.12, h - 14, 26, w * 0.22); straw(w * 0.88, h - 14, 26, w * 0.22);
  straw(6, h * 0.5, 14, 10);
  // egg basket bottom-left
  const basket = (bx, by, s) => {
    g.save(); g.translate(bx, by); g.scale(s, s);
    // eggs
    [[-16, -16, '#f3e3c4'], [0, -20, '#e8d2a8'], [16, -16, '#f6ead2']].forEach(([ex, ey, c]) => {
      const eg = g.createRadialGradient(ex - 3, ey - 4, 1, ex, ey, 12); eg.addColorStop(0, '#fffaf0'); eg.addColorStop(1, c);
      g.fillStyle = eg; g.beginPath(); g.ellipse(ex, ey, 9, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120,70,30,.45)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(ex - 5 + (k * 3.1) % 10, ey - 4 + (k * 4.7) % 11, 0.9, 0, Math.PI * 2); g.fill(); }
    });
    // woven basket
    const bg = g.createLinearGradient(0, -12, 0, 22); bg.addColorStop(0, '#b9823f'); bg.addColorStop(1, '#6e451c');
    g.fillStyle = bg; g.beginPath(); g.moveTo(-32, -12); g.lineTo(32, -12); g.lineTo(25, 22); g.lineTo(-25, 22); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,30,10,.55)'; g.lineWidth = 1;
    for (let yy = -8; yy < 22; yy += 5) { g.beginPath(); g.moveTo(-31 + (yy + 12) * 0.2, yy); g.lineTo(31 - (yy + 12) * 0.2, yy); g.stroke(); }
    for (let xx = -26; xx <= 26; xx += 6) { g.beginPath(); g.moveTo(xx, -12); g.lineTo(xx * 0.8, 22); g.stroke(); }
    g.strokeStyle = '#d9a85a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-33, -12); g.lineTo(33, -12); g.stroke();
    // handle
    g.strokeStyle = '#8a5a2b'; g.lineWidth = 3; g.beginPath(); g.arc(0, -12, 30, Math.PI, Math.PI * 2); g.stroke();
    g.restore();
  };
  basket(portrait ? w * 0.13 : w * 0.045, h - 34, portrait ? 0.8 : 0.9);
  // hanging wooden pub sign
  const sign = (sx, sy, sw) => {
    g.save(); g.translate(sx, sy);
    g.strokeStyle = '#2a1a0e'; g.lineWidth = 2; g.beginPath(); g.moveTo(-sw * 0.35, -14); g.lineTo(-sw * 0.35, 0); g.moveTo(sw * 0.35, -14); g.lineTo(sw * 0.35, 0); g.stroke();
    const wg = g.createLinearGradient(0, 0, 0, 34); wg.addColorStop(0, '#a56a34'); wg.addColorStop(1, '#6a3e1a');
    g.fillStyle = wg; roundRect(g, -sw / 2, 0, sw, 34, 6); g.fill();
    g.strokeStyle = '#e0b46a'; g.lineWidth = 2; roundRect(g, -sw / 2 + 3, 3, sw - 6, 28, 4); g.stroke();
    g.fillStyle = '#ffe2a0'; g.font = 'bold ' + Math.round(sw * 0.13) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Billiards Coop', 0, 18);
    // tiny rooster silhouette on top
    g.fillStyle = '#2a1408'; g.beginPath(); g.ellipse(0, -6, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(7, -11, 3.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b5262a'; g.beginPath(); g.arc(7, -15, 2.5, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  if (portrait) sign(w * 0.50, h - 44, Math.min(110, w * 0.28));
  else sign(w - 50, h - 78, 88);
}

let coopBgKey = '';
function ensureCoopBackdrop() {
  const key = canvas.width + 'x' + canvas.height;
  if (coopBgKey === key && bgCanvas) return;
  const c = paintBackdrop(canvas.width, canvas.height);
  const g = c.getContext('2d'); g.scale(view.dpr, view.dpr);
  paintCoopExtras(g, view.cw, view.ch);
  bgCanvas = c; coopBgKey = key;
}

function drawSpectators(now) {
  const t = tableScreenRect();
  const cw = view.cw, ch = view.ch;
  const spots = [];
  if (view.portrait) {
    const topGap = t.y, botGap = ch - (t.y + t.h);
    const size = Math.max(30, Math.min(48, Math.max(topGap, botGap) * 0.92));
    if (topGap > 24) { spots.push({ x: t.x + t.w * 0.22, y: t.y - topGap * 0.50, s: Math.min(size, topGap * 0.98), i: 0 }); spots.push({ x: t.x + t.w * 0.78, y: t.y - topGap * 0.50, s: Math.min(size, topGap * 0.98), i: 1 }); }
    if (botGap > 24) { spots.push({ x: t.x + t.w * 0.22, y: t.y + t.h + botGap * 0.46, s: Math.min(size, botGap * 0.94), i: 2 }); spots.push({ x: t.x + t.w * 0.78, y: t.y + t.h + botGap * 0.46, s: Math.min(size, botGap * 0.94), i: 3 }); }
  } else {
    const leftGap = t.x, rightGap = cw - (t.x + t.w);
    const size = Math.max(40, Math.min(92, Math.max(leftGap, rightGap) * 0.9));
    if (leftGap > 36) { spots.push({ x: t.x - size * 0.5, y: t.y + t.h * 0.24, s: Math.min(size, leftGap * 1.1), i: 0 }); spots.push({ x: t.x - size * 0.5, y: t.y + t.h * 0.76, s: Math.min(size, leftGap * 1.1), i: 2 }); }
    if (rightGap > 36) { spots.push({ x: t.x + t.w + size * 0.5, y: t.y + t.h * 0.24, s: Math.min(size, rightGap * 1.1), i: 1 }); spots.push({ x: t.x + t.w + size * 0.5, y: t.y + t.h + 0 - t.h * 0.24, s: Math.min(size, rightGap * 1.1), i: 3 }); }
    // if sides are tight, use top/bottom gaps
    if (!spots.length) {
      const topGap = t.y, botGap = ch - (t.y + t.h);
      if (topGap > 30) { spots.push({ x: t.x + t.w * 0.25, y: t.y - topGap * 0.45, s: topGap * 0.95, i: 0 }); spots.push({ x: t.x + t.w * 0.75, y: t.y - topGap * 0.45, s: topGap * 0.95, i: 1 }); }
      if (botGap > 30) { spots.push({ x: t.x + t.w * 0.25, y: t.y + t.h + botGap * 0.45, s: botGap * 0.95, i: 2 }); spots.push({ x: t.x + t.w * 0.75, y: t.y + t.h + botGap * 0.45, s: botGap * 0.95, i: 3 }); }
    }
  }
  const cb = cueBall();
  const cueS = cb ? worldToScreen(cb.x, cb.y) : { x: cw / 2, y: ch / 2 };
  const time = now / 1000;
  ctx.save(); ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  // roost rails behind birds
  spots.forEach(sp => {
    const b = flock.birds[sp.i];
    const bob = Math.sin(time * 2.2 + b.phase) * sp.s * 0.025;
    const cheer = flock.moodT > 0 && flock.mood !== 'foul' ? Math.abs(Math.sin(time * 12 + b.phase)) * sp.s * 0.12 : 0;
    const ruffle = flock.mood === 'foul' && flock.moodT > 0 ? Math.sin(time * 30 + b.phase) * 0.08 : 0;
    // roost rail
    ctx.fillStyle = '#5a3416'; ctx.fillRect(sp.x - sp.s * 0.75, sp.y + sp.s * 0.42, sp.s * 1.5, Math.max(4, sp.s * 0.09));
    ctx.fillStyle = 'rgba(255,210,140,.25)'; ctx.fillRect(sp.x - sp.s * 0.75, sp.y + sp.s * 0.42, sp.s * 1.5, 1.5);
    const im = IMG[b.key];
    if (im && im.complete && im.naturalWidth) {
      ctx.save();
      ctx.translate(sp.x, sp.y + bob - cheer);
      // look toward cue ball: slight horizontal lean/shift
      const look = Math.max(-1, Math.min(1, (cueS.x - sp.x) / (cw * 0.5)));
      ctx.rotate(look * 0.08 + ruffle);
      ctx.translate(look * sp.s * 0.04, 0);
      const flap = flock.moodT > 0 && flock.mood !== 'foul' ? 1 + Math.sin(time * 14 + b.phase) * 0.04 : 1;
      ctx.scale(flap, 1 / flap * (1 + Math.sin(time * 2.2 + b.phase) * 0.012));
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 8;
      ctx.drawImage(im, -sp.s / 2, -sp.s / 2, sp.s, sp.s);
      ctx.restore();
    }
    // brass rim already in portraits; name plate
    ctx.font = 'bold ' + Math.max(9, Math.round(sp.s * 0.17)) + 'px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,16,6,.75)'; const tw = ctx.measureText(b.name).width + 10;
    roundRect(ctx, sp.x - tw / 2, sp.y + sp.s * 0.50, tw, Math.max(12, sp.s * 0.22), 5); ctx.fill();
    ctx.fillStyle = '#ffe2a6'; ctx.textBaseline = 'middle'; ctx.fillText(b.name, sp.x, sp.y + sp.s * 0.50 + Math.max(12, sp.s * 0.22) / 2);
    if (flock.say && flock.sayWho === sp.i && flock.moodT > 0) {
      ctx.font = 'bold 12px Trebuchet MS';
      const bw = ctx.measureText(flock.say).width + 14;
      const bx = Math.max(4, Math.min(cw - bw - 4, sp.x - bw / 2)), by = sp.y - sp.s * 0.5 - 24;
      ctx.fillStyle = '#fff6e0'; roundRect(ctx, bx, by, bw, 20, 9); ctx.fill();
      ctx.strokeStyle = '#b9853e'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#3a200e'; ctx.fillText(flock.say, bx + bw / 2, by + 10);
    }
  });
  ctx.restore();
}

function drawFeltWatermark() {
  const im = IMG.nando || IMG.mascot;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, L, W); ctx.clip();
  ctx.translate(L / 2, W / 2);
  if (view.portrait) ctx.rotate(Math.PI / 2);
  const rad = 86;
  // subtle crossed cues behind the circular crest
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.strokeStyle = '#f6e3b4';
  ctx.lineCap = 'round';
  [-0.58, 0.58].forEach(ang => {
    ctx.save(); ctx.rotate(ang);
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-rad - 36, 0); ctx.lineTo(rad + 36, 0); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-rad - 24, 0); ctx.lineTo(rad + 24, 0); ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
  // soft circular Nando portrait woven into the felt (no square edges!)
  if (im && im.complete && im.naturalWidth) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, rad - 8, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = 0.18;
    ctx.drawImage(im, -(rad - 8), -(rad - 8), (rad - 8) * 2, (rad - 8) * 2);
    ctx.restore();
  }
  // delicate double crest ring & 4 tiny accent diamonds
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = '#f6e3b4';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, rad - 5, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(0, 0, rad + 3, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f6e3b4';
  [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => {
    const px = Math.cos(a) * (rad + 3), py = Math.sin(a) * (rad + 3);
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

function drawPullMeter(cb, angle, power) {
  // power arc + meter beside the cue stick
  ctx.save(); ctx.translate(cb.x, cb.y);
  const col = power < 0.06 ? '#9fd0ff' : power < 0.5 ? '#ffe08a' : power < 0.8 ? '#ffb04a' : '#ff6a3a';
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R + 16, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, R + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, power)); ctx.stroke();
  ctx.rotate(angle + Math.PI);
  // meter bar parallel to stick
  const x0 = R + 30, len = 120;
  ctx.fillStyle = 'rgba(20,10,4,.65)'; roundRect(ctx, x0, 14, len, 9, 4); ctx.fill();
  ctx.fillStyle = col; if (power > 0) { roundRect(ctx, x0 + 1, 15, Math.max(2, (len - 2) * power), 7, 3); ctx.fill(); }
  ctx.restore();
  // label upright
  ctx.save(); ctx.translate(cb.x, cb.y); if (view.portrait) ctx.rotate(Math.PI / 2);
  ctx.font = 'bold 12px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = power < 0.06 ? 'cancel' : Math.round(power * 100) + '%';
  ctx.fillStyle = 'rgba(20,10,4,.7)'; roundRect(ctx, -24, -R - 40, 48, 17, 8); ctx.fill();
  ctx.fillStyle = col; ctx.fillText(label, 0, -R - 31);
  ctx.restore();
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
  let availW, availH, baseX, baseY;
  if (view.portrait) {
    const topM = Math.max(30, Math.min(44, ch * 0.062)), botM = Math.max(30, Math.min(44, ch * 0.062));
    availW = cw - 4; availH = ch - topM - botM; baseX = 2; baseY = topM;
    view.scale = Math.min(availW / oh, availH / ow);
  } else {
    const sideM = cw < 950 ? Math.max(44, Math.min(68, cw * 0.07)) : Math.max(64, Math.min(110, cw * 0.075));
    availW = cw - sideM * 2; availH = ch - 6; baseX = sideM; baseY = 3;
    view.scale = Math.min(availW / ow, availH / oh);
  }
  const usedW = (view.portrait ? oh : ow) * view.scale, usedH = (view.portrait ? ow : oh) * view.scale;
  view.ox = baseX + (availW - usedW) / 2; view.oy = baseY + (availH - usedH) / 2;
  coopBgKey = ''; ensureCoopBackdrop();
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
  if (!b.pocketed) { // v4: soft directional shadow (away from the overhead lamp) + tight contact shadow
    const away = Math.hypot(x - L / 2, y - W / 2) / (L / 2), ux = (x - L / 2) / (L / 2), uy = (y - W / 2) / (W / 2);
    const ox = 3 + ux * 4 * Math.min(1, away), oy = 4 + uy * 3 * Math.min(1, away);
    const ds = ctx.createRadialGradient(x + ox, y + oy, R * 0.3, x + ox, y + oy, R * 1.55);
    ds.addColorStop(0, 'rgba(0,0,0,.42)'); ds.addColorStop(0.6, 'rgba(0,0,0,.20)'); ds.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ds; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, R * 1.6, R * 1.35, 0, 0, Math.PI * 2); ctx.fill();
    const cc = ctx.createRadialGradient(x + 1.2, y + 1.8, R * 0.6, x + 1.2, y + 1.8, R * 1.12);
    cc.addColorStop(0, 'rgba(0,0,0,.55)'); cc.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(x + 1.2, y + 1.8, R * 1.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.translate(x, y); ctx.scale(sc, sc);
  const id = b.id;
  const colored = G.colorMode && COLOR_HEX[b.colorGroup];
  const base = id === 0 ? '#f7f1e3' : colored ? colored : (G.colorMode && id === 8) ? '#16161c' : BALL_COLORS[id];
  const stripe = !G.colorMode && id > 8;
  // 3D resin body: deeper rim darkening for a rounder sphere
  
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
  // medallion (rotates with the ball so the number circle turns as it rolls)
  ctx.save(); if (id !== 0) { ctx.rotate(b.rot * 0.35); const sq = 0.82 + 0.18 * Math.abs(Math.cos(b.rot * 0.35)); ctx.scale(1, sq); }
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
  ctx.restore();
  // glossy resin: fresnel rim light + sharp overhead specular highlight
  const rim = ctx.createRadialGradient(0, 0, R * 0.78, 0, 0, R); rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(0.85, 'rgba(255,255,255,.05)'); rim.addColorStop(1, 'rgba(255,255,255,.28)');
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = rim; ctx.fillRect(-R, -R, R * 2, R * 2);
  const edge = ctx.createRadialGradient(R * 0.3, R * 0.35, R * 0.55, 0, 0, R * 1.05); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,.30)');
  ctx.fillStyle = edge; ctx.fillRect(-R, -R, R * 2, R * 2); ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.ellipse(-R * 0.36, -R * 0.44, R * 0.17, R * 0.10, -0.7, 0, Math.PI * 2); ctx.fill();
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
  // blue-chalked leather tip (domed)
  const tg = ctx.createLinearGradient(0, -2.6, 0, 2.6); tg.addColorStop(0, '#7fb0e6'); tg.addColorStop(0.5, '#4d86c9'); tg.addColorStop(1, '#2f5d96');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(start + 4, -2.6); ctx.lineTo(start + 1.2, -2.4); ctx.quadraticCurveTo(start - 1.2, 0, start + 1.2, 2.4); ctx.lineTo(start + 4, 2.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(start + 0.6, -1.4, 1.2, 1.2);
  // brass ferrule with shine line
  const fg = ctx.createLinearGradient(0, -3, 0, 3); fg.addColorStop(0, '#fff0b8'); fg.addColorStop(0.35, '#e2c06a'); fg.addColorStop(0.7, '#b08a36'); fg.addColorStop(1, '#7a5a1c');
  ctx.fillStyle = fg; ctx.fillRect(start + 4, -2.8, 9, 5.6);
  ctx.fillStyle = 'rgba(60,40,8,.6)'; ctx.fillRect(start + 12.4, -2.9, 0.8, 5.8);
  // shaft with wood grain
  const sg = ctx.createLinearGradient(0, -4, 0, 5); sg.addColorStop(0, '#f1d3a0'); sg.addColorStop(0.45, '#d9ad6e'); sg.addColorStop(1, '#9a6a34');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(start + 13, -3); ctx.lineTo(start + len * 0.62, -5); ctx.lineTo(start + len * 0.62, 5); ctx.lineTo(start + 13, 3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,60,20,.35)'; ctx.lineWidth = 0.6;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(start + 14, -1.5 + k * 1.4); ctx.lineTo(start + len * 0.62, -2.5 + k * 2.2); ctx.stroke(); }
  // maple shaft: fine straight grain lines along the taper
  ctx.save(); ctx.beginPath(); ctx.moveTo(start + 13, -3); ctx.lineTo(start + len * 0.62, -5); ctx.lineTo(start + len * 0.62, 5); ctx.lineTo(start + 13, 3); ctx.closePath(); ctx.clip();
  for (let k = -4; k <= 4; k++) { ctx.strokeStyle = k % 2 ? 'rgba(150,95,40,.22)' : 'rgba(255,240,205,.28)'; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(start + 13, k * 0.75); ctx.lineTo(start + len * 0.62, k * 1.2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(start + 13, -2.6, len * 0.62 - start - 13, 0.9);
  ctx.restore();
  // feathered wrap detail near joint
  ctx.save();
  for (let k = 0; k < 3; k++) { const fx = start + len * 0.40 + k * 9; ctx.fillStyle = ['#f4e6c8', '#c8553a', '#e8c27a'][k]; ctx.beginPath(); ctx.ellipse(fx, 0, 3.2, 4.6 + k * 0.3, 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // butt
  const bg = ctx.createLinearGradient(0, -6, 0, 6); bg.addColorStop(0, '#5a2e18'); bg.addColorStop(0.5, '#3a1c0e'); bg.addColorStop(1, '#1e0e06');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(start + len * 0.62, -5); ctx.lineTo(start + len, -7); ctx.lineTo(start + len, 7); ctx.lineTo(start + len * 0.62, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9b46a'; ctx.fillRect(start + len * 0.62, -5.2, 3, 10.4);
  // Irish linen wrap: cream base with fine criss-cross weave
  const wx0 = start + len * 0.67, wx1 = start + len * 0.90;
  ctx.save(); ctx.beginPath(); ctx.moveTo(wx0, -5.4); ctx.lineTo(wx1, -6.4); ctx.lineTo(wx1, 6.4); ctx.lineTo(wx0, 5.4); ctx.closePath(); ctx.clip();
  const lg2 = ctx.createLinearGradient(0, -6, 0, 6); lg2.addColorStop(0, '#efe0bc'); lg2.addColorStop(0.5, '#d8c295'); lg2.addColorStop(1, '#8f7650');
  ctx.fillStyle = lg2; ctx.fillRect(wx0, -7, wx1 - wx0, 14);
  ctx.strokeStyle = 'rgba(90,60,25,.35)'; ctx.lineWidth = 0.5;
  for (let k = wx0 - 12; k < wx1 + 12; k += 3) { ctx.beginPath(); ctx.moveTo(k, -7); ctx.lineTo(k + 12, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k, 7); ctx.lineTo(k + 12, -7); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#d9b46a'; ctx.fillRect(wx0 - 1.5, -5.6, 1.8, 11.2); ctx.fillRect(wx1, -6.6, 1.8, 13.2);
  // butt cap
  ctx.fillStyle = '#111'; ctx.fillRect(start + len - 4, -7, 4, 14);
  if (pull > 2) { ctx.shadowColor = 'rgba(255,200,90,' + Math.min(0.9, pull / 60) + ')'; ctx.shadowBlur = 14; ctx.strokeStyle = 'rgba(255,210,110,.0)'; ctx.stroke(); }
  ctx.restore();
}

function draw() {
  const dpr = view.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (view.cw > 0 && view.ch > 0) ensureCoopBackdrop();
  if (bgCanvas && bgCanvas.width && bgCanvas.height) ctx.drawImage(bgCanvas, 0, 0); else { ctx.fillStyle = '#2a1a0e'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  if (G.screen !== 'game') return;
  ctx.save(); applyWorldTransform();
  if (tableKey !== prefs.felt) { tableCanvas = paintTable(prefs.felt); tableKey = prefs.felt; }
  ctx.drawImage(tableCanvas, -RAIL, -RAIL, L + RAIL * 2, W + RAIL * 2);
  drawFeltWatermark();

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
    ctx.save(); ctx.setLineDash([7, 6]); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 2;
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
    let pull = aimPower * 110;
    if (G.strikeT > 0) pull = -6;
    if (shooter && shooter.ai && G.aiPlan) pull = G.power * 110;
    drawCue(cb, aimAngle, pull);
    if (aimPower > 0.005 && G.strikeT <= 0) drawPullMeter(cb, aimAngle, aimPower);
  }

  // 9-Ball: highlight the lowest ball on the table
  if (G.nineMode && G.phase !== 'over') {
    const lb = G.balls.find(q => q.id === lowestNine() && !q.pocketed);
    if (lb) {
      const pulse = 1 + Math.sin(performance.now() / 260) * 0.08;
      ctx.save(); ctx.strokeStyle = 'rgba(255,224,120,.95)'; ctx.lineWidth = 2.4; ctx.shadowColor = 'rgba(255,200,80,.8)'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(lb.x, lb.y, (R + 6) * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([3, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(lb.x, lb.y, (R + 10) * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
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
  if (G.nineMode && G.players.length) drawNineBadge();
}

// on-screen lowest-ball indicator badge (kept upright in portrait)
function drawNineBadge() {
  const low = lowestNine();
  const t = tableScreenRect();
  ctx.save(); ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const label = G.phase === 'over' ? '9-Ball' : 'Hit the ' + low + '-ball first';
  ctx.font = 'bold 12px Trebuchet MS';
  const tw = ctx.measureText(label).width;
  const bw = tw + 40, bh = 24;
  const bx = view.portrait ? t.x + t.w / 2 - bw / 2 : t.x + t.w / 2 - bw / 2;
  const by = view.portrait ? Math.max(2, t.y - bh - 4) : Math.max(2, t.y + 2);
  const byy = view.portrait ? by : Math.max(2, t.y - 0) + 0;
  // in landscape the top rail is thin; place badge just above the table if room, else on the top rail area
  const yy = view.portrait ? by : (t.y >= bh + 3 ? t.y - bh - 3 : t.y + 4);
  ctx.fillStyle = 'rgba(26,14,6,.86)'; roundRect(ctx, bx, yy, bw, bh, 12); ctx.fill();
  ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 1.6; ctx.stroke();
  // mini ball icon of the lowest ball
  const cx = bx + 15, cy = yy + bh / 2, rr = 8.5;
  const col = BALL_COLORS[low] || '#e8b51a', stripe = low > 8;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.clip();
  const bg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, rr * 1.2);
  if (stripe) { bg.addColorStop(0, '#fffdf6'); bg.addColorStop(1, '#cfc5b0'); } else { bg.addColorStop(0, lighten(col, 0.5)); bg.addColorStop(0.6, col); bg.addColorStop(1, darken(col, 0.5)); }
  ctx.fillStyle = bg; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  if (stripe) { ctx.fillStyle = col; ctx.fillRect(cx - rr, cy - rr * 0.55, rr * 2, rr * 1.1); }
  ctx.fillStyle = '#fbf7ec'; ctx.beginPath(); ctx.arc(cx, cy, rr * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 8px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(low), cx, cy + 0.5);
  ctx.restore();
  ctx.font = 'bold 12px Trebuchet MS'; ctx.fillStyle = '#ffe8b0'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + 29, cy + 0.5);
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
function colorDot(color, gone) {
  const c = COLOR_HEX[color] || '#888';
  return '<i class="mini' + (gone ? ' gone' : '') + '" style="background:radial-gradient(circle at 35% 30%, ' + lighten(c, 0.5) + ', ' + c + ' 60%, ' + darken(c, 0.4) + ')"></i>';
}
function renderColorHud() {
  const el = $('#colorCards'), n = G.players.length;
  el.className = 'n' + n;
  el.innerHTML = G.players.map((p, i) => {
    const active = G.phase !== 'over' && i === G.shooter;
    let dots = '', label = '';
    if (p.eliminated) { label = 'Out'; }
    else if (!p.color) { label = G.isBreak ? 'Break' : 'Open'; }
    else {
      const all = G.balls.filter(b => b.colorGroup === p.color);
      const left = all.filter(b => !b.pocketed).length;
      dots = all.map(b => colorDot(p.color, b.pocketed)).join('');
      if (left === 0) { dots += miniBall(8, false); label = 'On 8-ball'; }
      else label = COLOR_LABEL[p.color][0] + COLOR_LABEL[p.color].slice(1).toLowerCase() + ' · ' + left;
    }
    const you = G.where === 'online' && p.seat === Net.seat ? ' <small>(you)</small>' : '';
    const win = G.phase === 'over' && G.winner === i ? ' winner' : '';
    return '<div class="pcard' + (active ? ' active' : '') + (p.eliminated ? ' out' : '') + win + '" style="' + (p.color ? '--pc:' + COLOR_HEX[p.color] : '') + '">'
      + '<div class="pf' + (active ? ' shooter' : '') + '"><img src="' + avSrc(p.avatar) + '" alt="' + esc(p.name) + ' as ' + esc(chickenName(p.avatar)) + '"></div>'
      + '<div class="pname">' + esc(p.name) + you + ' <span class="pwins">' + (p.wins || 0) + '</span></div>'
      + '<div class="cdots">' + dots + '</div><div class="clabel' + (p.color ? ' has' : '') + '">' + (G.phase === 'over' && G.winner === i ? 'Winner!' : label) + '</div></div>';
  }).join('');
}
function renderTeam(el, side) {
  const mem = sideMembers(side);
  const active = G.phase !== 'over' && G.players[G.shooter] && G.players[G.shooter].side === side;
  el.classList.toggle('active', active);
  const portraits = mem.map(i => { const p = G.players[i]; const shooter = i === G.shooter && G.phase !== 'over'; return '<div class="pf' + (shooter ? ' shooter' : (active ? '' : ' dim')) + '" title="' + esc(p.name) + ' · ' + esc(chickenName(p.avatar)) + '"><img src="' + avSrc(p.avatar) + '" alt="' + esc(p.name) + ' as ' + esc(chickenName(p.avatar)) + '"></div>'; }).join('');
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
function renderNineHud() {
  const el = $('#colorCards'), n = G.players.length;
  el.className = 'n' + n + ' nine';
  const low = lowestNine();
  const onTable = G.balls.filter(b => b.id >= 1 && !b.pocketed).map(b => b.id).sort((a, b) => a - b);
  el.innerHTML = G.players.map((p, i) => {
    const active = G.phase !== 'over' && i === G.shooter;
    const you = G.where === 'online' && p.seat === Net.seat ? ' <small>(you)</small>' : '';
    const win = G.phase === 'over' && G.winner === i;
    const label = win ? 'Winner!' : active ? (G.isBreak ? 'Breaking' : 'Shooting') : 'Waiting';
    const dots = active && G.phase !== 'over' ? onTable.map(id => miniBall(id, false)).join('') : '';
    return '<div class="pcard' + (active ? ' active' : '') + (win ? ' winner' : '') + '">'
      + '<div class="pf' + (active ? ' shooter' : '') + '"><img src="' + avSrc(p.avatar) + '" alt="' + esc(p.name) + ' as ' + esc(chickenName(p.avatar)) + '"></div>'
      + '<div class="pname">' + esc(p.name) + you + ' <span class="pwins">' + (p.wins || 0) + '</span></div>'
      + '<div class="cdots">' + dots + '</div><div class="clabel' + (active ? ' has' : '') + '">' + label + (active && G.phase !== 'over' ? ' · lowest: ' + low : '') + '</div></div>';
  }).join('');
}
function updateHud() {
  if (!G.players.length) return;
  const hud = $('#hud');
  const cards = !!G.colorMode || !!G.nineMode;
  hud.classList.toggle('color-mode', cards);
  $('#colorCards').classList.toggle('hidden', !cards);
  $('#teamA').classList.toggle('hidden', cards); $('#teamB').classList.toggle('hidden', cards);
  if (G.nineMode) renderNineHud(); else if (G.colorMode) renderColorHud(); else { renderTeam($('#teamA'), 0); renderTeam($('#teamB'), 1); }
  const s = G.players[G.shooter];
  let tl = '';
  if (G.phase === 'over') tl = 'Game over';
  else if (G.isBreak && G.phase !== 'moving') tl = 'Break shot';
  else if (G.phase === 'place') tl = 'Ball in hand';
  else if (G.phase === 'moving') tl = 'Rolling…';
  else tl = s ? s.name + ' to shoot' : '';
  $('#turnLabel').textContent = tl;
  $('#winsLabel').textContent = G.nineMode ? (G.phase === 'over' ? '9-Ball' : 'Lowest ball: ' + lowestNine()) : G.colorMode ? (G.phase === 'over' ? 'Free-for-all' : s && s.color ? COLOR_LABEL[s.color][0] + COLOR_LABEL[s.color].slice(1).toLowerCase() + ' balls' : 'Colors open') : G.wins[0] + ' – ' + G.wins[1];
  let msg = G.message;
  if (G.where === 'online' && s && !s.ai && s.seat !== Net.seat && G.phase !== 'moving' && G.phase !== 'over') msg = 'Watching ' + s.name + '…';
  else if (s && s.ai && G.phase !== 'moving' && G.phase !== 'over') msg = s.name + ' is lining up a shot…';
  else if (G.phase === 'aim' && canControl() && !G.message) msg = 'Drag on the table to aim · pull the power gauge down & release to shoot';
  $('#msgLine').textContent = msg || '';
  $('#btnShoot').disabled = !canControl() || G.phase !== 'aim';
  const rb = $('#btnReady'); if (rb) rb.classList.toggle('hidden', !(G.phase === 'place' && canControl()));
  const nd = $('#netDot');
  if (G.where === 'online') { nd.classList.remove('hidden'); } else nd.classList.add('hidden');
}
function banner(text) { const b = $('#banner'); b.textContent = text; b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), 1500); }
function react(text) { const r = $('#react'); const sp = G.players[G.shooter]; if (sp) r.querySelector('img').src = avSrc(sp.avatar); r.querySelector('span').textContent = text; r.classList.remove('hidden'); r.style.animation = 'none'; void r.offsetWidth; r.style.animation = ''; clearTimeout(react.t); react.t = setTimeout(() => r.classList.add('hidden'), 2200); }
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 3200); }

/* ======================= input ======================= */
// Direct cue controls:
//  - drag anywhere on the felt/table to rotate the aim (never fires on release)
//  - grab the cue stick (behind the cue ball) and pull straight back to charge; release to shoot
//  - slide the pull back toward the cue ball (power ~0) to cancel
let drag = null;
const PULL_FULL = 145; // world units of pull for full power
function ptrWorld(e) { const rect = canvas.getBoundingClientRect(); return screenToWorld(e.clientX - rect.left, e.clientY - rect.top); }
function stickLen() { return view.portrait ? 250 : 330; }
function nearCueOrStick(w) {
  const cb = cueBall();
  const vx = w.x - cb.x, vy = w.y - cb.y;
  const dist = Math.hypot(vx, vy);
  if (dist < 105) return true; // generous grab zone right around the cue ball
  const bx = -Math.cos(G.aim), by = -Math.sin(G.aim);
  const along = vx * bx + vy * by;
  const perp = Math.abs(vx * by - vy * bx);
  return along > -30 && along < R + 8 + stickLen() + 90 && perp < 90;
}
canvas.addEventListener('pointerdown', e => {
  Snd.init();
  if (G.screen !== 'game') return;
  if (drag) return; // ignore extra fingers
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  const w = ptrWorld(e);
  if (!canControl()) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (G.phase === 'place') {
    const cb = cueBall();
    drag = { kind: 'place', id: e.pointerId, dx: cb.x - w.x, dy: cb.y - w.y };
    if (Math.hypot(cb.x - w.x, cb.y - w.y) > R * 3.5) { drag.dx = 0; drag.dy = 0; moveCue(w.x, w.y); }
    return;
  }
  if (G.phase === 'aim') {
    if (nearCueOrStick(w)) {
      const cb = cueBall();
      const startDist = Math.hypot(w.x - cb.x, w.y - cb.y);
      // slingshot: if starting close to cue ball, pull from 0; if starting along stick, pull from slightly inside finger
      const baseDist = startDist < R * 2.5 ? 0 : Math.max(0, startDist - 12);
      drag = { kind: 'pull', id: e.pointerId, baseDist, startX: w.x, startY: w.y, active: false };
    } else {
      drag = { kind: 'aim', id: e.pointerId };
      aimAt(w);
    }
  }
});
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const w = ptrWorld(e);
  if (drag.kind === 'place') moveCue(w.x + drag.dx, w.y + drag.dy);
  else if (drag.kind === 'aim') aimAt(w);
  else if (drag.kind === 'pull') {
    const cb = cueBall();
    const vx = w.x - cb.x, vy = w.y - cb.y;
    const dist = Math.hypot(vx, vy);
    const moved = Math.hypot(w.x - drag.startX, w.y - drag.startY);
    if (!drag.active && (moved > 8 || dist - drag.baseDist > 10)) drag.active = true;
    if (!drag.active) return;
    // slingshot aim: move finger anywhere around cue ball to aim 360° opposite the pull
    if (dist > R * 0.9) {
      G.aim = Math.atan2(cb.y - w.y, cb.x - w.x);
    }
    const pulled = Math.max(0, dist - drag.baseDist);
    G.power = Math.max(0, Math.min(1, pulled / PULL_FULL));
    G.pulling = true;
    updatePower(); sendAim();
  }
});
function endDrag(e) {
  if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
  const d = drag; drag = null;
  const cancelled = e && e.type === 'pointercancel';
  if (d.kind === 'place') {
    if (cancelled) return;
    const cb = cueBall();
    if (!validCuePos(cb.x, cb.y)) { G.message = 'Move the cue ball off other balls' + (G.kitchen ? ' behind the line' : ''); updateHud(); }
    else { G.message = G.players[G.shooter].name + ': tap ✓ Ready to aim when set'; updateHud(); }
  } else if (d.kind === 'pull') {
    const p = G.power; G.pulling = false;
    if (!cancelled && d.active && p >= 0.06 && canControl() && G.phase === 'aim') { doShoot(G.aim, p); }
    else if (d.active) toast('Shot cancelled');
    G.power = 0; updatePower(); sendAim();
  }
}
function confirmPlacement() {
  if (G.phase !== 'place') return;
  drag = null;
  const cb = cueBall();
  if (G.kitchen && cb.x > HEAD_X) cb.x = HEAD_X;
  cb.x = Math.max(R, Math.min(G.kitchen ? HEAD_X : L - R, cb.x));
  cb.y = Math.max(R, Math.min(W - R, cb.y));
  if (!validCuePos(cb.x, cb.y)) {
    toast('Move the cue ball to an open spot first!');
    return;
  }
  G.phase = 'aim'; G.kitchen = false; G.ballInHand = false;
  G.message = G.players[G.shooter].name + ': pull back on the cue ball to shoot';
  updateHud(); sendPlace(true); netBroadcastState(true);
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id && drag.kind !== 'place') { /* treat as release */ } });
window.addEventListener('blur', () => { if (drag) { drag = null; G.pulling = false; G.power = 0; updatePower(); } });
function moveCue(x, y) {
  const cb = cueBall();
  const maxX = G.kitchen ? HEAD_X : L - R;
  cb.x = Math.max(R, Math.min(maxX, x)); cb.y = Math.max(R, Math.min(W - R, y));
  sendPlace(false);
}
function aimAt(w) {
  const cb = cueBall();
  if (Math.hypot(w.x - cb.x, w.y - cb.y) < R * 0.8) return;
  G.aim = Math.atan2(w.y - cb.y, w.x - cb.x);
  sendAim();
}
// power gauge (horizontal fine-power bar in the bottom bar)
const track = $('#powerTrack');
let powerDrag = false, powerPointer = null;
function powerFromEvent(e) {
  const r = track.getBoundingClientRect();
  return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
}
track.addEventListener('pointerdown', e => { Snd.init(); if (!canControl() || G.phase !== 'aim') return; e.preventDefault(); powerDrag = true; powerPointer = e.pointerId; track.setPointerCapture(e.pointerId); G.power = powerFromEvent(e); updatePower(); sendAim(); });
track.addEventListener('pointermove', e => { if (!powerDrag || e.pointerId !== powerPointer) return; G.power = powerFromEvent(e); updatePower(); sendAim(); });
track.addEventListener('pointerup', e => {
  if (!powerDrag || e.pointerId !== powerPointer) return; powerDrag = false;
  const p = powerFromEvent(e);
  if (p < 0.1) { G.power = 0; updatePower(); sendAim(); toast('Shot cancelled'); return; }
  G.power = p; doShoot(G.aim, p); G.power = 0; updatePower();
});
track.addEventListener('pointercancel', () => { powerDrag = false; G.power = 0; updatePower(); });
$('#btnShoot').addEventListener('click', () => { Snd.init(); if (!canControl() || G.phase !== 'aim') return; doShoot(G.aim, G.power > 0.05 ? G.power : 0.55); G.power = 0; updatePower(); });
$('#btnReady').addEventListener('click', e => { e.preventDefault(); Snd.init(); if (canControl()) confirmPlacement(); });
function updatePower() {
  const pct = G.power * 100;
  $('#powerFill').style.width = 'calc(' + pct + '% - ' + (pct / 100 * 6) + 'px)';
  $('#powerKnob').style.left = 'calc(' + pct + '% - ' + (pct / 100 * 14) + 'px)';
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
        G.moveT = (G.moveT || 0) + dt;
        if (G.moveT > 18) { G.balls.forEach(b => { b.vx = 0; b.vy = 0; }); }
        if (!moving()) { G.moveT = 0; G.balls.forEach(b => { if (b.pocketed) b.sink = 0; }); evaluateShot(); }
        snapTick += dt; if (snapTick > 0.05) { snapTick = 0; netBroadcastState(false); }
      }
      updateAI(dt);
    } else {
      // guest: animate sinking
      G.balls.forEach(b => { if (b.pocketed && b.sink > 0) b.sink = Math.max(0, b.sink - dt * 3); });
    }
    if (G.strikeT > 0) G.strikeT -= dt;
    updateParticles(dt);
    updateFlock(dt);
    hudTick += dt; if (hudTick > 0.25) { hudTick = 0; updateHud(); }
  }
  try { draw(); } catch (e) { if (!window.__drawErr) { window.__drawErr = 1; console.error(e); } }
}

/* ======================= networking ======================= */
let lobby = { players: [], type: 'versus', ai: 'chill', started: false, game: '8' }; // host's online lobby
function netBroadcastState(full) {
  if (G.where !== 'online' || Net.role !== 'host' || G.screen !== 'game') return;
  const pkt = {
    t: 'snap', full: !!full,
    b: G.balls.map(b => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.pocketed ? 1 : 0, Math.round(b.px), Math.round(b.py)]),
    ph: G.phase, sh: G.shooter, gr: G.groups, op: G.open ? 1 : 0, br: G.isBreak ? 1 : 0, bih: G.ballInHand ? 1 : 0, ki: G.kitchen ? 1 : 0,
    w: G.winner, wins: G.wins, aim: G.aim, msg: G.message, mt: G.matchType, np: G.nextPtr,
    pl: G.players,
    cm: G.colorMode ? 1 : 0, bk: G.breaker, nm: G.nineMode ? 1 : 0, lw: G.lowestAtShot,
    ids: G.balls.map(b => b.id), cg: G.balls.map(b => b.colorGroup || groupOf(b.id))
  };
  Net.broadcast(pkt);
}
function applySnap(d) {
  if (G.screen !== 'game') { G.screen = 'game'; $('#lobby').classList.add('hidden'); $('#game').classList.remove('hidden'); resize(); }
  G.players = (d.pl || []).map((p, i) => Object.assign({}, p, { avatar: normAvatar(p.avatar, i) })); G.matchType = d.mt;
  if (d.cm !== undefined) G.colorMode = !!d.cm;
  if (d.nm !== undefined) { G.nineMode = !!d.nm; G.game = G.nineMode ? '9' : '8'; }
  if (d.lw !== undefined) G.lowestAtShot = d.lw;
  if (d.bk !== undefined) G.breaker = d.bk;
  if (G.balls.length !== d.b.length || (d.ids && d.ids.some((id, i) => G.balls[i].id !== id))) {
    if (d.ids) G.balls = d.ids.map(id => newBall(id, 0, 0));
    else if (G.nineMode) rackNine(); else if (G.colorMode) rackColors(); else rack();
  }
  if (d.cg) d.cg.forEach((cg, i) => { if (G.balls[i]) G.balls[i].colorGroup = cg; });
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
  if (G.nineMode && G.players[winSide]) {
    const w = G.players[winSide];
    $('#endTitle').textContent = (w.ai ? '🐓 ' : '🏆 ') + w.name + ' wins!';
    const ea = $('#endAvatar'); if (ea) { ea.src = avSrc(w.avatar); ea.alt = w.name; ea.classList.remove('hidden'); }
    $('#endSub').textContent = '9-Ball · Playing as ' + chickenName(w.avatar) + ' — Wins: ' + G.players.map(p => p.name + ' ' + (p.wins || 0)).join(' · ');
    $('#endOverlay').classList.remove('hidden');
    $('#btnRematch2').textContent = '🔄 Ask for Rematch';
    return;
  }
  if (G.colorMode && G.players[winSide]) {
    const w = G.players[winSide];
    $('#endTitle').textContent = '🏆 ' + w.name + ' wins!';
    const ea = $('#endAvatar'); if (ea) { ea.src = avSrc(w.avatar); ea.alt = w.name; ea.classList.remove('hidden'); }
    $('#endSub').textContent = 'Playing as ' + chickenName(w.avatar) + (w.color ? ' · ' + COLOR_LABEL[w.color] + ' balls' : '') + ' — Wins: ' + G.players.map(p => p.name + ' ' + (p.wins || 0)).join(' · ');
    $('#endOverlay').classList.remove('hidden');
    $('#btnRematch2').textContent = '🔄 Ask for Rematch';
    return;
  }
  const ea0 = $('#endAvatar'); if (ea0) ea0.classList.add('hidden');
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

function lobbyPacket() { return { t: 'lobby', players: lobby.players, type: lobby.type, ai: lobby.ai, code: Net.code, game: lobby.game === '9' ? '9' : '8' }; }
function renderRoomLobby() {
  $('#lobbySetup').classList.add('hidden'); $('#roomLobby').classList.remove('hidden');
  $('#roomCodeShow').textContent = Net.code || '----';
  const isHost = Net.role === 'host';
  const players = isHost ? lobby.players : lobby.players;
  $('#rosterCount').textContent = '(' + players.length + '/4)';
  $('#roster').innerHTML = players.map((p, i) => '<div class="prow ' + ('') + '"><button class="avpick" type="button" data-seat="' + p.seat + '"' + ((isHost || p.seat === Net.seat) ? '' : ' disabled') + ' aria-label="Pick chicken"><img src="' + avSrc(p.avatar) + '" alt=""><span class="pickbadge">🐔</span></button><div class="pcol"><input data-seat="' + p.seat + '" maxlength="12" value="' + esc(p.name) + '"' + ((isHost || p.seat === Net.seat) ? '' : ' disabled') + '><button class="chkname avbtn" type="button" data-seat="' + p.seat + '"' + ((isHost || p.seat === Net.seat) ? '' : ' disabled') + '>Playing as <b>' + esc(chickenName(p.avatar)) + '</b> · pick chicken</button></div><span class="tag">' + (p.seat === 0 ? 'HOST' : 'P' + (p.seat + 1)) + (p.seat === Net.seat ? ' · you' : '') + '</span></div>').join('')
    + (players.length < 4 ? '<div class="prow empty"><span class="tag">Waiting for player… (share code ' + esc(Net.code || '') + ')</span></div>' : '');
  bindRosterInputs();
  const rs = $('#roomSettings');
  const n = players.length;
  const nine = lobby.game === '9';
  let desc = nine ? '🔷 9-Ball · Diamond rack · hit the lowest ball first · sink the 9-ball to win · ' + (n < 2 ? 'waiting for players' : n + ' players, everyone for themselves')
    : '🎨 Free-for-All Colored Balls · ' + (n < 2 ? 'waiting for players' : n + ' players, everyone for themselves') + (n >= 2 ? ' (' + colorsFor(n).map(c => COLOR_LABEL[c][0] + COLOR_LABEL[c].slice(1).toLowerCase()).join(', ') + ')' : '');
  const gameSegHtml = '<div class="seg room-game" id="roomGameSeg"><button type="button" data-game="8"' + (nine ? '' : ' class="on"') + (isHost ? '' : ' disabled') + '><b>🎱 8-Ball</b><small>Free-for-All Colored Balls</small></button><button type="button" data-game="9"' + (nine ? ' class="on"' : '') + (isHost ? '' : ' disabled') + '><b>🔷 9-Ball</b><small>Lowest ball first · sink the 9</small></button></div>';
  desc = (nine ? desc : desc);
  if (isHost) {
    rs.innerHTML = '<div class="step">Game</div>' + gameSegHtml + '<p class="status">' + desc + '</p>';
    $('#btnStartOnline').classList.toggle('hidden', n < 2);
  } else {
    rs.innerHTML = '<div class="step">Game</div>' + gameSegHtml + '<p class="status">' + desc + ' · waiting for the host to start</p>';
    $('#btnStartOnline').classList.add('hidden');
  }
  bindRoomGameSeg();
}
function bindRoomGameSeg() {
  $$('#roomGameSeg button').forEach(b => b.onclick = () => {
    if (Net.role !== 'host') return;
    lobby.game = b.dataset.game === '9' ? '9' : '8'; prefs.game = lobby.game; savePrefs();
    Net.broadcast(lobbyPacket()); renderRoomLobby();
  });
}
function bindRosterInputs() {
  $$('#roster input').forEach(inp => {
    inp.onchange = () => {
      const seat = +inp.dataset.seat, name = inp.value.trim().slice(0, 12) || 'Player';
      setRosterName(seat, name, null);
    };
  });
  $$('#roster .avbtn, #roster .avpick').forEach(btn => btn.onclick = () => {
    const seat = +btn.dataset.seat; const p = lobby.players.find(q => q.seat === seat); if (!p) return;
    openChickenPicker(seat, p.name, p.avatar, key => { setRosterName(seat, null, key); if (seat === Net.seat) { prefs.myAvatar = key; const me = lobby.players.find(q => q.seat === seat); savePrefs(); } });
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
Net.on('code', () => { if (Net.role === 'host' && !$('#roomLobby').classList.contains('hidden')) $('#roomCodeShow').textContent = Net.code; });
Net.on('join', ({ seat }) => { /* wait for hello */ });
Net.on('leave', ({ seat }) => {
  lobby.players = lobby.players.filter(p => p.seat !== seat);
  Net.broadcast(lobbyPacket());
  if (G.screen === 'game') { toast('A player left the room.'); $('#netDot').textContent = '● player left'; $('#netDot').classList.add('bad'); }
  else renderRoomLobby();
});
Net.on('welcome', d => { Net.seat = d.seat; Net.sendToHost({ t: 'hello', name: prefs.myName || lobbyNames[0], avatar: prefs.myAvatar || lobbyAvatars[0] }); });
Net.on('message', ({ from, data }) => {
  if (!data || !data.t) return;
  if (Net.role === 'host') {
    if (data.t === 'hello') { if (!lobby.players.some(p => p.seat === from) && lobby.players.length < 4) { const dflt = DEFAULTS[from] || DEFAULTS[0]; const gn = data.name ? String(data.name).trim().slice(0, 12) : ''; lobby.players.push({ seat: from, name: gn || dflt.name, avatar: data.avatar && AVATARS[normAvatar(data.avatar)] ? normAvatar(data.avatar) : dflt.avatar }); } lobby.players.sort((a, b) => a.seat - b.seat); Net.broadcast(lobbyPacket()); renderRoomLobby(); }
    else if (data.t === 'profile') { const p = lobby.players.find(q => q.seat === from); if (p) { if (data.name) p.name = String(data.name).slice(0, 12); if (data.avatar) p.avatar = normAvatar(data.avatar, p.seat); } Net.broadcast(lobbyPacket()); renderRoomLobby(); }
    else if (data.t === 'aim') { const s = G.players[G.shooter]; if (s && s.seat === from) { G.aim = data.a; G.power = data.p; Net.broadcast({ t: 'aimv', a: data.a, p: data.p }); } }
    else if (data.t === 'shot') { const s = G.players[G.shooter]; if (s && s.seat === from && G.phase === 'aim') { strike(data.a, data.p); netBroadcastState(true); } }
    else if (data.t === 'place') { const s = G.players[G.shooter]; if (s && s.seat === from && (G.phase === 'place')) { const cb = cueBall(); cb.x = data.x; cb.y = data.y; if (data.done && validCuePos(cb.x, cb.y)) { G.phase = 'aim'; G.message = s.name + ': aim and shoot'; } netBroadcastState(true); } }
    else if (data.t === 'emote') { showEmote(from, data.text); Net.broadcast({ t: 'emotev', seat: from, text: data.text }); }
    else if (data.t === 'rematchReq') { toast(seatName(from) + ' wants a rematch!'); if (G.phase === 'over') $('#endSub').textContent += ' · ' + seatName(from) + ' wants a rematch!'; }
  } else {
    if (data.t === 'lobby') { lobby = { players: data.players, type: data.type, ai: data.ai, game: data.game === '9' ? '9' : '8' }; Net.code = data.code; if (G.screen !== 'game') renderRoomLobby(); }
    else if (data.t === 'start') { G.where = 'online'; lobby = data.lobby; startMatch(lobby.players.map(p => ({ name: p.name, avatar: p.avatar, seat: p.seat })), 'versus', false, lobby.game); }
    else if (data.t === 'snap') applySnap(data);
    else if (data.t === 'aimv') { G.remoteAim = { a: data.a }; const s = G.players[G.shooter]; if (s && s.seat !== Net.seat) { G.aim = data.a; G.power = data.p || 0; updatePower(); } }
    else if (data.t === 'emotev') showEmote(data.seat, data.text);
    else if (data.t === 'lobbyBack') { backToLobby(true); }
  }
});
function seatName(seat) { const p = (G.players.find(q => q.seat === seat)) || lobby.players.find(q => q.seat === seat); return p ? p.name : 'A player'; }
function showEmote(seat, text) { toast(seatName(seat) + ': ' + text); Snd.cluck(); }


/* ======================= choose your chicken ======================= */
let pickerCb = null;
function openChickenPicker(who, playerName, current, cb) {
  pickerCb = cb;
  const cur = normAvatar(current, who);
  $('#pickerSub').textContent = (playerName || 'Player') + ' · currently playing as ' + chickenName(cur);
  $('#chickenGrid').innerHTML = CHICKENS.map(([k, n]) => '<button type="button" class="chk' + (k === cur ? ' on' : '') + '" data-key="' + k + '" aria-pressed="' + (k === cur) + '"><img src="' + AVATARS[k] + '" alt="' + esc(n) + '"><span>' + esc(n) + '</span></button>').join('');
  $$('#chickenGrid .chk').forEach(b => b.onclick = () => { const k = b.dataset.key; const f = pickerCb; closeChickenPicker(); if (f) f(k); });
  $('#chickenPicker').classList.remove('hidden');
}
function closeChickenPicker() { $('#chickenPicker').classList.add('hidden'); pickerCb = null; }
$('#btnPickerClose').onclick = closeChickenPicker;
$('#chickenPicker').addEventListener('click', e => { if (e.target.id === 'chickenPicker') closeChickenPicker(); });

/* ======================= lobby UI ======================= */
const lobbyNames = (Array.isArray(prefs.names) ? prefs.names.slice() : []).concat(DEFAULTS.map(d => d.name)).slice(0, 4);
const lobbyAvatars = (Array.isArray(prefs.avatars) ? prefs.avatars.slice() : []).concat(DEFAULTS.map(d => d.avatar)).slice(0, 4);
if (lobbyNames[0] === 'Zaa') { lobbyNames[0] = 'Elizabeth'; prefs.names = lobbyNames.slice(); savePrefs(); }
for (let i = 0; i < 4; i++) lobbyAvatars[i] = normAvatar(lobbyAvatars[i], i);
prefs.avatars = lobbyAvatars.slice(); prefs.names = lobbyNames.slice(); savePrefs();
function renderLobby() {
  $$('#whereSeg button').forEach(b => b.classList.toggle('on', b.dataset.where === G.where));
  $$('#typeSeg button').forEach(b => b.classList.toggle('on', b.dataset.type === G.type));
  $$('#countSeg button').forEach(b => b.classList.toggle('on', +b.dataset.count === G.count));
  $$('#aiSeg button').forEach(b => b.classList.toggle('on', b.dataset.ai === G.ai));
  const solo = G.where === 'solo', online = G.where === 'online';
  $('#countRow').classList.toggle('hidden', solo || online);
  // multiplayer is always Free-for-All Colored Balls now: no Versus / Co-op selector
  $('#typeSeg').classList.add('hidden');
  $('#typeSeg').previousElementSibling.classList.add('hidden');
  $('#aiRow').classList.toggle('hidden', !solo);
  $('#localActions').classList.toggle('hidden', online);
  $('#onlineActions').classList.toggle('hidden', !online);
  $('#namesNum').textContent = solo ? '3' : (online ? '3' : '4');
  const n = solo ? 1 : online ? 2 : G.count;
  const nl = $('#nameList');
  nl.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const row = document.createElement('div'); row.className = 'prow';
    row.innerHTML = '<button class="avpick" type="button" aria-label="Pick chicken for Player ' + (i + 1) + '"><img src="' + avSrc(lobbyAvatars[i]) + '" alt=""><span class="pickbadge">🐔</span></button><div class="pcol"><input maxlength="12" value="' + esc(lobbyNames[i]) + '" aria-label="Player ' + (i + 1) + ' name"><button class="chkname" type="button">Playing as <b>' + esc(chickenName(lobbyAvatars[i])) + '</b> · pick chicken</button></div><span class="tag">P' + (i + 1) + '</span>';
    row.querySelector('.avpick').onclick = () => openChickenPicker(i, lobbyNames[i], lobbyAvatars[i], key => { lobbyAvatars[i] = key; prefs.avatars = lobbyAvatars.slice(); savePrefs(); renderLobby(); });
    row.querySelector('.chkname').onclick = row.querySelector('.avpick').onclick;
    const inp = row.querySelector('input'); inp.onchange = () => { lobbyNames[i] = inp.value.trim().slice(0, 12) || DEFAULTS[i].name; prefs.names = lobbyNames.slice(); savePrefs(); renderPreview(); };
    
    nl.appendChild(row);
  }
  if (solo) {
    const row = document.createElement('div'); row.className = 'prow ai';
    row.innerHTML = '<span class="avpick locked"><img src="' + AVATARS.nando + '" alt="Nando"></span><div class="pcol"><span class="ainame">Nando (Rooster AI)</span><span class="chkname static">Playing as <b>Nando</b></span></div><span class="tag">AI</span>';
    nl.appendChild(row);
  }
  if (online) $('#namesBlock .step').innerHTML = '<span class="num" id="namesNum">3</span> Default names <small class="hint">(edit in the room too)</small>';
  renderPreview();
  $$('#gameSeg button').forEach(b => b.classList.toggle('on', b.dataset.game === prefs.game));
  const vh = $('#versusHint');
  if (vh) vh.textContent = 'Free-for-All Colored Balls';

}
function renderPreview() {
  const el = $('#teamPreview');
  const nm = i => esc(lobbyNames[i]);
  if (prefs.game === '9') {
    const who = G.where === 'solo' ? '<b class="a">' + nm(0) + '</b> vs <b class="b">Nando (Rooster AI)</b>' : G.where === 'online' ? '2–4 players, everyone for themselves' : Array.from({ length: G.count }, (_, i) => nm(i)).join(' vs ');
    el.innerHTML = '🔷 <b>9-Ball</b> · ' + who + '<br>Diamond rack: 1-ball at the front, 9-ball in the center. Always hit the lowest ball first — pocket the 9-ball legally to win!';
    return;
  }
  if (G.where === 'solo') { el.innerHTML = '<b class="a">' + nm(0) + '</b> vs <b class="b">Nando (Rooster AI)</b>'; return; }
  if (G.where === 'online') {
    el.innerHTML = '🎨 <b>Free-for-All Colored Balls</b>: 2–4 players, everyone plays for themselves with their own color. Pocket a color to claim it, clear it, then sink the 8-ball to win! Host a room and share the code or invite link.';
    return;
  }
  const cl = colorsFor(G.count).map(c => '<b style="color:' + lighten(COLOR_HEX[c], 0.25) + '">' + COLOR_LABEL[c][0] + COLOR_LABEL[c].slice(1).toLowerCase() + '</b>').join(' · ');
  el.innerHTML = '🎨 <b>Free-for-All Colored Balls</b> · ' + Array.from({ length: G.count }, (_, i) => nm(i)).join(' vs ') + '<br>Colors: ' + cl + ' — claim a color by pocketing it, clear it, then sink the 8-ball!';
}
$$('#whereSeg button').forEach(b => b.onclick = () => { G.where = b.dataset.where; prefs.where = G.where; savePrefs(); renderLobby(); });
$$('#typeSeg button').forEach(b => b.onclick = () => { G.type = b.dataset.type; prefs.type = G.type; savePrefs(); renderLobby(); });
$$('#countSeg button').forEach(b => b.onclick = () => { G.count = +b.dataset.count; prefs.count = G.count; savePrefs(); renderLobby(); });
$$('#gameSeg button').forEach(b => b.onclick = () => { prefs.game = b.dataset.game === '9' ? '9' : '8'; savePrefs(); renderLobby(); });
$$('#aiSeg button').forEach(b => b.onclick = () => { G.ai = b.dataset.ai; prefs.ai = G.ai; savePrefs(); renderLobby(); });
function localList() { return Array.from({ length: G.count }, (_, i) => ({ name: lobbyNames[i], avatar: lobbyAvatars[i], seat: i })); }
$('#btnStartLocal').onclick = () => {
  Snd.init();
  if (G.where === 'solo') startMatch([{ name: lobbyNames[0], avatar: lobbyAvatars[0], seat: 0 }], 'solo', false);
  else startMatch(localList(), 'versus', false);
};
$('#btnHost').onclick = () => {
  Snd.init();
  Net.host();
  lobby = { players: [{ seat: 0, name: lobbyNames[0], avatar: lobbyAvatars[0] }], type: G.type, ai: G.ai, game: prefs.game };
  renderRoomLobby();
};
$('#btnJoin').onclick = () => {
  Snd.init();
  const code = Net.cleanCode($('#joinCode').value);
  $('#joinCode').value = code;
  if (code.length !== 4) { $('#onlineStatus').textContent = 'Enter the 4-character room code.'; return; }
  Net.join(code); lobby = { players: [], type: 'versus', ai: 'chill', game: '8' };
  renderRoomLobby();
  $('#roomStatus').textContent = 'Joining room ' + code + '…';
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
  startMatch(lobby.players.map(p => ({ name: p.name, avatar: p.avatar, seat: p.seat })), 'versus', false);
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
if (roomParam && /^[A-Za-z0-9\s-]{4,8}$/.test(roomParam) && Net.cleanCode(roomParam).length === 4) {
  G.where = 'online'; renderLobby();
  $('#joinCode').value = Net.cleanCode(roomParam);
  $('#onlineStatus').textContent = 'Invite for room ' + Net.cleanCode(roomParam) + ' — tap Join Room!';
}
resize();
requestAnimationFrame(loop);

/* debug/testing hooks */
window.CB = {
  G, view, w2s: (x, y) => { const q = worldToScreen(x, y); const r = canvas.getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; }, strike: (a, p) => { strike(a, p); }, evaluateShot, startMatch, rematch, validCuePos,
  lowestNine, rackNine,
  state: () => ({ nineMode: G.nineMode, game: G.game, lowest: G.balls.length ? lowestNine() : null, phase: G.phase, shooter: G.shooter, groups: G.groups.slice(), open: G.open, isBreak: G.isBreak, winner: G.winner, ballInHand: G.ballInHand, players: G.players.map(p => ({ name: p.name, side: p.side, ai: p.ai })), moving: moving(), balls: G.balls.map(b => ({ id: b.id, x: b.x, y: b.y, pocketed: b.pocketed })) }),
  setCue: (x, y) => { cueBall().x = x; cueBall().y = y; },
  pocketBall: id => { const b = G.balls.find(q => q.id === id); sinkBall(b, POCKETS[0]); },
  events
};
})();
