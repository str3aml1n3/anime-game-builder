// The lower half of the shrine robe, drawn for Yuzuriha: a red skirt of broad box pleats, open at the hips, over the white robe that shows below it.
// Built round the hips and legs in rest space; it swings on the skirt's own bones (skirt.js). aLock.x: 1 = red skirt, 2 = white robe; aLock.y: where in a pleat.
import * as THREE from 'three';
import { sm, reach, at, blur } from './garment.js';

export const HAKAMA = { top: 1.012, hem: 0.650, under: 0.668, hide: 0.74 };
const BOX = [0, 0.26, 0.52, 0.76, 0.80, 0.97], ROWS = 18, ZC = 0.028, BAND = 0.012;
// the knee length one: many narrow pleats, the back longer than the front, the white robe only behind the slits at the hips
const FINE = { pleats: 24, u: [0, 0.35, 0.70, 0.74, 0.97], back: 0.160, under: 0.760, top: 1.060 };
export function cutHakama(s, fine = false) {
  const PLEATS = fine ? FINE.pleats : 14, U = fine ? FINE.u : BOX, dipAt = fine ? 0.72 : 0.78, tag1 = fine ? 1.25 : 1, UNDER = fine ? FINE.under : HAKAMA.under, drop = (a) => (fine ? FINE.back * sm(1.25, 2.1, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))) : 0);
  const pts = []; for (let i = 0; i < s.part.length; i++) { const p = s.part[i]; if ((p === 'body' && s.arm[i] < 0.3) || p === 'legL' || p === 'legR') pts.push([s.p0[i * 3], s.p0[i * 3 + 1], s.p0[i * 3 + 2]]); }
  const N = 24, y0 = fine ? FINE.top : HAKAMA.top, dy = (y0 - HAKAMA.under) / (N - 1), rows = Array.from({ length: N }, (_, r) => reach(pts.filter((p) => Math.abs(p[1] - (y0 - r * dy)) < BAND).map((p) => [p[0], p[2]]), 0, ZC));
  for (let r = 1; r < N; r++) for (let i = 0; i < rows[r].length; i++) rows[r][i] = Math.max(rows[r][i], rows[r - 1][i]); blur(rows, 4);      // cloth hangs from the widest point
  const R = (y, a) => { const t = Math.max(0, Math.min(N - 1.001, (y0 - y) / dy)), i = Math.floor(t), d = y0 - y; return at(rows[i], a) + (at(rows[i + 1], a) - at(rows[i], a)) * (t - i) + 0.012 + (fine ? 0.011 * sm(0.09, 0.03, d) : 0) + 0.006 * sm(0, 0.10, d) + 0.115 * Math.max(0, d - 0.10); };
  const O = { pos: [], uv: [], lk: [], idx: [] }, sheet = (cols, hem, tag, v0, v1, place) => { const base = O.pos.length / 3, w = cols.length; for (let r = 0; r <= ROWS; r++) for (let c = 0; c < w; c++) { const [t, u, dip] = cols[c], from = tag === 2 ? 0.985 : y0, y = from - (from - hem) * r / ROWS, a = t * 2 * Math.PI, q = place(tag < 2 ? y - drop(a) * sm(0.15, 1, r / ROWS) : y, a, dip); O.pos.push(Math.sin(a) * q, y - (tag < 2 ? drop(a) * sm(0.15, 1, r / ROWS) : 0) - (tag === 1 ? 0.024 * (Math.min(u, 0.78) / 0.78 - 0.5) * sm(0.5, 1, r / ROWS) : 0), ZC + Math.cos(a) * q); O.uv.push(0.01 + 0.98 * c / (w - 1), v0 + (v1 - v0) * r / ROWS); O.lk.push(tag, u); }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c + 1 < w; c++) { const a = base + r * w + c, b = a + w; O.idx.push(a, b, b + 1, a, b + 1, a + 1); } };
  // each pleat of the red skirt hangs a little lower on one side
  const cols = []; for (let k = 0; k < PLEATS; k++) for (const u of U) cols.push([(k + u - 0.38) / PLEATS, u, u > dipAt ? 1 : 0]); cols.push([(PLEATS - 0.38) / PLEATS, 1, 0]);
  sheet(cols, HAKAMA.hem, tag1, 0.02, 0.60, (y, a, dip) => R(y, a) - dip * 0.013 * sm(0.02, 0.14, y0 - y));
  sheet(Array.from({ length: 61 }, (_, i) => [i / 60, 0.5, 0]), UNDER, 2, 0.64, 0.98, (y, a) => R(y, a) - 0.007 - 0.013 * sm(0.02, 0.14, y0 - y) + 0.0025 * Math.sin(a * 11) * sm(0.2, 0.36, y0 - y));
  const g = new THREE.BufferGeometry(), n = O.pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), hips = s.joints.indexOf('Hips'); for (let i = 0; i < n; i++) { si[i * 4] = hips; sw[i * 4] = 1; }
  const set = (k, A, c) => g.setAttribute(k, new THREE.BufferAttribute(A, c)); set('position', new Float32Array(O.pos), 3); set('uv', new Float32Array(O.uv), 2); set('aLock', new Float32Array(O.lk), 2); set('skinIndex', si, 4); set('skinWeight', sw, 4); g.setIndex(O.idx); g.computeVertexNormals();
  // one normal on both sides of the seam at the back
  { const P = g.attributes.position, Q = g.attributes.normal, key = new Map(); for (let i = 0; i < n; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 1e4)).join(); if (key.has(k)) { const j = key.get(k), m = new THREE.Vector3().fromBufferAttribute(Q, i).add(new THREE.Vector3().fromBufferAttribute(Q, j)).normalize(); Q.setXYZ(i, m.x, m.y, m.z); Q.setXYZ(j, m.x, m.y, m.z); } else key.set(k, i); } }
  return g;
}
