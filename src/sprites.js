import { FONT, POWERUP_INFO } from './utils.js';
import { L } from './layout.js';

export let SPR = null;

export const lin = (g, x0, y0, x1, y1, stops) => {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
};

export const radial = (g, x, y, r0, r1, stops) => {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
};

function makeSprite(w, h, draw, pad = 12) {
  const rs = L.rs || 1;
  const cw = w + pad * 2;
  const ch = h + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(cw * rs);
  c.height = Math.ceil(ch * rs);
  const g = c.getContext('2d');
  g.scale(rs, rs);
  g.translate(cw / 2, ch / 2);
  draw(g);
  return { c, w: cw, h: ch };
}

function mirrored(g, fn) {
  fn(1);
  g.save();
  g.scale(-1, 1);
  fn(-1);
  g.restore();
}

const PAL_SHIP = {
  body0: '#ffffff', body1: '#d8e4f5', shade: '#8fa4c4',
  red: '#ff2b45', redDark: '#b80f28',
  blue: '#2698ff', blueGlow: '#5ce6ff',
  glow: 'rgba(130,210,255,0.85)',
};
const PAL_SHIP_RED = {
  body0: '#ff6e7a', body1: '#c81c2e', shade: '#6e0a16',
  red: '#ffd83d', redDark: '#b87a00',
  blue: '#ff9638', blueGlow: '#ffe07a',
  glow: 'rgba(255,70,70,0.9)',
};

// Classic Galaga-inspired Twin-Wing Fighter (white hull, blue inner accents, red wing cannons & nose)
function drawShip(g, p) {
  g.save();
  g.shadowColor = p.glow;
  g.shadowBlur = 10;

  // Main stepped fighter silhouette
  g.beginPath();
  g.moveTo(0, -17);        // needle nose tip
  g.lineTo(2.4, -9);
  g.lineTo(4.2, -4);
  g.lineTo(7.5, -1);       // inner wing step
  g.lineTo(8.5, 4);
  g.lineTo(13.5, 5.5);     // outer wing pylon
  g.lineTo(15, 2);         // outer wingtip gun tip
  g.lineTo(15.5, 13.5);    // outer wing trailing edge
  g.lineTo(11.5, 13.5);
  g.lineTo(10, 10.5);
  g.lineTo(6.5, 11.5);
  g.lineTo(4.2, 15);       // engine cowling
  g.lineTo(-4.2, 15);
  g.lineTo(-6.5, 11.5);
  g.lineTo(-10, 10.5);
  g.lineTo(-11.5, 13.5);
  g.lineTo(-15.5, 13.5);
  g.lineTo(-15, 2);
  g.lineTo(-13.5, 5.5);
  g.lineTo(-8.5, 4);
  g.lineTo(-7.5, -1);
  g.lineTo(-4.2, -4);
  g.lineTo(-2.4, -9);
  g.closePath();
  g.fillStyle = lin(g, 0, -17, 0, 15, [[0, p.body0], [0.65, p.body1], [1, p.shade]]);
  g.fill();
  g.restore();

  // Red wingtip cannons & mid-wing weapon pods
  mirrored(g, () => {
    g.fillStyle = p.red;
    // Outer red gun barrel & wingtip fin
    g.fillRect(13.2, 1.5, 2.3, 6.2);
    // Inner red wing stripe
    g.beginPath();
    g.moveTo(7.2, -1); g.lineTo(9.4, 2.5); g.lineTo(9.4, 8.8); g.lineTo(7.0, 7.5);
    g.closePath();
    g.fill();

    // Blue intake / accent chevrons (iconic white-red-blue triad)
    g.fillStyle = p.blue;
    g.beginPath();
    g.moveTo(3.5, 1.5); g.lineTo(7.0, 4.5); g.lineTo(7.0, 9.2); g.lineTo(3.5, 7.5);
    g.closePath();
    g.fill();
  });

  // Central red core chevron & glowing cockpit canopy
  g.fillStyle = p.red;
  g.beginPath();
  g.moveTo(0, -1.5); g.lineTo(3.8, 4.5); g.lineTo(0, 7.5); g.lineTo(-3.8, 4.5);
  g.closePath();
  g.fill();

  g.save();
  g.shadowColor = p.blueGlow;
  g.shadowBlur = 6;
  g.fillStyle = radial(g, 0, -6.5, 0.4, 4.5, [[0, '#ffffff'], [0.5, p.blueGlow], [1, p.blue]]);
  g.beginPath();
  g.ellipse(0, -6, 1.9, 4.2, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Rear twin thrusters
  g.fillStyle = p.redDark;
  g.fillRect(-3.6, 13.4, 2.8, 2);
  g.fillRect(0.8, 13.4, 2.8, 2);
}

// Classic Galaga-inspired Bee / Zako (yellow-blue striped bee, icy blue fluttering wings, red eyes)
function drawZip(g, f) {
  const spread = f ? 2.5 : -2.2;

  // Translucent fluttering bee wings (upper & lower lobes)
  g.save();
  g.shadowColor = 'rgba(70,210,255,0.9)';
  g.shadowBlur = 7;
  g.fillStyle = lin(g, 0, -9, 14, 4, [[0, '#d6f8ff'], [0.55, '#42b8ff'], [1, '#1a5cd8']]);
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(4.2, -2);
    g.quadraticCurveTo(12, -10 + spread, 14.5, -3 + spread);
    g.quadraticCurveTo(13, 2.5 + spread * 0.6, 5.2, 2.5);
    g.closePath();
    g.fill();
    // Smaller rear winglet
    g.beginPath();
    g.moveTo(4.5, 2.5);
    g.quadraticCurveTo(11, 4.5 - spread * 0.4, 9.5, 8.2 - spread * 0.4);
    g.quadraticCurveTo(6.5, 8.5, 3.8, 5);
    g.closePath();
    g.fill();
  });
  g.restore();

  // Yellow & deep-blue striped bee abdomen / thorax
  g.save();
  g.shadowColor = 'rgba(255,220,50,0.9)';
  g.shadowBlur = 8;
  g.fillStyle = radial(g, 0, -2, 1, 10, [[0, '#fff7b0'], [0.45, '#ffe038'], [1, '#d89200']]);
  g.beginPath();
  g.ellipse(0, 0.5, 5.6, 9.2, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Horizontal blue bee stripes
  g.fillStyle = '#1842b8';
  g.fillRect(-4.6, -5.5, 9.2, 2.2);
  g.fillRect(-5.2, -1.2, 10.4, 2.3);
  g.fillRect(-4.0, 3.2, 8.0, 2.0);

  // Tail stinger (pointing up in formation, leading when diving)
  g.fillStyle = '#ffe868';
  g.beginPath();
  g.moveTo(-2, -8.5); g.lineTo(0, -12.5); g.lineTo(2, -8.5);
  g.closePath();
  g.fill();

  // Red eyes & tiny antennae at head (bottom in formation)
  g.strokeStyle = '#ff4058';
  g.lineWidth = 1.2;
  g.lineCap = 'round';
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(2, 8.5); g.lineTo(4.5, 11.8);
    g.stroke();
    g.fillStyle = '#ff2a48';
    g.beginPath();
    g.arc(2.3, 6.2, 1.7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(2.6, 5.8, 0.6, 0, Math.PI * 2);
    g.fill();
  });
}

// Classic Galaga-inspired Butterfly / Goei (vibrant crimson wings with blue/yellow spots, white-striped thorax)
function drawCrab(g, f) {
  const flap = f ? -3.8 : 1.8;

  // Large iconic twin butterfly wings (crimson outer, glowing highlights)
  g.save();
  g.shadowColor = 'rgba(255,40,70,0.95)';
  g.shadowBlur = 9;
  g.fillStyle = lin(g, 0, -12, 16, 10, [[0, '#ff4862'], [0.55, '#e81838'], [1, '#8c0820']]);
  mirrored(g, () => {
    // Upper broad wing
    g.beginPath();
    g.moveTo(3.5, -2.5);
    g.bezierCurveTo(9, -13 + flap, 17.5, -10 + flap, 16, -0.5 + flap * 0.5);
    g.lineTo(5.5, 2.5);
    g.closePath();
    g.fill();
    // Lower tapered wing
    g.beginPath();
    g.moveTo(4.5, 2);
    g.bezierCurveTo(13, 3.5 + flap * 0.3, 15.5, 10.5 - flap * 0.3, 10.5, 12.5 - flap * 0.3);
    g.quadraticCurveTo(6.5, 11.5, 3.5, 6);
    g.closePath();
    g.fill();
  });
  g.restore();

  // Classic Galaga butterfly wing markings (bright yellow & sky-blue eye-spots)
  mirrored(g, () => {
    g.fillStyle = '#ffe44d';
    g.beginPath();
    g.ellipse(10.8, -4.5 + flap * 0.65, 2.7, 1.8, -0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#52c8ff';
    g.beginPath();
    g.arc(9.4, 7.2 - flap * 0.2, 1.9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,235,200,0.5)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(4.5, -1.5); g.lineTo(14, -5.5 + flap * 0.7);
    g.stroke();
  });

  // White/cream segmented butterfly body
  g.save();
  g.shadowColor = 'rgba(255,245,220,0.85)';
  g.shadowBlur = 6;
  g.fillStyle = lin(g, 0, -10, 0, 10, [[0, '#ffffff'], [0.6, '#e2ecff'], [1, '#98b0d8']]);
  g.beginPath();
  g.ellipse(0, 0, 4.4, 9.6, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Red body bands & golden antennae
  g.fillStyle = '#d81a38';
  g.fillRect(-3.8, -4.5, 7.6, 1.8);
  g.fillRect(-4.0, 0.5, 8.0, 1.8);

  g.strokeStyle = '#ffd84a';
  g.lineWidth = 1.3;
  g.lineCap = 'round';
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(1.8, 8.2);
    g.quadraticCurveTo(4.8, 12.2, 2.2, 14);
    g.stroke();
  });

  // Glowing golden eyes
  g.fillStyle = '#ffe84d';
  g.beginPath();
  g.arc(-2, 5.2, 1.4, 0, Math.PI * 2);
  g.arc(2, 5.2, 1.4, 0, Math.PI * 2);
  g.fill();
}

// Classic Boss Galaga Commander:
// Full HP (2): Iconic emerald green armor + golden wings + crimson eyes
// Damaged (1 HP): Shifts to royal blue armor + electric purple/cyan wings (classic Galaga hit tell!)
const PAL_WARDEN = {
  armor0: '#b8ffd0', armor1: '#28d85c', armor2: '#095c28',
  wing0: '#fff288', wing1: '#ffb820', wing2: '#b85c00',
  eye: '#ff2848', core: '#58ffff', glow: 'rgba(56,240,112,0.92)',
};
const PAL_WARDEN_HURT = {
  armor0: '#d8e8ff', armor1: '#3a78ff', armor2: '#141a7a',
  wing0: '#f5b8ff', wing1: '#b842ff', wing2: '#4e0c8a',
  eye: '#ffe84a', core: '#ff70e8', glow: 'rgba(110,130,255,0.95)',
};

function drawWarden(g, f, p) {
  const fl = f ? 2.8 : -1.2;

  // Sharp crowned beetle wings
  g.save();
  g.shadowColor = p.wing1;
  g.shadowBlur = 8;
  g.fillStyle = lin(g, 0, -14, 21, 12, [[0, p.wing0], [0.55, p.wing1], [1, p.wing2]]);
  mirrored(g, () => {
    // Upper serrated wing
    g.beginPath();
    g.moveTo(7, -8);
    g.lineTo(19, -15 + fl);
    g.lineTo(22, -4 + fl * 0.6);
    g.lineTo(16, 4 + fl * 0.3);
    g.lineTo(10, 2);
    g.closePath();
    g.fill();
    // Lower pincer / tractor-beam fang
    g.beginPath();
    g.moveTo(9, 5);
    g.lineTo(18, 9 + fl * 0.4);
    g.lineTo(14.5, 17.5 - fl * 0.5);
    g.lineTo(9.5, 12);
    g.closePath();
    g.fill();
  });
  g.restore();

  // Armored Galaga commander crown & carapace
  g.save();
  g.shadowColor = p.glow;
  g.shadowBlur = 12;
  g.beginPath();
  g.moveTo(0, -16);        // crown spike
  g.lineTo(5, -11);
  g.lineTo(11, -13.5);     // side horn
  g.lineTo(14, -4);
  g.lineTo(13, 8);
  g.lineTo(6.5, 14.5);
  g.lineTo(2.5, 11.5);
  g.lineTo(-2.5, 11.5);
  g.lineTo(-6.5, 14.5);
  g.lineTo(-13, 8);
  g.lineTo(-14, -4);
  g.lineTo(-11, -13.5);
  g.lineTo(-5, -11);
  g.closePath();
  g.fillStyle = radial(g, 0, -6, 2, 18, [[0, p.armor0], [0.5, p.armor1], [1, p.armor2]]);
  g.fill();
  g.restore();

  // Armor crest lines & crimson visor eyes
  g.strokeStyle = 'rgba(255,255,255,0.32)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, -14); g.lineTo(0, 4);
  g.moveTo(-11, -2); g.quadraticCurveTo(0, 4, 11, -2);
  g.stroke();

  mirrored(g, () => {
    g.fillStyle = p.eye;
    g.beginPath();
    g.moveTo(3.2, -3.5); g.lineTo(9.2, -6); g.lineTo(8.5, -1); g.lineTo(3.5, 0.2);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(5.6, -2.5, 1.0, 0, Math.PI * 2);
    g.fill();
  });

  // Tractor-beam emitter gem
  g.save();
  g.shadowColor = p.core;
  g.shadowBlur = 9;
  g.fillStyle = radial(g, 0, 8.5, 0.5, 4.5, [[0, '#ffffff'], [0.45, p.core], [1, 'rgba(0,255,255,0)']]);
  g.beginPath();
  g.arc(0, 8.5, 4.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// NOVA DREADNOUGHT — Boss main hull (central core + heavy armored wings)
const PAL_BOSS_P1 = {
  hull0: '#e8d8ff', hull1: '#6e34c8', hull2: '#1b0b42',
  trim: '#4ff2ff', core0: '#ffffff', core1: '#55f0ff', core2: '#1840ff',
  glow: 'rgba(130,80,255,0.9)',
};
const PAL_BOSS_P2 = {
  hull0: '#ffe0e8', hull1: '#c82a5c', hull2: '#38081e',
  trim: '#ffd04a', core0: '#ffffff', core1: '#ff6e4a', core2: '#cc0033',
  glow: 'rgba(255,60,110,0.95)',
};

function drawBossHull(g, p, pulse) {
  // Back dorsal wing blades
  g.save();
  g.shadowColor = p.glow;
  g.shadowBlur = 14;
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(14, -22);
    g.lineTo(44, -28);
    g.lineTo(58, -10);
    g.lineTo(48, 10);
    g.lineTo(24, 14);
    g.lineTo(16, 4);
    g.closePath();
    g.fillStyle = lin(g, 14, -28, 58, 14, [[0, p.hull1], [1, p.hull2]]);
    g.fill();
    g.strokeStyle = p.trim;
    g.lineWidth = 1.2;
    g.stroke();
  });
  g.restore();

  // Central dreadnought chassis
  g.save();
  g.shadowColor = p.glow;
  g.shadowBlur = 16;
  g.beginPath();
  g.moveTo(0, -30);
  g.lineTo(20, -24);
  g.lineTo(28, -4);
  g.lineTo(20, 20);
  g.lineTo(8, 28);
  g.lineTo(-8, 28);
  g.lineTo(-20, 20);
  g.lineTo(-28, -4);
  g.lineTo(-20, -24);
  g.closePath();
  g.fillStyle = radial(g, 0, -10, 4, 38, [[0, p.hull0], [0.48, p.hull1], [1, p.hull2]]);
  g.fill();
  g.restore();

  // Panel lines & neon veins
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 1;
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(8, -24); g.lineTo(14, -4); g.lineTo(10, 18);
    g.moveTo(18, -12); g.lineTo(42, -16);
    g.stroke();
    // Glowing vents
    g.fillStyle = p.trim;
    g.fillRect(15, -18, 4, 2.5);
    g.fillRect(17, -12, 4, 2.5);
    // Angry visor eyes
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(6, -12); g.lineTo(15, -15); g.lineTo(13, -9); g.closePath();
    g.fill();
  });

  // Central plasma emitter core
  const cr = 9.5 + (pulse ? 1.5 : 0);
  g.save();
  g.shadowColor = p.core1;
  g.shadowBlur = 16;
  g.fillStyle = radial(g, 0, 5, 1, cr + 2, [[0, p.core0], [0.45, p.core1], [0.85, p.core2], [1, 'rgba(0,0,0,0)']]);
  g.beginPath();
  g.arc(0, 5, cr + 2, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Core emitter prongs
  g.strokeStyle = p.trim;
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  mirrored(g, () => {
    g.beginPath();
    g.moveTo(11, 14);
    g.lineTo(7, 27);
    g.stroke();
  });
}

function drawBossTurret(g, p) {
  g.save();
  g.shadowColor = p.glow;
  g.shadowBlur = 10;
  g.beginPath();
  g.moveTo(0, -14);
  g.lineTo(12, -8);
  g.lineTo(13, 8);
  g.lineTo(6, 15);
  g.lineTo(-6, 15);
  g.lineTo(-13, 8);
  g.lineTo(-12, -8);
  g.closePath();
  g.fillStyle = radial(g, 0, -4, 1, 16, [[0, p.hull0], [0.5, p.hull1], [1, p.hull2]]);
  g.fill();
  g.strokeStyle = p.trim;
  g.lineWidth = 1.2;
  g.stroke();
  g.restore();

  // Twin cannon barrels
  g.fillStyle = '#d8f4ff';
  g.fillRect(-5.5, 10, 3, 9);
  g.fillRect(2.5, 10, 3, 9);
  g.save();
  g.shadowColor = p.trim;
  g.shadowBlur = 7;
  g.fillStyle = p.trim;
  g.beginPath();
  g.arc(0, 1, 4, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawPowerup(g, info) {
  g.save();
  g.shadowColor = info.color;
  g.shadowBlur = 12;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const x = Math.cos(a) * 11;
    const y = Math.sin(a) * 11;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = radial(g, 0, -2, 1, 12, [[0, '#ffffff'], [0.45, info.color], [1, '#10142a']]);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();

  g.fillStyle = '#06101e';
  g.font = `900 11px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(info.badge, 0, 1);
}

export function buildSprites() {
  SPR = {
    ship: makeSprite(34, 36, (g) => drawShip(g, PAL_SHIP)),
    shipRed: makeSprite(34, 36, (g) => drawShip(g, PAL_SHIP_RED)),
    zip: [0, 1].map((f) => makeSprite(32, 28, (g) => drawZip(g, f))),
    crab: [0, 1].map((f) => makeSprite(36, 32, (g) => drawCrab(g, f))),
    warden: [0, 1].map((f) => makeSprite(48, 40, (g) => drawWarden(g, f, PAL_WARDEN))),
    wardenHurt: [0, 1].map((f) => makeSprite(48, 40, (g) => drawWarden(g, f, PAL_WARDEN_HURT))),
    boss: [0, 1].map((f) => makeSprite(122, 66, (g) => drawBossHull(g, PAL_BOSS_P1, f), 16)),
    bossRage: [0, 1].map((f) => makeSprite(122, 66, (g) => drawBossHull(g, PAL_BOSS_P2, f), 16)),
    turret: makeSprite(30, 38, (g) => drawBossTurret(g, PAL_BOSS_P1), 10),
    turretRage: makeSprite(30, 38, (g) => drawBossTurret(g, PAL_BOSS_P2), 10),
    laser: makeSprite(4, 18, (g) => {
      g.shadowColor = '#3ff0ff'; g.shadowBlur = 8;
      g.fillStyle = lin(g, 0, -9, 0, 9, [[0, '#ffffff'], [0.45, '#a8faff'], [1, 'rgba(60,200,255,0)']]);
      g.beginPath(); g.ellipse(0, 0, 1.7, 9, 0, 0, Math.PI * 2); g.fill();
    }, 8),
    laserSuper: makeSprite(7, 22, (g) => {
      g.shadowColor = '#ffd84d'; g.shadowBlur = 10;
      g.fillStyle = lin(g, 0, -11, 0, 11, [[0, '#ffffff'], [0.4, '#ffe878'], [0.8, '#ff7a2a'], [1, 'rgba(255,120,40,0)']]);
      g.beginPath(); g.ellipse(0, 0, 2.7, 11, 0, 0, Math.PI * 2); g.fill();
    }, 9),
    orb: makeSprite(8, 8, (g) => {
      g.shadowColor = '#ff3a3a'; g.shadowBlur = 8;
      g.fillStyle = radial(g, 0, 0, 0, 4, [[0, '#ffffff'], [0.35, '#ffd0a0'], [0.7, '#ff4a3a'], [1, 'rgba(255,40,40,0)']]);
      g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
    }, 8),
    orbBoss: makeSprite(11, 11, (g) => {
      g.shadowColor = '#ff38c8'; g.shadowBlur = 10;
      g.fillStyle = radial(g, 0, 0, 0, 5.5, [[0, '#ffffff'], [0.35, '#ffb8f8'], [0.72, '#ff2e9a'], [1, 'rgba(200,20,160,0)']]);
      g.beginPath(); g.arc(0, 0, 5.5, 0, Math.PI * 2); g.fill();
    }, 9),
    powerup: {
      shield: makeSprite(26, 26, (g) => drawPowerup(g, POWERUP_INFO.shield), 10),
      overcharge: makeSprite(26, 26, (g) => drawPowerup(g, POWERUP_INFO.overcharge), 10),
      nova: makeSprite(26, 26, (g) => drawPowerup(g, POWERUP_INFO.nova), 10),
    },
  };
}
