// Procedural hair: chunky tapered locks swept over the skull and left to fall, each on its own chain of spring bones.
// Units: metres in the head's original (rest) space, facing +Z. `at` maps that space onto the current proportions.
import * as THREE from 'three';

export const BACKS = ['hers', 'bob', 'ponytail', 'twintails', 'wavy', 'braid', 'buns'];
export const FRINGES = ['hers', 'blunt', 'swept', 'curtain', 'none'];
export const UP = new Set(['ponytail', 'twintails', 'buns', 'braid']);
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = V(0, 1.532, -0.004), R = V(0.119, 0.131, 0.113);
const smooth = (t) => t * t * (3 - 2 * t), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// a point on the skull: az 0 = front, + = her left; el 90 = crown
export const skull = (az, el, lift = 0) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e) * (R.x + lift), Math.sin(e) * (R.y + lift), Math.cos(a) * Math.cos(e) * (R.z + lift)).add(C); };

// one lock: points (first = root), half width, thickness, how many spring bones, colour seed
const lock = (pts, w, h, joints = 0, o = {}) => ({ pts, w, h, joints, ...o });
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);

function fringe(style, out) {
  if (style === 'blunt') for (let i = 0; i < 9; i++) { const az = -52 + i * 13, e = Math.abs(az) / 52; const p = [skull(az * 0.35, 80, -0.004), skull(az * 0.8, 52, 0.012), skull(az, 26, 0.013), skull(az * 1.02, 6 - e * 10 + rnd(i) * 3, 0.011)]; out.push(lock(curve(p, 12), 0.0185, 0.006, 0, { blunt: 0.55, seed: i })); }
  if (style === 'swept') for (let i = 0; i < 8; i++) { const a0 = 34 - i * 3, a1 = 30 - i * 13.5, low = 4 - i * 2.2; const p = [skull(a0, 78, -0.004), skull(a0 * 0.55 + a1 * 0.45, 52, 0.016), skull(a1, 27, 0.016), skull(a1 - 7, low, 0.012)]; out.push(lock(curve(p, 13), 0.019, 0.006, 0, { seed: i + 20 })); }
  if (style === 'curtain') for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a1 = 22 + i * 13; const p = [skull(s * 4, 80, -0.003), skull(s * (10 + i * 7), 54, 0.018), skull(s * a1, 26, 0.019), skull(s * (a1 + 10), 2 - i * 9, 0.015), skull(s * (a1 + 14), -14 - i * 9, 0.016)]; out.push(lock(curve(p, 15), 0.016, 0.006, 0, { seed: i + 40 + s })); }
  if (style !== 'none') for (const s of [-1, 1]) {            // side locks in front of the ears
    const p = [skull(s * 58, 48, 0.012), skull(s * 66, 16, 0.014), V(s * 0.104, 1.46, 0.052), V(s * 0.098, 1.385, 0.060), V(s * 0.088, 1.325, 0.066)]; out.push(lock(curve(p, 16), 0.0135, 0.007, 2, { seed: 60 + s })); }
}
function fall(root, dir, len, o = {}) {     // gravity path from a root: leaves along dir, bends down, may wave, curl or flare
  const n = 18, pts = [], p = root.clone(), d = dir.clone().normalize(), step = len / n, side = V(-dir.z, 0, dir.x).normalize(), out = V(dir.x, 0, dir.z).normalize(), ph = (o.seed || 0) * 2.1;
  for (let i = 0; i <= n; i++) { const t = i / n, a = (o.wave || 0) * smooth(Math.min(1, t * 2.2)); pts.push(p.clone().addScaledVector(side, Math.sin(t * (o.turns || 2) * Math.PI * 2 + ph) * a).addScaledVector(out, Math.cos(t * (o.turns || 2) * Math.PI * 2 + ph) * a * 0.6 + (o.flick || 0) * Math.max(0, t - 0.7) ** 2 * 11 * len)); d.lerp(V(0, -1, 0), o.stiff ?? 0.22).normalize(); p.addScaledVector(d, step); }
  return pts;
}
function tie(p, r, color, out) { out.push({ ring: p, r, color }); }

// returns { locks, ties } for a style; length 0.5..1.5, volume 0.7..1.5
export function design({ back, fringe: fr, length = 1, volume = 1 }) {
  const locks = [], ties = []; if (fr !== 'hers') fringe(fr, locks);
  if (back === 'bob') for (let i = 0; i < 17; i++) { const az = 62 + i * 14.75, root = skull(az, 24, 0.004), o = skull(az, 0); o.sub(C).setY(0); locks.push(lock([skull(az, 74, -0.004), skull(az, 52, 0.004), ...fall(root, o.clone().multiplyScalar(0.25).add(V(0, -0.1, 0)), 0.175 * length + 0.02 * rnd(i), { flick: -0.35, stiff: 0.3, seed: i })], 0.0215 * volume, 0.010, 2, { seed: i })); }
  if (back === 'wavy') for (let i = 0; i < 26; i++) { const outer = i < 15, k = outer ? i : i - 15, az = outer ? 74 + k * 15.1 : 90 + k * 18, e = outer ? 34 : 8, o = skull(az, 0).sub(C).setY(0); const root = skull(az, e, outer ? 0.012 * volume : -0.004); locks.push(lock([...(outer ? [skull(az, 76, -0.004), skull(az, 55, 0.008)] : [skull(az, e + 26, 0.002)]), ...fall(root, o.clone().multiplyScalar(0.7 * volume).add(V(0, -0.08, 0)), (outer ? 0.60 : 0.66) * length + 0.05 * rnd(i), { wave: 0.017 * volume, turns: 2.4 * length, stiff: 0.24, seed: i % 3 + rnd(i) * 0.6 })], 0.026 * volume, 0.011, 4, { seed: i })); }
  if (back === 'ponytail' || back === 'braid') { const hi = back === 'ponytail', g = hi ? V(0, 1.622, -0.112) : V(0, 1.455, -0.112); tie(g, 0.021, 'main', ties);
    if (hi) for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2, up = 0.22 - 0.45 * Math.abs(a) + 0.2 * rnd(i); locks.push(lock(fall(g, V(a * 0.42 * volume, up, -0.62 * volume), (0.62 + 0.10 * rnd(i + 3)) * length, { stiff: 0.20, flick: 0.06, seed: i }), 0.0225 * volume, 0.012, 5, { seed: i })); }
    else for (let s = 0; s < 3; s++) { const n = 34, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, ph = t * Math.PI * 2 * 3.4 * length + s * Math.PI * 2 / 3, k = (1 - 0.45 * t) * volume; pts.push(V(Math.sin(ph) * 0.017 * k, g.y - 0.01 - t * 0.44 * length, g.z - 0.012 - 0.020 * Math.sin(Math.min(1, t * 3) * Math.PI / 2) + Math.sin(ph * 2) * 0.009 * k)); } locks.push(lock(pts, 0.016 * volume, 0.012, 5, { seed: s, even: true })); }
    if (!hi) { const e = V(0, g.y - 0.01 - 0.44 * length, g.z - 0.032); tie(e, 0.012, 'main', ties); for (let i = 0; i < 4; i++) locks.push(lock(fall(e, V((i - 1.5) * 0.25, -1, -0.1 + 0.1 * (i % 2)), 0.075, { stiff: 0.2, seed: i }), 0.010, 0.007, 0, { seed: i, follow: 1 })); } }
  if (back === 'twintails') for (const s of [-1, 1]) { const g = V(s * 0.108, 1.590, -0.048); tie(g, 0.019, 'main', ties); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; locks.push(lock(fall(g, V(s * (0.80 + 0.22 * Math.cos(a)) * volume, 0.10 + 0.25 * Math.sin(a), -0.25 + 0.40 * Math.sin(a * 2 + 1)), (0.66 + 0.12 * rnd(i)) * length, { stiff: 0.20, flick: 0.07, seed: i }), 0.0205 * volume, 0.012, 5, { seed: i + s })); } }
  if (back === 'buns') for (const s of [-1, 1]) { const g = V(s * 0.082, 1.640, -0.048); ties.push({ bun: g, r: 0.040 * (0.6 + 0.4 * volume) }); tie(g.clone().add(V(-s * 0.012, -0.020, 0.006)), 0.031, 'main', ties); }
  return { locks, ties };
}

// locks -> one geometry (+ bone chains). joint list: { p, parent (-1 = head) }
export function build(style, skinTo) {
  const { locks, ties } = design(style), pos = [], nor = [], uv = [], lk = [], si = [], sw = [], idx = [], joints = [], chains = [], solid = [];
  const S = 8, T = V(0, 0, 0), B = V(0, 0, 0), N = V(0, 0, 0), q = V(0, 0, 0), total = locks.length; let braidTip = -1;
  locks.forEach((L, li) => {
    const n = L.pts.length, base = pos.length / 3, js = [], cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + L.pts[i].distanceTo(L.pts[i - 1])); const len = cum[n - 1];
    if (L.joints) { for (let k = 0; k <= L.joints; k++) { const at = len * (0.10 + 0.90 * k / L.joints); let i = 1; while (i < n - 1 && cum[i] < at) i++; const f = Math.min(1, (at - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])); js.push(joints.length); joints.push({ p: L.pts[i - 1].clone().lerp(L.pts[i], f), parent: k ? joints.length - 1 : -1 }); } chains.push(js); if (L.even) braidTip = js[js.length - 1]; }
    for (let i = 0; i < n; i++) {
      const t = cum[i] / len; T.subVectors(L.pts[Math.min(n - 1, i + 1)], L.pts[Math.max(0, i - 1)]).normalize();
      N.subVectors(L.pts[i], q.set(C.x, Math.min(C.y, L.pts[i].y), C.z)); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.set(0, 0, -1); N.normalize(); B.crossVectors(T, N).normalize();
      const w = L.w * (L.even ? 1 - 0.45 * t : (0.55 + 0.45 * smooth(Math.min(1, t * 4))) * (L.blunt ? 1 - (1 - L.blunt) * Math.max(0, t - 0.8) / 0.2 * 1 : Math.max(0.02, 1 - Math.max(0, (t - 0.38) / 0.62) ** 2.1))), h = L.h * Math.min(1, w / L.w + 0.12);
      for (let s = 0; s <= S; s++) { const a = s / S * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), out = z > 0 ? h : h * 0.45; q.copy(L.pts[i]).addScaledVector(B, c * w).addScaledVector(N, z * out - (c * c) * h * 0.35); pos.push(q.x, q.y, q.z);
        q.set(0, 0, 0).addScaledVector(B, c / w * 0.006).addScaledVector(N, z / Math.max(out, 0.002) * 0.006).normalize(); nor.push(q.x, q.y, q.z);
        uv.push((li + 0.06 + 0.88 * s / S) / total, 0.02 + 0.80 * t); lk.push(s / S + (L.seed || 0) * 0.37, t);
        if (js.length) { const u = Math.max(0, Math.min(js.length - 1.001, (t - 0.10) / 0.90 * (js.length - 1))), k = Math.floor(u), f = u - k; const r = t < 0.10 ? 0 : 1; si.push(r ? js[k] + 1 : 0, r ? js[k + 1] + 1 : 0, 0, 0); sw.push(r ? 1 - f : 1, r ? f : 0, 0, 0); } else { si.push(L.follow && braidTip >= 0 ? braidTip + 1 : 0, 0, 0, 0); sw.push(1, 0, 0, 0); } } }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < S; s++) { const a = base + i * (S + 1) + s, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  });
  const add = (g, p, u) => { const b = pos.length / 3, gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv; for (let i = 0; i < gp.count; i++) { pos.push(gp.getX(i) + p.x, gp.getY(i) + p.y, gp.getZ(i) + p.z); nor.push(gn.getX(i), gn.getY(i), gn.getZ(i)); uv.push(u[0] + gu.getX(i) * u[2], u[1] + gu.getY(i) * u[2]); lk.push(gu.getX(i) * 3, 0.3 + 0.6 * gu.getY(i)); si.push(0, 0, 0, 0); sw.push(1, 0, 0, 0); } for (const k of g.index.array) idx.push(b + k); };
  ties.filter((t) => t.bun).forEach((t, i) => { const g = new THREE.TorusGeometry(t.r * 0.52, t.r * 0.52, 14, 22); g.scale(1, 1, 0.9); g.rotateX(-0.5); g.rotateY(Math.sign(t.bun.x) * 0.5); add(g, t.bun, [0.02 + i * 0.2, 0.85, 0.12]); });
  const rings = ties.filter((t) => t.ring).map((t) => { const g = new THREE.TorusGeometry(t.r * 0.72, t.r * 0.42, 10, 20); if (t.r > 0.03) g.rotateX(1.1); else if (Math.abs(t.ring.x) > 0.05) g.rotateY(Math.PI / 2); else if (t.ring.y > 1.55) g.rotateX(0.6); else g.rotateX(Math.PI / 2); g.translate(t.ring.x, t.ring.y, t.ring.z); return g; });
  const g = new THREE.BufferGeometry(); if (!pos.length && !rings.length) return null;
  const f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aLock', f(lk, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', f(sw, 4)); g.setIndex(idx);
  return { geometry: pos.length ? g : null, joints, chains, rings };
}
