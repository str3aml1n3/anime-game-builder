// Sole and heel of the high-heeled shoes and boots, a part of their own: the leg mesh is cut off along `topOf(z)` and this closes it.
// Rest space, metres, left foot mirrored to the right. aLock.x: 7 edge of the sole, 8 underneath, 9 heel; aLock.y: height in the edge.
import * as THREE from 'three';
import { reach, at, blur } from './garment.js';

const X0 = 0.0835, Z0 = 0.020, M = 64, THICK = 0.0115;
const LINE = [[-0.090, 0.060], [-0.055, 0.055], [-0.031, 0.047], [-0.017, 0.038], [-0.001, 0.024], [0.014, 0.010], [0.027, 0.0015], [0.045, -0.001], [0.095, -0.001], [0.130, 0.003]];      // lower edge of the sole, traced on the side view
export const soleAt = (z) => { let v = LINE[0][1]; for (let k = 1; k < LINE.length; k++) { const [a, p] = LINE[k - 1], [b, q] = LINE[k]; if (z > a) v = p + (q - p) * Math.min(1, (z - a) / (b - a)); } return v; };
export const topOf = (z) => soleAt(z) + THICK - 0.0025;
export const SOLE_GLSL = `float topOf(float z) { float v = ${LINE[0][1].toFixed(4)}; ${LINE.slice(1).map(([b, q], k) => `v = z > ${LINE[k][0].toFixed(4)} ? mix(${LINE[k][1].toFixed(4)}, ${q.toFixed(4)}, min(1.0, (z - (${LINE[k][0].toFixed(4)})) / ${(b - LINE[k][0]).toFixed(4)})) : v;`).join(' ')} return v + ${(THICK - 0.0025).toFixed(4)}; }`;

export function cutSoles(s) {
  const P = []; for (let i = 0; i < s.part.length; i++) if (s.part[i] === 'legL') { const x = s.p0[i * 3], y = s.p0[i * 3 + 1], z = s.p0[i * 3 + 2]; if (y < soleAt(z) + 0.024 && !(z < -0.025 && y < 0.055)) P.push([x, z]); }
  const rows = [reach(P, X0, Z0)]; blur(rows, 2); const ang = Array.from({ length: M }, (_, i) => { const t = i / M * 2 * Math.PI; return t - 0.40 * Math.sin(2 * t) * 0.9; });
  const V = [], quads = [], add = (x, y, z) => { V.push([x, y, z]); return V.length - 1; }, ring = (e, h) => ang.map((a) => { const d = at(rows[0], a) + e, z = Z0 + Math.cos(a) * d; return add(X0 + Math.sin(a) * d, soleAt(z) + h, z); });
  const H = [0, 0.0022, THICK - 0.0015, THICK], R = [ring(0.0005, 0), ring(0.0024, 0.0022), ring(0.0024, THICK - 0.0015), ring(0.0008, THICK), ring(-0.004, THICK + 0.0004)], q = (a, b, c, d, u0, u1, v0, v1, tag, l0, l1) => quads.push([[a, u0, v0, tag, l0], [b, u1, v0, tag, l0], [c, u1, v1, tag, l1], [d, u0, v1, tag, l1]]);
  for (let r = 0; r < 4; r++) for (let i = 0; i < M; i++) { const j = (i + 1) % M; q(R[r][i], R[r][j], R[r + 1][j], R[r + 1][i], i / M, (i + 1) / M, 0.02 + 0.08 * r, 0.10 + 0.08 * r, 7, H[r] ?? THICK, H[r + 1] ?? THICK); }
  const low = ring(0.0005, 0); for (let i = 0; i < M / 2; i++) { const a = low[i], b = low[i + 1], c = low[(M - i - 1) % M], d = low[(M - i) % M]; q(a, d, c, b, 0.1, 0.9, 0.40 + 0.35 * i / (M / 2), 0.40 + 0.35 * i / (M / 2), 8, 0, 0); }
  // the heel: broad where it meets the sole, slim at the floor, its breast flat
  const N = 24, lev = [[0, 0.0128, -0.070, 0.0125], [0.0015, 0.0138, -0.070, 0.0135], [0.020, 0.0145, -0.0695, 0.0140], [0.038, 0.0175, -0.0665, 0.0155], [0.052, 0.0225, -0.0625, 0.0170], [0.064, 0.0260, -0.0595, 0.0180]].map(([y, w, z, d]) => Array.from({ length: N }, (_, i) => { const a = i / N * 2 * Math.PI, c = Math.cos(a), t = Math.sin(a), e = c > 0 ? 0.45 : 0.85; return add(X0 + Math.sign(t) * Math.abs(t) ** (c > 0 ? 0.55 : 0.9) * w, y - 0.001, z + Math.sign(c) * Math.abs(c) ** e * d); }));
  for (let r = 0; r + 1 < lev.length; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; q(lev[r][i], lev[r][j], lev[r + 1][j], lev[r + 1][i], i / N, (i + 1) / N, 0.78 + 0.035 * r, 0.815 + 0.035 * r, 9, r / 5, (r + 1) / 5); }
  const f = lev[0].map((i) => add(...V[i])); for (let i = 0; i < N / 2; i++) q(f[i], f[(N - i) % N], f[(N - i - 1) % N], f[i + 1], 0.2, 0.8, 0.97, 0.97, 8, 0, 0);
  const Nn = V.map(() => new THREE.Vector3()), A = new THREE.Vector3(), B = new THREE.Vector3(), tri = quads.flatMap((x) => [[x[0], x[1], x[2]], [x[0], x[2], x[3]]]); for (const t of tri) { const [a, b, c] = t.map((p) => V[p[0]]); A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); A.cross(B); for (const p of t) Nn[p[0]].add(A); }
  const J = s.joints, O = { pos: [], nor: [], uv: [], lk: [], si: [], idx: [] }, ids = new Map(); for (const n of Nn) n.normalize();
  for (const side of [1, -1]) for (const t of tri) for (const [i, u, v, tag, l] of side > 0 ? t : [t[0], t[2], t[1]]) { const id = `${side}/${i}/${u.toFixed(4)}/${v.toFixed(4)}`; if (!ids.has(id)) { ids.set(id, O.pos.length / 3); const p = V[i], n = Nn[i]; O.pos.push(p[0] * side, p[1], p[2]); O.nor.push(n.x * side, n.y, n.z); O.uv.push((side > 0 ? 0.01 : 0.51) + 0.48 * u, v); O.lk.push(tag, l); O.si.push(J.indexOf(side > 0 ? 'FootL' : 'FootR'), 0, 0, 0); } O.idx.push(ids.get(id)); }
  const n = O.pos.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1;
  const g = new THREE.BufferGeometry(), set = (k, a, c) => g.setAttribute(k, new THREE.BufferAttribute(a, c)); set('position', new Float32Array(O.pos), 3); set('normal', new Float32Array(O.nor), 3); set('uv', new Float32Array(O.uv), 2); set('aLock', new Float32Array(O.lk), 2); set('skinIndex', new Uint16Array(O.si), 4); set('skinWeight', w, 4); g.setIndex(O.idx); return g;
}
