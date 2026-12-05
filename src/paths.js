import { W, clamp } from './utils.js';
import { L } from './layout.js';

// Catmull-Rom spline builder with arc-length table.
// Stores original grid/world control points so paths can be rescaled cleanly on resize.
export function buildPath(pts, meta = null) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
    for (let s = 0; s < 12; s++) {
      const t = s / 12, t2 = t * t, t3 = t2 * t;
      const f = (k) => 0.5 * (
        2 * p1[k] +
        (-p0[k] + p2[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
      );
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  const len = [0];
  for (let i = 1; i < out.length; i++) {
    len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  }
  return { pts: out, len, total: len[len.length - 1], meta };
}

// Path designs are authored on a 224 x 258 grid (258 = player line) and mapped to the world.
export const mapPts = (pts) => pts.map(([x, y]) => [
  (x / 224) * W,
  y < 0 ? y * 1.8 : y >= 288 ? L.H + 40 : (y / 258) * L.playerY,
]);

export const mirror = (pts) => pts.map(([x, y]) => [224 - x, y]);
export const pathFrom = (pts) => buildPath(mapPts(pts), { kind: 'grid', raw: pts });

export const ENTRY_A = [[100, -12], [100, 30], [80, 80], [40, 130], [30, 170], [50, 200], [85, 195], [100, 165], [90, 140]];
export const ENTRY_B = [[-12, 250], [30, 230], [80, 200], [112, 160], [110, 120], [85, 100], [60, 115], [60, 145], [80, 160]];
export const CH_A = [[-12, 60], [40, 70], [90, 110], [120, 170], [110, 215], [80, 225], [60, 195], [80, 160], [140, 140], [190, 170], [240, 230]];
export const CH_B = [[112, -12], [112, 60], [90, 110], [50, 130], [30, 110], [45, 80], [80, 90], [112, 140], [112, 200], [100, 300]];
export const CH_C = [[-12, 240], [50, 200], [100, 150], [130, 100], [110, 60], [80, 60], [70, 90], [100, 120], [170, 110], [240, 60]];

export function followPath(e, dt) {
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

// Rescales an existing path in-place when screen aspect ratio / height changes.
export function rescalePath(path, prevH, prevPlayerY) {
  if (!path || !prevH || !prevPlayerY) return path;
  if (Math.abs(prevH - L.H) < 0.5 && Math.abs(prevPlayerY - L.playerY) < 0.5) return path;

  if (path.meta && path.meta.kind === 'grid') {
    const rebuilt = buildPath(mapPts(path.meta.raw), path.meta);
    path.pts = rebuilt.pts;
    path.len = rebuilt.len;
    path.total = rebuilt.total;
    return path;
  }

  // World-space paths (dives, beam dives, traitor): scale Y relative to playerY / H.
  const sy = L.playerY / prevPlayerY;
  for (let i = 0; i < path.pts.length; i++) {
    const y = path.pts[i][1];
    if (y >= prevH) {
      path.pts[i][1] = L.H + (y - prevH);
    } else if (y > 0) {
      path.pts[i][1] = y * sy;
    }
  }
  const len = [0];
  for (let i = 1; i < path.pts.length; i++) {
    len.push(len[i - 1] + Math.hypot(path.pts[i][0] - path.pts[i - 1][0], path.pts[i][1] - path.pts[i - 1][1]));
  }
  path.len = len;
  path.total = len[len.length - 1];
  return path;
}
