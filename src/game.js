import {
  W, HALF_GAP, HB, ENEMY_COLORS, POWERUP_INFO,
  rand, clamp, angDiff, store,
} from './utils.js';
import { L } from './layout.js';
import { Snd } from './audio.js';
import {
  buildPath, pathFrom, mirror, followPath, rescalePath,
  ENTRY_A, ENTRY_B, CH_A, CH_B, CH_C,
} from './paths.js';
import { createBoss, updateBoss, hitBossWithBullet, damageBossNova } from './boss.js';

export const game = {
  state: 'title', // 'title' | 'intro' | 'play' | 'clear' | 'chResult' | 'over'
  paused: false,
  anim: 0,
  stateT: 0,
  stage: 0,
  score: 0,
  hi: store.get('novaswarm.hi', 20000),
  lives: 5,
  nextExtra: 20000,
  elapsed: 0,
  spawnQ: [],
  diveT: 3,
  msg: null,
  shots: 0,
  hits: 0,
  challenge: false,
  bossStage: false,
  chHits: 0,
  chBonusGiven: false,
  rescue: null,
  fireQueued: false,
  shake: 0,
  hitStop: 0,
  slowMo: 0,
  warp: 1,
  combo: 0,
  comboT: 0,
  maxCombo: 0,
  groups: {},
  sens: store.get('novaswarm.sens', 1.8),
  dragDist: 0,
};

export const player = {
  x: W / 2,
  y: 600,
  state: 'dead', // 'alive' | 'captured' | 'dead'
  dual: false,
  shield: false,
  overchargeT: 0,
  invulnT: 0,
  respawnT: 0,
  fireCD: 0,
};

export const form = { t: 0, bt: 0, mix: 0 };

export const world = {
  enemies: [],
  pBullets: [],
  eBullets: [],
  powerups: [],
  particles: [],
  rings: [],
  popups: [],
  boss: null,
};

export const keys = {};
export const touch = { active: false, id: null, lastX: 0, dx: 0, fx: 0 };

export const playing = () => ['intro', 'play', 'clear', 'chResult'].includes(game.state);

export const slotX = (col) => {
  const sway = Math.sin(form.t * 1.1) * 22 * (1 - form.mix);
  const spread = 1 + 0.11 * Math.sin(form.bt * 1.6) * form.mix;
  return W / 2 + (col - 4.5) * 30 * spread + sway;
};

export const slotY = (row) => L.formY + row * 28 * (1 + 0.09 * Math.sin(form.bt * 1.6) * form.mix);

const stageK = () => Math.min(game.stage, 24);
const entrySpeed = () => Math.min(280 + stageK() * 6, 420);
const diveSpeed = () => Math.min(210 + stageK() * 9, 400);
const shotCount = () => Math.min(1 + Math.floor(stageK() / 3), 4);

export function setSens(v) {
  game.sens = Math.round(clamp(v, 1, 3) * 10) / 10;
  store.set('novaswarm.sens', game.sens);
}

export function togglePause() {
  if (playing()) game.paused = !game.paused;
}

export function handleLayoutChange(prev) {
  player.y = L.playerY;
  if (!prev || !prev.H || !prev.playerY) return;
  const seen = new Set();
  for (const q of game.spawnQ) {
    if (q.path && !seen.has(q.path)) {
      seen.add(q.path);
      rescalePath(q.path, prev.H, prev.playerY);
    }
  }
  for (const e of world.enemies) {
    if (e.path && !seen.has(e.path)) {
      seen.add(e.path);
      rescalePath(e.path, prev.H, prev.playerY);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */
export function toTitle() {
  game.state = 'title';
  game.stateT = 0;
  game.paused = false;
  game.bossStage = false;
  game.challenge = false;
  game.combo = 0;
  game.comboT = 0;
  game.warp = 1;
  world.enemies = [];
  world.pBullets = [];
  world.eBullets = [];
  world.powerups = [];
  world.particles = [];
  world.rings = [];
  world.popups = [];
  world.boss = null;
  game.msg = null;
  game.rescue = null;
}

export function startGame() {
  Snd.unlock();
  Object.assign(game, {
    score: 0,
    lives: 5,
    nextExtra: 20000,
    stage: 0,
    shots: 0,
    hits: 0,
    combo: 0,
    comboT: 0,
    maxCombo: 0,
    rescue: null,
    msg: null,
    paused: false,
    hitStop: 0,
    slowMo: 0,
    warp: 1,
  });
  player.dual = false;
  player.shield = false;
  player.overchargeT = 0;
  player.invulnT = 0;
  world.particles = [];
  world.rings = [];
  world.popups = [];
  world.powerups = [];
  world.boss = null;
  spawnPlayer();
  nextStage();
  Snd.jingle();
}

export function spawnPlayer() {
  player.x = W / 2;
  player.y = L.playerY;
  player.state = 'alive';
  player.fireCD = 0;
  player.invulnT = 1.1;
}

export function nextStage(forceStage = null) {
  game.stage = forceStage !== null ? forceStage : game.stage + 1;
  world.enemies = [];
  world.eBullets = [];
  world.pBullets = [];
  world.powerups = [];
  world.boss = null;
  game.spawnQ = [];
  game.elapsed = 0;
  game.diveT = 2.5;
  game.combo = 0;
  game.comboT = 0;
  form.t = 0;
  form.bt = 0;
  form.mix = 0;
  game.challenge = game.stage % 4 === 3;
  game.bossStage = game.stage % 4 === 0;
  game.chHits = 0;
  game.chBonusGiven = false;
  game.groups = {};
  game.state = 'intro';
  game.stateT = 0;
  game.warp = game.bossStage ? 3.8 : 2.6;

  if (game.bossStage) {
    Snd.bossWarn();
    world.boss = createBoss(game.stage);
  } else if (game.challenge) {
    Snd.challenge();
    buildChallenge();
  } else {
    if (game.stage > 1) Snd.stageStart();
    buildStage();
  }
  game.spawnQ.sort((a, b) => a.t - b.t);
}

function queue(t, type, col, row, path, speed) {
  const g = Math.floor(t / 3);
  game.groups[g] = game.groups[g] || { total: 0, killed: 0, broken: false };
  game.groups[g].total++;
  game.spawnQ.push({ t, type, col, row, path, speed, g });
}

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
  world.popups.push({ x: clamp(e.x, 70, W - 70), y: e.y, text: '전멸 보너스 ' + pts, t: 1.8, big: true });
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
  [
    ['warden', 3, 0], ['crab', 1, 1], ['warden', 4, 0], ['crab', 2, 1],
    ['warden', 5, 0], ['crab', 7, 1], ['warden', 6, 0], ['crab', 8, 1],
  ].forEach(([ty, c, r], i) => queue(3.0 + i * iv, ty, c, r, B, sp));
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
    type: q.type,
    col: q.col,
    row: q.row,
    x: p0[0],
    y: p0[1],
    ang: Math.PI,
    state: 'enter',
    entering: true,
    path: q.path,
    d: 0,
    pi: 0,
    speed: q.speed,
    hp: q.type === 'warden' ? 2 : 1,
    shots: (!game.challenge && game.stage > 1 && Math.random() < 0.25) ? 1 : 0,
    grp: q.g,
    captive: null,
    beamT: 0,
    beamLen: 0,
    dead: false,
    chal: game.challenge,
    escort: false,
    flash: 0,
  };
}

function entryDone() {
  return game.spawnQ.length === 0 && !world.enemies.some((e) => e.entering);
}

export function addScore(n) {
  game.score += Math.round(n);
  if (game.score >= game.nextExtra) {
    game.lives++;
    Snd.extra();
    game.msg = { text: '보너스 기체 +1', color: '#5dff9a', t: 1.6 };
    game.nextExtra = game.nextExtra === 20000 ? 70000 : game.nextExtra + 70000;
  }
  if (game.score > game.hi) game.hi = game.score;
}

function gameOver() {
  game.state = 'over';
  game.stateT = 0;
  game.msg = null;
  store.set('novaswarm.hi', game.hi);
  Snd.gameOver();
}

/* ------------------------------------------------------------------ */
/* Effects & Powerups                                                  */
/* ------------------------------------------------------------------ */
export function explode(x, y, colors, n = 22, spd = 140, life = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(spd * 0.25, spd);
    const l = rand(life * 0.4, life);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: l, max: l, c: colors[(Math.random() * colors.length) | 0], w: rand(1.1, 2.5),
    });
  }
  world.rings.push({ x, y, r: 4, max: spd * 0.32, t: 0, life: 0.35, c: colors[0] });
}

function spawnHitSparks(x, y, color = '#9ef4ff') {
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + rand(-1.3, 1.3);
    const v = rand(65, 175);
    const l = rand(0.14, 0.28);
    world.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l, c: i % 2 ? color : '#ffffff', w: rand(1, 2) });
  }
}

// Local hull-piercing plasma blast when hitting boss hull or turrets
function spawnBossImpact(x, y, c1 = '#ff6fe0', c2 = '#ffb84a') {
  world.rings.push({ x, y, r: 3, max: 22, t: 0, life: 0.17, c: c2 });
  const colors = ['#ffffff', c2, c1, '#ff4a5c'];
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 0.5 + rand(-1.9, 1.9);
    const v = rand(55, 185);
    const l = rand(0.16, 0.34);
    world.particles.push({
      x: x + rand(-4, 4),
      y: y + rand(-3, 3),
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: l,
      max: l,
      c: colors[i % colors.length],
      w: rand(1.4, 2.8),
    });
  }
}

export function spawnPowerup(x, y, forcedKind = null) {
  if (world.powerups.length >= 2 && !forcedKind) return;
  let kind = forcedKind;
  if (!kind) {
    const r = Math.random();
    kind = r < 0.4 ? 'shield' : r < 0.78 ? 'overcharge' : 'nova';
  }
  world.powerups.push({ x: clamp(x, 24, W - 24), y, vy: 86, kind, t: 0, dead: false });
}

function collectPowerup(p) {
  p.dead = true;
  const info = POWERUP_INFO[p.kind];
  Snd.powerup(p.kind, p.x);
  world.rings.push({ x: p.x, y: p.y, r: 6, max: 60, t: 0, life: 0.35, c: info.color });
  game.msg = { text: info.label, color: info.color, t: 1.5 };
  addScore(300);

  if (p.kind === 'shield') {
    player.shield = true;
  } else if (p.kind === 'overcharge') {
    player.overchargeT = 8.5;
  } else if (p.kind === 'nova') {
    triggerNovaWave();
  }
}

function triggerNovaWave() {
  Snd.novaWave();
  game.shake = Math.max(game.shake, 11);
  game.hitStop = 0.04;
  world.rings.push({ x: player.x, y: player.y, r: 10, max: 320, t: 0, life: 0.55, c: '#ff5fe0' });
  world.rings.push({ x: player.x, y: player.y, r: 4, max: 240, t: 0, life: 0.42, c: '#5feaff' });

  // Vaporize all enemy bullets into glowing sparks
  for (const b of world.eBullets) {
    explode(b.x, b.y, ['#ff6fe0', '#5feaff', '#ffffff'], 5, 70, 0.3);
  }
  world.eBullets = [];

  // Damage enemies & boss
  for (const e of world.enemies) {
    if (!e.dead) {
      e.hp = 1;
      hitEnemy(e, false);
    }
  }
  if (world.boss) {
    damageBossNova(world.boss, 15, bossApi);
  }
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
  e.path = path;
  e.d = 0;
  e.pi = 0;
  e.state = state;
  e.speed = speed;
}

export function startDive(e, px, dir) {
  setPath(e, divePath(e, px, dir), 'dive', diveSpeed());
  e.shots = shotCount();
  Snd.dive(e.x, px);
}

export function startBeamDive(e) {
  const dir = e.col < 5 ? -1 : 1;
  const tx = clamp(player.x, 40, W - 40);
  const by = L.playerY - 190;
  setPath(e, buildPath([
    [e.x, e.y], [e.x + dir * 16, e.y - 19], [e.x + dir * 38, e.y - 6], [e.x + dir * 29, e.y + 48],
    [(e.x + tx) / 2, by - 60], [tx, by - 15], [tx, by],
  ]), 'toBeam', diveSpeed());
  e.shots = 0;
  Snd.dive(e.x, tx);
}

function launchDive() {
  const list = world.enemies.filter((e) => e.state === 'form');
  if (!list.length) return;
  const wardens = list.filter((o) => o.type === 'warden');
  const pool = wardens.length && Math.random() < 0.3 ? wardens : list;
  const e = pool[(Math.random() * pool.length) | 0];
  const dir = e.col < 5 ? -1 : 1;
  const px = clamp(player.x + rand(-40, 40), 24, W - 24);
  if (e.type === 'warden') {
    const canBeam = !e.captive && !player.dual && !game.rescue && game.lives > 0 &&
      !world.enemies.some((o) => o.captive || o.state === 'toBeam' || o.state === 'beam' || o.state === 'carry');
    if (canBeam && Math.random() < 0.5) {
      startBeamDive(e);
      return;
    }
    startDive(e, px, dir);
    world.enemies
      .filter((o) => o.state === 'form' && o.type === 'crab' && o.row === 1 && Math.abs(o.col - e.col) <= 1)
      .slice(0, 2)
      .forEach((o) => startDive(o, clamp(px + (o.col - e.col) * 26, 24, W - 24), dir));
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
    world.eBullets.push({ x: e.x, y: e.y + 10, vx, vy: sp, boss: false });
  }
}

function capturePlayer(e) {
  player.state = 'captured';
  player.dual = false;
  player.shield = false;
  game.lives--;
  e.captive = { state: 'rising', x: player.x, y: player.y, spin: 0 };
  e.state = 'carry';
  world.pBullets = [];
  Snd.capture();
}

function updateEnemy(e, dt) {
  const ox = e.x, oy = e.y;
  if (e.flash > 0) e.flash -= dt;
  switch (e.state) {
    case 'enter':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.chal || e.escort) {
          e.dead = true;
          groupEscaped(e);
        } else {
          e.state = 'toSlot';
        }
      }
      break;
    case 'toSlot': {
      const tx = slotX(e.col), ty = slotY(e.row);
      const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy);
      const step = Math.max(150, e.speed * 0.9) * dt;
      if (dist <= step + 0.5) {
        e.x = tx; e.y = ty; e.state = 'form';
        if (e.entering) groupEscaped(e);
        e.entering = false;
      } else {
        e.x += (dx / dist) * step;
        e.y += (dy / dist) * step;
      }
      break;
    }
    case 'form':
      e.x = slotX(e.col);
      e.y = slotY(e.row);
      break;
    case 'dive':
      maybeShoot(e, dt);
      if (followPath(e, dt)) {
        if (e.type === 'traitor' || e.escort) e.dead = true;
        else { e.state = 'toSlot'; e.x = slotX(e.col); e.y = -30; }
      }
      break;
    case 'toBeam':
      if (followPath(e, dt)) {
        e.state = 'beam';
        e.beamT = 0;
        Snd.beam(e.x);
      }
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
      if (e.captive && e.captive.state === 'held') {
        e.state = 'toSlot';
        e.speed = 130;
      }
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

function hitEnemy(e, countHit = true, dmg = 1) {
  if (countHit) game.hits++;
  if (e.hp > dmg) {
    e.hp -= dmg;
    e.flash = 0.12;
    spawnHitSparks(e.x, e.y + 6, '#7fe8ff');
    Snd.hit(e.x, e.type === 'warden');
    return;
  }
  e.dead = true;

  // Combo chain update
  game.combo = game.comboT > 0 ? game.combo + 1 : 1;
  game.comboT = 1.85;
  if (game.combo > game.maxCombo) game.maxCombo = game.combo;
  const mult = Math.min(2.0, 1 + Math.max(0, game.combo - 1) * 0.1);

  const diving = e.state !== 'form' && !e.entering;
  const table = { zip: [50, 100], crab: [80, 160], warden: [150, 400], traitor: [1000, 1000] };
  let pts = table[e.type][diving ? 1 : 0];
  if (e.type === 'warden' && diving && e.captive) pts = 800;
  if (e.chal) {
    pts = 100;
    game.chHits++;
  } else {
    pts = Math.round((pts * mult) / 10) * 10;
  }

  if ((diving && !e.chal) || game.combo >= 4) {
    const label = game.combo >= 4 && !e.chal ? `${pts} (${game.combo}×)` : String(pts);
    world.popups.push({ x: clamp(e.x, 42, W - 42), y: e.y, text: label, t: 1.05 });
  }

  addScore(pts);
  groupKill(e);
  explode(e.x, e.y, ENEMY_COLORS[e.type], e.type === 'warden' ? 36 : 24, e.type === 'warden' ? 195 : 150);
  game.shake = Math.max(game.shake, e.type === 'warden' ? 4.5 : 2.2);
  if (e.type === 'warden') game.hitStop = Math.max(game.hitStop, 0.028);
  Snd.boom(e.type, e.x, game.combo);

  // Restrained powerup drop chance (non-challenge stages)
  if (!e.chal && !e.escort) {
    if (e.type === 'warden' && Math.random() < 0.36) spawnPowerup(e.x, e.y);
    else if (diving && Math.random() < 0.06) spawnPowerup(e.x, e.y);
  }

  const c = e.captive;
  if (!c) return;
  if (c.state === 'rising') {
    player.state = 'alive';
    player.x = clamp(c.x, 16, W - 16);
    game.lives++;
  } else if (e.state === 'form') {
    const dir = c.x < W / 2 ? 1 : -1;
    const px = clamp(player.x, 24, W - 24);
    world.enemies.push({
      type: 'traitor', col: 0, row: 0, x: c.x, y: c.y, ang: Math.PI, state: 'dive', entering: false,
      path: buildPath([[c.x, c.y], [c.x, c.y - 16], [c.x + dir * 32, c.y + 32], [px, L.playerY * 0.75], [px + dir * 50, L.H + 40]]),
      d: 0, pi: 0, speed: diveSpeed() + 40, hp: 1, shots: 2, captive: null, beamT: 0, beamLen: 0, dead: false, chal: false, escort: false, flash: 0,
    });
  } else {
    game.rescue = { x: c.x, y: c.y, t: 0 };
    game.msg = { text: '기체 구출 성공!', color: '#5feaff', t: 2 };
    Snd.rescue();
  }
}

export function playerShips() {
  return player.dual
    ? [{ x: player.x - HALF_GAP, side: -1 }, { x: player.x + HALF_GAP, side: 1 }]
    : [{ x: player.x, side: 0 }];
}

function killShip(side) {
  if (player.invulnT > 0) return;

  // Energy shield absorbs one hit cleanly
  if (player.shield) {
    player.shield = false;
    player.invulnT = 0.85;
    game.shake = 7;
    explode(player.x, player.y, ['#4ff2ff', '#ffffff', '#7a5cff'], 28, 170, 0.55);
    world.rings.push({ x: player.x, y: player.y, r: 8, max: 75, t: 0, life: 0.35, c: '#4ff2ff' });
    game.msg = { text: '실드 방어!', color: '#4ff2ff', t: 1.1 };
    Snd.shieldHit(player.x);
    return;
  }

  game.shake = 10;
  game.combo = 0;
  game.comboT = 0;
  if (player.dual) {
    const sx = player.x + side * HALF_GAP;
    explode(sx, player.y, ['#ffffff', '#5feaff', '#ff3b5c', '#ffd23f'], 40, 180, 1);
    player.dual = false;
    player.x -= side * HALF_GAP;
    player.invulnT = 0.7;
    Snd.playerDie(sx);
    return;
  }
  explode(player.x, player.y, ['#ffffff', '#5feaff', '#ff3b5c', '#ffd23f'], 60, 220, 1.3);
  world.rings.push({ x: player.x, y: player.y, r: 6, max: 110, t: 0, life: 0.6, c: '#5feaff' });
  player.state = 'dead';
  player.overchargeT = 0;
  player.respawnT = 2.5;
  game.lives--;
  world.pBullets = [];
  Snd.playerDie(player.x);
}

// Adapter object passed to boss.js to avoid circular imports
const bossApi = {
  explode,
  spawnHitSparks,
  spawnBossImpact,
  spawnPowerup,
  addScore,
  playerShips,
  hitPlayer: killShip,
  addRing(x, y, r, max, life, c) {
    world.rings.push({ x, y, r, max, t: 0, life, c });
  },
  addPopup(x, y, text, big = false) {
    world.popups.push({ x: clamp(x, 76, W - 76), y, text, t: big ? 2.0 : 1.1, big });
  },
  spawnSpark(x, y, vx, vy, c) {
    const l = rand(0.25, 0.5);
    world.particles.push({ x, y, vx, vy, life: l, max: l, c, w: rand(1.4, 2.6) });
  },
  spawnBullet(x, y, vx, vy, boss = true) {
    world.eBullets.push({ x, y, vx, vy, boss });
  },
  clearEnemyBullets() {
    for (const b of world.eBullets) explode(b.x, b.y, ['#ff6fe0', '#ffffff'], 4, 60, 0.25);
    world.eBullets = [];
  },
  spawnEscort(b) {
    if (world.enemies.length >= 3) return;
    const count = 2;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = clamp(b.x + side * 62, 20, W - 20);
      const sy = b.y + 8;
      const px = clamp(player.x + rand(-50, 50), 24, W - 24);
      const e = {
        type: i === 2 ? 'crab' : 'zip',
        col: 0, row: 0, x: sx, y: sy, ang: Math.PI, state: 'dive', entering: false,
        path: buildPath([
          [sx, sy],
          [clamp(sx + side * 40, 18, W - 18), sy + 55],
          [clamp((sx + px) / 2, 20, W - 20), L.playerY * 0.55],
          [px, L.playerY * 0.85],
          [clamp(px - side * 40, 20, W - 20), L.H + 40],
        ]),
        d: 0, pi: 0, speed: diveSpeed() + 15, hp: 1, shots: 1,
        grp: -1, captive: null, beamT: 0, beamLen: 0, dead: false, chal: false, escort: true, flash: 0,
      };
      world.enemies.push(e);
    }
    Snd.dive(b.x, player.x);
  },
  setShake(v) { game.shake = Math.max(game.shake, v); },
  setHitStop(v) { game.hitStop = Math.max(game.hitStop, v); },
  setSlowMo(v) { game.slowMo = Math.max(game.slowMo, v); },
  setMsg(text, color, t) { game.msg = { text, color, t }; },
};

/* ------------------------------------------------------------------ */
/* Update                                                              */
/* ------------------------------------------------------------------ */
function updatePlayer(dt) {
  player.y = L.playerY;
  if (player.invulnT > 0) player.invulnT = Math.max(0, player.invulnT - dt);
  if (player.overchargeT > 0) player.overchargeT = Math.max(0, player.overchargeT - dt);

  if (player.state === 'alive') {
    let mv = 0;
    if (keys.ArrowLeft || keys.KeyA) mv -= 1;
    if (keys.ArrowRight || keys.KeyD) mv += 1;
    player.x += mv * 285 * dt + touch.dx;
    touch.dx = 0;
    const half = player.dual ? 16 + HALF_GAP : 16;
    player.x = clamp(player.x, half, W - half);

    player.fireCD -= dt;
    const hold = keys.Space || keys.KeyZ || keys.KeyJ || touch.active;
    const superShot = player.overchargeT > 0;
    const max = (player.dual ? 8 : 4) + (superShot ? 2 : 0);
    if ((game.fireQueued || (hold && player.fireCD <= 0)) && world.pBullets.length < max) {
      const dmg = superShot ? 2 : 1;
      const sp = superShot ? 940 : 820;
      if (player.dual) {
        world.pBullets.push(
          { x: player.x - HALF_GAP, y: player.y - 16, super: superShot, dmg, sp },
          { x: player.x + HALF_GAP, y: player.y - 16, super: superShot, dmg, sp }
        );
        game.shots += 2; // Fix #1: count both bullets accurately so accuracy never exceeds 100%
      } else {
        world.pBullets.push({ x: player.x, y: player.y - 16, super: superShot, dmg, sp });
        game.shots += 1;
      }
      player.fireCD = superShot ? 0.095 : 0.14;
      Snd.shoot(player.x, player.dual, superShot);
    }
  } else if (player.state === 'dead' && game.state !== 'over') {
    touch.dx = 0;
    player.respawnT -= dt;
    const bossBeam = world.boss && world.boss.beamState === 'fire';
    const busy = bossBeam || world.enemies.some((e) => ['dive', 'toBeam', 'beam', 'carry'].includes(e.state) || (e.state === 'toSlot' && !e.entering));
    if (player.respawnT <= 0 && (!busy || player.respawnT < -5)) {
      if (game.lives > 0) {
        spawnPlayer();
        world.eBullets = [];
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

  if (game.comboT > 0) {
    game.comboT -= dt;
    if (game.comboT <= 0) game.combo = 0;
  }

  for (const e of world.enemies) updateEnemy(e, dt);

  if (world.boss && (game.state === 'play' || (game.state === 'intro' && game.stateT > 1.2 && world.boss.state === 'enter'))) {
    const bossDone = updateBoss(world.boss, dt, player, bossApi);
    if (bossDone) {
      world.boss = null;
      // Clear any remaining escorts cleanly
      for (const e of world.enemies) {
        if (!e.dead) {
          explode(e.x, e.y, ENEMY_COLORS[e.type], 14, 120, 0.5);
          e.dead = true;
        }
      }
    }
  }

  if (game.state === 'play' && !game.challenge && !game.bossStage && entryDone() && player.state === 'alive') {
    game.diveT -= dt;
    if (game.diveT <= 0) {
      const few = world.enemies.length <= 6;
      const active = world.enemies.filter((e) => e.state !== 'form').length;
      const maxA = Math.min(2 + Math.floor(game.stage / 2), 7) + (few ? 3 : 0);
      game.diveT = Math.max(0.5, 2.4 - stageK() * 0.12) * rand(0.6, 1.2) * (few ? 0.5 : 1);
      if (active < maxA) launchDive();
    }
  }

  // Player bullets
  for (const b of world.pBullets) {
    b.y -= (b.sp || 760) * dt;
    if (b.y < -24) { b.dead = true; continue; }

    // Hit boss first if present
    if (world.boss && hitBossWithBullet(world.boss, b, b.dmg || 1, bossApi)) {
      b.dead = true;
      game.hits++;
      continue;
    }

    for (const e of world.enemies) {
      if (e.dead) continue;
      const hb = HB[e.type];
      if (Math.abs(b.x - e.x) < hb[0] + (b.super ? 2 : 0) && Math.abs(b.y - e.y) < hb[1] + (b.super ? 2 : 0)) {
        b.dead = true;
        hitEnemy(e, true, b.dmg || 1);
        break;
      }
      const c = e.captive;
      if (c && c.state === 'held' && Math.abs(b.x - c.x) < 12 && Math.abs(b.y - c.y) < 13) {
        b.dead = true;
        explode(c.x, c.y, ['#ff3b5c', '#ffffff', '#ffd23f'], 26, 140);
        e.captive = null;
        Snd.boom('crab', c.x, 1);
        break;
      }
    }
  }
  world.pBullets = world.pBullets.filter((b) => !b.dead);

  // Powerups
  for (const p of world.powerups) {
    p.t += dt;
    p.y += p.vy * dt;
    p.x += Math.sin(p.t * 4) * 16 * dt;
    if (p.y > L.H + 24) { p.dead = true; continue; }
    if (player.state === 'alive') {
      for (const s of playerShips()) {
        if (Math.abs(p.x - s.x) < 22 && Math.abs(p.y - player.y) < 22) {
          collectPowerup(p);
          break;
        }
      }
    }
  }
  world.powerups = world.powerups.filter((p) => !p.dead);

  // Enemy bullets & collisions with player
  for (const b of world.eBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > L.H + 14 || b.x < -14 || b.x > W + 14) b.dead = true;
  }
  if (player.state === 'alive') {
    for (const b of world.eBullets) {
      if (b.dead) continue;
      for (const s of playerShips()) {
        if (Math.abs(b.x - s.x) < (b.boss ? 10 : 8) && Math.abs(b.y - player.y) < (b.boss ? 12 : 11)) {
          b.dead = true;
          killShip(s.side);
          break;
        }
      }
      if (player.state !== 'alive') break;
    }
  }
  if (player.state === 'alive') {
    for (const e of world.enemies) {
      if (e.dead || e.state === 'form') continue;
      for (const s of playerShips()) {
        if (Math.abs(e.x - s.x) < 18 && Math.abs(e.y - player.y) < 16) {
          hitEnemy(e, false, 99);
          killShip(s.side);
          break;
        }
      }
      if (player.state !== 'alive') break;
    }
  }
  world.eBullets = world.eBullets.filter((b) => !b.dead);
  world.enemies = world.enemies.filter((e) => !e.dead);

  // Rescue docking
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
      } else {
        r.x += (dx / d) * st;
        r.y += (dy / d) * st;
      }
    }
  }

  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const g of world.rings) g.t += dt;
  world.rings = world.rings.filter((g) => g.t < g.life);
  for (const p of world.popups) p.t -= dt;
  world.popups = world.popups.filter((p) => p.t > 0);
  if (game.msg) {
    game.msg.t -= dt;
    if (game.msg.t <= 0) game.msg = null;
  }
}

export function update(dt, updateBackground) {
  game.anim += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);

  // Smoothly relax warp speed back toward 1 during active play
  const targetWarp = game.state === 'clear' ? 4.2 : game.state === 'intro' ? (game.bossStage ? 2.6 : 1.9) : 1;
  game.warp += (targetWarp - game.warp) * Math.min(1, dt * 3.5);

  updateBackground(dt, game.warp, game.state === 'over');
  if (game.paused) return;

  // Brief impact freeze (hit-stop) for tactile arcade punch
  if (game.hitStop > 0) {
    game.hitStop = Math.max(0, game.hitStop - dt);
    return;
  }

  let simDt = dt;
  if (game.slowMo > 0) {
    game.slowMo = Math.max(0, game.slowMo - dt);
    simDt = dt * 0.35;
  }

  game.stateT += simDt;

  switch (game.state) {
    case 'title':
      break;
    case 'intro': {
      updatePlayer(simDt);
      updateWorld(simDt);
      const introDur = game.bossStage ? 2.5 : 2.2;
      if (game.stateT > introDur) {
        game.state = 'play';
        game.stateT = 0;
      }
      break;
    }
    case 'play':
      game.elapsed += simDt;
      while (game.spawnQ.length && game.spawnQ[0].t <= game.elapsed) {
        world.enemies.push(makeEnemy(game.spawnQ.shift()));
      }
      updatePlayer(simDt);
      updateWorld(simDt);
      if (game.spawnQ.length === 0 && world.enemies.length === 0 && !world.boss && !game.rescue && player.state === 'alive') {
        game.state = game.challenge ? 'chResult' : 'clear';
        game.stateT = 0;
      }
      break;
    case 'clear':
      updatePlayer(simDt);
      updateWorld(simDt);
      if (game.stateT > 1.7) nextStage();
      break;
    case 'chResult':
      updatePlayer(simDt);
      updateWorld(simDt);
      if (game.stateT > 2.2 && !game.chBonusGiven) {
        game.chBonusGiven = true;
        addScore(game.chHits === 40 ? 10000 : game.chHits * 100);
        Snd.extra();
      }
      if (game.stateT > 5) nextStage();
      break;
    case 'over':
      updateWorld(simDt);
      break;
  }
}
