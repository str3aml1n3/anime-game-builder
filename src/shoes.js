// Sneakers with their own geometry: a flat rubber sole round the whole foot and an upper that narrows to the ankle. Every height takes
// the outline of all of the foot above it, so the shoe is smooth where the base mesh has a heel and an arch. Built once in rest space.
import * as THREE from 'three';
import { clamp, sm, reach, at, blur } from './garment.js';
import { row } from './shape.js';

export const SHOE = { hide: 0.086, mid: 0.0835, drop: 0.030 };      // the leg is seen from this height up; mid = the foot's own axis; drop = how much lower her heel is than in the heels she was modelled in
// the shoe under an ankle that came down by `drop`: the sole keeps its thickness, the upper gets lower, the opening stays at the ankle
export const flatY = (y) => (y >= 0.116 ? y : y <= 0.0282 ? y + SHOE.drop : 0.0282 + SHOE.drop + (y - 0.0282) * (0.116 - 0.0282 - SHOE.drop) / (0.116 - 0.0282));
// One ankle for leg, bare foot and shoe. The base mesh stands on a raised heel: under a flat shoe its heel stood out above the real one. Rows: height, back, front, half width (rest space); `flat` for shoes on the ground, the other for heels, where the foot below is the mesh's own
const FLAT = [[0.050, -0.0735, 0.0640, 0.0300], [0.070, -0.0722, 0.0400, 0.0272], [0.086, -0.0700, 0.0210, 0.0258], [0.100, -0.0672, 0.0085, 0.0250], [0.115, -0.0648, 0.0005, 0.0233], [0.135, -0.0632, -0.0050, 0.0214], [0.160, -0.0630, -0.0080, 0.0206], [0.190, -0.0640, -0.0090, 0.0212], [0.240, -0.0668, -0.0058, 0.0264], [0.300, -0.0775, 0.0015, 0.0355]];
const HEEL = [[0.096, -0.0788, 0.0455, 0.0322], [0.110, -0.0768, 0.0345, 0.0300], [0.125, -0.0736, 0.0215, 0.0268], [0.140, -0.0702, 0.0095, 0.0238], [0.158, -0.0670, 0.0000, 0.0214], [0.175, -0.0652, -0.0055, 0.0208], [0.195, -0.0645, -0.0085, 0.0214], [0.240, -0.0668, -0.0058, 0.0264], [0.300, -0.0775, 0.0015, 0.0355]];
export const ANKLE = 0.0845;
export function ring(y, flat = true) { const t = flat ? FLAT : HEEL, b = row(t, y, 1), f = row(t, y, 2); return [(b + f) / 2, (f - b) / 2, row(t, y, 3)]; }      // middle, half depth, half width
// how far the skin reaches from that middle in direction a (0 = forward); a little narrower behind, where the tendon runs
export const round = (r, a) => { const c = Math.cos(a), w = r[2] * (1 + 0.10 * c); return 1 / Math.sqrt((Math.sin(a) / w) ** 2 + (c / r[1]) ** 2); };
// a point of the bare lower leg (q) on that ankle; n gets its direction. Returns how much of the ankle it has
export function onAnkle(q, n, flat) {
  const k = (flat ? 1 : sm(0.096, 0.114, q.y)) * sm(0.300, 0.165, q.y); if (!k) return 0;
  const s = Math.sign(q.x), at = (y, a) => { const r = ring(y, flat), d = round(r, a); return [Math.sin(a) * d, r[0] + Math.cos(a) * d]; }, a = Math.atan2(q.x * s - ANKLE, q.z - ring(q.y, flat)[0]), p = at(q.y, a), u = at(q.y, a + 0.02), v = at(q.y, a - 0.02), up = at(q.y + 0.003, a), lo = at(q.y - 0.003, a);
  const tx = u[0] - v[0], tz = u[1] - v[1], ux = up[0] - lo[0], uz = up[1] - lo[1], uy = 0.006, N = [-uy * tz, tz * ux - tx * uz, uy * tx], l = Math.hypot(...N) * (N[0] * Math.sin(a) - 0 + N[2] * Math.cos(a) < 0 ? -1 : 1) || 1;
  q.x += (s * (ANKLE + p[0]) - q.x) * k; q.z += (p[1] - q.z) * k; n.x += (N[0] / l * s - n.x) * k; n.y += (N[1] / l - n.y) * k; n.z += (N[2] / l - n.z) * k; return k;
}
const M = 56, UP = 14, SOLE = 0.027, Y1 = 0.116, ROWS = 24;
const topY = (a) => { const c = Math.cos(a), f = Math.max(0, c), b = Math.max(0, -c); return 0.083 + 0.031 * f ** 6 + 0.017 * b ** 4; };      // the opening: tongue in front, tab at the heel

export function cutShoes(s) {
  const F = []; for (let i = 0; i < s.part.length; i++) if (s.part[i] === 'legL' && s.p0[i * 3 + 1] < 0.135) F.push([s.p0[i * 3], s.p0[i * 3 + 1], s.p0[i * 3 + 2], i]);
  const cen = (y) => { const k = sm(0.02, 0.10, y); return [SHOE.mid + 0.001 * k, 0.028 - 0.054 * k]; }, dy = Y1 / (ROWS - 1), rows = Array.from({ length: ROWS }, (_, r) => reach(F.filter((p) => p[1] > r * dy - 0.004).map((p) => [p[0], p[2]]), ...cen(r * dy))); blur(rows, 3);
  const R = (y, a) => { const t = clamp(y / dy, 0, ROWS - 1.001), i = Math.floor(t); return at(rows[i], a) + (at(rows[i + 1], a) - at(rows[i], a)) * (t - i); };
  const V = [], quads = [], add = (x, y, z) => { V.push([x, y, z]); return V.length - 1; }, ang = Array.from({ length: M }, (_, i) => { const t = i / M * 2 * Math.PI; return t - 0.42 * Math.sin(t); });      // more points at the toe
  const put = (y, a, e, c = cen(y), yy = y) => { const d = R(yy, a) + e, k = sm(0.040, 0.083, y), h = ring(flatY(y)), g = round(h, a) + e * 0.75; return add(c[0] + Math.sin(a) * d + (ANKLE + Math.sin(a) * g - c[0] - Math.sin(a) * d) * k, y, c[1] + Math.cos(a) * d + (h[0] + Math.cos(a) * g - c[1] - Math.cos(a) * d) * k); }, strip = (A, B, v0, v1, tag, la, lb) => { for (let i = 0; i < M; i++) { const j = (i + 1) % M; quads.push([[A[i], i / M, v0, tag, la(i)], [A[j], (i + 1) / M, v0, tag, la(j)], [B[j], (i + 1) / M, v1, tag, lb(j)], [B[i], i / M, v1, tag, lb(i)]]); } };
  // ---- sole: under the foot, round the edge, up to a small ledge the upper stands on
  const LY = [0, 0.004, 0.013, 0.022, SOLE, SOLE + 0.0012], spring = (a) => 0.007 * Math.max(0, Math.cos(a)) ** 8, c0 = cen(0), sole = [[0.0002, 0.0035], [0.004, 0.0085], [0.013, 0.0095], [0.022, 0.0088], [SOLE, 0.0072], [SOLE + 0.0012, 0.0030]].map(([y, e]) => ang.map((a) => { const i = put(y, a, e, c0, 0.012); V[i][1] += spring(a) * (1 - y / 0.05); return i; }));
  for (let r = 0; r + 1 < sole.length; r++) strip(sole[r], sole[r + 1], 0.62 + 0.030 * r, 0.62 + 0.030 * (r + 1), 1, () => LY[r], () => LY[r + 1]);
  const under = add(c0[0], 0.0002, c0[1]); for (let i = 0; i < M; i++) { const j = (i + 1) % M, uv = (k) => [0.5 + 0.40 * Math.sin(ang[k % M]), 0.90 + 0.09 * Math.cos(ang[k % M])]; quads.push([[under, 0.5, 0.90, 2, 0], [sole[0][j], ...uv(j), 2, 0], [sole[0][i], ...uv(i), 2, 0]]); }
  // ---- upper
  const upper = Array.from({ length: UP + 1 }, (_, r) => ang.map((a) => { const t = r / UP, H = topY(a), y = SOLE - 0.002 + (H - SOLE + 0.002) * t; return put(y, a, 0.0048 + 0.0022 * sm(0.55, 1, t) + 0.003 * Math.max(0, Math.cos(a)) * sm(0.1, 0.7, t)); }));
  for (let r = 0; r < UP; r++) strip(upper[r], upper[r + 1], 0.02 + 0.56 * r / UP, 0.02 + 0.56 * (r + 1) / UP, 0, (i) => topY(ang[i]) - V[upper[r][i]][1], (i) => topY(ang[i]) - V[upper[r + 1][i]][1]);
  { const near = new Map(); const link = (a, b) => { if (!near.has(a)) near.set(a, []); near.get(a).push(b); }; for (let r = 0; r <= UP; r++) for (let i = 0; i < M; i++) { link(upper[r][i], upper[r][(i + 1) % M]); link(upper[r][i], upper[r][(i + M - 1) % M]); if (r) link(upper[r][i], upper[r - 1][i]); if (r < UP) link(upper[r][i], upper[r + 1][i]); }
    for (let k = 0; k < 4; k++) { const old = V.map((p) => [...p]); for (let r = 1; r < UP; r++) for (const i of upper[r]) for (let c = 0; c < 3; c++) { let m = 0; for (const j of near.get(i)) m += old[j][c]; V[i][c] += (m / 4 - V[i][c]) * 0.5; } } }
  // ---- the foot carries it; only round the ankle some of the shin's pull is taken over from the skin
  const J = s.joints, foot = J.indexOf('FootL'), shin = J.indexOf('LowerLegL'), pull = V.map((p) => { const k = 0.7 * sm(0.070, 0.115, p[1]); if (!k) return 0; let b = 0, bd = 9; for (const q of F) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < bd) { bd = d; b = q[3]; } } let w = 0; for (let c = 0; c < 4; c++) if (s.si.array[b * 4 + c] === shin) w += s.sw.array[b * 4 + c]; return w * k; });
  // ---- normals, then both feet with their own half of the texture
  const Nn = V.map(() => [0, 0, 0]), tri = quads.flatMap((q) => (q.length === 3 ? [q] : [[q[0], q[1], q[2]], [q[0], q[2], q[3]]])); for (const t of tri) { const [a, b, c] = t.map((p) => V[p[0]]), u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const p of t) for (let k = 0; k < 3; k++) Nn[p[0]][k] += n[k]; }
  const ids = new Map(), O = { pos: [], nor: [], uv: [], lk: [], si: [], sw: [], idx: [] }, right = [J.indexOf('FootR'), J.indexOf('LowerLegR')];
  for (const side of [1, -1]) for (const t of tri) for (const [i, u, v, tag, l] of side > 0 ? t : [t[0], t[2], t[1]]) { const id = `${side}/${i}/${u.toFixed(4)}/${v.toFixed(4)}`; if (!ids.has(id)) { ids.set(id, O.pos.length / 3); const p = V[i], n = Nn[i], q = Math.hypot(...n) || 1; O.pos.push(p[0] * side, p[1], p[2]); O.nor.push(n[0] / q * side, n[1] / q, n[2] / q); O.uv.push((side > 0 ? 0.01 : 0.51) + 0.48 * u, v); O.lk.push(tag, l); O.si.push(side > 0 ? foot : right[0], side > 0 ? shin : right[1], 0, 0); O.sw.push(1 - pull[i], pull[i], 0, 0); } O.idx.push(ids.get(id)); }
  const g = new THREE.BufferGeometry(), set = (n, A, k) => g.setAttribute(n, new THREE.BufferAttribute(A, k)); set('position', new Float32Array(O.pos), 3); set('normal', new Float32Array(O.nor), 3); set('uv', new Float32Array(O.uv), 2); set('aLock', new Float32Array(O.lk), 2); set('skinIndex', new Uint16Array(O.si), 4); set('skinWeight', new Float32Array(O.sw), 4); g.setIndex(O.idx); return g;
}
