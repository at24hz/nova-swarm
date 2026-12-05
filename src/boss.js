import { W, clamp, rand, ENEMY_COLORS } from './utils.js';
import { L } from './layout.js';
import { Snd } from './audio.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function createBoss(stage) {
  const tier = Math.max(1, Math.floor(stage / 4));
  const coreMax = 52 + (tier - 1) * 20;
  const turretMax = 15 + (tier - 1) * 6;
  const tag = tier === 1 ? 'NOVA DREADNOUGHT' : `NOVA DREADNOUGHT Mk.${ROMAN[tier] || tier}`;
  return {
    tier,
    name: tag,
    x: W / 2,
    y: -70,
    targetY: L.formY + 34,
    vx: 0,
    state: 'enter', // 'enter' | 'fight' | 'dying'
    phase: 1,
    hp: coreMax,
    maxHp: coreMax,
    displayRatio: 1,
    flash: 0,
    barFlash: 0,
    recoilY: 0,
    hitShake: 0,
    t: 0,
    dir: 1,
    attackT: 1.8,
    turretT: 1.6,
    escortT: 8.5,
    beamState: 'idle', // 'idle' | 'charge' | 'fire'
    beamT: 0,
    beamX: W / 2,
    beamCD: 5.5,
    dyingT: 0,
    diePopT: 0,
    spiralAng: 0,
    turrets: [
      { side: -1, ox: -48, oy: 6, hp: turretMax, maxHp: turretMax, alive: true, flash: 0, recoilY: 0 },
      { side: 1, ox: 48, oy: 6, hp: turretMax, maxHp: turretMax, alive: true, flash: 0, recoilY: 0 },
    ],
  };
}

export function bossTurretPos(b, tr) {
  return { x: b.x + tr.ox, y: b.y + tr.oy };
}

export function bossTotalHp(b) {
  let cur = Math.max(0, b.hp);
  let max = b.maxHp;
  for (const tr of b.turrets) {
    max += tr.maxHp;
    if (tr.alive) cur += Math.max(0, tr.hp);
  }
  return { cur, max, ratio: max ? cur / max : 0 };
}

export function updateBoss(b, dt, player, api) {
  if (!b) return false;
  b.t += dt;
  b.targetY = L.formY + 34;
  if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
  if (b.barFlash > 0) b.barFlash = Math.max(0, b.barFlash - dt);
  if (b.recoilY < 0) b.recoilY = Math.min(0, b.recoilY + dt * 32);
  if (b.hitShake > 0) b.hitShake = Math.max(0, b.hitShake - dt * 24);
  const { ratio: curTotalRatio } = bossTotalHp(b);
  if (b.displayRatio > curTotalRatio) {
    b.displayRatio = Math.max(curTotalRatio, b.displayRatio - dt * 0.42);
  }
  for (const tr of b.turrets) {
    if (tr.flash > 0) tr.flash = Math.max(0, tr.flash - dt);
    if (tr.recoilY < 0) tr.recoilY = Math.min(0, tr.recoilY + dt * 36);
    if (tr.alive && tr.hp < tr.maxHp * 0.5 && Math.random() < dt * 8) {
      const pos = bossTurretPos(b, tr);
      api.spawnSpark(pos.x + rand(-8, 8), pos.y + rand(-6, 8), rand(-30, 30), rand(-40, -10), '#ffb84a');
    }
  }

  // Entry descent
  if (b.state === 'enter') {
    b.y += (b.targetY - b.y) * Math.min(1, dt * 2.8) + 28 * dt;
    if (b.y >= b.targetY - 1) {
      b.y = b.targetY;
      b.state = 'fight';
      api.setShake(5);
    }
    return false;
  }

  // Multi-stage chain detonation death sequence
  if (b.state === 'dying') {
    b.dyingT += dt;
    b.diePopT -= dt;
    b.beamState = 'idle';
    if (b.diePopT <= 0) {
      b.diePopT = 0.14;
      const ex = b.x + rand(-46, 46);
      const ey = b.y + rand(-24, 24);
      api.explode(ex, ey, ENEMY_COLORS.boss, 24, 190, 0.75);
      api.setShake(7);
    }
    if (b.dyingT >= 0.95) {
      const bonus = 5000 * b.tier;
      api.explode(b.x, b.y, ENEMY_COLORS.boss, 85, 290, 1.4);
      api.addRing(b.x, b.y, 12, 165, 0.65, '#ff6fe0');
      api.addRing(b.x, b.y, 8, 120, 0.45, '#ffffff');
      api.addScore(bonus);
      api.addPopup(b.x, b.y, '보스 격파 +' + bonus.toLocaleString('en-US'), true);
      api.setShake(14);
      api.setSlowMo(0.32);
      api.spawnPowerup(b.x, b.y, Math.random() < 0.5 ? 'shield' : 'overcharge');
      return true; // boss finished dying
    }
    return false;
  }

  // Phase transition check
  const ratio = b.hp / b.maxHp;
  const nextPhase = ratio <= 0.28 ? 3 : ratio <= 0.62 ? 2 : 1;
  if (nextPhase > b.phase) {
    b.phase = nextPhase;
    api.explode(b.x, b.y, ['#ff4a7a', '#ffd84d', '#ffffff'], 36, 210, 0.9);
    api.addRing(b.x, b.y, 10, 130, 0.45, '#ff4a7a');
    api.setShake(9);
    api.setHitStop(0.045);
    Snd.boom('turret', b.x, 1);
    api.setMsg(
      b.phase === 2 ? '보스 과부하!' : '최종 페이즈 — 코어 폭주!',
      b.phase === 2 ? '#ffaa3f' : '#ff4a6a',
      1.8
    );
    b.beamCD = 1.4;
  }

  // Smoke/spark damage telemetry at low HP
  if (b.phase >= 2 && Math.random() < dt * (b.phase === 3 ? 22 : 10)) {
    api.spawnSpark(b.x + rand(-36, 36), b.y + rand(-16, 18), rand(-35, 35), rand(-50, -15), b.phase === 3 ? '#ff5a5a' : '#ffaa44');
  }

  // Movement: freezes X during plasma beam firing so player can dodge cleanly
  const speedBase = (b.phase === 1 ? 54 : b.phase === 2 ? 74 : 98) + (b.tier - 1) * 8;
  if (b.beamState === 'idle') {
    b.x += b.dir * speedBase * dt;
    const margin = b.turrets.some((tr) => tr.alive) ? 68 : 48;
    if (b.x < margin) { b.x = margin; b.dir = 1; }
    if (b.x > W - margin) { b.x = W - margin; b.dir = -1; }
    b.y = b.targetY + Math.sin(b.t * (b.phase === 3 ? 2.6 : 1.7)) * (b.phase === 3 ? 11 : 7);
  } else if (b.beamState === 'charge') {
    // Gently tracks player X only during early part of charge telegraph
    if (b.beamT < 0.35 && player.state === 'alive') {
      b.x += clamp(player.x - b.x, -55 * dt, 55 * dt);
      b.x = clamp(b.x, 54, W - 54);
    }
    b.beamX = b.x;
  }

  // Main core plasma beam state machine (Phase 2 & 3)
  if (b.phase >= 2 && player.state === 'alive') {
    if (b.beamState === 'idle') {
      b.beamCD -= dt;
      if (b.beamCD <= 0) {
        b.beamState = 'charge';
        b.beamT = 0;
        b.beamX = b.x;
        Snd.bossCharge(b.x);
      }
    } else if (b.beamState === 'charge') {
      b.beamT += dt;
      const chargeDur = b.phase === 3 ? 0.98 : 1.15;
      if (b.beamT >= chargeDur) {
        b.beamState = 'fire';
        b.beamT = 0;
        api.setShake(8);
        Snd.bossLaser(b.x);
      }
    } else if (b.beamState === 'fire') {
      b.beamT += dt;
      // Continuous beam collision check against player ships
      if (player.state === 'alive') {
        for (const s of api.playerShips()) {
          if (Math.abs(s.x - b.beamX) < 18) {
            api.hitPlayer(s.side);
            break;
          }
        }
      }
      if (b.beamT >= 0.9) {
        b.beamState = 'idle';
        b.beamCD = Math.max(3.8, (b.phase === 3 ? 5.2 : 6.6) - (b.tier - 1) * 0.3);
      }
    }
  } else if (b.beamState !== 'idle' && player.state !== 'alive') {
    b.beamState = 'idle';
    b.beamCD = 3.2;
  }

  // Core bullet patterns
  if (player.state === 'alive' && b.beamState !== 'fire') {
    b.attackT -= dt;
    if (b.attackT <= 0) {
      const sp = 175 + b.tier * 10 + b.phase * 12;
      if (b.phase === 1) {
        // Fan spread aimed toward player
        const base = Math.atan2(player.y - (b.y + 22), player.x - b.x);
        const count = b.tier >= 3 ? 5 : 3;
        const step = 0.24;
        for (let i = 0; i < count; i++) {
          const a = base + (i - (count - 1) / 2) * step;
          api.spawnBullet(b.x, b.y + 24, Math.cos(a) * sp, Math.sin(a) * sp, true);
        }
        b.attackT = Math.max(1.5, 2.2 - b.tier * 0.1);
      } else if (b.phase === 2) {
        // Alternating fan spread with safe center lane
        const count = 4;
        const base = Math.PI / 2 + Math.sin(b.t * 1.9) * 0.2;
        for (let i = 0; i < count; i++) {
          const a = base + (i - 1.5) * 0.26;
          api.spawnBullet(b.x, b.y + 24, Math.cos(a) * sp, Math.sin(a) * sp, true);
        }
        b.attackT = Math.max(1.3, 1.75 - b.tier * 0.08);
      } else {
        // Phase 3 spiral ring burst
        const bolts = 4 + Math.min(2, b.tier);
        b.spiralAng += 0.35;
        for (let i = 0; i < bolts; i++) {
          const a = Math.PI * 0.18 + (i / (bolts - 1)) * Math.PI * 0.64 + Math.sin(b.spiralAng) * 0.12;
          api.spawnBullet(b.x, b.y + 22, Math.cos(a) * sp, Math.sin(a) * sp, true);
        }
        b.attackT = Math.max(1.05, 1.4 - b.tier * 0.07);
      }
    }

    // Living wing turrets fire aimed orbs
    const aliveTurrets = b.turrets.filter((tr) => tr.alive);
    if (aliveTurrets.length) {
      b.turretT -= dt;
      if (b.turretT <= 0) {
        const sp = 185 + b.tier * 10;
        for (const tr of aliveTurrets) {
          const pos = bossTurretPos(b, tr);
          const a = Math.atan2(player.y - pos.y, player.x - pos.x);
          api.spawnBullet(pos.x, pos.y + 14, Math.cos(a) * sp, Math.sin(a) * sp, false);
        }
        b.turretT = Math.max(1.8, 2.8 - b.tier * 0.14);
      }
    }

    // Periodic escort fighters
    b.escortT -= dt;
    if (b.escortT <= 0) {
      api.spawnEscort(b);
      b.escortT = Math.max(7.5, 10.5 - b.tier * 0.4);
    }
  }

  return false;
}

export function hitBossWithBullet(b, bullet, dmg, api) {
  if (!b || b.state !== 'fight') return false;

  // Check wing turrets first
  for (const tr of b.turrets) {
    if (!tr.alive) continue;
    const pos = bossTurretPos(b, tr);
    if (Math.abs(bullet.x - pos.x) < 17 && Math.abs(bullet.y - pos.y) < 18) {
      tr.hp -= dmg;
      tr.flash = 0.16;
      tr.recoilY = Math.max(-5.5, tr.recoilY - 3.2);
      b.barFlash = 0.14;
      b.hitShake = Math.max(b.hitShake, 2.2);
      api.spawnBossImpact(bullet.x, bullet.y, '#5feaff', '#ffd84d');
      if (tr.hp <= 0) {
        tr.alive = false;
        api.explode(pos.x, pos.y, ENEMY_COLORS.boss, 38, 200, 0.9);
        api.addRing(pos.x, pos.y, 6, 85, 0.4, '#ffd84d');
        api.addScore(1000 * b.tier);
        api.addPopup(pos.x, pos.y, '터렛 파괴 +' + (1000 * b.tier), true);
        api.setShake(7);
        api.setHitStop(0.04);
        Snd.boom('turret', pos.x, 1);
        // Destroying a turret guarantees a helpful drop
        api.spawnPowerup(pos.x, pos.y, tr.side < 0 ? 'overcharge' : 'shield');
      } else {
        Snd.bossHit(pos.x, Math.max(0, tr.hp / tr.maxHp));
      }
      return true;
    }
  }

  // Check central core hull
  if (Math.abs(bullet.x - b.x) < 30 && Math.abs(bullet.y - b.y) < 28) {
    // Slightly armored while both turrets are still up, rewarding turret breaks
    const bothUp = b.turrets[0].alive && b.turrets[1].alive;
    const effDmg = bothUp ? dmg * 0.85 : dmg;
    b.hp -= effDmg;
    b.flash = 0.15;
    b.barFlash = 0.14;
    b.recoilY = Math.max(-5, b.recoilY - 2.6);
    b.hitShake = Math.max(b.hitShake, 2.8);
    api.setShake(1.4);
    api.spawnBossImpact(bullet.x, bullet.y, '#ff6fe0', '#ffb84a');
    if (b.hp <= 0) {
      b.hp = 0;
      b.state = 'dying';
      b.dyingT = 0;
      b.diePopT = 0;
      b.beamState = 'idle';
      api.clearEnemyBullets();
      api.setHitStop(0.055);
      Snd.bossDie(b.x);
    } else {
      Snd.bossHit(b.x, Math.max(0, b.hp / b.maxHp));
    }
    return true;
  }

  return false;
}

export function damageBossNova(b, dmg, api) {
  if (!b || b.state !== 'fight') return;
  for (const tr of b.turrets) {
    if (!tr.alive) continue;
    tr.hp -= dmg * 0.6;
    tr.flash = 0.18;
    if (tr.hp <= 0) {
      tr.alive = false;
      const pos = bossTurretPos(b, tr);
      api.explode(pos.x, pos.y, ENEMY_COLORS.boss, 32, 180, 0.8);
      api.addScore(1000 * b.tier);
    }
  }
  b.hp -= dmg;
  b.flash = 0.2;
  if (b.hp <= 0) {
    b.hp = 0;
    b.state = 'dying';
    b.dyingT = 0;
    b.diePopT = 0;
    b.beamState = 'idle';
    api.clearEnemyBullets();
    Snd.bossDie(b.x);
  }
}
