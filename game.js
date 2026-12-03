/* NOVA SWARM — an original arcade-style fixed shooter.
   Logical screen 224x288 (vertical arcade), rendered at 3x for crisp pixels. */
(() => {
'use strict';

const W = 224, H = 288, S = 3;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W * S;
canvas.height = H * S;

function fit() {
  const k = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * k) + 'px';
  canvas.style.height = Math.floor(H * k) + 'px';
}
window.addEventListener('resize', fit);
fit();

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

/* ------------------------------------------------------------------ */
/* Bitmap font (5x7)                                                   */
/* ------------------------------------------------------------------ */
const FONT = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [14,17,16,16,16,17,14],
  D: [30,17,17,17,17,17,30], E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16],
  G: [14,17,16,23,17,17,15], H: [17,17,17,31,17,17,17], I: [14,4,4,4,4,4,14],
  J: [7,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,17,25,21,19,17,17], O: [14,17,17,17,17,17,14],
  P: [30,17,17,30,16,16,16], Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17],
  S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4], U: [17,17,17,17,17,17,14],
  V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,21,10], X: [17,17,10,4,10,17,17],
  Y: [17,17,10,4,4,4,4], Z: [31,1,2,4,8,16,31],
  0: [14,17,19,21,25,17,14], 1: [4,12,4,4,4,4,14], 2: [14,17,1,2,4,8,31],
  3: [31,2,4,2,1,17,14], 4: [2,6,10,18,31,2,2], 5: [31,16,30,1,1,17,14],
  6: [6,8,16,30,17,17,14], 7: [31,1,2,4,8,8,8], 8: [14,17,17,14,17,17,14],
  9: [14,17,17,15,1,2,12],
  '-': [0,0,0,31,0,0,0], '.': [0,0,0,0,0,12,12], '!': [4,4,4,4,4,0,4],
  ':': [0,12,12,0,12,12,0], '%': [24,25,2,4,8,19,3], '/': [1,2,2,4,8,8,16],
  "'": [4,4,8,0,0,0,0], ',': [0,0,0,0,12,4,8], '<': [2,4,8,16,8,4,2],
  '>': [8,4,2,1,2,4,8], '?': [14,17,1,2,4,0,4], '(': [2,4,8,8,8,4,2],
  ')': [8,4,2,2,2,4,8], '=': [0,0,31,0,31,0,0], '+': [0,4,4,31,4,4,0],
  ' ': [0,0,0,0,0,0,0],
};
const glyphCache = new Map();
function glyph(ch, color) {
  const key = ch + color;
  let c = glyphCache.get(key);
  if (c) return c;
  const rows = FONT[ch] || FONT['?'];
  c = document.createElement('canvas');
  c.width = 5; c.height = 7;
  const g = c.getContext('2d');
  g.fillStyle = color;
  rows.forEach((bits, y) => {
    for (let x = 0; x < 5; x++) if (bits & (16 >> x)) g.fillRect(x, y, 1, 1);
  });
  glyphCache.set(key, c);
  return c;
}
function text(str, x, y, color = '#fff', align = 'left', scale = 1) {
  str = String(str).toUpperCase();
  const adv = 6 * scale;
  const w = str.length * adv - scale;
  let sx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  sx = Math.round(sx);
  for (const ch of str) {
    if (ch !== ' ') ctx.drawImage(glyph(ch, color), sx, Math.round(y), 5 * scale, 7 * scale);
    sx += adv;
  }
}

/* ------------------------------------------------------------------ */
/* Sprites (original pixel art)                                        */
/* ------------------------------------------------------------------ */
const PAL = {
  W: '#ffffff', R: '#ff2b2b', B: '#2f6bff', Y: '#ffe14a', G: '#2fe05a', C: '#38e8ff',
  M: '#ff4fd8', K: '#14141e', O: '#ff9a2a', P: '#a45cff', L: '#6fa8ff', D: '#a01818', T: '#1fb6a6',
};
function makeSprite(rows, swap = {}) {
  const w = Math.max(...rows.map(r => r.length));
  const h = rows.length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      let ch = r[x];
      if (ch === '.') continue;
      ch = swap[ch] || ch;
      g.fillStyle = PAL[ch];
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

const PLAYER_ROWS = [
  '.....W.....',
  '.....W.....',
  '....WRW....',
  '....WWW....',
  '.B..WWW..B.',
  '.B.WWBWW.B.',
  '.WWWBBBWWW.',
  'WWWWWBWWWWW',
  'WWR.WWW.RWW',
  'WR..WWW..RW',
  'W...R.R...W',
];
const ZIP_ROWS = [[
  '....CCC....',
  '..CCCCCCC..',
  '.CCWWCWWCC.',
  '.CCWKCWKCC.',
  '..CCCCCCC..',
  'M..C.C.C..M',
  'MM.C.C.C.MM',
  '.M.......M.',
], [
  '....CCC....',
  '..CCCCCCC..',
  '.CCWWCWWCC.',
  '.CCKWCKWCC.',
  '..CCCCCCC..',
  '..MC.C.CM..',
  '.MM.C.C.MM.',
  '...........',
]];
const CRAB_ROWS = [[
  '..R.......R..',
  '...R.....R...',
  '....ROOOR....',
  '...OOYOYOO...',
  'R.OOOOOOOOO.R',
  'RR.OOOOOOO.RR',
  'RRR..OOO..RRR',
  '.R....O....R.',
], [
  'R.R.......R.R',
  '.R.R.....R.R.',
  '....ROOOR....',
  '...OOYOYOO...',
  '..OOOOOOOOO..',
  '.R.OOOOOOO.R.',
  'R....OOO....R',
  '......O......',
]];
const WARDEN_TOP = [
  '......PPP......',
  '....PPPPPPP....',
  '...PPWPPPWPP...',
  '..PPPKPPPKPPP..',
  '.PPPPPPPPPPPPP.',
];
const WARDEN_ROWS = [[
  ...WARDEN_TOP,
  'GG.PPP.P.PPP.GG',
  'GGG.PP.P.PP.GGG',
  '.GGG...P...GGG.',
  '..G....P....G..',
], [
  ...WARDEN_TOP,
  'G..PPP.P.PPP..G',
  'GG.GPP.P.PPG.GG',
  '.GGG...P...GGG.',
  '...G...P...G...',
]];

const SPR = {
  player: makeSprite(PLAYER_ROWS),
  playerRed: makeSprite(PLAYER_ROWS, { W: 'R', R: 'Y', B: 'M' }),
  zip: ZIP_ROWS.map(r => makeSprite(r)),
  crab: CRAB_ROWS.map(r => makeSprite(r)),
  warden: WARDEN_ROWS.map(r => makeSprite(r)),
  wardenHurt: WARDEN_ROWS.map(r => makeSprite(r, { P: 'L', G: 'T' })),
};

function drawSprite(img, x, y, ang = 0) {
  if (Math.abs(ang) < 0.02) {
    ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Sound (synthesized)                                                 */
/* ------------------------------------------------------------------ */
const Snd = {
  ac: null, master: null, noiseBuf: null, muted: store.get('novaswarm.muted', false),
  unlock() {
    if (!this.ac) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ac = new AC();
        this.master = this.ac.createGain();
        this.master.gain.value = this.muted ? 0 : 0.45;
        this.master.connect(this.ac.destination);
        const len = this.ac.sampleRate;
        this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ac = null; }
    }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },
  toggle() {
    this.muted = !this.muted;
    store.set('novaswarm.muted', this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.45;
  },
  tone(f, d, type = 'square', vol = 0.08, to = 0, delay = 0) {
    if (!this.ac) return null;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + d + 0.03);
    return o;
  },
  noise(d, vol = 0.2, f0 = 2000, f1 = 120, delay = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const fl = this.ac.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(fl).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + d + 0.03);
  },
  shoot() { this.tone(1200, 0.09, 'square', 0.05, 300); },
  hit() { this.tone(500, 0.08, 'square', 0.07, 900); },
  boom() { this.noise(0.28, 0.25, 3000, 150); this.tone(220, 0.15, 'triangle', 0.08, 60); },
  playerDie() {
    this.noise(1.2, 0.35, 1800, 60);
    this.tone(600, 1.0, 'sawtooth', 0.07, 40);
  },
  dive() { this.tone(900, 0.35, 'sine', 0.03, 250); },
  beam() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator();
    const lfo = this.ac.createOscillator();
    const lg = this.ac.createGain();
    const g = this.ac.createGain();
    o.type = 'triangle';
    o.frequency.value = 340;
    lfo.frequency.value = 9;
    lg.gain.value = 140;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.3);
    g.gain.setValueAtTime(0.09, t + 3.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.7);
    o.connect(g).connect(this.master);
    o.start(t); lfo.start(t);
    o.stop(t + 3.8); lfo.stop(t + 3.8);
  },
  capture() {
    [784, 659, 523, 440, 392, 330].forEach((f, i) => this.tone(f, 0.22, 'square', 0.06, 0, i * 0.2));
  },
  rescue() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, 0, i * 0.09));
  },
  extra() {
    [880, 1175, 1568, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.1, 'square', 0.05, 0, i * 0.07));
  },
  jingle() {
    const seq = [
      [392, 0.12], [523, 0.12], [659, 0.12], [784, 0.24], [0, 0.06],
      [698, 0.12], [659, 0.12], [587, 0.12], [659, 0.18], [523, 0.12],
      [587, 0.12], [698, 0.12], [880, 0.12], [784, 0.42],
    ];
    let t = 0;
    for (const [f, d] of seq) {
      if (f) { this.tone(f, d * 0.95, 'square', 0.055, 0, t); this.tone(f / 2, d * 0.95, 'triangle', 0.08, 0, t); }
      t += d;
    }
  },
  challenge() {
    [523, 587, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.1, 0, i * 0.12));
  },
  gameOver() {
    [523, 494, 440, 392, 349, 330, 294, 262].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.1, 0, i * 0.22));
  },
};

/* ------------------------------------------------------------------ */
/* Paths                                                               */
/* ------------------------------------------------------------------ */
function buildPath(pts) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    for (let s = 0; s < 10; s++) {
      const t = s / 10, t2 = t * t, t3 = t2 * t;
      const f = k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  const len = [0];
  for (let i = 1; i < out.length; i++) {
    len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  }
  return { pts: out, len, total: len[len.length - 1] };
}
const mirror = pts => pts.map(([x, y]) => [W - x, y]);

const ENTRY_A = [[100,-12],[100,30],[80,80],[40,130],[30,170],[50,200],[85,195],[100,165],[90,140]];
const ENTRY_B = [[-12,250],[30,230],[80,200],[112,160],[110,120],[85,100],[60,115],[60,145],[80,160]];
const PA = buildPath(ENTRY_A), PAm = buildPath(mirror(ENTRY_A));
const PB = buildPath(ENTRY_B), PBm = buildPath(mirror(ENTRY_B));

const CH_A = [[-12,60],[40,70],[90,110],[120,170],[110,215],[80,225],[60,195],[80,160],[140,140],[190,170],[240,230]];
const CH_B = [[112,-12],[112,60],[90,110],[50,130],[30,110],[45,80],[80,90],[112,140],[112,200],[100,300]];
const CH_C = [[-12,240],[50,200],[100,150],[130,100],[110,60],[80,60],[70,90],[100,120],[170,110],[240,60]];
const CA = buildPath(CH_A), CAm = buildPath(mirror(CH_A));
const CB = buildPath(CH_B), CBm = buildPath(mirror(CH_B));
const CC = buildPath(CH_C), CCm = buildPath(mirror(CH_C));

function followPath(e, dt) {
  const p = e.path;
  e.d += e.speed * dt;
  while (e.pi < p.len.length - 2 && p.len[e.pi + 1] < e.d) e.pi++;
  const i = e.pi;
  const a = p.pts[i], b = p.pts[i + 1];
  const seg = (p.len[i + 1] - p.len[i]) || 1;
  const t = clamp((e.d - p.len[i]) / seg, 0, 1);
  e.x = a[0] + (b[0] - a[0]) * t;
  e.y = a[1] + (b[1] - a[1]) * t;
  return e.d >= p.total;
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
const game = {
  state: 'title', paused: false, anim: 0, stateT: 0,
  stage: 0, score: 0, hi: store.get('novaswarm.hi', 20000), lives: 3, nextExtra: 20000,
  elapsed: 0, spawnQ: [], diveT: 3, msg: null, shots: 0, hits: 0,
  challenge: false, chHits: 0, chBonusGiven: false, rescue: null, fireQueued: false,
};
const player = { x: W / 2, y: H - 30, state: 'dead', dual: false, respawnT: 0, fireCD: 0 };
const form = { t: 0, bt: 0, mix: 0 };
let enemies = [], pBullets = [], eBullets = [], particles = [], popups = [];

const STAR_COLORS = ['#ffffff', '#ff5050', '#50ff80', '#5080ff', '#ffff60', '#ff60ff', '#60ffff'];
const stars = Array.from({ length: 80 }, () => ({
  x: Math.random() * W, y: Math.random() * H, sp: rand(12, 45),
  c: STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0], ph: Math.random() * 6,
}));

const slotX = col => {
  const sway = Math.sin(form.t * 1.1) * 12 * (1 - form.mix);
  const spread = 1 + 0.12 * Math.sin(form.bt * 1.6) * form.mix;
  return W / 2 + (col - 4.5) * 16 * spread + sway;
};
const slotY = row => 50 + row * 14 * (1 + 0.1 * Math.sin(form.bt * 1.6) * form.mix);

const stageK = () => Math.min(game.stage, 24);
const entrySpeed = () => Math.min(140 + stageK() * 3, 210);
const diveSpeed = () => Math.min(105 + stageK() * 5, 200);
const shotCount = () => Math.min(1 + Math.floor(stageK() / 3), 4);

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */
function toTitle() {
  game.state = 'title'; game.stateT = 0; game.paused = false;
  enemies = []; pBullets = []; eBullets = []; particles = []; popups = [];
  game.msg = null; game.rescue = null;
}

function startGame() {
  Snd.unlock();
  Object.assign(game, {
    score: 0, lives: 3, nextExtra: 20000, stage: 0, shots: 0, hits: 0,
    rescue: null, msg: null, paused: false,
  });
  player.dual = false;
  particles = []; popups = [];
  spawnPlayer();
  nextStage();
  Snd.jingle();
}

function spawnPlayer() {
  player.x = W / 2;
  player.state = 'alive';
  player.fireCD = 0;
}

function nextStage() {
  game.stage++;
  enemies = []; eBullets = []; pBullets = []; game.spawnQ = [];
  game.elapsed = 0; game.diveT = 2.5;
  form.t = 0; form.bt = 0; form.mix = 0;
  game.challenge = game.stage % 4 === 3;
  game.chHits = 0; game.chBonusGiven = false;
  game.state = 'intro'; game.stateT = 0;
  if (game.stage > 1) { if (game.challenge) Snd.challenge(); }
  if (game.challenge) buildChallenge(); else buildStage();
  game.spawnQ.sort((a, b) => a.t - b.t);
}

function queue(t, type, col, row, path, speed) {
  game.spawnQ.push({ t, type, col, row, path, speed });
}

function buildStage() {
  const flip = game.stage % 2 === 0;
  const A = flip ? PAm : PA, Am = flip ? PA : PAm;
  const B = flip ? PBm : PB, Bm = flip ? PB : PBm;
  const sp = entrySpeed();
  const iv = 0.13;
  [3, 4, 5, 6].forEach((c, i) => {
    queue(i * iv, 'crab', c, 1, A, sp);
    queue(i * iv, 'zip', c, 3, Am, sp);
  });
  [['warden', 3, 0], ['crab', 1, 1], ['warden', 4, 0], ['crab', 2, 1],
   ['warden', 5, 0], ['crab', 7, 1], ['warden', 6, 0], ['crab', 8, 1]]
    .forEach(([ty, c, r], i) => queue(3.0 + i * iv, ty, c, r, B, sp));
  [1, 2, 3, 4, 5, 6, 7, 8].forEach((c, i) => queue(6.0 + i * iv, 'crab', c, 2, Bm, sp));
  [[0, 3], [1, 3], [2, 3], [3, 4], [9, 3], [8, 3], [7, 3], [4, 4]]
    .forEach(([c, r], i) => queue(9.0 + (i % 4) * iv, 'zip', c, r, i < 4 ? A : Am, sp));
  [[0, 4], [1, 4], [2, 4], [5, 4], [9, 4], [8, 4], [7, 4], [6, 4]]
    .forEach(([c, r], i) => queue(12.0 + (i % 4) * iv, 'zip', c, r, i < 4 ? A : Am, sp));
}

function buildChallenge() {
  const k = Math.floor(game.stage / 4);
  const types = ['zip', 'crab', 'zip', 'warden', 'crab'];
  const sets = [[CA, CAm], [CB, null], [CC, CCm], [CAm, null], [CB, CBm]];
  const sp = Math.min(150 + k * 10, 210);
  sets.forEach(([p1, p2], g) => {
    const t0 = g * 3.4;
    const ty = types[(g + k) % types.length];
    for (let i = 0; i < 8; i++) {
      if (p2) queue(t0 + (i >> 1) * 0.16, ty, 0, 0, i % 2 ? p2 : p1, sp);
      else queue(t0 + i * 0.16, ty, 0, 0, p1, sp);
    }
  });
}

function makeEnemy(q) {
  const p0 = q.path.pts[0];
  return {
    type: q.type, col: q.col, row: q.row, x: p0[0], y: p0[1], ang: Math.PI,
    state: 'enter', entering: true, path: q.path, d: 0, pi: 0, speed: q.speed,
    hp: q.type === 'warden' ? 2 : 1,
    shots: (!game.challenge && game.stage > 1 && Math.random() < 0.25) ? 1 : 0,
    captive: null, beamT: 0, beamLen: 0, dead: false, chal: game.challenge,
  };
}

function entryDone() {
  return game.spawnQ.length === 0 && !enemies.some(e => e.entering);
}

function addScore(n) {
  game.score += n;
  if (game.score >= game.nextExtra) {
    game.lives++;
    Snd.extra();
    game.nextExtra = game.nextExtra === 20000 ? 70000 : game.nextExtra + 70000;
  }
  if (game.score > game.hi) game.hi = game.score;
}

function gameOver() {
  game.state = 'over'; game.stateT = 0;
  game.msg = null;
  store.set('novaswarm.hi', game.hi);
  Snd.gameOver();
}

/* ------------------------------------------------------------------ */
/* Enemy behaviours                                                    */
/* ------------------------------------------------------------------ */
function divePath(e, px, dir) {
  const x = e.x, y = e.y;
  const pts = [[x, y], [x + dir * 8, y - 12], [x + dir * 22, y - 14], [x + dir * 30, y - 2], [x + dir * 26, y + 16]];
  if (e.type === 'zip') {
    pts.push([(x + px) / 2 + dir * 10, 130], [px - dir * 26, 175], [px + dir * 26, 215], [px - dir * 12, 250], [px + dir * 16, H + 24]);
  } else if (e.type === 'crab') {
    pts.push([px + dir * 20, 140], [px - dir * 10, 200], [px - dir * 40, 232], [px - dir * 22, 252], [px + dir * 8, 238], [px + dir * 34, H + 24]);
  } else {
    pts.push([px + dir * 14, 150], [px, 215], [px - dir * 22, H + 24]);
  }
  for (let i = 1; i < pts.length - 1; i++) pts[i][0] = clamp(pts[i][0], 8, W - 8);
  return buildPath(pts);
}

function setPath(e, path, state, speed) {
  e.path = path; e.d = 0; e.pi = 0; e.state = state; e.speed = speed;
}

function startDive(e, px, dir) {
  setPath(e, divePath(e, px, dir), 'dive', diveSpeed());
  e.shots = shotCount();
  Snd.dive();
}

function startBeamDive(e) {
  const dir = e.col < 5 ? -1 : 1;
  const tx = clamp(player.x, 24, W - 24);
  setPath(e, buildPath([
    [e.x, e.y], [e.x + dir * 10, e.y - 12], [e.x + dir * 24, e.y - 4], [e.x + dir * 18, e.y + 30],
    [(e.x + tx) / 2, 110], [tx, 140], [tx, 150],
  ]), 'toBeam', diveSpeed());
  e.shots = 0;
  Snd.dive();
}

function launchDive() {
  const list = enemies.filter(e => e.state === 'form');
  if (!list.length) return;
  const wardens = list.filter(o => o.type === 'warden');
  const pool = wardens.length && Math.random() < 0.3 ? wardens : list;
  const e = pool[(Math.random() * pool.length) | 0];
  const dir = e.col < 5 ? -1 : 1;
  const px = clamp(player.x + rand(-24, 24), 16, W - 16);
  if (e.type === 'warden') {
    const canBeam = !e.captive && !player.dual && !game.rescue && game.lives > 0 &&
      !enemies.some(o => o.captive || o.state === 'toBeam' || o.state === 'beam' || o.state === 'carry');
    if (canBeam && Math.random() < 0.5) { startBeamDive(e); return; }
    startDive(e, px, dir);
    enemies
      .filter(o => o.state === 'form' && o.type === 'crab' && o.row === 1 && Math.abs(o.col - e.col) <= 1)
      .slice(0, 2)
      .forEach(o => startDive(o, clamp(px + (o.col - e.col) * 14, 16, W - 16), dir));
  } else {
    startDive(e, px, dir);
  }
}

function maybeShoot(e, dt) {
  if (e.shots > 0 && player.state === 'alive' && e.y > 60 && e.y < player.y - 60 && Math.random() < dt * 2.2) {
    e.shots--;
    const sp = 120 + stageK() * 4;
    const t = (player.y - e.y) / sp;
    const vx = clamp((player.x - e.x) / t, -70, 70);
    eBullets.push({ x: e.x, y: e.y + 6, vx, vy: sp });
  }
}

function capturePlayer(e) {
  player.state = 'captured';
  player.dual = false;
  game.lives--;
  e.captive = { state: 'rising', x: player.x, y: player.y, spin: 0 };
  e.state = 'carry';
  pBullets = [];
  Snd.capture();
}

function updateEnemy(e, dt) {
  const ox = e.x, oy = e.y;
  switch (e.state) {
    case 'enter':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.chal) e.dead = true;
        else e.state = 'toSlot';
      }
      break;
    case 'toSlot': {
      const tx = slotX(e.col), ty = slotY(e.row);
      const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
      const step = Math.max(80, e.speed * 0.9) * dt;
      if (dist <= step + 0.5) { e.x = tx; e.y = ty; e.state = 'form'; e.entering = false; }
      else { e.x += dx / dist * step; e.y += dy / dist * step; }
      break;
    }
    case 'form':
      e.x = slotX(e.col); e.y = slotY(e.row);
      break;
    case 'dive':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.type === 'traitor') e.dead = true;
        else { e.state = 'toSlot'; e.x = slotX(e.col); e.y = -16; }
      }
      break;
    case 'toBeam':
      if (followPath(e, dt)) { e.state = 'beam'; e.beamT = 0; Snd.beam(); }
      break;
    case 'beam': {
      e.beamT += dt;
      const T1 = 0.7, T2 = 3.0, T3 = 3.7;
      e.beamLen = e.beamT < T1 ? e.beamT / T1 : e.beamT < T2 ? 1 : Math.max(0, 1 - (e.beamT - T2) / (T3 - T2));
      if (e.beamT > T1 * 0.8 && e.beamT < T2 && player.state === 'alive' && !player.dual &&
          !game.rescue && Math.abs(player.x - e.x) < 16) {
        capturePlayer(e);
      } else if (e.beamT >= T3) {
        const dir = e.x < W / 2 ? 1 : -1;
        setPath(e, buildPath([[e.x, e.y], [e.x, e.y + 50], [e.x + dir * 30, H + 24]]), 'dive', diveSpeed());
      }
      break;
    }
    case 'carry':
      e.beamLen = 1;
      if (e.captive && e.captive.state === 'held') { e.state = 'toSlot'; e.speed = 70; }
      break;
  }

  let target = e.ang;
  if (e.state === 'form' || e.state === 'beam' || e.state === 'carry') target = 0;
  else {
    const mx = e.x - ox, my = e.y - oy;
    if (mx * mx + my * my > 1e-4) target = Math.atan2(my, mx) - Math.PI / 2;
  }
  e.ang += angDiff(e.ang, target) * Math.min(1, dt * 10);

  const c = e.captive;
  if (c) {
    c.spin += dt * 10;
    if (c.state === 'rising') {
      c.y -= 40 * dt;
      c.x += (e.x - c.x) * Math.min(1, dt * 3);
      if (c.y <= e.y - 15) {
        c.state = 'held';
        player.state = 'dead';
        player.respawnT = 3;
        game.msg = { text: 'FIGHTER CAPTURED', color: '#ff3030', t: 3 };
      }
    } else {
      c.x = e.x + 15 * Math.sin(e.ang);
      c.y = e.y - 15 * Math.cos(e.ang);
    }
  }
}

function explode(x, y, colors, n = 16, spd = 60, life = 0.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rand(spd * 0.3, spd);
    const l = rand(life * 0.5, life);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l, c: colors[(Math.random() * colors.length) | 0] });
  }
}

const ENEMY_COLORS = {
  zip: ['#38e8ff', '#ff4fd8', '#ffffff'],
  crab: ['#ff9a2a', '#ff2b2b', '#ffe14a'],
  warden: ['#a45cff', '#2fe05a', '#ffffff'],
  traitor: ['#ff2b2b', '#ffe14a', '#ffffff'],
};

function hitEnemy(e) {
  game.hits++;
  if (e.hp > 1) { e.hp--; Snd.hit(); return; }
  e.dead = true;
  const diving = e.state !== 'form' && !e.entering;
  const table = { zip: [50, 100], crab: [80, 160], warden: [150, 400], traitor: [1000, 1000] };
  let pts = table[e.type][diving ? 1 : 0];
  if (e.type === 'warden' && diving && e.captive) pts = 800;
  if (e.chal) { pts = 100; game.chHits++; }
  if (diving && !e.chal) popups.push({ x: e.x, y: e.y, text: String(pts), t: 1 });
  addScore(pts);
  explode(e.x, e.y, ENEMY_COLORS[e.type], 18, 70);
  Snd.boom();

  const c = e.captive;
  if (!c) return;
  if (c.state === 'rising') {
    // The captor fell before the beam finished: the fighter escapes.
    player.state = 'alive';
    player.x = clamp(c.x, 7, W - 7);
    game.lives++;
  } else if (e.state === 'form') {
    // Captured fighter turns hostile and dives at the player.
    const dir = c.x < W / 2 ? 1 : -1;
    const px = clamp(player.x, 16, W - 16);
    enemies.push({
      type: 'traitor', col: 0, row: 0, x: c.x, y: c.y, ang: Math.PI, state: 'dive', entering: false,
      path: buildPath([[c.x, c.y], [c.x, c.y - 10], [c.x + dir * 20, c.y + 20], [px, 200], [px + dir * 30, H + 24]]),
      d: 0, pi: 0, speed: diveSpeed() + 20, hp: 1, shots: 2, captive: null, beamT: 0, beamLen: 0, dead: false, chal: false,
    });
  } else {
    game.rescue = { x: c.x, y: c.y, t: 0 };
    game.msg = { text: 'FIGHTER RESCUED', color: '#38e8ff', t: 2 };
    Snd.rescue();
  }
}

function playerShips() {
  return player.dual
    ? [{ x: player.x - 6, side: -1 }, { x: player.x + 6, side: 1 }]
    : [{ x: player.x, side: 0 }];
}

function killShip(side) {
  if (player.dual) {
    explode(player.x + side * 6, player.y, ['#ffffff', '#ff2b2b', '#ffe14a'], 30, 80, 1);
    player.dual = false;
    player.x -= side * 6;
    Snd.playerDie();
    return;
  }
  explode(player.x, player.y, ['#ffffff', '#ff2b2b', '#ffe14a', '#2f6bff'], 44, 90, 1.2);
  player.state = 'dead';
  player.respawnT = 2.5;
  game.lives--;
  pBullets = [];
  Snd.playerDie();
}

/* ------------------------------------------------------------------ */
/* Update                                                              */
/* ------------------------------------------------------------------ */
const keys = {};
const touch = { active: false, id: null, lastX: 0, dx: 0 };

function updatePlayer(dt) {
  if (player.state === 'alive') {
    let mv = 0;
    if (keys.ArrowLeft || keys.KeyA) mv -= 1;
    if (keys.ArrowRight || keys.KeyD) mv += 1;
    player.x += mv * 115 * dt + touch.dx;
    touch.dx = 0;
    const half = player.dual ? 13 : 7;
    player.x = clamp(player.x, half, W - half);

    player.fireCD -= dt;
    const hold = keys.Space || keys.KeyZ || keys.KeyJ || touch.active;
    const max = player.dual ? 4 : 2;
    if ((game.fireQueued || (hold && player.fireCD <= 0)) && pBullets.length < max) {
      if (player.dual) {
        pBullets.push({ x: player.x - 6, y: player.y - 6 }, { x: player.x + 6, y: player.y - 6 });
      } else {
        pBullets.push({ x: player.x, y: player.y - 6 });
      }
      game.shots++;
      player.fireCD = 0.22;
      Snd.shoot();
    }
  } else if (player.state === 'dead' && game.state !== 'over') {
    touch.dx = 0;
    player.respawnT -= dt;
    const busy = enemies.some(e => ['dive', 'toBeam', 'beam', 'carry'].includes(e.state) || (e.state === 'toSlot' && !e.entering));
    if (player.respawnT <= 0 && (!busy || player.respawnT < -5)) {
      if (game.lives > 0) {
        spawnPlayer();
        eBullets = [];
        game.msg = { text: 'READY', color: '#38e8ff', t: 1.6 };
        game.diveT = Math.max(game.diveT, 2.2);
      } else {
        gameOver();
      }
    }
  }
  game.fireQueued = false;
}

function updateWorld(dt) {
  form.t += dt;
  if (entryDone()) form.mix = Math.min(1, form.mix + dt * 0.8);
  form.bt += dt * form.mix;

  for (const e of enemies) updateEnemy(e, dt);

  // dives
  if ((game.state === 'play') && !game.challenge && entryDone() && player.state === 'alive') {
    game.diveT -= dt;
    if (game.diveT <= 0) {
      const few = enemies.length <= 6;
      const active = enemies.filter(e => e.state !== 'form').length;
      const maxA = Math.min(2 + Math.floor(game.stage / 2), 7) + (few ? 3 : 0);
      game.diveT = Math.max(0.5, 2.4 - stageK() * 0.12) * rand(0.6, 1.2) * (few ? 0.5 : 1);
      if (active < maxA) launchDive();
    }
  }

  // player bullets
  for (const b of pBullets) {
    b.y -= 330 * dt;
    if (b.y < -8) { b.dead = true; continue; }
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.abs(b.x - e.x) < 7 && Math.abs(b.y - e.y) < 6) {
        b.dead = true;
        hitEnemy(e);
        break;
      }
      const c = e.captive;
      if (c && c.state === 'held' && Math.abs(b.x - c.x) < 6 && Math.abs(b.y - c.y) < 6) {
        b.dead = true;
        explode(c.x, c.y, ['#ff2b2b', '#ffffff'], 20, 60);
        e.captive = null;
        Snd.boom();
        break;
      }
    }
  }
  pBullets = pBullets.filter(b => !b.dead);

  // enemy bullets & collisions with player
  for (const b of eBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > H + 6 || b.x < -6 || b.x > W + 6) b.dead = true;
  }
  if (player.state === 'alive') {
    for (const b of eBullets) {
      if (b.dead) continue;
      for (const s of playerShips()) {
        if (Math.abs(b.x - s.x) < 4.5 && Math.abs(b.y - player.y) < 5) {
          b.dead = true;
          killShip(s.side);
          break;
        }
      }
      if (player.state !== 'alive') break;
    }
  }
  if (player.state === 'alive') {
    for (const e of enemies) {
      if (e.dead || e.state === 'form') continue;
      for (const s of playerShips()) {
        if (Math.abs(e.x - s.x) < 9 && Math.abs(e.y - player.y) < 8) {
          hitEnemy(e);
          if (!e.dead) hitEnemy(e);
          killShip(s.side);
          break;
        }
      }
      if (player.state !== 'alive') break;
    }
  }
  eBullets = eBullets.filter(b => !b.dead);
  enemies = enemies.filter(e => !e.dead);

  // rescue docking
  const r = game.rescue;
  if (r) {
    r.t += dt;
    if (r.t > 1.0 && player.state === 'alive') {
      const side = player.x + 12 <= W - 7 ? 1 : -1;
      const tx = player.x + side * 12, ty = player.y;
      const dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
      const st = 130 * dt;
      if (d <= st + 1) {
        player.dual = true;
        player.x = clamp(player.x + side * 6, 13, W - 13);
        game.rescue = null;
        Snd.extra();
      } else { r.x += dx / d * st; r.y += dy / d * st; }
    }
  }

  // particles & popups
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  for (const p of popups) p.t -= dt;
  popups = popups.filter(p => p.t > 0);
  if (game.msg) { game.msg.t -= dt; if (game.msg.t <= 0) game.msg = null; }
}

function update(dt) {
  game.anim += dt;
  const sk = game.state === 'over' ? 0.4 : 1;
  for (const s of stars) {
    s.y += s.sp * dt * sk;
    if (s.y > H) { s.y -= H; s.x = Math.random() * W; }
  }
  if (game.paused) return;
  game.stateT += dt;

  switch (game.state) {
    case 'title':
      break;
    case 'intro':
      updatePlayer(dt);
      updateWorld(dt);
      if (game.stateT > 2.2) { game.state = 'play'; game.stateT = 0; }
      break;
    case 'play':
      game.elapsed += dt;
      while (game.spawnQ.length && game.spawnQ[0].t <= game.elapsed) enemies.push(makeEnemy(game.spawnQ.shift()));
      updatePlayer(dt);
      updateWorld(dt);
      if (game.spawnQ.length === 0 && enemies.length === 0 && !game.rescue && player.state === 'alive') {
        game.state = game.challenge ? 'chResult' : 'clear';
        game.stateT = 0;
      }
      break;
    case 'clear':
      updatePlayer(dt);
      updateWorld(dt);
      if (game.stateT > 1.6) nextStage();
      break;
    case 'chResult':
      updatePlayer(dt);
      updateWorld(dt);
      if (game.stateT > 2.2 && !game.chBonusGiven) {
        game.chBonusGiven = true;
        addScore(game.chHits === 40 ? 10000 : game.chHits * 100);
        Snd.extra();
      }
      if (game.stateT > 5) nextStage();
      break;
    case 'over':
      updateWorld(dt);
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */
function drawStars() {
  for (const s of stars) {
    if (Math.sin(game.anim * 3 + s.ph * 3) > -0.4) {
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x | 0, s.y | 0, 1, 1);
    }
  }
}

function drawBeam(e) {
  const len = e.beamLen * 112;
  const top = e.y + 7;
  ctx.globalAlpha = 0.6;
  for (let yy = 0; yy < len; yy += 2) {
    const w = 3 + yy * 0.2;
    const ph = (((yy / 2) | 0) + ((game.anim * 24) | 0)) % 6;
    ctx.fillStyle = ph < 2 ? '#38e8ff' : ph < 4 ? '#2f6bff' : '#ffffff';
    ctx.fillRect(e.x - w, top + yy, w * 2, 1);
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(e) {
  const fast = e.state !== 'form';
  const fr = ((game.anim * (fast ? 6 : 2)) | 0) % 2;
  let img;
  if (e.type === 'zip') img = SPR.zip[fr];
  else if (e.type === 'crab') img = SPR.crab[fr];
  else if (e.type === 'warden') img = (e.hp > 1 ? SPR.warden : SPR.wardenHurt)[fr];
  else img = SPR.playerRed;
  drawSprite(img, e.x, e.y, e.type === 'traitor' ? e.ang + Math.PI : e.ang);
  const c = e.captive;
  if (c) drawSprite(SPR.playerRed, c.x, c.y, c.state === 'rising' ? c.spin : e.ang + Math.PI);
}

function drawFlag(x, y, color, big) {
  ctx.fillStyle = '#ffe14a';
  ctx.fillRect(x, y - (big ? 10 : 7), 1, big ? 10 : 7);
  ctx.fillStyle = color;
  if (big) { ctx.fillRect(x + 1, y - 10, 5, 2); ctx.fillRect(x + 1, y - 8, 4, 2); ctx.fillRect(x + 1, y - 6, 3, 1); }
  else { ctx.fillRect(x + 1, y - 7, 3, 2); ctx.fillRect(x + 1, y - 5, 2, 1); }
}

function drawHUD() {
  if (((game.anim * 2) | 0) % 2 === 0 || game.state === 'title') text('1UP', 10, 2, '#ff2b2b');
  text(game.score || '00', 46, 11, '#fff', 'right');
  text('HIGH SCORE', W / 2, 2, '#ff2b2b', 'center');
  text(game.hi, W / 2 + 18, 11, '#fff', 'right');

  // buttons: sound + pause
  const sc = Snd.muted ? '#555' : '#38e8ff';
  ctx.fillStyle = sc;
  ctx.fillRect(194, 6, 2, 4); ctx.fillRect(196, 5, 2, 6); ctx.fillRect(198, 3, 1, 10);
  if (!Snd.muted) { ctx.fillRect(201, 6, 1, 4); ctx.fillRect(203, 5, 1, 6); }
  else { ctx.fillStyle = '#ff2b2b'; for (let i = 0; i < 6; i++) ctx.fillRect(200 + i, 5 + i, 1, 1); }
  if (game.state !== 'title' && game.state !== 'over') {
    ctx.fillStyle = '#38e8ff';
    ctx.fillRect(211, 3, 3, 10); ctx.fillRect(216, 3, 3, 10);
  }

  if (game.state === 'title') return;
  // reserve ships
  const reserve = Math.max(0, game.lives - (player.state === 'alive' ? 1 : 0));
  for (let i = 0; i < Math.min(reserve, 6); i++) drawSprite(SPR.player, 9 + i * 13, H - 8);
  // stage badges
  let n = game.stage, x = W - 6;
  const marks = [[50, '#ff4fd8', true], [20, '#2fe05a', true], [10, '#ff2b2b', true], [5, '#2f6bff', false], [1, '#ff2b2b', false]];
  for (const [v, col, big] of marks) {
    while (n >= v) { drawFlag(x - 5, H - 2, col, big); x -= big ? 8 : 6; n -= v; }
  }
}

function drawTitle() {
  const t = game.anim;
  const title = 'NOVA';
  const title2 = 'SWARM';
  const cols = ['#ff2b2b', '#ff9a2a', '#ffe14a', '#2fe05a', '#38e8ff', '#a45cff'];
  for (let i = 0; i < title.length; i++) {
    text(title[i], W / 2 - 46 + i * 24 + 3, 40 + Math.sin(t * 3 + i) * 2, cols[(i + ((t * 4) | 0)) % cols.length], 'left', 3);
  }
  for (let i = 0; i < title2.length; i++) {
    text(title2[i], W / 2 - 58 + i * 24 + 3, 66 + Math.sin(t * 3 + i + 2) * 2, '#fff', 'left', 3);
  }

  text('- SCORE ADVANCE TABLE -', W / 2, 104, '#38e8ff', 'center');
  text('FORM   DIVE', 150, 118, '#888', 'center');
  const fr = ((t * 2) | 0) % 2;
  const rows = [[SPR.warden[fr], '150', '400'], [SPR.crab[fr], ' 80', '160'], [SPR.zip[fr], ' 50', '100']];
  rows.forEach(([img, a, b], i) => {
    const y = 136 + i * 18;
    drawSprite(img, 66, y);
    text(a, 130, y - 3, '#fff', 'right');
    text(b, 172, y - 3, '#ffe14a', 'right');
  });

  if (((t * 2) | 0) % 2 === 0) text('PRESS ENTER OR TAP', W / 2, 200, '#ffe14a', 'center');
  text('ARROWS/AD MOVE  SPACE FIRE', W / 2, 222, '#aaa', 'center');
  text('P PAUSE   M SOUND', W / 2, 233, '#aaa', 'center');
  text('TOUCH: DRAG TO MOVE+FIRE', W / 2, 244, '#aaa', 'center');
  text('BONUS SHIP 20000 / 70000', W / 2, 262, '#2fe05a', 'center');
}

function render() {
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  drawStars();

  if (game.state === 'title') {
    drawTitle();
    drawHUD();
    return;
  }

  for (const e of enemies) if (e.state === 'beam' || e.state === 'carry') drawBeam(e);
  for (const e of enemies) drawEnemy(e);

  // rescue ship
  const r = game.rescue;
  if (r) drawSprite(SPR.player, r.x, r.y, r.t < 1 ? r.t * 14 : 0);

  // player
  if (player.state === 'alive') for (const s of playerShips()) drawSprite(SPR.player, s.x, player.y);

  // bullets
  for (const b of pBullets) {
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(b.x - 0.5, b.y - 3, 1, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x - 0.5, b.y - 1, 1, 4);
  }
  for (const b of eBullets) {
    ctx.fillStyle = '#ff2b2b'; ctx.fillRect(b.x - 1, b.y - 2, 2, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x - 0.5, b.y - 1, 1, 2);
  }

  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1);
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x - 0.5, p.y - 0.5, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  for (const p of popups) text(p.text, p.x, p.y - 3 - (1 - p.t) * 8, '#38e8ff', 'center');

  // overlays
  if (game.state === 'intro') {
    if (game.challenge) {
      text('CHALLENGING STAGE', W / 2, 140, '#38e8ff', 'center');
    } else {
      text('STAGE ' + game.stage, W / 2, 140, '#38e8ff', 'center');
    }
  }
  if (game.msg) text(game.msg.text, W / 2, 160, game.msg.color, 'center');
  if (game.state === 'chResult') {
    text('NUMBER OF HITS', W / 2, 130, '#38e8ff', 'center');
    if (game.stateT > 1) text(game.chHits, W / 2, 144, '#fff', 'center');
    if (game.stateT > 2.2) {
      if (game.chHits === 40) {
        text('PERFECT !', W / 2, 166, '#ff2b2b', 'center');
        text('SPECIAL BONUS 10000 PTS', W / 2, 180, '#ffe14a', 'center');
      } else {
        text('BONUS ' + game.chHits * 100 + ' PTS', W / 2, 170, '#ffe14a', 'center');
      }
    }
  }
  if (game.state === 'over') {
    if (game.stateT < 2.5) {
      text('GAME OVER', W / 2, 140, '#ff2b2b', 'center');
    } else {
      text('- RESULTS -', W / 2, 110, '#ff2b2b', 'center');
      text('SHOTS FIRED', 28, 134, '#ffe14a');
      text(game.shots, 196, 134, '#ffe14a', 'right');
      text('NUMBER OF HITS', 28, 150, '#ffe14a');
      text(game.hits, 196, 150, '#ffe14a', 'right');
      const ratio = game.shots ? (game.hits / game.shots * 100).toFixed(1) : '0.0';
      text('HIT-MISS RATIO', 28, 166, '#fff');
      text(ratio + ' %', 196, 166, '#fff', 'right');
      if (game.stateT > 3.5 && ((game.anim * 2) | 0) % 2 === 0) text('PRESS ENTER OR TAP', W / 2, 200, '#38e8ff', 'center');
    }
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 20, W, H - 36);
    text('PAUSED', W / 2, 132, '#ffe14a', 'center', 2);
    text('TAP OR PRESS P TO RESUME', W / 2, 156, '#fff', 'center');
  }
  drawHUD();
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */
const playing = () => ['intro', 'play', 'clear', 'chResult'].includes(game.state);
function togglePause() { if (playing()) game.paused = !game.paused; }

const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'];
window.addEventListener('keydown', (e) => {
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  Snd.unlock();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  const c = e.code;
  if (c === 'KeyM') { Snd.toggle(); return; }
  if (game.state === 'title') { if (c === 'Enter' || c === 'Space') startGame(); return; }
  if (game.state === 'over') { if (game.stateT > 3 && (c === 'Enter' || c === 'Space')) toTitle(); return; }
  if (c === 'KeyP' || c === 'Escape') { togglePause(); return; }
  if (game.paused) return;
  if (c === 'Space' || c === 'KeyZ' || c === 'KeyJ' || c === 'ArrowUp') game.fireQueued = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touch.active = false; });

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Snd.unlock();
  const p = toGame(e);
  if (p.y < 20 && p.x > 188 && p.x < 206) { Snd.toggle(); return; }
  if (p.y < 20 && p.x >= 206) { togglePause(); return; }
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'over') { if (game.stateT > 3) toTitle(); return; }
  if (game.paused) { game.paused = false; return; }
  touch.active = true;
  touch.id = e.pointerId;
  touch.lastX = p.x;
  game.fireQueued = true;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch.active || e.pointerId !== touch.id) return;
  const p = toGame(e);
  touch.dx += (p.x - touch.lastX) * 1.5;
  touch.lastX = p.x;
});
const endTouch = (e) => { if (e.pointerId === touch.id) { touch.active = false; touch.id = null; } };
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) game.paused = true; });

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */
const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// debug/test hook
window.__nova = {
  game, player, keys,
  get enemies() { return enemies; },
  step(n = 60) { for (let i = 0; i < n; i++) update(STEP); render(); },
  dive(e) { startDive(e, player.x, 1); },
  shootAt(e) { pBullets.push({ x: e.x, y: e.y + 4 }); },
  forceBeam() { const w = enemies.find(e => e.type === 'warden' && e.state === 'form'); if (w) startBeamDive(w); return !!w; },
};
})();
