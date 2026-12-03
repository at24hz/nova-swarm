/* NOVA SWARM — an original arcade-style fixed shooter.
   World is 360 units wide; its height follows the screen's aspect ratio so the
   game fills phones edge to edge. On touch devices a control pad sits below the
   player's ship so the finger never covers the action. */
(() => {
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const probe = document.getElementById('safe');

const W = 360;
const FONT = '"Segoe UI", "SF Pro Display", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, -apple-system, Roboto, sans-serif';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const fmt = n => Math.round(n).toLocaleString('en-US');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */
const L = {
  H: 700, k: 1, ox: 0, oy: 0, vw: 360, vh: 700, dpr: 1, rs: 0,
  safeTop: 0, safeBottom: 0, zoneTop: 700, playerY: 600, formY: 100, touch: false,
};
let touchMode = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const H = clamp((W * vh) / vw, 600, 820);
  const k = Math.min(vw / W, vh / H);
  Object.assign(L, { H, k, dpr, vw, vh, ox: (vw - W * k) / 2, oy: (vh - H * k) / 2, touch: touchMode });
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';

  const cs = getComputedStyle(probe);
  const it = parseFloat(cs.paddingTop) || 0, ib = parseFloat(cs.paddingBottom) || 0;
  L.safeTop = Math.max(0, (it - L.oy) / k);
  L.safeBottom = Math.max(0, (ib - L.oy) / k);

  const zh = L.touch ? Math.max(100, H * 0.16) : 0;
  L.zoneTop = H - L.safeBottom - zh;
  L.playerY = (L.touch ? L.zoneTop : H - L.safeBottom) - 44;
  L.formY = L.safeTop + 104;

  const rs = Math.min(4, k * dpr);
  if (Math.abs(rs - L.rs) > 0.01) { L.rs = rs; buildSprites(); }
  buildBackground();
  player.y = L.playerY;
}

/* ------------------------------------------------------------------ */
/* Sprites (vector, pre-rendered with glow)                            */
/* ------------------------------------------------------------------ */
let SPR = null;
function makeSprite(w, h, draw, pad = 12) {
  const rs = L.rs;
  const cw = w + pad * 2, ch = h + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(cw * rs);
  c.height = Math.ceil(ch * rs);
  const g = c.getContext('2d');
  g.scale(rs, rs);
  g.translate(cw / 2, ch / 2);
  draw(g);
  return { c, w: cw, h: ch };
}
const lin = (g, x0, y0, x1, y1, stops) => {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
};
const radial = (g, x, y, r0, r1, stops) => {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
};
function mirrored(g, fn) { fn(1); g.save(); g.scale(-1, 1); fn(-1); g.restore(); }

const PAL_SHIP = { b0: '#ffffff', b1: '#8796b8', accent: '#ff3b5c', line: '#4d5d82', cockpit: '#3ff0ff', cockpitDark: '#0a5a8a', glow: 'rgba(80,200,255,0.9)' };
const PAL_SHIP_RED = { b0: '#ffd6d6', b1: '#b0202c', accent: '#ffd23f', line: '#5a0d18', cockpit: '#ffaa3f', cockpitDark: '#6a1a00', glow: 'rgba(255,60,60,0.9)' };

function drawShip(g, p) {
  g.save();
  g.shadowColor = p.glow; g.shadowBlur = 10;
  g.beginPath();
  g.moveTo(0, -17); g.lineTo(4, -7); g.lineTo(5, 1); g.lineTo(15, 8); g.lineTo(15, 13); g.lineTo(6, 11);
  g.lineTo(3.5, 15); g.lineTo(-3.5, 15); g.lineTo(-6, 11); g.lineTo(-15, 13); g.lineTo(-15, 8); g.lineTo(-5, 1);
  g.lineTo(-4, -7); g.closePath();
  g.fillStyle = lin(g, 0, -17, 0, 15, [[0, p.b0], [1, p.b1]]);
  g.fill();
  g.restore();
  mirrored(g, () => {
    g.fillStyle = p.accent;
    g.beginPath(); g.moveTo(10, 5.5); g.lineTo(15, 8); g.lineTo(15, 13); g.lineTo(10, 12); g.closePath(); g.fill();
    g.strokeStyle = p.line; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(5, 3); g.lineTo(12, 9); g.stroke();
  });
  g.fillStyle = p.line; g.fillRect(-0.7, 3, 1.4, 10);
  g.save();
  g.shadowColor = p.cockpit; g.shadowBlur = 6;
  g.fillStyle = radial(g, 0, -5, 0.5, 6, [[0, '#ffffff'], [0.4, p.cockpit], [1, p.cockpitDark]]);
  g.beginPath(); g.ellipse(0, -3.5, 2.6, 5.5, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  g.fillStyle = '#1c2338'; g.fillRect(-3.5, 13.5, 3, 2); g.fillRect(0.5, 13.5, 3, 2);
}

function drawZip(g, f) {
  const flap = f ? 3 : -1;
  g.save();
  g.shadowColor = 'rgba(255,80,220,0.9)'; g.shadowBlur = 6;
  g.fillStyle = lin(g, -13, 0, 13, 0, [[0, '#ff4fd8'], [0.5, '#a03cff'], [1, '#ff4fd8']]);
  mirrored(g, () => {
    g.beginPath(); g.moveTo(5, -3); g.lineTo(13, -8 + flap); g.lineTo(11, 3 + flap * 0.5); g.lineTo(5, 3); g.closePath(); g.fill();
  });
  g.restore();
  g.save();
  g.shadowColor = 'rgba(60,230,255,1)'; g.shadowBlur = 10;
  g.fillStyle = radial(g, -2, -3, 1, 9, [[0, '#e8ffff'], [0.45, '#4fe6ff'], [1, '#0a7ea8']]);
  g.beginPath(); g.arc(0, 0, 7.5, 0, Math.PI * 2); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,130,235,0.95)'; g.lineWidth = 1.4;
  g.beginPath(); g.ellipse(0, 1, 11, 3, 0, 0, Math.PI); g.stroke();
  g.fillStyle = '#071a2a';
  g.beginPath(); g.arc(0, 2.5, 2.8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(0.7, 2, 1, 0, Math.PI * 2); g.fill();
}

function drawCrab(g, f) {
  const up = f ? -4 : 0;
  g.save();
  g.shadowColor = 'rgba(255,90,40,0.9)'; g.shadowBlur = 7;
  g.fillStyle = lin(g, 0, -10, 0, 6, [[0, '#ff2a4a'], [1, '#ff8a2a']]);
  mirrored(g, () => {
    g.beginPath(); g.moveTo(3, -4); g.lineTo(16, -10 + up); g.lineTo(14, -1 + up * 0.5); g.lineTo(5, 5); g.closePath(); g.fill();
  });
  g.restore();
  g.strokeStyle = 'rgba(255,225,130,0.65)'; g.lineWidth = 0.8;
  mirrored(g, () => { g.beginPath(); g.moveTo(4, -2); g.lineTo(14, -7 + up); g.stroke(); });
  g.save();
  g.shadowColor = 'rgba(255,170,40,0.9)'; g.shadowBlur = 6;
  g.fillStyle = radial(g, 0, -3, 1, 11, [[0, '#fff1b8'], [0.4, '#ffb43a'], [1, '#d4501a']]);
  g.beginPath(); g.ellipse(0, 0, 5.5, 10, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(120,30,0,0.55)'; g.lineWidth = 0.8;
  for (const y of [-6, -2.5]) { g.beginPath(); g.moveTo(-4.5, y); g.quadraticCurveTo(0, y + 1.6, 4.5, y); g.stroke(); }
  g.strokeStyle = '#ffe14a'; g.lineWidth = 1.3; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-2, 8); g.quadraticCurveTo(-4.5, 12, -1.5, 13.5);
  g.moveTo(2, 8); g.quadraticCurveTo(4.5, 12, 1.5, 13.5);
  g.stroke();
  g.fillStyle = '#fffbb0';
  g.beginPath(); g.arc(-2.2, 4, 1.3, 0, Math.PI * 2); g.arc(2.2, 4, 1.3, 0, Math.PI * 2); g.fill();
}

const PAL_WARDEN = { b0: '#f0d8ff', b1: '#8a3cff', b2: '#2c0870', claw: '#3dff8a', glow: 'rgba(170,90,255,0.95)' };
const PAL_WARDEN_HURT = { b0: '#d8f0ff', b1: '#3a8cff', b2: '#0a2370', claw: '#3dffe0', glow: 'rgba(90,170,255,0.95)' };
function drawWarden(g, f, p) {
  const cl = f ? 3 : 0;
  g.save();
  g.shadowColor = p.claw; g.shadowBlur = 6;
  g.strokeStyle = p.claw; g.lineWidth = 2.6; g.lineCap = 'round';
  mirrored(g, () => {
    g.beginPath(); g.moveTo(12, 4); g.quadraticCurveTo(21 + cl, 9, 16 - cl, 18); g.stroke();
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(14, -3); g.lineTo(20, -7 - cl); g.stroke();
    g.lineWidth = 2.6;
  });
  g.restore();
  g.save();
  g.shadowColor = p.glow; g.shadowBlur = 12;
  g.beginPath();
  g.moveTo(0, -13);
  g.bezierCurveTo(11, -13, 17, -5, 16, 3);
  g.bezierCurveTo(15, 10, 8, 13, 0, 14);
  g.bezierCurveTo(-8, 13, -15, 10, -16, 3);
  g.bezierCurveTo(-17, -5, -11, -13, 0, -13);
  g.closePath();
  g.fillStyle = radial(g, 0, -6, 2, 19, [[0, p.b0], [0.5, p.b1], [1, p.b2]]);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 3); g.moveTo(-14, 0); g.quadraticCurveTo(0, 6, 14, 0); g.stroke();
  mirrored(g, () => {
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(6, -3, 2.7, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#140022';
    g.beginPath(); g.arc(6.3, -2.6, 1.1, 0, Math.PI * 2); g.fill();
  });
  g.save();
  g.shadowColor = '#7ff'; g.shadowBlur = 8;
  g.fillStyle = radial(g, 0, 9, 0.5, 4.5, [[0, '#ffffff'], [0.5, '#77ffff'], [1, 'rgba(0,255,255,0)']]);
  g.beginPath(); g.arc(0, 9, 4.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

function buildSprites() {
  SPR = {
    ship: makeSprite(30, 34, g => drawShip(g, PAL_SHIP)),
    shipRed: makeSprite(30, 34, g => drawShip(g, PAL_SHIP_RED)),
    zip: [0, 1].map(f => makeSprite(30, 22, g => drawZip(g, f))),
    crab: [0, 1].map(f => makeSprite(34, 30, g => drawCrab(g, f))),
    warden: [0, 1].map(f => makeSprite(46, 36, g => drawWarden(g, f, PAL_WARDEN))),
    wardenHurt: [0, 1].map(f => makeSprite(46, 36, g => drawWarden(g, f, PAL_WARDEN_HURT))),
    laser: makeSprite(4, 18, g => {
      g.shadowColor = '#3ff0ff'; g.shadowBlur = 8;
      g.fillStyle = lin(g, 0, -9, 0, 9, [[0, '#ffffff'], [0.45, '#a8faff'], [1, 'rgba(60,200,255,0)']]);
      g.beginPath(); g.ellipse(0, 0, 1.7, 9, 0, 0, Math.PI * 2); g.fill();
    }, 8),
    orb: makeSprite(8, 8, g => {
      g.shadowColor = '#ff3a3a'; g.shadowBlur = 8;
      g.fillStyle = radial(g, 0, 0, 0, 4, [[0, '#ffffff'], [0.35, '#ffd0a0'], [0.7, '#ff4a3a'], [1, 'rgba(255,40,40,0)']]);
      g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
    }, 8),
  };
}

function drawSprite(s, x, y, ang = 0, scale = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  if (ang) ctx.rotate(ang);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(s.c, (-s.w * scale) / 2, (-s.h * scale) / 2, s.w * scale, s.h * scale);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Background                                                          */
/* ------------------------------------------------------------------ */
let stars = [];
let nebulae = [];
let bgH = 0;
function nebulaImg(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = radial(g, 64, 64, 0, 64, [[0, color], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(0, 0, 128, 128);
  return c;
}
function buildBackground() {
  if (Math.abs(bgH - L.H) < 1 && stars.length) return;
  bgH = L.H;
  stars = [];
  const tints = ['#ffffff', '#ffffff', '#cfe3ff', '#ffe6cf', '#d8d0ff'];
  const layers = [[70, 0.7, 16, 0.55], [40, 1.1, 38, 0.8], [16, 1.7, 80, 1]];
  for (const [n, size, sp, a] of layers) {
    const cnt = Math.round((n * L.H) / 700);
    for (let i = 0; i < cnt; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * L.H, size, sp, a, ph: Math.random() * 6, c: tints[(Math.random() * tints.length) | 0] });
    }
  }
  nebulae = [
    { img: nebulaImg('rgba(120,50,255,0.55)'), x: W * 0.2, y: L.H * 0.25, r: 220, sp: 4 },
    { img: nebulaImg('rgba(0,170,200,0.45)'), x: W * 0.85, y: L.H * 0.6, r: 260, sp: 6 },
    { img: nebulaImg('rgba(255,60,150,0.35)'), x: W * 0.4, y: L.H * 0.95, r: 200, sp: 5 },
  ];
}
function updateBackground(dt) {
  const k = game.state === 'over' ? 0.4 : 1;
  for (const s of stars) {
    s.y += s.sp * dt * k;
    if (s.y > L.H) { s.y -= L.H; s.x = Math.random() * W; }
  }
  for (const n of nebulae) {
    n.y += n.sp * dt * k;
    if (n.y - n.r > L.H) { n.y = -n.r; n.x = rand(0, W); }
  }
}
function drawBackground() {
  ctx.fillStyle = lin(ctx, 0, 0, 0, L.H, [[0, '#05040f'], [0.6, '#090824'], [1, '#0b0a1c']]);
  ctx.fillRect(0, 0, W, L.H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const n of nebulae) ctx.drawImage(n.img, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  ctx.restore();
  for (const s of stars) {
    const tw = 0.55 + 0.45 * Math.sin(game.anim * 2.5 + s.ph * 3);
    ctx.globalAlpha = s.a * tw;
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x, s.y, s.size, s.size * (1 + s.sp / 80));
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Sound (synthesized)                                                 */
/* ------------------------------------------------------------------ */
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Music: 16th-note step sequencer. chords[bar] = [root, third, fifth] (MIDI).
// lead = [[bar, step, note, lengthInSteps], ...]
const TRACKS = {
  main: {
    bpm: 126, kick: [0, 8, 11], leadLoops: [true, false],
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
             [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]],
    lead: [
      [0, 0, 76, 4], [0, 4, 72, 2], [0, 6, 74, 2], [0, 8, 76, 4], [0, 12, 79, 4],
      [1, 0, 77, 6], [1, 6, 76, 2], [1, 8, 74, 4], [1, 12, 72, 4],
      [2, 0, 72, 4], [2, 4, 74, 2], [2, 6, 76, 2], [2, 8, 79, 6], [2, 14, 76, 2],
      [3, 0, 74, 8], [3, 8, 71, 4], [3, 12, 74, 4],
      [4, 0, 76, 4], [4, 4, 81, 4], [4, 8, 79, 2], [4, 10, 77, 2], [4, 12, 76, 4],
      [5, 0, 77, 4], [5, 4, 76, 2], [5, 6, 74, 2], [5, 8, 72, 4], [5, 12, 69, 4],
      [6, 0, 71, 4], [6, 4, 74, 4], [6, 8, 79, 4], [6, 12, 77, 4],
      [7, 0, 76, 8], [7, 8, 80, 4], [7, 12, 83, 4],
    ],
  },
  bonus: {
    bpm: 148, kick: [0, 4, 8, 12], leadLoops: [true],
    chords: [[48, 52, 55], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    lead: [
      [0, 0, 72, 2], [0, 2, 76, 2], [0, 4, 79, 2], [0, 6, 84, 2], [0, 8, 79, 2], [0, 10, 76, 2], [0, 12, 79, 4],
      [1, 0, 81, 2], [1, 2, 79, 2], [1, 4, 76, 2], [1, 6, 72, 2], [1, 8, 76, 4], [1, 12, 72, 4],
      [2, 0, 77, 2], [2, 2, 81, 2], [2, 4, 84, 4], [2, 8, 81, 2], [2, 10, 77, 2], [2, 12, 81, 4],
      [3, 0, 79, 6], [3, 6, 77, 2], [3, 8, 76, 2], [3, 10, 74, 2], [3, 12, 71, 4],
    ],
  },
};
for (const tr of Object.values(TRACKS)) {
  tr.bars = tr.chords.length;
  tr.len = tr.bars * 16 * tr.leadLoops.length;
  tr.leadAt = {};
  for (const [bar, st, n, l] of tr.lead) tr.leadAt[bar * 16 + st] = [n, l];
}

const MUSIC_VOL = 0.55;
const Snd = {
  ac: null, master: null, sfx: null, musicBus: null, noiseBuf: null,
  muted: store.get('novaswarm.muted', false),
  musicOn: store.get('novaswarm.music', true),
  style: store.get('novaswarm.sndstyle', 'retro'),
  mus: { playing: false, track: null, step: 0, next: 0 },
  unlock() {
    if (!this.ac) {
      try {
        // iOS: play through the speaker even when the ring/silent switch is on.
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
        else this.iosSilentLoop();
        const AC = window.AudioContext || window.webkitAudioContext;
        const ac = this.ac = new AC();
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4;
        comp.attack.value = 0.003; comp.release.value = 0.2;
        comp.connect(ac.destination);
        this.master = ac.createGain();
        this.master.gain.value = this.muted ? 0 : 0.6;
        this.master.connect(comp);
        this.sfx = ac.createGain();
        this.sfx.gain.value = 1;
        this.sfx.connect(this.master);
        // "heavy" bus: soft saturation adds harmonics so low thumps still
        // come through small phone speakers that can't play deep bass.
        const ws = ac.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
        ws.curve = curve; ws.oversample = '2x';
        this.heavy = ac.createGain();
        this.heavy.gain.value = 0.9;
        const hOut = ac.createGain();
        hOut.gain.value = 0.75;
        this.heavy.connect(ws).connect(hOut).connect(this.sfx);
        const mf = ac.createBiquadFilter();
        mf.type = 'lowpass'; mf.frequency.value = 4200; mf.Q.value = 0.3;
        mf.connect(this.master);
        this.musicBus = ac.createGain();
        this.musicBus.gain.value = 0;
        this.musicBus.connect(mf);
        const len = ac.sampleRate;
        this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.initRetro();
      } catch (e) { this.ac = null; }
    }
    if (this.silent && this.silent.paused) this.silent.play().catch(() => {});
    if (this.ac && this.ac.state !== 'running') this.ac.resume().catch(() => {});
  },
  // Older iOS: a looping silent <audio> switches the page to the "playback"
  // audio session, so Web Audio is no longer muted by the silent switch.
  iosSilentLoop() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios || this.silent) return;
    const n = 4000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true);
    v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    const a = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
    a.loop = true; a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny');
    this.silent = a;
  },
  suspend(hidden) {
    if (!this.ac) return;
    if (hidden) { this.ac.suspend().catch(() => {}); if (this.silent) this.silent.pause(); }
    else this.unlock();
  },
  toggle() {
    this.muted = !this.muted;
    store.set('novaswarm.muted', this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
  },
  toggleStyle() {
    this.style = this.style === 'retro' ? 'modern' : 'retro';
    store.set('novaswarm.sndstyle', this.style);
  },
  toggleMusic() {
    this.musicOn = !this.musicOn;
    store.set('novaswarm.music', this.musicOn);
  },

  /* ---- building blocks ---- */
  tone(f, d, type = 'square', vol = 0.08, to = 0, delay = 0, dest = this.sfx, attack = 0) {
    if (!this.ac) return null;
    const t = this.ac.currentTime + delay;
    return this.toneAt(t, f, d, type, vol, to, dest, attack);
  },
  toneAt(t, f, d, type, vol, to, dest, attack = 0, detune = 0) {
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    if (attack) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
    } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.03);
    return o;
  },
  noise(d, vol = 0.2, f0 = 2000, f1 = 120, delay = 0, type = 'lowpass', dest = this.sfx, q = 0.8) {
    if (!this.ac) return;
    this.noiseAt(this.ac.currentTime + delay, d, vol, f0, f1, type, dest, q);
  },
  noiseAt(t, d, vol, f0, f1, type, dest, q = 0.8) {
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const fl = this.ac.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(fl).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + d + 0.03);
  },
  kickAt(t, vol, dest) {
    this.toneAt(t, 160, 0.16, 'sine', vol, 42, dest);
    this.toneAt(t, 900, 0.02, 'triangle', vol * 0.25, 200, dest);
  },
  snareAt(t, vol, dest) {
    this.noiseAt(t, 0.14, vol, 2600, 1200, 'bandpass', dest, 0.7);
    this.toneAt(t, 210, 0.08, 'triangle', vol * 0.6, 150, dest);
  },
  hatAt(t, vol, dest) { this.noiseAt(t, 0.035, vol, 9000, 7000, 'highpass', dest); },
  crash(delay, vol = 0.12) { this.noise(1.0, vol, 9000, 4000, delay, 'highpass'); },

  /* ---- sound effects ---- */
  shoot() {
    const j = 1 + (Math.random() - 0.5) * 0.08;
    this.tone(2100 * j, 0.09, 'square', 0.022, 520);
    this.tone(1050 * j, 0.13, 'sawtooth', 0.02, 180);
    this.tone(190, 0.07, 'sine', 0.13, 65);
    this.noise(0.05, 0.05, 7000, 2500, 0, 'highpass');
  },
  hit() {
    this.tone(1250, 0.09, 'square', 0.04, 1900);
    this.tone(640, 0.16, 'triangle', 0.09, 400);
    this.tone(1720, 0.12, 'sine', 0.05, 0, 0.01);
    this.noise(0.08, 0.14, 5200, 1600, 0, 'bandpass', this.sfx, 2);
  },
  // Rolling triple thump ("boom-boom-boom"), lower and heavier for big enemies.
  boom(type) {
    const p = { zip: 1.15, crab: 1, warden: 0.8, traitor: 0.75 }[type] || 1;
    const H = this.heavy;
    this.noise(0.05, 0.2, 6000, 2000, 0, 'highpass');
    this.noise(0.9 / p, 0.4, 1500 * p, 50, 0, 'lowpass', H);
    [0, 0.085, 0.18].forEach((dt, i) => {
      const v = [1, 0.72, 0.5][i];
      const f = 140 * p * (1 - i * 0.12);
      this.tone(f, 0.38, 'sine', 0.55 * v, 30, dt, H);
      this.tone(f / 2, 0.3, 'triangle', 0.3 * v, 28, dt, H);
      if (i) this.noise(0.28, 0.3 * v, 1000 * p, 70, dt, 'lowpass', H);
    });
  },
  playerDie() {
    this.noise(0.08, 0.3, 8000, 3000, 0, 'highpass');
    this.noise(1.4, 0.4, 2200, 50);
    this.tone(130, 0.7, 'sine', 0.3, 30);
    this.tone(620, 1.1, 'sawtooth', 0.06, 40);
    this.tone(640, 1.1, 'sawtooth', 0.05, 45, 0.02);
  },
  dive() { this.tone(950, 0.4, 'sine', 0.035, 240); this.tone(960, 0.4, 'triangle', 0.02, 250, 0.03); },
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
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.3);
    g.gain.setValueAtTime(0.1, t + 3.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.7);
    o.connect(g).connect(this.sfx);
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
  // brass-like stab: detuned saws + a square an octave up
  stab(notes, delay, d, vol = 0.035) {
    for (const n of notes) {
      this.tone(midi(n), d, 'sawtooth', vol, 0, delay, this.sfx, 0.01);
      this.tone(midi(n) * 1.004, d, 'sawtooth', vol * 0.8, 0, delay, this.sfx, 0.01);
    }
    this.tone(midi(notes[0] - 12), d, 'triangle', vol * 3, 0, delay, this.sfx, 0.01);
  },
  drumHit(delay, vol = 0.5) {
    if (!this.ac) return;
    this.kickAt(this.ac.currentTime + delay, vol, this.sfx);
  },
  // Played at the start of every normal stage (game start has its own jingle).
  stageStart() {
    [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 0.12, 'square', 0.035, 0, i * 0.055));
    this.stab([67, 72, 76], 0.42, 0.16);
    this.drumHit(0.42);
    this.stab([69, 74, 77], 0.62, 0.16);
    this.drumHit(0.62);
    this.stab([72, 76, 79, 84], 0.86, 0.9, 0.04);
    this.drumHit(0.86, 0.6);
    this.crash(0.86);
  },
  jingle() {
    const seq = [
      [67, 0.12], [72, 0.12], [76, 0.12], [79, 0.24], [0, 0.06],
      [77, 0.12], [76, 0.12], [74, 0.12], [76, 0.18], [72, 0.12],
      [74, 0.12], [77, 0.12], [81, 0.12], [79, 0.42],
    ];
    let t = 0;
    for (const [n, d] of seq) {
      if (n) {
        this.tone(midi(n), d * 0.95, 'square', 0.045, 0, t);
        this.tone(midi(n) * 1.005, d * 0.95, 'sawtooth', 0.02, 0, t);
        this.tone(midi(n - 12), d * 0.95, 'triangle', 0.08, 0, t);
      }
      t += d;
    }
    [0, 0.36, 0.72, 1.08, 1.44].forEach((dt) => this.drumHit(dt, 0.4));
    this.stab([67, 72, 76, 79], t - 0.42, 0.8, 0.03);
    this.crash(t - 0.42);
  },
  challenge() {
    [72, 74, 76, 79, 76, 79, 84].forEach((n, i) => {
      this.tone(midi(n), 0.14, 'triangle', 0.1, 0, i * 0.12);
      this.tone(midi(n + 12), 0.1, 'square', 0.025, 0, i * 0.12);
      if (i % 2 === 0) this.drumHit(i * 0.12, 0.35);
    });
    this.stab([72, 76, 79, 84], 0.84, 0.9, 0.035);
    this.crash(0.84);
  },
  gameOver() {
    [523, 494, 440, 392, 349, 330, 294, 262].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.1, 0, i * 0.22));
  },

  /* ---- background music ---- */
  // Called every frame; schedules notes a little ahead of time.
  music(want, name) {
    if (!this.ac) return;
    const m = this.mus, bus = this.musicBus.gain;
    const t = this.ac.currentTime;
    want = want && this.musicOn && this.style === 'modern' && this.ac.state === 'running';
    const track = TRACKS[name];
    if (want && (!m.playing || m.track !== track)) {
      m.playing = true; m.track = track; m.step = 0; m.next = t + 0.08;
      bus.cancelScheduledValues(t);
      bus.setValueAtTime(bus.value, t);
      bus.linearRampToValueAtTime(MUSIC_VOL, t + 0.5);
    } else if (!want && m.playing) {
      m.playing = false;
      bus.cancelScheduledValues(t);
      bus.setValueAtTime(bus.value, t);
      bus.linearRampToValueAtTime(0, t + 0.3);
    }
    if (!m.playing) return;
    if (m.next < t - 0.3) m.next = t + 0.05; // fell behind (tab was throttled)
    const spb = 60 / track.bpm / 4;
    while (m.next < t + 0.2) {
      this.musicStep(track, m.step, m.next, spb);
      m.step = (m.step + 1) % track.len;
      m.next += spb;
    }
  },
  musicStep(tr, step, t, spb) {
    const out = this.musicBus;
    const s = step % 16;
    const barAbs = Math.floor(step / 16);
    const bar = barAbs % tr.bars;
    const loop = Math.floor(barAbs / tr.bars);
    const ch = tr.chords[bar];
    // drums
    if (tr.kick.includes(s)) this.kickAt(t, 0.5, out);
    if (s === 4 || s === 12) this.snareAt(t, 0.22, out);
    if (s % 2 === 1) this.hatAt(t, s % 4 === 3 ? 0.07 : 0.045, out);
    // bass: eighth notes, root with octave jumps
    if (s % 2 === 0) {
      const n = ch[0] - 12 + (s % 8 === 6 ? 12 : 0);
      this.toneAt(t, midi(n), spb * 1.7, 'sawtooth', 0.09, 0, out, 0.005);
      this.toneAt(t, midi(n), spb * 1.7, 'triangle', 0.16, 0, out, 0.005);
    }
    // arpeggio
    const an = ch[[0, 1, 2, 1][s % 4]] + 12 + (s >= 8 ? 12 : 0);
    this.toneAt(t, midi(an), spb * 0.9, 'square', 0.022, 0, out);
    // pad on each bar
    if (s === 0) for (const n of ch) this.toneAt(t, midi(n), spb * 15, 'triangle', 0.03, 0, out, 0.15);
    // lead melody (on alternate loops for 'main' to give it room to breathe)
    if (tr.leadLoops[loop % tr.leadLoops.length]) {
      const ld = tr.leadAt[bar * 16 + s];
      if (ld) {
        const d = ld[1] * spb * 0.95;
        this.toneAt(t, midi(ld[0]), d, 'square', 0.045, 0, out, 0.01);
        this.toneAt(t, midi(ld[0]), d, 'sawtooth', 0.02, 0, out, 0.01, 7);
      }
    }
  },
};

/* Retro sound style: imitates the *kind* of hardware 80s arcade boards used
   (32-step 4-bit wavetables, 1-bit noise, pitch and volume updated 60 times a
   second). All melodies here are original. */
const RETRO_TABLES = {
  pulse: Array.from({ length: 32 }, (_, i) => (i < 8 ? 15 : 0)),
  square: Array.from({ length: 32 }, (_, i) => (i < 16 ? 15 : 0)),
  tri: Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i)),
  saw: Array.from({ length: 32 }, (_, i) => i >> 1),
  bell: Array.from({ length: 32 }, (_, i) => {
    const x = (i / 32) * Math.PI * 2;
    return Math.round(7.5 + 7.5 * (0.65 * Math.sin(x) + 0.35 * Math.sin(3 * x)));
  }),
};

Object.assign(Snd, {
  initRetro() {
    const ac = this.ac;
    this.waves = {};
    // Fourier series of the stair-stepped table, as a 4-bit DAC would output it.
    for (const [name, tbl] of Object.entries(RETRO_TABLES)) {
      const N = tbl.length, M = N * 16, H = 96;
      const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
      for (let k = 1; k <= H; k++) {
        let a = 0, b = 0;
        for (let j = 0; j < M; j++) {
          const v = (tbl[(j / 16) | 0] - 7.5) / 7.5, ph = (2 * Math.PI * k * j) / M;
          a += v * Math.cos(ph); b += v * Math.sin(ph);
        }
        re[k] = (a * 2) / M; im[k] = (b * 2) / M;
      }
      this.waves[name] = ac.createPeriodicWave(re, im);
    }
    // 1-bit LFSR noise, clocked at ~12 kHz at playbackRate 1
    const len = ac.sampleRate, hold = Math.max(1, Math.round(ac.sampleRate / 12000));
    this.lfsrBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.lfsrBuf.getChannelData(0);
    let r = 1, v = 1;
    for (let i = 0; i < len; i++) {
      if (i % hold === 0) { const bit = (r ^ (r >> 1)) & 1; r = (r >> 1) | (bit << 14); v = r & 1 ? 1 : -1; }
      d[i] = v;
    }
  },
  // One voice with pitch and 4-bit volume stepped at 60 Hz.
  // sus: level the note decays to before it is cut (0 = full decay).
  rAt(t, f, d, wave = 'pulse', vol = 0.08, to = 0, sus = 0, vib = 0) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain();
    o.setPeriodicWave(this.waves[wave]);
    const n = Math.max(1, Math.round(d * 60));
    for (let i = 0; i <= n; i++) {
      const tt = t + i / 60, k = i / n;
      let fr = to ? f * Math.pow(to / f, k) : f;
      if (vib) fr *= 1 + vib * (i % 4 < 2 ? 1 : -1);
      o.frequency.setValueAtTime(fr, tt);
      const lv = Math.round(15 * (sus + (1 - sus) * (1 - k))) / 15;
      g.gain.setValueAtTime(i === n ? 0 : vol * lv, tt);
    }
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + d + 0.02);
  },
  r(f, d, wave, vol, to, delay = 0, sus = 0, vib = 0) {
    this.rAt(this.ac.currentTime + delay, f, d, wave, vol, to, sus, vib);
  },
  // 1-bit noise; lowering playbackRate gives the classic descending crunch.
  rNoise(d, vol, r0, r1, delay = 0) {
    const ac = this.ac, t = ac.currentTime + delay;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = this.lfsrBuf; src.loop = true;
    const n = Math.max(1, Math.round(d * 60));
    for (let i = 0; i <= n; i++) {
      const tt = t + i / 60, k = i / n;
      src.playbackRate.setValueAtTime(r0 * Math.pow(r1 / r0, k), tt);
      g.gain.setValueAtTime(i === n ? 0 : vol * Math.round(15 * (1 - k)) / 15, tt);
    }
    src.connect(g).connect(this.sfx);
    src.start(t, Math.random());
    src.stop(t + d + 0.02);
  },
  // Plays [midi, steps] lists; 0 = rest.
  rSeq(notes, step, wave, vol, delay = 0, sus = 0.55, oct = 0) {
    let t = delay;
    for (const [n, len] of notes) {
      if (n) this.r(midi(n + oct), len * step * 0.95, wave, vol, 0, t, sus);
      t += len * step;
    }
    return t;
  },
});

const RETRO = {
  shoot() {
    this.r(1500, 0.12, 'pulse', 0.06, 260);
    this.rNoise(0.04, 0.05, 1, 0.6);
  },
  hit() {
    this.r(990, 0.05, 'square', 0.07);
    this.r(1480, 0.07, 'square', 0.06, 0, 0.05);
  },
  boom(type) {
    const big = type === 'warden' || type === 'traitor';
    const d = big ? 0.55 : 0.38;
    this.rNoise(d, 0.32, 0.9, big ? 0.08 : 0.12);
    this.r(big ? 150 : 200, d * 0.7, 'tri', 0.22, 40);
  },
  playerDie() {
    this.rNoise(1.5, 0.35, 0.55, 0.04);
    for (let i = 0; i < 8; i++) this.r(900 - i * 95, 0.11, 'saw', 0.06, 700 - i * 80, i * 0.1);
  },
  dive() { this.r(1250, 0.55, 'bell', 0.05, 260, 0, 0.4, 0.03); },
  beam() {
    // shimmering arpeggio for the capture beam
    for (let i = 0; i < 44; i++) this.r(midi([67, 71, 74, 79][i % 4]), 0.07, 'bell', 0.045, 0, i * 0.075, 0.6, 0.02);
  },
  capture() { this.rSeq([[84, 1], [80, 1], [77, 1], [73, 1], [70, 1], [67, 3]], 0.12, 'square', 0.06); },
  rescue() { this.rSeq([[72, 1], [76, 1], [79, 1], [84, 1], [79, 1], [84, 1], [88, 3]], 0.075, 'pulse', 0.07); },
  extra() {
    for (let k = 0; k < 2; k++) this.rSeq([[84, 1], [88, 1], [91, 1], [96, 1]], 0.05, 'pulse', 0.06, k * 0.22, 0.3);
  },
  stageStart() {
    this.rSeq([[69, 1], [74, 1], [78, 1], [81, 2], [78, 1], [81, 1], [86, 5]], 0.085, 'pulse', 0.07);
    this.rSeq([[50, 4], [45, 3], [50, 5]], 0.085, 'tri', 0.16, 0, 0.7);
  },
  jingle() {
    const lead = [[74, 1], [78, 1], [81, 1], [86, 3], [0, 1], [85, 1], [83, 1], [81, 1], [83, 2], [79, 2],
                  [81, 1], [78, 1], [76, 1], [78, 1], [74, 4]];
    this.rSeq(lead, 0.1, 'pulse', 0.065);
    this.rSeq(lead, 0.1, 'bell', 0.03, 0.02, 0.55, -12);
    this.rSeq([[50, 6], [45, 4], [43, 4], [45, 4], [50, 4]], 0.1, 'tri', 0.16, 0, 0.7);
  },
  challenge() {
    this.rSeq([[76, 1], [79, 1], [84, 1], [79, 1], [84, 1], [88, 1], [91, 4]], 0.09, 'pulse', 0.07);
    this.rSeq([[48, 3], [55, 3], [48, 4]], 0.09, 'tri', 0.16, 0, 0.7);
  },
  gameOver() {
    this.rSeq([[81, 2], [77, 2], [74, 2], [73, 2], [74, 6]], 0.16, 'bell', 0.07);
    this.rSeq([[50, 4], [46, 4], [45, 2], [38, 4]], 0.16, 'tri', 0.16, 0, 0.7);
  },
};
for (const k of Object.keys(RETRO)) {
  const modern = Snd[k];
  Snd[k] = function (...a) {
    if (!this.ac) return;
    return (this.style === 'retro' ? RETRO[k] : modern).apply(this, a);
  };
}

/* ------------------------------------------------------------------ */
/* Paths                                                               */
/* ------------------------------------------------------------------ */
function buildPath(pts) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    for (let s = 0; s < 12; s++) {
      const t = s / 12, t2 = t * t, t3 = t2 * t;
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

// Path designs are authored on a 224 x 258 grid (258 = player line) and mapped to the world.
const mapPts = pts => pts.map(([x, y]) => [
  (x / 224) * W,
  y < 0 ? y * 1.8 : y >= 288 ? L.H + 40 : (y / 258) * L.playerY,
]);
const mirror = pts => pts.map(([x, y]) => [224 - x, y]);
const pathFrom = pts => buildPath(mapPts(pts));

const ENTRY_A = [[100,-12],[100,30],[80,80],[40,130],[30,170],[50,200],[85,195],[100,165],[90,140]];
const ENTRY_B = [[-12,250],[30,230],[80,200],[112,160],[110,120],[85,100],[60,115],[60,145],[80,160]];
const CH_A = [[-12,60],[40,70],[90,110],[120,170],[110,215],[80,225],[60,195],[80,160],[140,140],[190,170],[240,230]];
const CH_B = [[112,-12],[112,60],[90,110],[50,130],[30,110],[45,80],[80,90],[112,140],[112,200],[100,300]];
const CH_C = [[-12,240],[50,200],[100,150],[130,100],[110,60],[80,60],[70,90],[100,120],[170,110],[240,60]];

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
  shake: 0, sens: store.get('novaswarm.sens', 1.8), dragDist: 0,
};
const player = { x: W / 2, y: 600, state: 'dead', dual: false, respawnT: 0, fireCD: 0 };
const form = { t: 0, bt: 0, mix: 0 };
let enemies = [], pBullets = [], eBullets = [], particles = [], rings = [], popups = [];

const HALF_GAP = 15.5; // dual ships sit at x ± HALF_GAP
const HB = { zip: [12, 10], crab: [14, 11], warden: [17, 14], traitor: [13, 14] };

const slotX = col => {
  const sway = Math.sin(form.t * 1.1) * 22 * (1 - form.mix);
  const spread = 1 + 0.11 * Math.sin(form.bt * 1.6) * form.mix;
  return W / 2 + (col - 4.5) * 30 * spread + sway;
};
const slotY = row => L.formY + row * 28 * (1 + 0.09 * Math.sin(form.bt * 1.6) * form.mix);

const stageK = () => Math.min(game.stage, 24);
const entrySpeed = () => Math.min(280 + stageK() * 6, 420);
const diveSpeed = () => Math.min(210 + stageK() * 9, 400);
const shotCount = () => Math.min(1 + Math.floor(stageK() / 3), 4);

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */
function toTitle() {
  game.state = 'title'; game.stateT = 0; game.paused = false;
  enemies = []; pBullets = []; eBullets = []; particles = []; rings = []; popups = [];
  game.msg = null; game.rescue = null;
}

function startGame() {
  Snd.unlock();
  Object.assign(game, {
    score: 0, lives: 3, nextExtra: 20000, stage: 0, shots: 0, hits: 0,
    rescue: null, msg: null, paused: false,
  });
  player.dual = false;
  particles = []; rings = []; popups = [];
  spawnPlayer();
  nextStage();
  Snd.jingle();
}

function spawnPlayer() {
  player.x = W / 2;
  player.y = L.playerY;
  player.state = 'alive';
  player.fireCD = 0;
}

function nextStage() {
  game.stage++;
  enemies = []; eBullets = []; pBullets = []; game.spawnQ = [];
  game.elapsed = 0; game.diveT = 2.5;
  form.t = 0; form.bt = 0; form.mix = 0;
  game.challenge = game.stage % 4 === 3;
  game.chHits = 0; game.chBonusGiven = false; game.groups = {};
  game.state = 'intro'; game.stateT = 0;
  if (game.challenge) { Snd.challenge(); buildChallenge(); }
  else { if (game.stage > 1) Snd.stageStart(); buildStage(); }
  game.spawnQ.sort((a, b) => a.t - b.t);
}

// Waves (groups of 8) start at least 3 s apart, so the start time identifies the group.
function queue(t, type, col, row, path, speed) {
  const g = Math.floor(t / 3);
  game.groups[g] = game.groups[g] || { total: 0, killed: 0, broken: false };
  game.groups[g].total++;
  game.spawnQ.push({ t, type, col, row, path, speed, g });
}

// Destroying a whole group before it settles (or, in a bonus stage, before it
// flies off) pays 1000 / 1500 / 2000 / 3000, rising every two bonus stages.
function groupBonus() {
  const tier = Math.min(3, Math.floor(Math.floor(game.stage / 4) / 2));
  return [1000, 1500, 2000, 3000][tier];
}
function groupEscaped(e) {
  const g = game.groups[e.grp];
  if (g) g.broken = true;
}
function groupKill(e) {
  const g = game.groups[e.grp];
  if (!g || g.broken || !e.entering) return;
  g.killed++;
  if (g.killed < g.total) return;
  const pts = groupBonus();
  addScore(pts);
  popups.push({ x: clamp(e.x, 70, W - 70), y: e.y, text: '전멸 보너스 ' + pts, t: 1.8, big: true });
  Snd.extra();
}

function buildStage() {
  const flip = game.stage % 2 === 0;
  const PA = pathFrom(ENTRY_A), PAm = pathFrom(mirror(ENTRY_A));
  const PB = pathFrom(ENTRY_B), PBm = pathFrom(mirror(ENTRY_B));
  const A = flip ? PAm : PA, Am = flip ? PA : PAm;
  const B = flip ? PBm : PB, Bm = flip ? PB : PBm;
  const sp = entrySpeed();
  const iv = 0.12;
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
  const CA = pathFrom(CH_A), CAm = pathFrom(mirror(CH_A));
  const CB = pathFrom(CH_B), CBm = pathFrom(mirror(CH_B));
  const CC = pathFrom(CH_C), CCm = pathFrom(mirror(CH_C));
  const types = ['zip', 'crab', 'zip', 'warden', 'crab'];
  const sets = [[CA, CAm], [CB, null], [CC, CCm], [CAm, null], [CB, CBm]];
  const sp = Math.min(300 + k * 15, 420);
  sets.forEach(([p1, p2], g) => {
    const t0 = g * 3.4;
    const ty = types[(g + k) % types.length];
    for (let i = 0; i < 8; i++) {
      if (p2) queue(t0 + (i >> 1) * 0.15, ty, 0, 0, i % 2 ? p2 : p1, sp);
      else queue(t0 + i * 0.15, ty, 0, 0, p1, sp);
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
    grp: q.g, captive: null, beamT: 0, beamLen: 0, dead: false, chal: game.challenge, flash: 0,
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
    game.msg = { text: '보너스 기체 +1', color: '#5dff9a', t: 1.6 };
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
  const x = e.x, y = e.y, PY = L.playerY;
  const pts = [[x, y], [x + dir * 13, y - 19], [x + dir * 35, y - 22], [x + dir * 48, y - 3], [x + dir * 42, y + 26]];
  if (e.type === 'zip') {
    pts.push([(x + px) / 2 + dir * 16, PY * 0.48], [px - dir * 42, PY * 0.64], [px + dir * 42, PY * 0.8], [px - dir * 20, PY * 0.95], [px + dir * 26, L.H + 40]);
  } else if (e.type === 'crab') {
    pts.push([px + dir * 32, PY * 0.52], [px - dir * 16, PY * 0.74], [px - dir * 64, PY * 0.88], [px - dir * 35, PY * 0.98], [px + dir * 13, PY * 0.93], [px + dir * 55, L.H + 40]);
  } else {
    pts.push([px + dir * 22, PY * 0.56], [px, PY * 0.82], [px - dir * 35, L.H + 40]);
  }
  for (let i = 1; i < pts.length - 1; i++) pts[i][0] = clamp(pts[i][0], 14, W - 14);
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
  const tx = clamp(player.x, 40, W - 40);
  const by = L.playerY - 190;
  setPath(e, buildPath([
    [e.x, e.y], [e.x + dir * 16, e.y - 19], [e.x + dir * 38, e.y - 6], [e.x + dir * 29, e.y + 48],
    [(e.x + tx) / 2, by - 60], [tx, by - 15], [tx, by],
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
  const px = clamp(player.x + rand(-40, 40), 24, W - 24);
  if (e.type === 'warden') {
    const canBeam = !e.captive && !player.dual && !game.rescue && game.lives > 0 &&
      !enemies.some(o => o.captive || o.state === 'toBeam' || o.state === 'beam' || o.state === 'carry');
    if (canBeam && Math.random() < 0.5) { startBeamDive(e); return; }
    startDive(e, px, dir);
    enemies
      .filter(o => o.state === 'form' && o.type === 'crab' && o.row === 1 && Math.abs(o.col - e.col) <= 1)
      .slice(0, 2)
      .forEach(o => startDive(o, clamp(px + (o.col - e.col) * 26, 24, W - 24), dir));
  } else {
    startDive(e, px, dir);
  }
}

function maybeShoot(e, dt) {
  if (e.shots > 0 && player.state === 'alive' && e.y > L.formY - 10 && e.y < L.playerY - 130 && Math.random() < dt * 2.0) {
    e.shots--;
    const sp = 240 + stageK() * 8;
    const t = (player.y - e.y) / sp;
    const vx = clamp((player.x - e.x) / t, -130, 130);
    eBullets.push({ x: e.x, y: e.y + 10, vx, vy: sp });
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
  if (e.flash > 0) e.flash -= dt;
  switch (e.state) {
    case 'enter':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.chal) { e.dead = true; groupEscaped(e); }
        else e.state = 'toSlot';
      }
      break;
    case 'toSlot': {
      const tx = slotX(e.col), ty = slotY(e.row);
      const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
      const step = Math.max(150, e.speed * 0.9) * dt;
      if (dist <= step + 0.5) { e.x = tx; e.y = ty; e.state = 'form'; if (e.entering) groupEscaped(e); e.entering = false; }
      else { e.x += (dx / dist) * step; e.y += (dy / dist) * step; }
      break;
    }
    case 'form':
      e.x = slotX(e.col); e.y = slotY(e.row);
      break;
    case 'dive':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.type === 'traitor') e.dead = true;
        else { e.state = 'toSlot'; e.x = slotX(e.col); e.y = -30; }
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
          !game.rescue && Math.abs(player.x - e.x) < 26) {
        capturePlayer(e);
      } else if (e.beamT >= T3) {
        const dir = e.x < W / 2 ? 1 : -1;
        setPath(e, buildPath([[e.x, e.y], [e.x, e.y + 80], [e.x + dir * 50, L.H + 40]]), 'dive', diveSpeed());
      }
      break;
    }
    case 'carry':
      e.beamLen = 1;
      if (e.captive && e.captive.state === 'held') { e.state = 'toSlot'; e.speed = 130; }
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
      c.y -= 90 * dt;
      c.x += (e.x - c.x) * Math.min(1, dt * 3);
      if (c.y <= e.y - 26) {
        c.state = 'held';
        player.state = 'dead';
        player.respawnT = 3;
        game.msg = { text: '기체를 빼앗겼다!', color: '#ff4a5c', t: 3 };
      }
    } else {
      c.x = e.x + 26 * Math.sin(e.ang);
      c.y = e.y - 26 * Math.cos(e.ang);
    }
  }
}

function explode(x, y, colors, n = 22, spd = 140, life = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rand(spd * 0.25, spd);
    const l = rand(life * 0.4, life);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l,
      c: colors[(Math.random() * colors.length) | 0], w: rand(1, 2.4),
    });
  }
  rings.push({ x, y, r: 4, max: spd * 0.32, t: 0, life: 0.35, c: colors[0] });
}

const ENEMY_COLORS = {
  zip: ['#5feaff', '#ff6fe0', '#ffffff'],
  crab: ['#ffb43a', '#ff3a4a', '#fff2a0'],
  warden: ['#b06cff', '#3dff8a', '#ffffff'],
  traitor: ['#ff3a4a', '#ffd23f', '#ffffff'],
};

function hitEnemy(e) {
  game.hits++;
  if (e.hp > 1) { e.hp--; e.flash = 0.12; Snd.hit(); return; }
  e.dead = true;
  const diving = e.state !== 'form' && !e.entering;
  const table = { zip: [50, 100], crab: [80, 160], warden: [150, 400], traitor: [1000, 1000] };
  let pts = table[e.type][diving ? 1 : 0];
  if (e.type === 'warden' && diving && e.captive) pts = 800;
  if (e.chal) { pts = 100; game.chHits++; }
  if (diving && !e.chal) popups.push({ x: e.x, y: e.y, text: String(pts), t: 1 });
  addScore(pts);
  groupKill(e);
  explode(e.x, e.y, ENEMY_COLORS[e.type], e.type === 'warden' ? 34 : 24, e.type === 'warden' ? 190 : 150);
  game.shake = Math.max(game.shake, e.type === 'warden' ? 4 : 2);
  Snd.boom(e.type);

  const c = e.captive;
  if (!c) return;
  if (c.state === 'rising') {
    // The captor fell before the beam finished: the fighter escapes.
    player.state = 'alive';
    player.x = clamp(c.x, 16, W - 16);
    game.lives++;
  } else if (e.state === 'form') {
    // The captured fighter turns hostile and dives at the player.
    const dir = c.x < W / 2 ? 1 : -1;
    const px = clamp(player.x, 24, W - 24);
    enemies.push({
      type: 'traitor', col: 0, row: 0, x: c.x, y: c.y, ang: Math.PI, state: 'dive', entering: false,
      path: buildPath([[c.x, c.y], [c.x, c.y - 16], [c.x + dir * 32, c.y + 32], [px, L.playerY * 0.75], [px + dir * 50, L.H + 40]]),
      d: 0, pi: 0, speed: diveSpeed() + 40, hp: 1, shots: 2, captive: null, beamT: 0, beamLen: 0, dead: false, chal: false, flash: 0,
    });
  } else {
    game.rescue = { x: c.x, y: c.y, t: 0 };
    game.msg = { text: '기체 구출 성공!', color: '#5feaff', t: 2 };
    Snd.rescue();
  }
}

function playerShips() {
  return player.dual
    ? [{ x: player.x - HALF_GAP, side: -1 }, { x: player.x + HALF_GAP, side: 1 }]
    : [{ x: player.x, side: 0 }];
}

function killShip(side) {
  game.shake = 10;
  if (player.dual) {
    explode(player.x + side * HALF_GAP, player.y, ['#ffffff', '#5feaff', '#ff3b5c', '#ffd23f'], 40, 180, 1);
    player.dual = false;
    player.x -= side * HALF_GAP;
    Snd.playerDie();
    return;
  }
  explode(player.x, player.y, ['#ffffff', '#5feaff', '#ff3b5c', '#ffd23f'], 60, 220, 1.3);
  rings.push({ x: player.x, y: player.y, r: 6, max: 110, t: 0, life: 0.6, c: '#5feaff' });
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
const touch = { active: false, id: null, lastX: 0, dx: 0, fx: 0 };

function updatePlayer(dt) {
  player.y = L.playerY;
  if (player.state === 'alive') {
    let mv = 0;
    if (keys.ArrowLeft || keys.KeyA) mv -= 1;
    if (keys.ArrowRight || keys.KeyD) mv += 1;
    player.x += mv * 280 * dt + touch.dx;
    touch.dx = 0;
    const half = player.dual ? 16 + HALF_GAP : 16;
    player.x = clamp(player.x, half, W - half);

    player.fireCD -= dt;
    const hold = keys.Space || keys.KeyZ || keys.KeyJ || touch.active;
    const max = player.dual ? 6 : 3;
    if ((game.fireQueued || (hold && player.fireCD <= 0)) && pBullets.length < max) {
      if (player.dual) {
        pBullets.push({ x: player.x - HALF_GAP, y: player.y - 16 }, { x: player.x + HALF_GAP, y: player.y - 16 });
      } else {
        pBullets.push({ x: player.x, y: player.y - 16 });
      }
      game.shots++;
      player.fireCD = 0.17;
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
        game.msg = { text: '준비', color: '#5feaff', t: 1.6 };
        game.diveT = Math.max(game.diveT, 2.2);
      } else {
        gameOver();
      }
    }
  } else {
    touch.dx = 0;
  }
  game.fireQueued = false;
}

function updateWorld(dt) {
  form.t += dt;
  if (entryDone()) form.mix = Math.min(1, form.mix + dt * 0.8);
  form.bt += dt * form.mix;

  for (const e of enemies) updateEnemy(e, dt);

  if (game.state === 'play' && !game.challenge && entryDone() && player.state === 'alive') {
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
    b.y -= 760 * dt;
    if (b.y < -20) { b.dead = true; continue; }
    for (const e of enemies) {
      if (e.dead) continue;
      const hb = HB[e.type];
      if (Math.abs(b.x - e.x) < hb[0] && Math.abs(b.y - e.y) < hb[1]) {
        b.dead = true;
        hitEnemy(e);
        break;
      }
      const c = e.captive;
      if (c && c.state === 'held' && Math.abs(b.x - c.x) < 12 && Math.abs(b.y - c.y) < 13) {
        b.dead = true;
        explode(c.x, c.y, ['#ff3b5c', '#ffffff', '#ffd23f'], 26, 140);
        e.captive = null;
        Snd.boom('crab');
        break;
      }
    }
  }
  pBullets = pBullets.filter(b => !b.dead);

  // enemy bullets & collisions with player
  for (const b of eBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > L.H + 10 || b.x < -10 || b.x > W + 10) b.dead = true;
  }
  if (player.state === 'alive') {
    for (const b of eBullets) {
      if (b.dead) continue;
      for (const s of playerShips()) {
        if (Math.abs(b.x - s.x) < 8 && Math.abs(b.y - player.y) < 11) {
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
        if (Math.abs(e.x - s.x) < 18 && Math.abs(e.y - player.y) < 16) {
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
      const side = player.x + HALF_GAP * 2 <= W - 16 ? 1 : -1;
      const tx = player.x + side * HALF_GAP * 2, ty = player.y;
      const dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
      const st = 260 * dt;
      if (d <= st + 1) {
        player.dual = true;
        player.x = clamp(player.x + side * HALF_GAP, 16 + HALF_GAP, W - 16 - HALF_GAP);
        game.rescue = null;
        Snd.extra();
      } else { r.x += (dx / d) * st; r.y += (dy / d) * st; }
    }
  }

  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);
  for (const g of rings) g.t += dt;
  rings = rings.filter(g => g.t < g.life);
  for (const p of popups) p.t -= dt;
  popups = popups.filter(p => p.t > 0);
  if (game.msg) { game.msg.t -= dt; if (game.msg.t <= 0) game.msg = null; }
}

function update(dt) {
  game.anim += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  updateBackground(dt);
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
/* Render helpers                                                      */
/* ------------------------------------------------------------------ */
const hasLetterSpacing = 'letterSpacing' in ctx;
function text(str, x, y, o = {}) {
  const { size = 14, color = '#fff', align = 'center', weight = 700, glow = null, base = 'middle', alpha = 1, spacing = 0 } = o;
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (hasLetterSpacing) ctx.letterSpacing = spacing + 'px';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.7; }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(x, y, w, h) {
  ctx.save();
  rr(x, y, w, h, 14);
  ctx.fillStyle = 'rgba(10,14,34,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

let ui = [];
function button(x, y, w, h, label, action, o = {}) {
  const { primary = false, size = 15 } = o;
  ctx.save();
  rr(x, y, w, h, h / 2);
  if (primary) {
    ctx.fillStyle = lin(ctx, x, y, x + w, y + h, [[0, '#2fd6ff'], [1, '#7a5cff']]);
    ctx.shadowColor = 'rgba(80,200,255,0.7)'; ctx.shadowBlur = 14;
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  if (!primary) { ctx.strokeStyle = 'rgba(150,210,255,0.4)'; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
  text(label, x + w / 2, y + h / 2 + 1, { size, color: primary ? '#06101e' : '#e8f4ff', weight: 800, spacing: 1 });
  ui.push({ x, y, w, h, action });
}

function iconButton(cx, cy, r, drawIcon, action) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
  ctx.strokeStyle = 'rgba(150,210,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#cfeaff'; ctx.strokeStyle = '#cfeaff';
  drawIcon(cx, cy);
  ctx.restore();
  ui.push({ x: cx - r - 4, y: cy - r - 4, w: r * 2 + 8, h: r * 2 + 8, action });
}

function speakerIcon(cx, cy) {
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 3); ctx.lineTo(cx - 3, cy - 3); ctx.lineTo(cx + 2, cy - 7);
  ctx.lineTo(cx + 2, cy + 7); ctx.lineTo(cx - 3, cy + 3); ctx.lineTo(cx - 7, cy + 3); ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  if (Snd.muted) {
    ctx.strokeStyle = '#ff5f7a';
    ctx.beginPath(); ctx.moveTo(cx + 5, cy - 4); ctx.lineTo(cx + 10, cy + 4); ctx.moveTo(cx + 10, cy - 4); ctx.lineTo(cx + 5, cy + 4); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx + 2, cy, 5, -0.7, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 2, cy, 8.5, -0.7, 0.7); ctx.stroke();
  }
}
function pauseIcon(cx, cy) { ctx.fillRect(cx - 5, cy - 6, 3.5, 12); ctx.fillRect(cx + 1.5, cy - 6, 3.5, 12); }

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */
function drawBeam(e) {
  const top = e.y + 12;
  const full = L.playerY + 26 - top;
  const len = full * e.beamLen;
  if (len <= 1) return;
  const half = y => 5 + (y / full) * 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = lin(ctx, 0, top, 0, top + len, [[0, 'rgba(140,245,255,0.5)'], [1, 'rgba(70,120,255,0.12)']]);
  ctx.beginPath();
  ctx.moveTo(e.x - 5, top); ctx.lineTo(e.x + 5, top);
  ctx.lineTo(e.x + half(len), top + len); ctx.lineTo(e.x - half(len), top + len);
  ctx.closePath(); ctx.fill();
  const off = (game.anim * 110) % 20;
  ctx.lineWidth = 2;
  for (let y = off; y < len; y += 20) {
    const h = half(y);
    ctx.strokeStyle = `rgba(210,250,255,${0.6 * (1 - (y / full) * 0.6)})`;
    ctx.beginPath(); ctx.ellipse(e.x, top + y, h, h * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function enemySprite(e) {
  const fast = e.state !== 'form';
  const fr = ((game.anim * (fast ? 7 : 2.4)) | 0) % 2;
  if (e.type === 'zip') return SPR.zip[fr];
  if (e.type === 'crab') return SPR.crab[fr];
  if (e.type === 'warden') return (e.hp > 1 ? SPR.warden : SPR.wardenHurt)[fr];
  return SPR.shipRed;
}

function drawEnemy(e) {
  const s = enemySprite(e);
  const ang = e.type === 'traitor' ? e.ang + Math.PI : e.ang;
  drawSprite(s, e.x, e.y, ang);
  if (e.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(s, e.x, e.y, ang, 1, clamp(e.flash / 0.12, 0, 1));
    ctx.restore();
  }
  const c = e.captive;
  if (c) drawSprite(SPR.shipRed, c.x, c.y, c.state === 'rising' ? c.spin : e.ang + Math.PI);
}

function drawFlame(x, y) {
  const len = 7 + Math.random() * 6;
  ctx.fillStyle = lin(ctx, 0, y, 0, y + len, [[0, 'rgba(200,250,255,0.95)'], [0.4, 'rgba(60,190,255,0.7)'], [1, 'rgba(60,120,255,0)']]);
  for (const ox of [-2, 2]) {
    ctx.beginPath();
    ctx.moveTo(x + ox - 1.6, y); ctx.lineTo(x + ox + 1.6, y); ctx.lineTo(x + ox, y + len);
    ctx.closePath(); ctx.fill();
  }
}

function drawPlayer() {
  if (player.state !== 'alive') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of playerShips()) drawFlame(s.x, player.y + 15);
  ctx.restore();
  for (const s of playerShips()) drawSprite(SPR.ship, s.x, player.y);
}

function drawEffects() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const p of particles) {
    const a = clamp((p.life / p.max) * 1.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.strokeStyle = p.c;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
    ctx.stroke();
  }
  for (const g of rings) {
    const t = g.t / g.life;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = g.c;
    ctx.lineWidth = 3 * (1 - t) + 0.5;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.max - g.r) * Math.sqrt(t), 0, Math.PI * 2); ctx.stroke();
    if (t < 0.3) {
      ctx.globalAlpha = (0.3 - t) * 2.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(g.x, g.y, 10 * (1 - t), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  for (const p of popups) {
    if (p.big) {
      const a = clamp(p.t * 2, 0, 1), pop = 1 + Math.max(0, p.t - 1.6) * 3;
      text(p.text, p.x, p.y - 10 - (1.8 - p.t) * 14, { size: 17 * pop, color: '#ffe36b', glow: '#ff9d2e', weight: 900, alpha: a });
    } else text(p.text, p.x, p.y - 6 - (1 - p.t) * 18, { size: 12, color: '#bff6ff', glow: '#3ff0ff', alpha: clamp(p.t * 2, 0, 1) });
  }
}

function drawControlPad() {
  if (!L.touch) return;
  const zt = L.zoneTop, zb = L.H;
  ctx.save();
  ctx.fillStyle = lin(ctx, 0, zt, 0, zb, [[0, 'rgba(10,22,48,0.55)'], [0.25, 'rgba(8,16,36,0.85)'], [1, 'rgba(6,10,24,0.95)']]);
  ctx.fillRect(0, zt, W, zb - zt);
  ctx.fillStyle = lin(ctx, 0, 0, W, 0, [[0, 'rgba(80,200,255,0)'], [0.5, 'rgba(80,200,255,0.6)'], [1, 'rgba(80,200,255,0)']]);
  ctx.fillRect(0, zt, W, 1);

  const ry = (zt + (L.H - L.safeBottom)) / 2;
  ctx.strokeStyle = 'rgba(120,190,255,0.22)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(W - 30, ry); ctx.stroke();
  ctx.fillStyle = 'rgba(150,210,255,0.3)';
  for (let x = 45; x < W - 30; x += 30) { ctx.beginPath(); ctx.arc(x, ry, 1.3, 0, Math.PI * 2); ctx.fill(); }
  // chevrons
  ctx.strokeStyle = 'rgba(150,210,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, ry - 6); ctx.lineTo(12, ry); ctx.lineTo(18, ry + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 18, ry - 6); ctx.lineTo(W - 12, ry); ctx.lineTo(W - 18, ry + 6); ctx.stroke();

  // ship marker
  const mx = clamp(player.x, 30, W - 30);
  ctx.fillStyle = 'rgba(80,200,255,0.18)';
  ctx.strokeStyle = 'rgba(140,225,255,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(mx, ry, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  if (touch.active) {
    const fx = clamp(touch.fx, 12, W - 12);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, fx, ry, 0, 30, [[0, 'rgba(120,230,255,0.45)'], [1, 'rgba(120,230,255,0)']]);
    ctx.beginPath(); ctx.arc(fx, ry, 30, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (game.dragDist < 300 && game.state !== 'over') {
    const a = 0.55 + 0.35 * Math.sin(game.anim * 4);
    text('여기를 좌우로 밀어 이동  ·  누르고 있으면 발사', W / 2, ry - 24, { size: 11, color: '#9fdcff', alpha: a, weight: 600 });
  }
}

function drawHUD() {
  const y0 = L.safeTop + 10;
  text('점수', 16, y0 + 6, { size: 10, color: '#7fb4e8', align: 'left', spacing: 1 });
  text(fmt(game.score), 16, y0 + 23, { size: 19, color: '#ffffff', align: 'left', weight: 800 });
  text('최고 점수', W / 2, y0 + 6, { size: 10, color: '#ff6f8a', spacing: 1 });
  text(fmt(game.hi), W / 2, y0 + 23, { size: 19, color: '#ffffff', weight: 800 });

  const playing = game.state !== 'title' && game.state !== 'over';
  iconButton(playing ? W - 60 : W - 24, y0 + 15, 15, speakerIcon, () => Snd.toggle());
  if (playing) iconButton(W - 24, y0 + 15, 15, pauseIcon, () => togglePause());

  if (game.state === 'title') return;
  const reserve = Math.max(0, game.lives - (player.state === 'alive' ? 1 : 0));
  for (let i = 0; i < Math.min(reserve, 7); i++) drawSprite(SPR.ship, 24 + i * 20, y0 + 50, 0, 0.55);
  if (game.stage > 0) {
    ctx.save();
    const label = '스테이지 ' + game.stage;
    ctx.font = `800 10px ${FONT}`;
    const tw = ctx.measureText(label).width + 22;
    rr(W - 14 - tw, y0 + 41, tw, 18, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = 'rgba(150,210,255,0.3)'; ctx.stroke();
    ctx.restore();
    text(label, W - 14 - tw / 2, y0 + 50.5, { size: 10, color: '#bfe8ff', spacing: 1.5, weight: 800 });
  }
}

function drawCenterTitle(main, sub, color, glow) {
  const y = L.playerY * 0.5;
  text(main, W / 2, y, { size: 30, color, glow, weight: 900, spacing: 3 });
  if (sub) text(sub, W / 2, y + 30, { size: 13, color: '#cfe8ff', spacing: 2, weight: 600 });
}

function drawTitle() {
  const t = game.anim;
  const ty = L.safeTop + L.H * 0.17;
  ctx.save();
  ctx.font = `900 64px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (hasLetterSpacing) ctx.letterSpacing = '6px';
  ctx.shadowColor = 'rgba(90,200,255,0.8)'; ctx.shadowBlur = 24;
  ctx.fillStyle = lin(ctx, 0, ty - 30, 0, ty + 30, [[0, '#ffffff'], [0.5, '#7fe8ff'], [1, '#6a5cff']]);
  ctx.fillText('NOVA', W / 2 + 3, ty);
  ctx.font = `900 40px ${FONT}`;
  if (hasLetterSpacing) ctx.letterSpacing = '12px';
  ctx.shadowColor = 'rgba(255,80,180,0.8)';
  ctx.fillStyle = lin(ctx, 0, ty + 30, 0, ty + 70, [[0, '#ffd0f0'], [1, '#ff4fa8']]);
  ctx.fillText('SWARM', W / 2 + 6, ty + 50);
  ctx.restore();
  text('노바 스웜  ·  아케이드 슈팅', W / 2, ty + 86, { size: 12, color: '#8fb8e0', spacing: 2, weight: 600 });

  // hero ship
  drawSprite(SPR.ship, W / 2, ty + 126 + Math.sin(t * 2) * 4, 0, 1.4);

  // score table
  const py = ty + 162;
  panel(34, py, W - 68, 150);
  text('대형', 204, py + 20, { size: 11, color: '#7fb4e8' });
  text('급강하', 284, py + 20, { size: 11, color: '#ffd76a' });
  const fr = ((t * 2.4) | 0) % 2;
  [[SPR.warden[fr], 150, 400], [SPR.crab[fr], 80, 160], [SPR.zip[fr], 50, 100]].forEach(([s, a, b], i) => {
    const y = py + 50 + i * 36;
    drawSprite(s, 92, y);
    text(String(a), 204, y, { size: 16, color: '#ffffff', weight: 800 });
    text(String(b), 284, y, { size: 16, color: '#ffd76a', weight: 800 });
  });

  const by = Math.min(py + 178, (L.touch ? L.zoneTop : L.H) - 112);
  button(W / 2 - 100, by, 200, 50, L.touch ? '터치해서 시작' : 'ENTER 키로 시작', () => startGame(), { primary: true, size: 16 });

  const hy = by + 72;
  if (L.touch) {
    text('아래 패드를 좌우로 밀어서 조종', W / 2, hy, { size: 12, color: '#a9c8e8', weight: 500 });
    text('손가락을 대고 있으면 자동 발사', W / 2, hy + 18, { size: 12, color: '#a9c8e8', weight: 500 });
  } else {
    text('← → 이동   ·   SPACE 발사', W / 2, hy, { size: 12, color: '#a9c8e8', weight: 600 });
    text('P 일시정지   ·   M 소리', W / 2, hy + 18, { size: 12, color: '#a9c8e8', weight: 600 });
  }
  if (window.__canInstall) button(W / 2 - 70, hy + 40, 140, 36, '앱으로 설치', () => window.__install(), { size: 13 });
}

function drawOverlays() {
  if (game.state === 'intro') {
    if (game.challenge) drawCenterTitle('보너스 스테이지', '적이 쏘지 않아요 · 모두 맞혀 보세요', '#7fe8ff', 'rgba(80,200,255,0.9)');
    else drawCenterTitle('스테이지 ' + game.stage, game.stage === 1 ? '준비하세요' : null, '#ffffff', 'rgba(80,200,255,0.9)');
  }
  if (game.msg) {
    text(game.msg.text, W / 2, L.playerY * 0.62, { size: 18, color: game.msg.color, glow: game.msg.color, weight: 900, spacing: 3 });
  }
  if (game.state === 'chResult') {
    const y = L.playerY * 0.38;
    panel(40, y, W - 80, 150);
    text('명중 수', W / 2, y + 28, { size: 13, color: '#7fe8ff', spacing: 1 });
    if (game.stateT > 1) text(String(game.chHits), W / 2, y + 66, { size: 40, color: '#ffffff', glow: 'rgba(80,200,255,0.8)', weight: 900 });
    if (game.stateT > 2.2) {
      if (game.chHits === 40) text('퍼펙트!  +10,000', W / 2, y + 116, { size: 16, color: '#ffd76a', glow: '#ffb000', weight: 900 });
      else text('보너스  +' + fmt(game.chHits * 100), W / 2, y + 116, { size: 16, color: '#ffd76a', weight: 800 });
    }
  }
  if (game.state === 'over') {
    if (game.stateT < 2.5) {
      drawCenterTitle('게임 오버', null, '#ff4a6a', 'rgba(255,60,90,0.9)');
    } else {
      const y = L.playerY * 0.3;
      panel(30, y, W - 60, 222);
      text('게임 오버', W / 2, y + 32, { size: 22, color: '#ff4a6a', glow: 'rgba(255,60,90,0.8)', weight: 900, spacing: 3 });
      const ratio = game.shots ? ((game.hits / game.shots) * 100).toFixed(1) : '0.0';
      const rows = [['점수', fmt(game.score)], ['스테이지', String(game.stage)], ['발사 수', fmt(game.shots)], ['명중 수', fmt(game.hits)], ['명중률', ratio + '%']];
      rows.forEach(([a, b], i) => {
        const ry = y + 76 + i * 28;
        text(a, 56, ry, { size: 13, color: '#9fc4e8', align: 'left', weight: 600 });
        text(b, W - 56, ry, { size: 16, color: '#ffffff', align: 'right', weight: 800 });
      });
      if (game.stateT > 3) button(W / 2 - 90, y + 240, 180, 46, '처음 화면으로', () => toTitle(), { primary: true });
    }
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(2,4,12,0.6)';
    ctx.fillRect(0, 0, W, L.H);
    const modern = Snd.style === 'modern';
    const h = 276 + (modern ? 48 : 0) + (L.touch ? 76 : 0);
    const y = L.H * 0.5 - h / 2 - 30;
    panel(40, y, W - 80, h);
    text('일시정지', W / 2, y + 36, { size: 24, color: '#ffffff', glow: 'rgba(80,200,255,0.8)', weight: 900, spacing: 4 });
    button(W / 2 - 90, y + 70, 180, 46, '계속하기', () => { game.paused = false; }, { primary: true });
    let ry = y + 128;
    button(W / 2 - 90, ry, 180, 40, Snd.muted ? '소리: 꺼짐' : '소리: 켜짐', () => Snd.toggle()); ry += 48;
    button(W / 2 - 90, ry, 180, 40, modern ? '사운드: 모던' : '사운드: 레트로', () => Snd.toggleStyle()); ry += 48;
    if (modern) { button(W / 2 - 90, ry, 180, 40, Snd.musicOn ? '배경음악: 켜짐' : '배경음악: 꺼짐', () => Snd.toggleMusic()); ry += 48; }
    let qy = ry + 4;
    if (L.touch) {
      text('조작 감도', W / 2, ry + 14, { size: 12, color: '#9fc4e8', spacing: 1, weight: 600 });
      button(W / 2 - 100, ry + 28, 44, 40, '−', () => setSens(game.sens - 0.2), { size: 22 });
      text(game.sens.toFixed(1) + '×', W / 2, ry + 49, { size: 20, color: '#ffffff', weight: 800 });
      button(W / 2 + 56, ry + 28, 44, 40, '+', () => setSens(game.sens + 0.2), { size: 22 });
      qy = ry + 80;
    }
    button(W / 2 - 60, qy, 120, 34, '그만하기', () => { store.set('novaswarm.hi', game.hi); toTitle(); }, { size: 13 });
  }
}

function setSens(v) {
  game.sens = Math.round(clamp(v, 1, 3) * 10) / 10;
  store.set('novaswarm.sens', game.sens);
}

function render() {
  ui = [];
  const { k, dpr, ox, oy } = L;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#02020a';
  ctx.fillRect(0, 0, L.vw, L.vh);

  const sx = game.shake ? rand(-1, 1) * game.shake : 0;
  const sy = game.shake ? rand(-1, 1) * game.shake : 0;
  ctx.setTransform(k * dpr, 0, 0, k * dpr, (ox + sx * k) * dpr, (oy + sy * k) * dpr);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, L.H); ctx.clip();
  drawBackground();

  if (game.state === 'title') {
    drawTitle();
  } else {
    for (const e of enemies) if (e.state === 'beam' || e.state === 'carry') drawBeam(e);
    for (const e of enemies) drawEnemy(e);
    const r = game.rescue;
    if (r) drawSprite(SPR.ship, r.x, r.y, r.t < 1 ? r.t * 14 : 0);
    drawPlayer();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of pBullets) drawSprite(SPR.laser, b.x, b.y);
    for (const b of eBullets) drawSprite(SPR.orb, b.x, b.y);
    ctx.restore();
    drawEffects();
  }
  drawControlPad();
  ctx.restore();

  // UI is drawn without shake
  ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
  drawHUD();
  if (game.state !== 'title') drawOverlays();

  if (document.body.dataset.state !== game.state) document.body.dataset.state = game.state;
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
  if (c === 'KeyB') { Snd.toggleMusic(); return; }
  if (game.state === 'title') { if (c === 'Enter' || c === 'Space') startGame(); return; }
  if (game.state === 'over') { if (game.stateT > 3 && (c === 'Enter' || c === 'Space')) toTitle(); return; }
  if (c === 'KeyP' || c === 'Escape') { togglePause(); return; }
  if (game.paused) { if (c === 'Enter') game.paused = false; return; }
  if (c === 'Space' || c === 'KeyZ' || c === 'KeyJ' || c === 'ArrowUp') game.fireQueued = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touch.active = false; });

function toWorld(e) {
  return { x: (e.clientX - L.ox) / L.k, y: (e.clientY - L.oy) / L.k };
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Snd.unlock();
  if (e.pointerType === 'touch' && !touchMode) { touchMode = true; layout(); }
  const p = toWorld(e);
  for (let i = ui.length - 1; i >= 0; i--) {
    const b = ui[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'over') { if (game.stateT > 3) toTitle(); return; }
  if (game.paused) return;
  touch.active = true;
  touch.id = e.pointerId;
  touch.lastX = p.x;
  touch.fx = p.x;
  game.fireQueued = true;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch.active || e.pointerId !== touch.id) return;
  const p = toWorld(e);
  const d = p.x - touch.lastX;
  touch.dx += d * game.sens;
  game.dragDist += Math.abs(d);
  touch.lastX = p.x;
  touch.fx = p.x;
});
const endTouch = (e) => { if (e.pointerId === touch.id) { touch.active = false; touch.id = null; } };
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing()) game.paused = true;
  Snd.suspend(document.hidden);
});
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 200));

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */
layout();
const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
  Snd.music(playing() && !game.paused && !(game.state === 'intro' && game.stateT < 1.9), game.challenge ? 'bonus' : 'main');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hooks
window.__nova = {
  game, player, keys, L, snd: Snd,
  get enemies() { return enemies; },
  step(n = 60) { for (let i = 0; i < n; i++) update(STEP); render(); },
  dive(e) { startDive(e, player.x, 1); },
  shootAt(e) { pBullets.push({ x: e.x, y: e.y + 6 }); },
  forceBeam() { const w = enemies.find(e => e.type === 'warden' && e.state === 'form'); if (w) startBeamDive(w); return !!w; },
  setTouch(v) { touchMode = v; layout(); },
};
})();
