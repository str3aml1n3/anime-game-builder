// Shorts and trousers with their own geometry, cut from the body: every height gets the outline of the hips or of one leg, stretched
// tight like cloth (convex hull), eased outwards, and joined by a crotch seam. Built once per cut in rest space; the figure then
// re-proportions and skins it like any other part.
import * as THREE from 'three';

const HALF = 26, SEAM = 9, ZC = 0.022, TOP = 0.972, CROTCH = 0.803, LEGC = 0.084;
// hide = the leg below this height is seen, the rest is inside the cloth
export const CUTS = { hoops: { hem: 0.575, step: 0.012, hide: 0.60 }, pencil: { hide: 0.800 }, midi: { hide: 0.625 }, shorts: { hem: 0.715, step: 0.011, hide: 0.735 }, trousers: { hem: 0.098, step: 0.018, hide: 0.135 }, tucked: { hem: 0.688, step: 0.012, hide: 0.720 } };
CUTS.belt = CUTS.shorts;      // the belt is laid round the waist of the same cut
export const cutOf = (o) => (o.bottom === 'pencil' && o.skirtLength >= 1.2 ? 'midi' : ['shorts', 'hoops', 'pencil'].includes(o.bottom) ? o.bottom : o.bottom === 'trousers' ? (o.legs === 'boots' ? 'tucked' : 'trousers') : null);

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function hull(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (L) => { const h = []; for (const p of L) { while (h.length > 1) { const [a, b] = [h[h.length - 2], h[h.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; h.pop(); } h.push(p); } h.pop(); return h; };
  return [...half(P), ...half([...P].reverse())];
}
// distance from the centre to the hull in 72 directions; angle 0 = front (+z), growing towards +x
export const DIR = 72;
export function reach(P, cx, cz) {
  const H = hull(P), out = new Float32Array(DIR); for (let i = 0; i < DIR; i++) { const a = i / DIR * 2 * Math.PI, dx = Math.sin(a), dz = Math.cos(a);
    for (let k = 0; k < H.length; k++) { const p = H[k], q = H[(k + 1) % H.length], ex = q[0] - p[0], ez = q[1] - p[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const px = p[0] - cx, pz = p[1] - cz, t = (px * ez - pz * ex) / det, u = (px * dz - pz * dx) / det; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) out[i] = Math.max(out[i], t); } }
  return out;
}
export const at = (r, a) => { const t = ((a / (2 * Math.PI)) % 1 + 1) % 1 * DIR, i = Math.floor(t); return r[i % DIR] + (r[(i + 1) % DIR] - r[i % DIR]) * (t - i); };
export const blur = (rows, n) => { for (let k = 0; k < n; k++) { const c = rows.map((r) => r.slice()); for (let y = 0; y < rows.length; y++) { const a = c[Math.max(0, y - 1)], b = c[Math.min(rows.length - 1, y + 1)]; for (let i = 0; i < DIR; i++) rows[y][i] = c[y][i] * 0.4 + (a[i] + b[i]) * 0.2 + (c[y][(i + 1) % DIR] + c[y][(i + DIR - 1) % DIR]) * 0.1; } } };

// s: the figure's vertex arrays that hold body and legs; returns { geometry (rest space), joints as in s }
export function cutBottoms(s, cut) {
  const { hem, step } = CUTS[cut], N = s.part.length, src = []; for (let i = 0; i < N; i++) { const n = s.part[i], x = s.p0[i * 3], y = s.p0[i * 3 + 1]; if (y > 1.02 || y < hem - 0.05) continue; if ((n === 'body' && s.arm[i] < 0.5) || n === 'legL' || n === 'legR') src.push([x, y, s.p0[i * 3 + 2], n, i]); }
  // ---- outlines per height
  const hipY = []; for (let y = TOP; y > CROTCH - 1e-4; y -= (TOP - CROTCH) / 15) hipY.push(y); const hips = hipY.map((y) => reach(src.filter((p) => Math.abs(p[1] - y) < 0.013 && (p[3] === 'body' || p[1] < 0.885)).map((p) => [p[0], p[2]]), 0, ZC)); blur(hips, 3);
  const legN = Math.max(6, Math.round((CROTCH - hem) / step)), legY = Array.from({ length: legN }, (_, i) => CROTCH - (i + 1) * (CROTCH - hem) / legN), mid = [], legs = legY.map((y) => { const P = src.filter((p) => p[3] === 'legL' && Math.abs(p[1] - y) < 0.013).map((p) => [p[0], p[2]]), z = P.map((p) => p[1]), x = P.map((p) => p[0]); mid.push([(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2]); return P; });
  for (let k = 0; k < 6; k++) { const c = mid.map((m) => [...m]); for (let i = 1; i < mid.length - 1; i++) for (const q of [0, 1]) mid[i][q] = (c[i - 1][q] + 2 * c[i][q] + c[i + 1][q]) / 4; }
  if (cut === 'trousers') { const last = mid.findIndex((_, i) => legY[i] < 0.17); for (let i = last; i < mid.length; i++) mid[i] = [...mid[last]]; }      // the foot does not pull the hem forward
  const L = legs.map((P, i) => reach(cut === 'trousers' && legY[i] < 0.17 ? src.filter((p) => p[3] === 'legL' && Math.abs(p[1] - 0.17) < 0.013).map((p) => [p[0], p[2]]) : P, ...mid[i])); blur(L, 2);
  for (let i = 0; i < L.length; i++) for (let k = 0; k < DIR; k++) {
    const y = legY[i], down = CROTCH - y, drop = (CROTCH - hem) / legN; if (cut === 'hoops' && i) L[i][k] = Math.max(L[i][k], L[i - 1][k]); if (cut === 'trousers' && i) L[i][k] = Math.max(L[i][k], L[i - 1][k] - drop * 0.075);      // cloth hangs: it narrows slower than the leg
  }
  const ease = (y) => cut === 'hoops' ? 0.010 + 0.024 * sm(CROTCH + 0.03, hem, y) : cut === 'shorts' ? 0.007 + 0.013 * sm(CROTCH + 0.03, hem, y) : cut === 'tucked' ? 0.008 + 0.006 * sm(0.80, 0.73, y) - 0.0095 * sm(0.725, hem, y) : 0.007 + 0.008 * sm(0.60, 0.25, y);
  // ---- shared points: waist rings, then two legs that share the crotch seam
  const V = [], key = [], quads = [], add = (x, y, z, k = [0, 0]) => { V.push([x, y, z]); key.push(k); return V.length - 1; }, ring = [], M = HALF * 2;
  for (let r = 0; r < hipY.length; r++) { const row = [], y = hipY[r], low = sm(0.88, CROTCH, y); for (let i = 0; i < M; i++) { const a = i / M * 2 * Math.PI, d = at(hips[r], a) + 0.0045 + 0.004 * sm(0.96, 0.90, y); let x = Math.sin(a) * d, z = ZC + Math.cos(a) * d; const c = Math.exp(-((x / 0.026) ** 2)); z -= Math.sign(z - ZC) * 0.016 * low * c; row.push(add(x, y, z, [Math.min(i, M - i) / HALF])); } ring.push(row); }
  const q = (a, b, c, d, u0, u1, v0, v1, k = [null, null]) => quads.push([[a, u0, v0, k[0]], [b, u0, v1, k[0]], [c, u1, v1, k[1]], [d, u1, v0, k[1]]]);
  for (let r = 0; r + 1 < ring.length; r++) for (let i = 0; i < M; i++) { const j = (i + 1) % M; q(ring[r][i], ring[r + 1][i], ring[r + 1][j], ring[r][j], i / M, (i + 1) / M, 0.02 + 0.33 * r / 15, 0.02 + 0.33 * (r + 1) / 15); }
  const base = ring[ring.length - 1], front = base[0], back = base[HALF], seam = []; for (let k = 1; k <= SEAM; k++) { const t = k / (SEAM + 1); seam.push(add(0, CROTCH - 0.012 * Math.sin(t * Math.PI), V[back][2] + (V[front][2] - V[back][2]) * t, [2])); }
  const ends = [];
  for (const side of [1, -1]) {
    let prev = [front]; for (let i = 1; i < HALF; i++) prev.push(base[side > 0 ? i : M - i]); prev.push(back, ...seam); const n = prev.length, from = prev.map((i) => V[i]); let th = from.map((p) => Math.atan2(p[0] * side - mid[0][0], p[2] - mid[0][1])); for (let i = 1; i < n; i++) while (th[i] < th[i - 1] - 1e-6) th[i] += 2 * Math.PI;
    for (let k = 0; k < legN; k++) { const y = legY[k], t = sm(0, 0.055, CROTCH - y), even = sm(0, 0.12, CROTCH - y), row = [];
      for (let i = 0; i < n; i++) { const a = th[i] + (th[0] + i / n * 2 * Math.PI - th[i]) * even, d = at(L[k], a) + ease(y); let x = mid[k][0] + Math.sin(a) * d, z = mid[k][1] + Math.cos(a) * d; x = Math.max(0.004, x); const f = from[i]; const px = f[0] * side + (x - f[0] * side) * t, pz = f[2] + (z - f[2]) * t; row.push(add(px * side, y + (f[1] - CROTCH) * (1 - t), pz, [i <= HALF ? i / HALF : 2])); }
      const v = 0.38 + 0.60 * k / legN, v0 = k ? v - 0.60 / legN : 0.36, side01 = (w) => (w <= HALF ? w / HALF : 2);      // the side seam's coordinate must not run back through the inner leg
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, U = (w) => (side > 0 ? 0.01 : 0.51) + 0.48 * w / n; if (side > 0) q(prev[i], row[i], row[j], prev[j], U(i), U(i + 1), v0, v, [side01(i), side01(i + 1)]); else q(prev[j], row[j], row[i], prev[i], U(i + 1), U(i), v0, v, [side01(i + 1), side01(i)]); }
      prev = row; if (k === legN - 1) ends.push(...row); }
  }
  // ---- relax, keeping waist and hems
  const near = V.map(() => new Set()); for (const f of quads) for (let c = 0; c < 4; c++) { near[f[c][0]].add(f[(c + 1) % 4][0]).add(f[(c + 3) % 4][0]); } const held = new Set([...ends, ...ring[0], ...ring[1]]), adj = near.map((x) => [...x]);
  for (let k = 0; k < 5; k++) { const old = V.map((p) => [...p]); V.forEach((p, i) => { if (held.has(i)) return; for (let c = 0; c < 3; c++) { let m = 0; for (const j of adj[i]) m += old[j][c]; p[c] += (m / adj[i].length - p[c]) * 0.5; } }); }
  // ---- skinning: from the nearest skin, mirrored so both halves match, then spread along the cloth
  const J = s.joints, flip = J.map((n) => { const m = n.replace(/([LR])$/, (x) => (x === 'L' ? 'R' : 'L')), i = J.indexOf(m); return i < 0 ? J.indexOf(n) : i; }), wk = 1, use = new Map(), rows = src.filter((p) => p[3] !== 'legR' && p[0] > -0.004 && !(p[3] !== 'body' && p[1] > 0.92)).sort((a, b) => a[1] - b[1]), slot = (j) => { if (!use.has(j)) use.set(j, use.size); return use.get(j); };
  let Wt = V.map((p) => { const x = Math.abs(p[0]), y = Math.max(p[1], cut === 'trousers' ? 0.20 : 0); let best = null, bd = 9; for (const c of rows) { const dy = c[1] - y; if (dy < -0.03) continue; if (dy > 0.03) break; const d = (c[0] - x) ** 2 + dy * dy + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; best = c; } }
    const w = []; if (best) for (let c = 0; c < 4; c++) { const j = s.si.array[best[4] * 4 + c], v = s.sw.array[best[4] * 4 + c] * wk; if (!v) continue; const put = (jj, vv) => { const k = slot(jj); w[k] = (w[k] || 0) + vv; }; if (x < 0.002) { put(j, v / 2); put(flip[j], v / 2); } else put(p[0] < 0 ? flip[j] : j, v); } return w; });
  const K = use.size; Wt = Wt.map((w) => Array.from({ length: K }, (_, k) => w[k] || 0)); for (let r = 0; r < 7; r++) { const old = Wt; Wt = old.map((w, i) => w.map((v, k) => { let m = 0; for (const j of adj[i]) m += old[j][k]; return v * 0.4 + 0.6 * m / adj[i].length; })); }
  const joint = [...use.keys()];
  if (cut === 'belt') layBelt(V, key, quads, ring, Wt);
  // ---- normals on the joined mesh, then one vertex per texture corner
  const Nn = V.map(() => [0, 0, 0]), tri = []; for (const [a, b, c, d] of quads) tri.push([a, b, c], [a, c, d]);
  for (const t of tri) { const [a, b, c] = t.map((p) => V[p[0]]), u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const p of t) for (let k = 0; k < 3; k++) Nn[p[0]][k] += n[k]; }
  const ids = new Map(), idx = [], pos = [], nor = [], uv = [], lk = [], si = [], sw = [];
  for (const t of tri) for (const [i, u, w, side] of t) { const id = `${i}/${u.toFixed(4)}/${w.toFixed(4)}`; if (!ids.has(id)) { ids.set(id, pos.length / 3); pos.push(...V[i]); const l = Math.hypot(...Nn[i]) || 1; nor.push(...Nn[i].map((x) => x / l)); uv.push(u, w); lk.push(side ?? key[i][0], V[i][1] - hem); const top = Wt[i].map((x, k) => [x, joint[k]]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = top.reduce((a, b) => a + b[0], 0) || 1; for (let c = 0; c < 4; c++) { si.push(top[c]?.[1] || 0); sw.push((top[c]?.[0] || 0) / sum); } } idx.push(ids.get(id)); }
  const g = new THREE.BufferGeometry(), set = (n, A, k) => g.setAttribute(n, new THREE.BufferAttribute(A, k)); set('position', new Float32Array(pos), 3); set('normal', new Float32Array(nor), 3); set('uv', new Float32Array(uv), 2); set('aLock', new Float32Array(lk), 2); set('skinIndex', new Uint16Array(si), 4); set('skinWeight', new Float32Array(sw), 4); g.setIndex(idx); return g;
}
// a belt, its loops and its buckle: strips laid on the waist rings of the trousers, which also lend them their weights.
// aLock.x says what a strip is: 1 leather, 2 loop (trouser cloth), 3 metal; the texture runs 0..1 along and across each strip's own cell
function layBelt(V, key, quads, ring, Wt) {
  const P = V.map((p) => [...p]), W = Wt.map((w) => [...w]), M = ring[0].length; V.length = key.length = quads.length = Wt.length = 0; let cell = 0;
  const point = (a, r, e) => { const t = ((a / (2 * Math.PI)) % 1 + 1) % 1 * M, i = Math.floor(t) % M, j = (i + 1) % M, f = t - Math.floor(t), k = Math.floor(r), g = r - k, c = [[ring[k][i], (1 - f) * (1 - g)], [ring[k][j], f * (1 - g)], [ring[k + 1][i], (1 - f) * g], [ring[k + 1][j], f * g]], p = [0, 1, 2].map((q) => c.reduce((m, [v, w]) => m + P[v][q] * w, 0)), l = Math.hypot(p[0], p[2] - ZC) || 1; p[0] += p[0] / l * e; p[2] += (p[2] - ZC) / l * e; V.push(p); key.push([0]); Wt.push(W[0].map((_, q) => c.reduce((m, [v, w]) => m + W[v][q] * w, 0))); return V.length - 1; };
  const strip = (a0, a1, r0, r1, e0, e1, n, tag) => { const v0 = tag === 1 ? 0.02 : 0.40 + 0.08 * Math.floor(cell / 8), u0 = tag === 1 ? 0.01 : 0.01 + 0.12 * (cell % 8), du = tag === 1 ? 0.98 : 0.10, dv = tag === 1 ? 0.24 : 0.06; if (tag !== 1) cell++;
    const prof = [[r0, e0], [r0, e1], [(r0 + r1) / 2, e1], [r1, e1], [r1, e0]]; for (let s = 0; s < 4; s++) { let last = null; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, now = [point(a, ...prof[s]), point(a, ...prof[s + 1])]; if (last) { const u = (q) => u0 + du * q / n, v = (q) => v0 + dv * q / 4; quads.push([[last[0], u(i - 1), v(s), tag], [last[1], u(i - 1), v(s + 1), tag], [now[1], u(i), v(s + 1), tag], [now[0], u(i), v(s), tag]]); } last = now; } }
    if (tag !== 1) for (const [a, q] of [[a0, 0], [a1, 1]]) { const c = [point(a, r0, e0), point(a, r0, e1), point(a, r1, e1), point(a, r1, e0)], f = q ? [0, 1, 2, 3] : [3, 2, 1, 0]; quads.push(f.map((i) => [c[i], u0 + du * q, v0 + dv * 0.5, tag])); } };
  const top = 0.35, low = 2.25, out = 0.0052; strip(0.0, 2 * Math.PI, top, low, 0.0002, out, 72, 1);
  for (const a of [0.52, -0.52, 1.75, -1.75, Math.PI]) strip(a - 0.030, a + 0.030, top - 0.22, low + 0.25, out - 0.001, out + 0.0024, 3, 2);
  const w = 0.175, b = 0.034, t = top - 0.25, l = low + 0.25; strip(-w, w, t, t + 0.36, out - 0.001, out + 0.005, 6, 3); strip(-w, w, l - 0.36, l, out - 0.001, out + 0.005, 6, 3); strip(-w, -w + b, t, l, out - 0.001, out + 0.005, 2, 3); strip(w - b, w, t, l, out - 0.001, out + 0.005, 2, 3); strip(-w + b, w, (t + l) / 2 - 0.13, (t + l) / 2 + 0.13, out, out + 0.0045, 4, 3);
}
