// Pieces the dating game's girls need: a pencil skirt cut from the body, glasses and hair ornaments. Rest space, metres.
import * as THREE from 'three';
import { clamp, sm, reach, at, blur } from './garment.js';
export const CAST_EXTRAS = { pin: 'One clip', pins: 'Three clips', comb: 'Golden comb and flower' };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// one closed tube round hips and both thighs, spanned from leg to leg. s = the figure's arrays that hold body and legs
export const PENCIL = { top: 1.066, hem: 0.785, hide: 0.800 };
const SPREAD = 0.045;
export function cutPencil(s) {
  const ZC = 0.022, M = 56, R = 30, src = []; for (let i = 0; i < s.part.length; i++) { const n = s.part[i], y = s.p0[i * 3 + 1]; if (y < PENCIL.hem - 0.03 || y > 1.09) continue; if (n === 'body' && s.arm[i] < 0.5 || (n === 'legL' || n === 'legR') && y < 0.885) src.push([s.p0[i * 3], y, s.p0[i * 3 + 2], i]); }
  const ys = Array.from({ length: R + 1 }, (_, r) => PENCIL.top + (PENCIL.hem - PENCIL.top) * r / R), rows = ys.map((y) => reach(src.filter((p) => Math.abs(p[1] - y) < 0.012).map((p) => [p[0], p[2]]), 0, ZC)); blur(rows, 3);
  for (let n = 0; n < 60; n++) { const was = rows.map((q) => q.slice()); for (let r = 1; r < R; r++) for (let i = 0; i < rows[r].length; i++) rows[r][i] = Math.max(was[r][i], (was[r - 1][i] + was[r + 1][i]) / 2); }      // stretched cloth runs straight across a dent
  for (let n = 0; n < 6; n++) { const was = rows.map((q) => q.slice()); for (let r = 1; r < R; r++) for (let i = 0; i < rows[r].length; i++) rows[r][i] = (was[r - 1][i] + 2 * was[r][i] + was[r + 1][i]) / 4; }
  const pos = [], nor = [], uv = [], lk = [], si = [], sw = [], idx = [], P = (r, i) => { const a = i / M * 2 * Math.PI, d = at(rows[clamp(r, 0, R)], a) + 0.0050 + 0.005 * sm(0.94, 0.86, ys[clamp(r, 0, R)]); return V(Math.sin(a) * d, ys[clamp(r, 0, R)], ZC + Math.cos(a) * d); };
  // moves with the skin under it: the mean of the skin weights nearby, which between the thighs is half of each leg
  const hold = (p) => { const m = new Map(), L = src.map((q) => [Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z), q[3]]).sort((a, b) => a[0] - b[0]), S = SPREAD + 0.055 * (1 - sm(0.015, 0.075, Math.abs(p.x))) * sm(0.90, 0.78, p.y), far = L[0][0] + S; let sum = 0; for (const [d, i] of L) { if (d > far) break; const g = (1 - (d - L[0][0]) / S) ** 2; for (let k = 0; k < 4; k++) { const v = s.sw.getComponent(i, k) * g; if (v) { const j = s.si.getComponent(i, k); m.set(j, (m.get(j) || 0) + v); } } } const T = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4); for (const x of T) sum += x[1]; return T.map(([j, v]) => [j, v / sum]); };
  // then evened out over the cloth: a tight skirt is one stiff sheet, taken point by point it wrinkled into dents at the hip and a kinked hem
  let W = Array.from({ length: R + 1 }, (_, r) => Array.from({ length: M }, (_, i) => new Map(hold(P(r, i))))); for (let n = 0; n < 14; n++) W = W.map((row, r) => row.map((m, i) => { const o = new Map(), add = (q, k) => { for (const [j, v] of q) o.set(j, (o.get(j) || 0) + v * k); }; add(m, 0.4); add(row[(i + 1) % M], 0.15); add(row[(i + M - 1) % M], 0.15); add(W[Math.max(0, r - 1)][i], 0.15); add(W[Math.min(R, r + 1)][i], 0.15); return o; }));
  const four = (m) => { const T = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = T.reduce((x, y) => x + y[1], 0); return T.map(([j, v]) => [j, v / sum]); };
  for (let r = 0; r <= R; r++) for (let i = 0; i <= M; i++) { const p = P(r, i), w = four(W[r][i % M]), t = P(r, i + 1).sub(P(r, i - 1)), u = P(Math.max(0, r - 1), i).sub(P(Math.min(R, r + 1), i)), n = t.cross(u).normalize();
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(0.01 + 0.98 * i / M, 0.02 + 0.96 * r / R); lk.push(Math.min(i, M - i) / (M / 2), p.y - PENCIL.hem); for (let k = 0; k < 4; k++) { si.push(w[k]?.[0] ?? 0); sw.push(w[k]?.[1] ?? 0); } }
  for (let r = 0; r < R; r++) for (let i = 0; i < M; i++) { const a = r * (M + 1) + i, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(), set = (n, A, k) => g.setAttribute(n, new THREE.BufferAttribute(A, k)); set('position', new Float32Array(pos), 3); set('normal', new Float32Array(nor), 3); set('uv', new Float32Array(uv), 2); set('aLock', new Float32Array(lk), 2); set('skinIndex', new Uint16Array(si), 4); set('skinWeight', new Float32Array(sw), 4); g.setIndex(idx); return g;
}

const tube = (pts, r, closed = false, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), n, r, 6, closed);
// lens = [middle x, y, half width, half height, thickness of the rim below, above]: a frame can be heavy below and hardly there above
export function glasses(lens) {
  const [cx, y0, hw, hh, low, high] = lens || [0.0350, 1.4880, 0.0242, 0.0163, 0.0016, 0.0016], out = [], z = (x) => 0.109 - 5.2 * x * x + (x > 0.055 ? 6 * (x - 0.055) ** 2 : 0), k = (v, e) => Math.sign(v) * Math.abs(v) ** e, inner = cx - hw, outer = cx + hw;
  const rim = (s, a0, a1, r) => tube(Array.from({ length: 22 }, (_, i) => { const a = a0 + (a1 - a0) * i / 21, c = Math.cos(a), q = Math.sin(a), x = cx + hw * k(c, q > 0 ? 0.62 : 0.80); return V(s * x, y0 + hh * k(q, q > 0 ? 0.62 : 0.86), z(x) - (q < 0 ? -q * 0.004 : 0)); }), r, false, 60);
  if (!high) {                                                 // half rims: y0 is the open upper edge, nothing above it
    const half = (s) => tube(Array.from({ length: 24 }, (_, i) => { const a = Math.PI * (1 + i / 23), c = Math.cos(a), q = -Math.sin(a), x = cx + hw * k(c, 0.72) - 0.0020 * q * (c > 0 ? 1 : 0); return V(s * x, y0 - hh * k(q, 0.90), z(x) - q * 0.004); }), low, false, 60);
    for (const s of [-1, 1]) out.push(half(s), tube([V(s * (outer + 0.0004), y0 - 0.0010, z(outer)), V(s * (outer + 0.007), y0 + 0.0012, z(outer) - 0.014), V(s * Math.max(0.0830, outer + 0.012), y0 + 0.0015, 0.035), V(s * 0.0900, y0, 0.000)], low * 1.15, false, 20));
    out.push(tube([V(-inner - 0.0008, y0 - hh * 0.14, z(inner)), V(-inner * 0.4, y0 - hh * 0.03, z(0) + 0.002), V(inner * 0.4, y0 - hh * 0.03, z(0) + 0.002), V(inner + 0.0008, y0 - hh * 0.14, z(inner))], low * 1.45, false, 14)); return out; }
  for (const s of [-1, 1]) { const up = 0.35; out.push(rim(s, Math.PI - up, Math.PI * 2 + up, low), rim(s, up, Math.PI - up, high));
    out.push(tube([V(s * (outer - 0.0005), y0 + hh * 0.30, z(outer)), V(s * (outer + 0.008), y0 + hh * 0.40, z(outer) - 0.014), V(s * Math.max(0.0830, outer + 0.012), y0 + hh * 0.36, 0.035), V(s * 0.0900, y0 + hh * 0.25, 0.000)], (low + high) / 2, false, 20)); }
  out.push(tube([V(-inner, y0 - hh * 0.04, z(inner)), V(0, y0 + hh * 0.12, z(0) + 0.002), V(inner, y0 - hh * 0.04, z(inner))], low * 1.05, false, 12)); return out;
}
// skull(az, el, lift) from hair.js; every piece = [geometry, colour name in paint.js]
export function ornament(kind, skull, C) {
  const out = [], frame = (p, up = V(0, 1, 0)) => { const z = p.clone().sub(C).normalize(), x = new THREE.Vector3().crossVectors(up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p); }, put = (g, m, c) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); if (m) g.applyMatrix4(m); out.push([g, c]); };
  const bar = (a, e, lift, tilt, len, r = 0.0036, c = 'cMain') => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.rotateZ(Math.PI / 2 + tilt); g.scale(1, 1, 0.6); put(g, frame(skull(a, e, lift)), c); };
  if (kind === 'pin') bar(54, 7, 0.0080, 0.38, 0.024, 0.0042);
  if (kind === 'pins') { bar(44, 20, 0.0265, 0.42, 0.026, 0.0036, 'cGold'); bar(50, 11, 0.0265, 0.42, 0.026, 0.0036, 'cGold'); bar(66, 2, 0.0250, 0.95, 0.020, 0.0036, 'cGold'); }
  if (kind === 'comb') {
    for (const s of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, -0.004); f.lineTo(0.010, -0.008); f.lineTo(0.036, 0.012); f.lineTo(0.020, 0.028); f.closePath(); { const h = new THREE.Path(); h.moveTo(0.0045, -0.001); h.lineTo(0.0195, 0.0225); h.lineTo(0.0310, 0.0115); h.lineTo(0.0100, -0.0040); h.closePath(); f.holes.push(h); } const g = new THREE.ExtrudeGeometry(f, { depth: 0.003, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }); if (s < 0) { g.scale(-1, 1, 1); const x = g.index?.array || null, p = g.attributes.position; if (x) for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; else for (let i = 0; i < p.count; i += 3) for (const A of [p, g.attributes.normal, g.attributes.uv]) for (let c = 0; c < A.itemSize; c++) { const q = A.array[i * A.itemSize + c]; A.array[i * A.itemSize + c] = A.array[(i + 1) * A.itemSize + c]; A.array[(i + 1) * A.itemSize + c] = q; } }
      put(g, new THREE.Matrix4().makeTranslation(s * 0.022, 1.668, -0.024), 'cComb'); put(tube([V(s * 0.030, 1.662, -0.021), V(s * 0.062, 1.671, -0.021), V(s * 0.080, 1.6775, -0.021)], 0.0021, false, 8), null, 'cComb'); { const e = new THREE.BoxGeometry(0.021, 0.024, 0.0016); e.rotateZ(-s * 0.72); e.translate(s * 0.0385, 1.6775, -0.0235); put(e, null, 'cBronze'); } for (const [u, v] of [[-0.004, -0.004], [0.004, 0.004], [-0.004, 0.006], [0.005, -0.004]]) { const k = new THREE.SphereGeometry(0.0030, 8, 6); k.scale(1, 1, 0.4); k.translate(s * (0.0385 + u), 1.6775 + v, -0.0222); put(k, null, 'cComb'); } }
    const p = skull(60, 15, 0.0270), m = frame(p); { const z = p.clone().sub(C).normalize().lerp(V(0, 0, 1), 0.55).normalize(), x = new THREE.Vector3().crossVectors(V(0, 1, 0), z).normalize(), y = new THREE.Vector3().crossVectors(z, x); m.makeBasis(x, y, z).scale(V(1.45, 1.45, 1.45)).setPosition(p); } for (const [n, far, w, z] of [[14, 0.0165, 0.0046, -0.0010], [12, 0.0105, 0.0036, 0.0022], [8, 0.0055, 0.0026, 0.0046]]) for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.0066, w, 0.0034); g.translate(far, 0, z); g.rotateZ((i + (n === 12 ? 0.5 : 0)) / n * 2 * Math.PI); put(g, m, 'cComb'); } { const g = new THREE.SphereGeometry(0.0034, 10, 8); g.scale(1, 1, 0.8); g.translate(0, 0, 0.0062); put(g, m, 'cComb'); }
    const q = p.clone().add(V(0.006, -0.024, 0.004));      // the tassel: a flat bundle of a few broad cords, no gaps between them
      { const g = new THREE.CylinderGeometry(0.0078, 0.0088, 0.020, 14); g.scale(1, 1, 0.55); g.translate(q.x, q.y - 0.008, q.z + 0.001); put(g, null, 'cComb'); }
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.0050, g = new THREE.CylinderGeometry(0.0027, 0.0030, 0.092, 10); g.scale(1, 1, 0.8); g.translate(q.x + x, q.y - 0.062, q.z + 0.0004 * (i % 2)); put(g, null, 'cComb'); } }
  return out;
}
