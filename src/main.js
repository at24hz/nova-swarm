import { STEP } from './utils.js';
import { L, isTouchMode, setTouchMode, onLayout, computeLayout, toWorld } from './layout.js';
import { buildSprites } from './sprites.js';
import { Snd } from './audio.js';
import {
  game, player, world, keys, touch,
  playing, startGame, toTitle, nextStage, togglePause,
  startDive, startBeamDive, spawnPowerup, handleLayoutChange, update,
} from './game.js';
import { initRenderer, buildBackground, updateBackground, render, ui } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const probe = document.getElementById('safe');

initRenderer(ctx);

onLayout(({ prev, rsChanged }) => {
  if (rsChanged) buildSprites();
  buildBackground();
  handleLayoutChange(prev);
});

const layout = () => computeLayout(canvas, probe);

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'];
window.addEventListener('keydown', (e) => {
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  Snd.unlock();
  if (e.repeat) {
    keys[e.code] = true;
    return;
  }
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
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  touch.active = false;
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  Snd.unlock();
  if (e.pointerType === 'touch' && !isTouchMode()) {
    setTouchMode(true);
    layout();
  }
  const p = toWorld(e);
  for (let i = ui.length - 1; i >= 0; i--) {
    const b = ui[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      b.action();
      return;
    }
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

const endTouch = (e) => {
  if (e.pointerId === touch.id) {
    touch.active = false;
    touch.id = null;
  }
};
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing()) game.paused = true;
  Snd.suspend(document.hidden);
});

window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 200));

/* ------------------------------------------------------------------ */
/* Main Loop                                                           */
/* ------------------------------------------------------------------ */
layout();
let last = performance.now();
let acc = 0;

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  while (acc >= STEP) {
    update(STEP, updateBackground);
    acc -= STEP;
  }
  render();
  const track = game.bossStage ? 'boss' : game.challenge ? 'bonus' : 'main';
  const musicWant = playing() && !game.paused && !(game.state === 'intro' && game.stateT < 1.9);
  Snd.music(musicWant, track);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ------------------------------------------------------------------ */
/* Debug / Automated Test Hooks                                        */
/* ------------------------------------------------------------------ */
window.__nova = {
  game,
  player,
  keys,
  L,
  snd: Snd,
  get enemies() { return world.enemies; },
  get boss() { return world.boss; },
  get powerups() { return world.powerups; },
  start() { startGame(); },
  startBoss(stage = 4) {
    if (game.state === 'title' || game.state === 'over') startGame();
    nextStage(stage);
  },
  spawnPowerup(kind = 'shield') {
    spawnPowerup(player.x, Math.max(120, player.y - 140), kind);
  },
  step(n = 60) {
    for (let i = 0; i < n; i++) update(STEP, updateBackground);
    render();
  },
  dive(e) { startDive(e, player.x, 1); },
  shootAt(e) { world.pBullets.push({ x: e.x, y: e.y + 6, dmg: 1, sp: 760 }); },
  forceBeam() {
    const w = world.enemies.find((e) => e.type === 'warden' && e.state === 'form');
    if (w) startBeamDive(w);
    return !!w;
  },
  setTouch(v) {
    setTouchMode(v);
    layout();
  },
};
