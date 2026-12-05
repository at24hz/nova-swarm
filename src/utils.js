// Core constants, math helpers, and safe localStorage wrapper.

export const W = 360;
export const HALF_GAP = 15.5; // dual ships sit at x ± HALF_GAP
export const STEP = 1 / 60;
export const FONT = '"Segoe UI", "SF Pro Display", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, -apple-system, Roboto, sans-serif';

export const HB = {
  zip: [12, 10],
  crab: [14, 11],
  warden: [17, 14],
  traitor: [13, 14],
};

export const ENEMY_COLORS = {
  zip: ['#ffe038', '#42b8ff', '#ff2a48', '#ffffff'],
  crab: ['#ff2e48', '#ffffff', '#ffe44d', '#52c8ff'],
  warden: ['#28d85c', '#ffb820', '#ff2848', '#ffffff'],
  traitor: ['#ff3a4a', '#ffd23f', '#ffffff'],
  boss: ['#ff4a7a', '#ffb84a', '#ffffff', '#6fe8ff'],
};

export const POWERUP_INFO = {
  shield: { label: '에너지 실드!', color: '#4ff2ff', badge: 'S' },
  overcharge: { label: '오버차지!', color: '#ffd84d', badge: 'P' },
  nova: { label: '노바 웨이브!', color: '#ff5fe0', badge: 'B' },
};

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export const angDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export const fmt = (n) => Math.round(n).toLocaleString('en-US');

export const panFromX = (x) => clamp(((x / W) * 2 - 1) * 0.78, -0.82, 0.82);

export const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      /* ignore */
    }
  },
};
