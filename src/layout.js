import { W, clamp } from './utils.js';

export const L = {
  H: 700,
  k: 1,
  ox: 0,
  oy: 0,
  vw: 360,
  vh: 700,
  dpr: 1,
  rs: 0,
  safeTop: 0,
  safeBottom: 0,
  zoneTop: 700,
  playerY: 600,
  formY: 100,
  touch: false,
};

let touchMode = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const listeners = [];

export function isTouchMode() {
  return touchMode;
}

export function setTouchMode(v) {
  touchMode = Boolean(v);
}

export function onLayout(fn) {
  listeners.push(fn);
}

export function computeLayout(canvas, probe) {
  const prev = { H: L.H, playerY: L.playerY, formY: L.formY, rs: L.rs };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const H = clamp((W * vh) / vw, 600, 820);
  const k = Math.min(vw / W, vh / H);

  Object.assign(L, {
    H,
    k,
    dpr,
    vw,
    vh,
    ox: (vw - W * k) / 2,
    oy: (vh - H * k) / 2,
    touch: touchMode,
  });

  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';

  const cs = getComputedStyle(probe);
  const it = parseFloat(cs.paddingTop) || 0;
  const ib = parseFloat(cs.paddingBottom) || 0;
  L.safeTop = Math.max(0, (it - L.oy) / k);
  L.safeBottom = Math.max(0, (ib - L.oy) / k);

  const zh = L.touch ? Math.max(100, H * 0.16) : 0;
  L.zoneTop = H - L.safeBottom - zh;
  L.playerY = (L.touch ? L.zoneTop : H - L.safeBottom) - 44;
  L.formY = L.safeTop + 104;

  const rs = Math.min(4, k * dpr);
  const rsChanged = Math.abs(rs - L.rs) > 0.01;
  if (rsChanged) L.rs = rs;

  const info = { prev, rsChanged };
  for (const fn of listeners) fn(info);
  return info;
}

export function toWorld(e) {
  return { x: (e.clientX - L.ox) / L.k, y: (e.clientY - L.oy) / L.k };
}
