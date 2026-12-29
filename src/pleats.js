// Mira's skirt below its belt: knife pleats as drawn, each panel lying over the next one from the front to the back, and the frill under it.
// The width comes from the skirt baked with the model, whose belt stays in use. aLock.x: 3 + height above the hem in metres = pleats, 5 = frill;
// aLock.y: place across a panel, 0 to TUCK hidden under its neighbour, 1 = the folded edge.
import * as THREE from 'three';
import { sm, reach, at, blur } from './garment.js';

export const BELT = 0.966;            // the baked skirt is used above this height only
const SIDE = 8, TUCK = 0.2, ROWS = 16, ZC = 0.028, TOP = 0.982, HEM = 0.822;
// s = the figure's arrays that hold the baked skirt
function widths(s) {
  const N = 14, dy = (TOP - 0.835) / (N - 1), P = []; for (let i = 0; i < s.part.length; i++) if (s.part[i] === 'skirt') P.push([s.p0[i * 3], s.p0[i * 3 + 1], s.p0[i * 3 + 2]]);
  const rows = Array.from({ length: N }, (_, r) => reach(P.filter((p) => Math.abs(p[1] - (TOP - r * dy)) < 0.008).map((p) => [p[0], p[2]]), 0, ZC)); blur(rows, 3);
  return (y, a) => { const t = (TOP - y) / dy, i = Math.max(0, Math.min(N - 2, Math.floor(t))), p = at(rows[i], a), q = at(rows[i + 1], a); return p + (q - p) * (t - i); };
}
export const hemAt = (a) => HEM + 0.026 * Math.sin(a) ** 2;      // it rises over the hips
function build(s, cols, rows, place) {
  const pos = [], uv = [], lk = [], idx = [], w = cols.length; for (let r = 0; r <= rows; r++) for (let c = 0; c < w; c++) { const [x, y, z, l] = place(cols[c], r / rows); pos.push(x, y, z); uv.push(0.01 + 0.98 * c / (w - 1), 0.02 + 0.96 * r / rows); lk.push(l, cols[c][1]); }
  for (let r = 0; r < rows; r++) for (let c = 0; c + 1 < w; c++) { const a = r * w + c, b = a + w; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), hips = s.joints.indexOf('Hips'); for (let i = 0; i < n; i++) { si[i * 4] = hips; sw[i * 4] = 1; }
  const g = new THREE.BufferGeometry(), set = (k, A, c) => g.setAttribute(k, new THREE.BufferAttribute(A, c)); set('position', new Float32Array(pos), 3); set('uv', new Float32Array(uv), 2); set('aLock', new Float32Array(lk), 2); set('skinIndex', si, 4); set('skinWeight', sw, 4); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function cutPleats(s) {
  const R = widths(s), unit = Math.PI / (SIDE + 0.5), half = [[0, 0.6, 1], [0.25, 0.8, 1], [0.5, 1, 1]]; for (let k = 0; k < SIDE; k++) for (const u of [0, TUCK, 0.6, 1]) half.push([0.5 + k + (u - TUCK) / (1 - TUCK), u, 0]);
  const cols = [...half.slice(1).reverse().map(([t, u, mid]) => [-t * unit, u, mid]), ...half.map(([t, u, mid]) => [t * unit, u, mid])];
  const g = build(s, cols, ROWS, ([a, u, mid], v) => { const hem = hemAt(a) + (mid ? -0.002 : 0.008 * (u - 0.6)), y = TOP + (hem - TOP) * v, d = TOP - y, deep = (0.0025 + 0.0095 * sm(0.01, 0.15, d)) * (mid ? 0 : 1 - u), q = R(y, a) + 0.0015 - 0.005 * sm(0.022, 0.010, d) - deep; return [Math.sin(a) * q, y, ZC + Math.cos(a) * q, 3 + (y - hem)]; });
  // normals: outwards, at a folded edge sideways too, so the edge gets its ink line. Averaged ones cancel out where cloth turns back on itself
  const N = g.attributes.normal, w = cols.length; for (let i = 0; i < N.count; i++) { const [a, u, mid] = cols[i % w], e = u === 1 ? Math.sign(a) * 1.1 : 0, l = Math.hypot(1, e, 0.25), x = Math.sin(a) + e * Math.cos(a), z = Math.cos(a) - e * Math.sin(a); N.setXYZ(i, x / l, -0.25 / l, z / l); }
  return g;
}
export function cutFrill(s) {
  const R = widths(s), M = 132, from = 1.08; const cols = Array.from({ length: M + 1 }, (_, i) => [from + (2 * Math.PI - 2 * from) * i / M, i / M]);
  return build(s, cols, 8, ([a], v) => { const y = 0.880 + (0.786 + 0.028 * Math.sin(a) ** 2 - 0.880) * v, wave = Math.sin(a * 23 + 0.8 * Math.sin(a * 5)), q = R(Math.max(y, 0.835), a) - 0.019 + 0.20 * Math.max(0, 0.835 - y) + 0.0055 * wave * sm(0.2, 1, v); return [Math.sin(a) * q, y, ZC + Math.cos(a) * q, 5]; });
}
