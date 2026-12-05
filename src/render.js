import { W, FONT, POWERUP_INFO, rand, clamp, fmt, store } from './utils.js';
import { L } from './layout.js';
import { SPR, lin, radial } from './sprites.js';
import { Snd } from './audio.js';
import { bossTurretPos, bossTotalHp } from './boss.js';
import {
  game, player, world, touch,
  playerShips, startGame, toTitle, togglePause, setSens,
} from './game.js';

let ctx = null;
let hasLetterSpacing = false;
export let ui = [];

// Background state & cached gradients
let stars = [];
let nebulae = [];
let bgH = 0;
let cachedBgGrad = null;
let cachedBossBgGrad = null;
let cachedPadGrad = null;
let cachedPadLine = null;
let cachedZoneTop = -1;

export function initRenderer(context) {
  ctx = context;
  hasLetterSpacing = 'letterSpacing' in ctx;
}

function nebulaImg(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = radial(g, 64, 64, 0, 64, [[0, color], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(0, 0, 128, 128);
  return c;
}

export function buildBackground() {
  if (ctx) {
    cachedBgGrad = lin(ctx, 0, 0, 0, L.H, [[0, '#05040f'], [0.6, '#090824'], [1, '#0b0a1c']]);
    cachedBossBgGrad = lin(ctx, 0, 0, 0, L.H, [[0, '#140311'], [0.55, '#190624'], [1, '#0d0618']]);
    if (L.touch && (cachedZoneTop !== L.zoneTop || !cachedPadGrad)) {
      cachedZoneTop = L.zoneTop;
      cachedPadGrad = lin(ctx, 0, L.zoneTop, 0, L.H, [
        [0, 'rgba(10,22,48,0.55)'], [0.25, 'rgba(8,16,36,0.85)'], [1, 'rgba(6,10,24,0.95)'],
      ]);
      cachedPadLine = lin(ctx, 0, 0, W, 0, [
        [0, 'rgba(80,200,255,0)'], [0.5, 'rgba(80,200,255,0.6)'], [1, 'rgba(80,200,255,0)'],
      ]);
    }
  }

  if (Math.abs(bgH - L.H) < 1 && stars.length) return;
  bgH = L.H;
  stars = [];
  const tints = ['#ffffff', '#ffffff', '#cfe3ff', '#ffe6cf', '#d8d0ff'];
  const layers = [[70, 0.7, 16, 0.55], [40, 1.1, 38, 0.8], [16, 1.7, 80, 1]];
  for (const [n, size, sp, a] of layers) {
    const cnt = Math.round((n * L.H) / 700);
    for (let i = 0; i < cnt; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * L.H,
        size,
        sp,
        a,
        ph: Math.random() * 6,
        c: tints[(Math.random() * tints.length) | 0],
      });
    }
  }
  nebulae = [
    { img: nebulaImg('rgba(120,50,255,0.55)'), x: W * 0.2, y: L.H * 0.25, r: 220, sp: 4 },
    { img: nebulaImg('rgba(0,170,200,0.45)'), x: W * 0.85, y: L.H * 0.6, r: 260, sp: 6 },
    { img: nebulaImg('rgba(255,60,150,0.35)'), x: W * 0.4, y: L.H * 0.95, r: 200, sp: 5 },
  ];
}

export function updateBackground(dt, warp = 1, isOver = false) {
  const k = (isOver ? 0.4 : 1) * warp;
  for (const s of stars) {
    s.y += s.sp * dt * k;
    if (s.y > L.H) {
      s.y -= L.H;
      s.x = Math.random() * W;
    }
  }
  for (const n of nebulae) {
    n.y += n.sp * dt * Math.min(2.2, k);
    if (n.y - n.r > L.H) {
      n.y = -n.r;
      n.x = rand(0, W);
    }
  }
}

function drawSprite(s, x, y, ang = 0, scale = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  if (ang) ctx.rotate(ang);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(s.c, (-s.w * scale) / 2, (-s.h * scale) / 2, s.w * scale, s.h * scale);
  ctx.restore();
}

function drawBackground() {
  const bossTint = game.bossStage && game.state !== 'title';
  ctx.fillStyle = bossTint && cachedBossBgGrad ? cachedBossBgGrad : (cachedBgGrad || '#05040f');
  ctx.fillRect(0, 0, W, L.H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const n of nebulae) ctx.drawImage(n.img, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  ctx.restore();
  const stretch = 1 + (game.warp - 1) * 4.2;
  for (const s of stars) {
    const tw = 0.55 + 0.45 * Math.sin(game.anim * 2.5 + s.ph * 3);
    ctx.globalAlpha = s.a * tw;
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x, s.y, s.size, s.size * (1 + s.sp / 80) * stretch);
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* UI primitives                                                       */
/* ------------------------------------------------------------------ */
function text(str, x, y, o = {}) {
  const { size = 14, color = '#fff', align = 'center', weight = 700, glow = null, base = 'middle', alpha = 1, spacing = 0 } = o;
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (hasLetterSpacing) ctx.letterSpacing = spacing + 'px';
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = size * 0.7;
  }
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
  ctx.fillStyle = 'rgba(10,14,34,0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,200,255,0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function button(x, y, w, h, label, action, o = {}) {
  const { primary = false, size = 15 } = o;
  ctx.save();
  rr(x, y, w, h, h / 2);
  if (primary) {
    ctx.fillStyle = lin(ctx, x, y, x + w, y + h, [[0, '#2fd6ff'], [1, '#7a5cff']]);
    ctx.shadowColor = 'rgba(80,200,255,0.7)';
    ctx.shadowBlur = 14;
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  if (!primary) {
    ctx.strokeStyle = 'rgba(150,210,255,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  text(label, x + w / 2, y + h / 2 + 1, { size, color: primary ? '#06101e' : '#e8f4ff', weight: 800, spacing: 1 });
  ui.push({ x, y, w, h, action });
}

function iconButton(cx, cy, r, drawIcon, action) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,210,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#cfeaff';
  ctx.strokeStyle = '#cfeaff';
  drawIcon(cx, cy);
  ctx.restore();
  ui.push({ x: cx - r - 4, y: cy - r - 4, w: r * 2 + 8, h: r * 2 + 8, action });
}

function speakerIcon(cx, cy) {
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 3); ctx.lineTo(cx - 3, cy - 3); ctx.lineTo(cx + 2, cy - 7);
  ctx.lineTo(cx + 2, cy + 7); ctx.lineTo(cx - 3, cy + 3); ctx.lineTo(cx - 7, cy + 3); ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  if (Snd.muted) {
    ctx.strokeStyle = '#ff5f7a';
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy - 4); ctx.lineTo(cx + 10, cy + 4);
    ctx.moveTo(cx + 10, cy - 4); ctx.lineTo(cx + 5, cy + 4);
    ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx + 2, cy, 5, -0.7, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 2, cy, 8.5, -0.7, 0.7); ctx.stroke();
  }
}

function pauseIcon(cx, cy) {
  ctx.fillRect(cx - 5, cy - 6, 3.5, 12);
  ctx.fillRect(cx + 1.5, cy - 6, 3.5, 12);
}

/* ------------------------------------------------------------------ */
/* Entity & Boss Rendering                                             */
/* ------------------------------------------------------------------ */
function drawBeam(e) {
  const top = e.y + 12;
  const full = L.playerY + 26 - top;
  const len = full * e.beamLen;
  if (len <= 1) return;
  const half = (y) => 5 + (y / full) * 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = lin(ctx, 0, top, 0, top + len, [[0, 'rgba(140,245,255,0.5)'], [1, 'rgba(70,120,255,0.12)']]);
  ctx.beginPath();
  ctx.moveTo(e.x - 5, top); ctx.lineTo(e.x + 5, top);
  ctx.lineTo(e.x + half(len), top + len); ctx.lineTo(e.x - half(len), top + len);
  ctx.closePath();
  ctx.fill();
  const off = (game.anim * 110) % 20;
  ctx.lineWidth = 2;
  for (let y = off; y < len; y += 20) {
    const h = half(y);
    ctx.strokeStyle = `rgba(210,250,255,${0.6 * (1 - (y / full) * 0.6)})`;
    ctx.beginPath();
    ctx.ellipse(e.x, top + y, h, h * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBossBeam(b) {
  if (!b || b.beamState === 'idle') return;
  const top = b.y + 22;
  const bot = L.H + 10;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (b.beamState === 'charge') {
    const dur = b.phase === 3 ? 0.98 : 1.15;
    const p = clamp(b.beamT / dur, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(game.anim * 28);
    // Telegraph danger lane
    ctx.fillStyle = `rgba(255,50,110,${0.08 + p * 0.14})`;
    ctx.fillRect(b.beamX - 18, top, 36, bot - top);
    ctx.strokeStyle = `rgba(255,110,160,${0.4 + p * 0.55})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(b.beamX - 18, top); ctx.lineTo(b.beamX - 18, bot);
    ctx.moveTo(b.beamX + 18, top); ctx.lineTo(b.beamX + 18, bot);
    ctx.stroke();
    ctx.setLineDash([]);
    // Center sight line & converging energy sphere
    ctx.strokeStyle = `rgba(255,220,240,${0.35 + pulse * 0.5})`;
    ctx.lineWidth = 1 + p * 2;
    ctx.beginPath(); ctx.moveTo(b.beamX, top); ctx.lineTo(b.beamX, bot); ctx.stroke();
    const r = 6 + (1 - p) * 24;
    ctx.strokeStyle = `rgba(255,120,210,${0.5 + p * 0.5})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(b.x, b.y + 8, r, 0, Math.PI * 2); ctx.stroke();
  } else if (b.beamState === 'fire') {
    const fade = b.beamT > 0.75 ? Math.max(0, 1 - (b.beamT - 0.75) / 0.15) : 1;
    const wobble = Math.sin(game.anim * 60) * 2.5;
    const hw = (18 + wobble) * fade;
    ctx.fillStyle = lin(ctx, b.beamX - hw, 0, b.beamX + hw, 0, [
      [0, 'rgba(255,30,130,0)'],
      [0.2, 'rgba(255,60,160,0.75)'],
      [0.5, 'rgba(255,255,255,0.98)'],
      [0.8, 'rgba(255,60,160,0.75)'],
      [1, 'rgba(255,30,130,0)'],
    ]);
    ctx.fillRect(b.beamX - hw, top, hw * 2, bot - top);
    // Emitter flare
    ctx.fillStyle = radial(ctx, b.beamX, top, 2, 34 * fade, [
      [0, '#ffffff'], [0.4, 'rgba(255,110,200,0.9)'], [1, 'rgba(255,40,120,0)'],
    ]);
    ctx.beginPath(); ctx.arc(b.beamX, top, 34 * fade, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawBoss(b) {
  if (!b) return;
  drawBossBeam(b);

  const rage = b.phase >= 2;
  const fr = ((game.anim * (rage ? 8 : 3.5)) | 0) % 2;
  const hull = (rage ? SPR.bossRage : SPR.boss)[fr];
  const sh = b.state === 'dying' ? 3.5 : b.hitShake || 0;
  const jx = sh ? rand(-sh, sh) : 0;
  const jy = (sh ? rand(-sh * 0.7, sh * 0.7) : 0) + (b.recoilY || 0);

  drawSprite(hull, b.x + jx, b.y + jy);
  if (b.flash > 0) {
    const fa = clamp(b.flash / 0.15, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(hull, b.x + jx, b.y + jy, 0, 1.02, fa);
    // Warm core impact flash glow across damaged hull
    ctx.fillStyle = radial(ctx, b.x + jx, b.y + jy, 4, 52, [
      [0, `rgba(255,255,255,${fa * 0.65})`],
      [0.45, `rgba(255,150,90,${fa * 0.42})`],
      [1, 'rgba(255,60,100,0)'],
    ]);
    ctx.beginPath();
    ctx.arc(b.x + jx, b.y + jy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wing turrets
  const tSpr = rage ? SPR.turretRage : SPR.turret;
  for (const tr of b.turrets) {
    const pos = bossTurretPos(b, tr);
    const ty = pos.y + jy + (tr.recoilY || 0);
    if (tr.alive) {
      drawSprite(tSpr, pos.x + jx, ty);
      if (tr.flash > 0) {
        const fa = clamp(tr.flash / 0.16, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawSprite(tSpr, pos.x + jx, ty, 0, 1.04, fa);
        ctx.fillStyle = radial(ctx, pos.x + jx, ty, 2, 24, [
          [0, `rgba(255,255,255,${fa * 0.7})`],
          [0.5, `rgba(255,190,80,${fa * 0.45})`],
          [1, 'rgba(255,80,40,0)'],
        ]);
        ctx.beginPath();
        ctx.arc(pos.x + jx, ty, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Scorched mount socket
      ctx.save();
      ctx.fillStyle = 'rgba(255,80,50,0.35)';
      ctx.beginPath();
      ctx.arc(pos.x + jx, pos.y + jy, 6 + Math.sin(game.anim * 12) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawBossBar(b) {
  if (!b || b.state === 'dying') return;
  const y = L.safeTop + 68;
  const { ratio } = bossTotalHp(b);
  const trail = clamp(b.displayRatio ?? ratio, ratio, 1);
  const bx = 34, bw = W - 68, bh = 9;
  const flash = b.barFlash > 0 ? clamp(b.barFlash / 0.14, 0, 1) : 0;
  text(b.name, W / 2, y - 9, { size: 10, color: flash > 0.3 ? '#ffffff' : (b.phase >= 2 ? '#ff8aa8' : '#d2b8ff'), weight: 800, spacing: 2 });
  ctx.save();
  rr(bx, y, bw, bh, 5);
  ctx.fillStyle = 'rgba(15,8,28,0.82)';
  ctx.fill();
  ctx.strokeStyle = flash > 0 ? `rgba(255,240,180,${0.55 + flash * 0.45})` : 'rgba(255,120,190,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Trailing damage white/amber bar showing recent chunk lost
  if (trail > ratio + 0.003) {
    const tw = Math.max(6, bw * trail);
    rr(bx + 1, y + 1, tw - 2, bh - 2, 4);
    ctx.fillStyle = 'rgba(255,235,170,0.82)';
    ctx.fill();
  }
  if (ratio > 0.002) {
    const fw = Math.max(6, bw * clamp(ratio, 0, 1));
    rr(bx + 1, y + 1, fw - 2, bh - 2, 4);
    ctx.fillStyle = flash > 0.45
      ? '#ffffff'
      : lin(ctx, bx, 0, bx + bw, 0, b.phase >= 2
        ? [[0, '#ff2e63'], [0.6, '#ff7a3a'], [1, '#ffe36b']]
        : [[0, '#7a5cff'], [0.6, '#ff4fd8'], [1, '#6fe8ff']]);
    ctx.shadowColor = b.phase >= 2 ? '#ff3a6a' : '#b06cff';
    ctx.shadowBlur = 8;
    ctx.fill();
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

function drawPowerups() {
  for (const p of world.powerups) {
    const info = POWERUP_INFO[p.kind];
    const pulse = 1 + 0.12 * Math.sin(game.anim * 9 + p.t * 4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = info.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawSprite(SPR.powerup[p.kind], p.x, p.y, Math.sin(p.t * 4) * 0.18, pulse);
  }
}

function drawFlame(x, y, superFlame = false) {
  const len = (superFlame ? 11 : 7) + Math.random() * 6;
  ctx.fillStyle = lin(ctx, 0, y, 0, y + len, superFlame
    ? [[0, 'rgba(255,255,220,0.98)'], [0.4, 'rgba(255,190,60,0.85)'], [1, 'rgba(255,80,30,0)']]
    : [[0, 'rgba(200,250,255,0.95)'], [0.4, 'rgba(60,190,255,0.7)'], [1, 'rgba(60,120,255,0)']]);
  for (const ox of [-2, 2]) {
    ctx.beginPath();
    ctx.moveTo(x + ox - 1.6, y); ctx.lineTo(x + ox + 1.6, y); ctx.lineTo(x + ox, y + len);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPlayer() {
  if (player.state !== 'alive') return;
  const blink = player.invulnT > 0 && ((game.anim * 20) | 0) % 2 === 0;
  const superFlame = player.overchargeT > 0;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of playerShips()) drawFlame(s.x, player.y + 15, superFlame);
  ctx.restore();

  for (const s of playerShips()) drawSprite(SPR.ship, s.x, player.y, 0, 1, blink ? 0.45 : 1);

  // Energy shield aura
  if (player.shield) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rx = player.dual ? 36 : 22;
    const ry = 23;
    ctx.strokeStyle = `rgba(95,242,255,${0.65 + 0.25 * Math.sin(game.anim * 8)})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = '#4ff2ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(79,242,255,0.11)';
    ctx.fill();
    ctx.restore();
  }

  // Overcharge mini timer bar beneath ship
  if (player.overchargeT > 0) {
    const bw = 34;
    const ratio = clamp(player.overchargeT / 8.5, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(player.x - bw / 2, player.y + 24, bw, 3);
    ctx.fillStyle = '#ffd84d';
    ctx.fillRect(player.x - bw / 2, player.y + 24, bw * ratio, 3);
    ctx.restore();
  }
}

function drawEffects() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const p of world.particles) {
    const a = clamp((p.life / p.max) * 1.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.strokeStyle = p.c;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
    ctx.stroke();
  }
  for (const g of world.rings) {
    const t = g.t / g.life;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = g.c;
    ctx.lineWidth = 3 * (1 - t) + 0.5;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r + (g.max - g.r) * Math.sqrt(t), 0, Math.PI * 2);
    ctx.stroke();
    if (t < 0.3) {
      ctx.globalAlpha = (0.3 - t) * 2.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 10 * (1 - t), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  for (const p of world.popups) {
    if (p.big) {
      const a = clamp(p.t * 2, 0, 1), pop = 1 + Math.max(0, p.t - 1.6) * 3;
      text(p.text, p.x, p.y - 10 - (1.8 - p.t) * 14, { size: 16 * pop, color: '#ffe36b', glow: '#ff9d2e', weight: 900, alpha: a });
    } else {
      text(p.text, p.x, p.y - 6 - (1 - p.t) * 18, { size: 12, color: '#bff6ff', glow: '#3ff0ff', alpha: clamp(p.t * 2, 0, 1) });
    }
  }
}

function drawControlPad() {
  if (!L.touch) return;
  const zt = L.zoneTop, zb = L.H;
  ctx.save();
  ctx.fillStyle = cachedPadGrad || 'rgba(8,16,36,0.88)';
  ctx.fillRect(0, zt, W, zb - zt);
  ctx.fillStyle = cachedPadLine || 'rgba(80,200,255,0.45)';
  ctx.fillRect(0, zt, W, 1);

  const ry = (zt + (L.H - L.safeBottom)) / 2;
  ctx.strokeStyle = 'rgba(120,190,255,0.22)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(W - 30, ry); ctx.stroke();
  ctx.fillStyle = 'rgba(150,210,255,0.3)';
  for (let x = 45; x < W - 30; x += 30) {
    ctx.beginPath(); ctx.arc(x, ry, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(150,210,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, ry - 6); ctx.lineTo(12, ry); ctx.lineTo(18, ry + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 18, ry - 6); ctx.lineTo(W - 12, ry); ctx.lineTo(W - 18, ry + 6); ctx.stroke();

  const mx = clamp(player.x, 30, W - 30);
  ctx.fillStyle = 'rgba(80,200,255,0.18)';
  ctx.strokeStyle = 'rgba(140,225,255,0.7)';
  ctx.lineWidth = 1.5;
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

/* ------------------------------------------------------------------ */
/* HUD & Overlays                                                      */
/* ------------------------------------------------------------------ */
function drawHUD() {
  const y0 = L.safeTop + 10;
  text('점수', 16, y0 + 6, { size: 10, color: '#7fb4e8', align: 'left', spacing: 1 });
  text(fmt(game.score), 16, y0 + 23, { size: 19, color: '#ffffff', align: 'left', weight: 800 });
  text('최고 점수', W / 2, y0 + 6, { size: 10, color: '#ff6f8a', spacing: 1 });
  text(fmt(game.hi), W / 2, y0 + 23, { size: 19, color: '#ffffff', weight: 800 });

  const activePlay = game.state !== 'title' && game.state !== 'over';
  iconButton(activePlay ? W - 60 : W - 24, y0 + 15, 15, speakerIcon, () => Snd.toggle());
  if (activePlay) iconButton(W - 24, y0 + 15, 15, pauseIcon, () => togglePause());

  if (game.state === 'title') return;
  const reserve = Math.max(0, game.lives - (player.state === 'alive' ? 1 : 0));
  for (let i = 0; i < Math.min(reserve, 7); i++) drawSprite(SPR.ship, 24 + i * 20, y0 + 50, 0, 0.55);

  if (game.stage > 0) {
    ctx.save();
    const label = game.bossStage ? `보스전 · S${game.stage}` : `스테이지 ${game.stage}`;
    ctx.font = `800 10px ${FONT}`;
    const tw = ctx.measureText(label).width + 22;
    rr(W - 14 - tw, y0 + 41, tw, 18, 9);
    ctx.fillStyle = game.bossStage ? 'rgba(255,50,110,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = game.bossStage ? 'rgba(255,100,150,0.65)' : 'rgba(150,210,255,0.3)';
    ctx.stroke();
    ctx.restore();
    text(label, W - 14 - tw / 2, y0 + 50.5, { size: 10, color: game.bossStage ? '#ff9db8' : '#bfe8ff', spacing: 1.2, weight: 800 });
  }

  // Combo indicator with decay gauge
  if (game.combo >= 2 && game.comboT > 0) {
    const cy = y0 + (world.boss ? 92 : 70);
    const mult = Math.min(2.0, 1 + (game.combo - 1) * 0.1).toFixed(1);
    text(`${game.combo} 콤보 · ×${mult}`, 16, cy, { size: 12, color: '#ffe36b', glow: '#ff9d2e', align: 'left', weight: 900 });
    const gw = 76;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(16, cy + 9, gw, 2.5);
    ctx.fillStyle = '#ffe36b';
    ctx.fillRect(16, cy + 9, gw * clamp(game.comboT / 1.85, 0, 1), 2.5);
    ctx.restore();
  }

  if (world.boss) drawBossBar(world.boss);
}

function drawCenterTitle(main, sub, color, glow) {
  const y = L.playerY * 0.5;
  text(main, W / 2, y, { size: 30, color, glow, weight: 900, spacing: 3 });
  if (sub) text(sub, W / 2, y + 30, { size: 13, color: '#cfe8ff', spacing: 2, weight: 600 });
}

function drawBossWarning() {
  const y = L.playerY * 0.46;
  const pulse = 0.55 + 0.45 * Math.sin(game.anim * 16);
  ctx.save();
  ctx.fillStyle = `rgba(255,24,72,${0.12 + pulse * 0.14})`;
  ctx.fillRect(0, y - 48, W, 96);
  ctx.fillStyle = `rgba(255,60,110,${0.6 + pulse * 0.35})`;
  ctx.fillRect(0, y - 48, W, 2.5);
  ctx.fillRect(0, y + 45.5, W, 2.5);
  ctx.restore();
  text('WARNING', W / 2, y - 14, { size: 34, color: '#ff4a6e', glow: 'rgba(255,40,90,0.95)', weight: 900, spacing: 6, alpha: 0.75 + pulse * 0.25 });
  const name = world.boss ? world.boss.name : 'NOVA DREADNOUGHT';
  text(`보스 접근 중 · ${name}`, W / 2, y + 20, { size: 12, color: '#ffd8e4', spacing: 1.5, weight: 700 });
}

function drawTitle() {
  const t = game.anim;
  const ty = L.safeTop + L.H * 0.16;
  ctx.save();
  ctx.font = `900 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (hasLetterSpacing) ctx.letterSpacing = '6px';
  ctx.shadowColor = 'rgba(90,200,255,0.8)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = lin(ctx, 0, ty - 30, 0, ty + 30, [[0, '#ffffff'], [0.5, '#7fe8ff'], [1, '#6a5cff']]);
  ctx.fillText('NOVA', W / 2 + 3, ty);
  ctx.font = `900 40px ${FONT}`;
  if (hasLetterSpacing) ctx.letterSpacing = '12px';
  ctx.shadowColor = 'rgba(255,80,180,0.8)';
  ctx.fillStyle = lin(ctx, 0, ty + 30, 0, ty + 70, [[0, '#ffd0f0'], [1, '#ff4fa8']]);
  ctx.fillText('SWARM', W / 2 + 6, ty + 50);
  ctx.restore();
  text('노바 스웜  ·  아케이드 슈팅', W / 2, ty + 86, { size: 12, color: '#8fb8e0', spacing: 2, weight: 600 });

  drawSprite(SPR.ship, W / 2, ty + 124 + Math.sin(t * 2) * 4, 0, 1.4);

  const py = ty + 158;
  panel(34, py, W - 68, 154);
  text('대형', 204, py + 20, { size: 11, color: '#7fb4e8' });
  text('급강하', 284, py + 20, { size: 11, color: '#ffd76a' });
  const fr = ((t * 2.4) | 0) % 2;
  [[SPR.warden[fr], 150, 400], [SPR.crab[fr], 80, 160], [SPR.zip[fr], 50, 100]].forEach(([s, a, b], i) => {
    const y = py + 50 + i * 35;
    drawSprite(s, 92, y);
    text(String(a), 204, y, { size: 16, color: '#ffffff', weight: 800 });
    text(String(b), 284, y, { size: 16, color: '#ffd76a', weight: 800 });
  });
  text('매 4스테이지 보스 출현 · 콤보 & 파워업', W / 2, py + 141, { size: 10, color: '#9cd6ff', weight: 600 });

  const by = Math.min(py + 178, (L.touch ? L.zoneTop : L.H) - 112);
  button(W / 2 - 100, by, 200, 50, L.touch ? '터치해서 시작' : 'ENTER 키로 시작', () => startGame(), { primary: true, size: 16 });

  const hy = by + 72;
  if (L.touch) {
    text('아래 패드를 좌우로 밀어서 조종', W / 2, hy, { size: 12, color: '#a9c8e8', weight: 500 });
    text('손가락을 대고 있으면 자동 발사', W / 2, hy + 18, { size: 12, color: '#a9c8e8', weight: 500 });
  } else {
    text('← → 이동   ·   SPACE 발사', W / 2, hy, { size: 12, color: '#a9c8e8', weight: 600 });
    text('P 일시정지   ·   M 소리   ·   B 음악', W / 2, hy + 18, { size: 12, color: '#a9c8e8', weight: 600 });
  }
  if (window.__canInstall) button(W / 2 - 70, hy + 40, 140, 36, '앱으로 설치', () => window.__install(), { size: 13 });
}

function drawOverlays() {
  if (game.state === 'intro') {
    if (game.bossStage) drawBossWarning();
    else if (game.challenge) drawCenterTitle('보너스 스테이지', '적이 쏘지 않아요 · 모두 맞혀 보세요', '#7fe8ff', 'rgba(80,200,255,0.9)');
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
      const y = L.playerY * 0.27;
      panel(30, y, W - 60, 250);
      text('게임 오버', W / 2, y + 32, { size: 22, color: '#ff4a6a', glow: 'rgba(255,60,90,0.8)', weight: 900, spacing: 3 });
      const ratio = game.shots ? Math.min(100, (game.hits / game.shots) * 100).toFixed(1) : '0.0';
      const rows = [
        ['점수', fmt(game.score)],
        ['스테이지', String(game.stage)],
        ['최대 콤보', String(game.maxCombo)],
        ['발사 수', fmt(game.shots)],
        ['명중 수', fmt(game.hits)],
        ['명중률', ratio + '%'],
      ];
      rows.forEach(([a, b], i) => {
        const ry = y + 74 + i * 28;
        text(a, 56, ry, { size: 13, color: '#9fc4e8', align: 'left', weight: 600 });
        text(b, W - 56, ry, { size: 16, color: '#ffffff', align: 'right', weight: 800 });
      });
      if (game.stateT > 3) button(W / 2 - 90, y + 266, 180, 46, '처음 화면으로', () => toTitle(), { primary: true });
    }
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(2,4,12,0.62)';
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
    if (modern) {
      button(W / 2 - 90, ry, 180, 40, Snd.musicOn ? '배경음악: 켜짐' : '배경음악: 꺼짐', () => Snd.toggleMusic());
      ry += 48;
    }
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

export function render() {
  ui = [];
  const { k, dpr, ox, oy } = L;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#02020a';
  ctx.fillRect(0, 0, L.vw, L.vh);

  const sx = game.shake ? rand(-1, 1) * game.shake : 0;
  const sy = game.shake ? rand(-1, 1) * game.shake : 0;
  ctx.setTransform(k * dpr, 0, 0, k * dpr, (ox + sx * k) * dpr, (oy + sy * k) * dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, L.H);
  ctx.clip();
  drawBackground();

  if (game.state === 'title') {
    drawTitle();
  } else {
    for (const e of world.enemies) if (e.state === 'beam' || e.state === 'carry') drawBeam(e);
    if (world.boss) drawBoss(world.boss);
    for (const e of world.enemies) drawEnemy(e);
    drawPowerups();
    const r = game.rescue;
    if (r) drawSprite(SPR.ship, r.x, r.y, r.t < 1 ? r.t * 14 : 0);
    drawPlayer();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of world.pBullets) drawSprite(b.super ? SPR.laserSuper : SPR.laser, b.x, b.y);
    for (const b of world.eBullets) drawSprite(b.boss ? SPR.orbBoss : SPR.orb, b.x, b.y);
    ctx.restore();
    drawEffects();
  }
  drawControlPad();
  ctx.restore();

  // UI drawn without screen shake
  ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);
  drawHUD();
  if (game.state !== 'title') drawOverlays();

  if (document.body.dataset.state !== game.state) document.body.dataset.state = game.state;
}
