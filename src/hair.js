// Procedural hair: chunky tapered locks swept over the skull and left to fall, each on its own chain of spring bones.
// Units: metres in the head's original (rest) space, facing +Z. `at` maps that space onto the current proportions.
import * as THREE from 'three';
import { gathered } from './castHair2.js';
import { CAST_EXTRAS, ornament } from './castWear.js';
import { CAST_FRINGES, CAST_BACKS, CAST_UP, castFringe, castBack } from './castHair.js';

export const BACKS = ['hers', 'bob', 'ponytail', 'twintails', 'wavy', 'braid', 'buns', 'crop', 'halfup', 'sidepony', ...Object.keys(CAST_BACKS)];
export const FRINGES = ['hers', 'blunt', 'swept', 'curtain', ...Object.keys(CAST_FRINGES), 'none'];
export const UP = new Set(['ponytail', 'twintails', 'buns', 'braid', 'crop', 'sidepony', ...CAST_UP]);
export const EXTRAS = ['none', 'ribbon', 'clip', 'band'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = V(0, 1.532, -0.004), R = V(0.119, 0.131, 0.113);
const smooth = (t) => t * t * (3 - 2 * t), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// a point on the skull: az 0 = front, + = her left; el 90 = crown
export const skull = (az, el, lift = 0) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return V(Math.sin(a) * Math.cos(e) * (R.x + lift), Math.sin(e) * (R.y + lift), Math.cos(a) * Math.cos(e) * (R.z + lift)).add(C); };

// Mira's own hair stands high and wide. Under any other fringe the crown is lower and everything on the head lies closer to it: the same rule moves the built locks,
// her scalp, the top of her head and the crown (model.js), so nothing comes through. Hair hanging below the jaw is left alone.
export function snug(p, bare = false) { const w = smooth(Math.min(1, Math.max(0, (p.y - 1.40) / 0.10))); if (!bare) { p.x *= 1 - 0.075 * w; p.z = C.z + (p.z - C.z) * (1 - 0.055 * w); } if (p.y > 1.54) p.y = 1.54 + (p.y - 1.54) * 0.87; return p; }

// one lock: points (first = root), half width, thickness, how many spring bones, colour seed
const lock = (pts, w, h, joints = 0, o = {}) => ({ pts, w, h, joints, ...o });
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);

// a path given as [azimuth, elevation, lift] stops: it follows the round of the skull between them, so the crown has no flats
const over = (stops, n) => new THREE.CatmullRomCurve3(stops.map(([a, e, l]) => V(a, e, l * 1000)), false, 'centripetal').getPoints(n).map((p) => skull(p.x, p.y, p.z / 1000));

function fringe(style, out, short) {
  if (style === 'blunt') for (let i = 0; i < 11; i++) { const az = -55 + i * 11, e = Math.abs(az) / 55; out.push(lock(over([[az * 0.85, 87, 0.004], [az * 0.92, 60, 0.012], [az, 30, 0.014], [az * 1.02, 6 - e * 10 + rnd(i) * 3, 0.011]], 16), 0.0175, 0.006, 0, { blunt: 0.55, seed: i })); }
  if (style === 'swept') for (let i = 0; i < 9; i++) { const a0 = 40 - i * 7, a1 = 33 - i * 12.5, low = 4 - i * 2.0; out.push(lock(over([[a0, 87, 0.004], [a0 * 0.6 + a1 * 0.4, 58, 0.014], [a1, 27, 0.016], [a1 - 7, low, 0.012]], 17), 0.0185, 0.006, 0, { seed: i + 20 })); }
  if (style === 'curtain') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a1 = 20 + i * 11.5; out.push(lock(over([[s * (3 + i * 9.5), 87, 0.004], [s * (7 + i * 10), 60, 0.014], [s * (a1 - 6 + i), 30, 0.018], [s * (a1 + 10), 2 - i * 7, 0.015], [s * (a1 + 14), -14 - i * 7, 0.016]], 19), 0.0165, 0.006, 0, { seed: i + 40 + s })); }
  if (style !== 'none') for (const s of [-1, 1]) {            // side locks in front of the ears
    if (short) { out.push(lock(over([[s * 60, 48, 0.012], [s * 68, 16, 0.014], [s * 72, -12, 0.010], [s * 70, -34, 0.004]], 13), 0.0145, 0.006, 0, { seed: 60 + s })); continue; }
    const p = [skull(s * 58, 48, 0.012), skull(s * 66, 16, 0.014), V(s * 0.104, 1.46, 0.052), V(s * 0.098, 1.385, 0.060), V(s * 0.088, 1.325, 0.066)]; out.push(lock(curve(p, 16), 0.0135, 0.007, 2, { seed: 60 + s })); }
}
function fall(root, dir, len, o = {}) {     // gravity path from a root: leaves along dir, bends down, may wave, curl or flare
  const n = 18, pts = [], p = root.clone(), d = dir.clone().normalize(), step = len / n, side = V(-dir.z, 0, dir.x).normalize(), out = V(dir.x, 0, dir.z).normalize(), ph = (o.seed || 0) * 2.1;
  for (let i = 0; i <= n; i++) { const t = i / n, a = (o.wave || 0) * smooth(Math.min(1, t * 2.2)); pts.push(p.clone().addScaledVector(side, Math.sin(t * (o.turns || 2) * Math.PI * 2 + ph) * a).addScaledVector(out, Math.cos(t * (o.turns || 2) * Math.PI * 2 + ph) * a * 0.6 + (o.flick || 0) * Math.max(0, t - 0.7) ** 2 * 11 * len)); d.lerp(V(0, -1, 0), o.stiff ?? 0.22).normalize(); p.addScaledVector(d, step); }
  return pts;
}
// a hair tie of gathered cloth: a soft ring whose folds run round the tail's axis
function scrunchie(t) {
  const A = 96, B2 = 14, pos = [], nor = [], uv = [], idx = [], q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), t.cloth.clone().normalize()), at = (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, f = 0.5 + 0.5 * Math.sin(a * 11 + 0.9 * Math.sin(a * 3) + 1.3 * Math.sin(b)), k = t.r * (0.50 + 0.16 * f + 0.07 * Math.sin(a * 4 + 1)), R = t.r + k * 0.35 * Math.cos(b) + k * 0.65 * Math.cos(b) * (Math.cos(b) > 0 ? 1.1 : 0.5); return V(Math.cos(a) * R, Math.sin(a) * R, Math.sin(b) * k * 0.95).applyQuaternion(q); };
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B2; j++) { const u = i / A, v = j / B2, p = at(u, v), n = at(u + 1e-3, v).sub(p).cross(at(u, v + 1e-3).sub(p)).normalize(); pos.push(p.x + t.ring.x, p.y + t.ring.y, p.z + t.ring.z); nor.push(n.x, n.y, n.z); uv.push(u, v); if (i < A && j < B2) { const a = i * (B2 + 1) + j, b = a + B2 + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData.color = 'cTassel'; return g;
}
// two turns of a thin cord round a tail, carried by the springs of one of its locks
function cord(t) {
  const N = 28, M = 6, pos = [], nor = [], uv = [], idx = [], si = [], sw = [], { js, cum, len } = t.cord.hang; let at = 0; t.cord.pts.forEach((p, i) => { if (p.distanceTo(t.ring) < t.cord.pts[at].distanceTo(t.ring)) at = i; });
  const u = Math.max(0, Math.min(js.length - 1.001, (cum[at] / len - 0.10) / 0.90 * (js.length - 1))), k = Math.floor(u), f = u - k;
  [[0.0024, 0.16], [-0.0024, -0.10]].forEach(([dy, lean], c) => { const b0 = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = i / N * Math.PI * 2, b = j / M * Math.PI * 2, r = t.r + 0.0014 * Math.cos(b), x = Math.cos(a), z = Math.sin(a); pos.push(t.ring.x + x * r, t.ring.y + dy + x * lean * t.r + 0.0014 * Math.sin(b), t.ring.z + z * r); nor.push(x * Math.cos(b), Math.sin(b), z * Math.cos(b)); uv.push(i / N, (c + j / M) / 2); si.push(js[k] + 1, js[k + 1] + 1, 0, 0); sw.push(1 - f, f, 0, 0); if (i < N && j < M) { const p = b0 + i * (M + 1) + j, q = p + M + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } } });
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', F(sw, 4)); g.setIndex(idx); g.userData.color = 'cCord'; return g;
}
function tie(p, r, color, out) { out.push({ ring: p, r, color }); }

// returns { locks, ties } for a style; length 0.5..1.5, volume 0.7..1.5
export function design({ back, fringe: fr, length = 1, volume = 1 }) {
  const locks = [], ties = [], kit = { V, C, over, skull, lock, fall, curve, tie, rnd }; if (CAST_FRINGES[fr]) castFringe(fr, kit, locks, length); else if (fr !== 'hers') fringe(fr, locks, back === 'crop'); if (CAST_BACKS[back]) castBack(back, kit, locks, ties, length, volume);
  if (back === 'bob') for (let i = 0; i < 17; i++) { const az = 62 + i * 14.75, root = skull(az, 24, 0.004), o = skull(az, 0); o.sub(C).setY(0); locks.push(lock([...over([[az, 87, 0.004], [az, 60, 0.004], [az, 28, 0.005]], 7), ...fall(root, o.clone().multiplyScalar(0.25).add(V(0, -0.1, 0)), 0.175 * length + 0.02 * rnd(i), { flick: -0.35, stiff: 0.3, seed: i })], 0.0215 * volume, 0.010, 2, { seed: i })); }
  if (back === 'wavy') for (let i = 0; i < 26; i++) { const outer = i < 15, k = outer ? i : i - 15, az = outer ? 74 + k * 15.1 : 90 + k * 18, e = outer ? 34 : 8, o = skull(az, 0).sub(C).setY(0); const root = skull(az, e, outer ? 0.012 * volume : -0.004); locks.push(lock([...(outer ? over([[az, 87, 0.004], [az, 62, 0.007], [az, 38, 0.010]], 6) : [skull(az, e + 26, 0.002)]), ...fall(root, o.clone().multiplyScalar(0.7 * volume).add(V(0, -0.08, 0)), (outer ? 0.60 : 0.66) * length + 0.05 * rnd(i), { wave: 0.017 * volume, turns: 2.4 * length, stiff: 0.24, seed: i % 3 + rnd(i) * 0.6 })], 0.026 * volume, 0.011, 4, { seed: i })); }
  if (back === 'ponytail' || back === 'braid') { const hi = back === 'ponytail', g = hi ? V(0, 1.622, -0.112) : V(0, 1.455, -0.112); tie(g, 0.021, 'main', ties);
    if (hi) for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2, up = 0.22 - 0.45 * Math.abs(a) + 0.2 * rnd(i); locks.push(lock(fall(g, V(a * 0.42 * volume, up, -0.62 * volume), (0.62 + 0.10 * rnd(i + 3)) * length, { stiff: 0.20, flick: 0.06, seed: i }), 0.0225 * volume, 0.012, 5, { seed: i })); }
    else for (let s = 0; s < 3; s++) { const n = 34, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, ph = t * Math.PI * 2 * 3.4 * length + s * Math.PI * 2 / 3, k = (1 - 0.45 * t) * volume; pts.push(V(Math.sin(ph) * 0.017 * k, g.y - 0.01 - t * 0.44 * length, g.z - 0.012 - 0.020 * Math.sin(Math.min(1, t * 3) * Math.PI / 2) + Math.sin(ph * 2) * 0.009 * k)); } locks.push(lock(pts, 0.016 * volume, 0.012, 5, { seed: s, even: true })); }
    if (!hi) { const e = V(0, g.y - 0.01 - 0.44 * length, g.z - 0.032); tie(e, 0.012, 'main', ties); for (let i = 0; i < 4; i++) locks.push(lock(fall(e, V((i - 1.5) * 0.25, -1, -0.1 + 0.1 * (i % 2)), 0.075, { stiff: 0.2, seed: i }), 0.010, 0.007, 0, { seed: i, follow: 1 })); } }
  if (back === 'twintails') for (const s of [-1, 1]) { const g = V(s * 0.108, 1.590, -0.048); tie(g, 0.019, 'main', ties); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; locks.push(lock(fall(g, V(s * (0.80 + 0.22 * Math.cos(a)) * volume, 0.10 + 0.25 * Math.sin(a), -0.25 + 0.40 * Math.sin(a * 2 + 1)), (0.66 + 0.12 * rnd(i)) * length, { stiff: 0.20, flick: 0.07, seed: i }), 0.0205 * volume, 0.012, 5, { seed: i + s })); } }
  if (back === 'buns') for (const s of [-1, 1]) { const g = V(s * 0.082, 1.640, -0.048); ties.push({ bun: g, r: 0.040 * (0.6 + 0.4 * volume) }); tie(g.clone().add(V(-s * 0.012, -0.020, 0.006)), 0.031, 'main', ties); }
  if (back === 'crop') {                                      // three tiers of short locks, the lowest hugging the nape
    for (let i = 0; i < 12; i++) { const az = 84 + i * 17.5, d = (rnd(i) - 0.5) * 8; locks.push(lock(over([[az - d, 26, -0.002], [az, 2, 0.004], [az + d, -26, -0.004], [az + d * 1.6, -40 - 5 * length * rnd(i + 5), -0.004]], 12), 0.021 * volume, 0.008, 0, { seed: i + 30 })); }
    for (let i = 0; i < 14; i++) { const az = 74 + i * 16.3, d = (rnd(i + 9) - 0.5) * 12; locks.push(lock(over([[az, 58, -0.002], [az + d * 0.3, 34, 0.011 * volume], [az + d, 8, 0.013 * volume], [az + d * 1.7, -12 - 14 * length * rnd(i + 2), 0.012]], 13), 0.0225 * volume, 0.009, 0, { seed: i })); }
    for (let i = 0; i < 13; i++) { const az = 66 + i * 19, d = (rnd(i + 4) - 0.5) * 16; locks.push(lock(over([[az, 87, 0.004], [az, 62, 0.012 * volume], [az + d, 38, 0.020 * volume], [az + d * 2, 16 - 8 * rnd(i), 0.024 * volume]], 14), 0.0240 * volume, 0.009, 0, { seed: i + 11 })); } }
  if (back === 'halfup') {                                    // the lower hair hangs loose; the upper is drawn back into a small tail
    const g = V(0, 1.598, -0.122); tie(g, 0.0165, 'main', ties);
    for (let i = 0; i < 17; i++) { const az = 96 + i * 10.5, o = skull(az, 0).sub(C).setY(0); locks.push(lock([...over([[az, 40, -0.003], [az, 24, 0.005]], 3), ...fall(skull(az, 12, 0.006), o.clone().multiplyScalar(0.10 * volume).add(V(0, -0.1, 0)), (0.52 + 0.05 * rnd(i)) * length, { wave: 0.005 * volume, turns: 1.4, stiff: 0.26, flick: -0.10, seed: i % 3 })], 0.0225 * volume, 0.010, 4, { seed: i })); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a0 = 62 + i * 8, e0 = 14 + i * 13; locks.push(lock(over([[s * (a0 - 6), e0, 0.002], [s * (a0 + 26), e0 + 14 - i * 4, 0.011], [s * (150 + i * 3), 34 - i * 0.5 + i * 2, 0.012], [s * 178, 32, 0.004]], 15), 0.0165, 0.007, 0, { seed: i + 70 + s, even: true })); }
    for (let i = 0; i < 7; i++) { const a = i / 6 * 2 - 1; locks.push(lock(fall(g, V(a * 0.30 * volume, 0.12 - 0.2 * Math.abs(a), -0.40 * volume), (0.36 + 0.07 * rnd(i)) * length, { stiff: 0.24, flick: 0.06, seed: i }), 0.0165 * volume, 0.010, 4, { seed: i + 80 })); } }
  if (back === 'sidepony') {                                  // tied low behind her left ear, laid over the shoulder
    const g = V(0.088, 1.446, -0.052); ties.push({ ring: V(0.0895, 1.4430, -0.0480), r: 0.0205 * (0.5 + 0.5 * volume), color: 'main', cloth: V(0.02, -0.042, 0.056) });      // a gathered band of cloth round the root of the tail
    gathered(kit, 'Dona', locks, 0.60, 0.5, true);
    // a full tail over the shoulder that narrows, is held together once more low down and ends in loose points; a few short ends stand off it
    const fall1 = 0.27 * length, low = 1.36 - fall1, at = (t) => curve([g, V(0.108, 1.404, 0.004), V(0.074, 1.344, 0.076), V(0.040, 1.262, 0.150), V(0.046, 1.262 - (1.262 - low) * 0.50, 0.164), V(0.036, low, 0.152)], 60)[Math.round(t * 60)];
    for (let i = 0; i < 10; i++) { const a = i / 9 * Math.PI * 2, k = i === 9 ? 0 : 1, p = []; for (let j = 0; j <= 20; j++) { const t = j / 20, r = k * volume * (0.009 + 0.015 * Math.sin(Math.min(1, t * 2.4) * Math.PI / 2)) * (1 - 0.88 * smooth(Math.max(0, (t - 0.35) / 0.65))), c = at(t); p.push(c.add(V(Math.cos(a + t * 1.4) * r, Math.sin(a) * r * 0.25, Math.sin(a + t * 1.4) * r * 0.65))); }
      const e = p[p.length - 1], s1 = Math.cos(a) * k; for (let j = 1; j <= 8; j++) { const t = j / 8, l = (0.085 + 0.045 * rnd(i)) * length; p.push(V(e.x + s1 * 0.024 * Math.sin(t * Math.PI * 0.75) + 0.006 * Math.sin(t * 5 + i), e.y - l * t, e.z - 0.010 * t)); }
      let l0 = 0, l1 = 0; for (let j = 1; j < p.length; j++) { const d = p[j].distanceTo(p[j - 1]); l1 += d; if (j <= 20) l0 += d; } const tied = l0 / l1;
      locks.push(lock(p, 0.0140 * volume, 0.011, 5, { seed: i, widths: (t) => (0.75 + 0.25 * smooth(Math.min(1, t * 5))) * (1 - 0.62 * smooth(Math.max(0, Math.min(1, (t - 0.35) / 0.35)))) * (t < 0.80 ? 1 : Math.max(0.03, (1 - t) / 0.20)) * (t > 0.72 ? 1.25 : 1) * (1 - 0.50 * Math.exp(-(((t - tied) / 0.035) ** 2))) })); }
    ties.push({ ring: at(1).add(V(-0.003, -0.002, 0.003)), r: 0.0156 * volume, color: 'cCord', cord: locks[locks.length - 1] });      // held together once more low down
    for (const [t, d, l] of [[0.40, -1, 0.050], [0.46, 1, 0.042], [0.62, -1, 0.046], [0.70, 1, 0.034]]) { const c = at(t), way = []; for (let j = 0; j < 12; j++) way.push(at(t * j / 12)); const p = [c, V(c.x + d * 0.022, c.y - 0.012, c.z + 0.012), V(c.x + d * (0.022 + l * 0.55), c.y - 0.018 - l * 0.35, c.z + 0.010), V(c.x + d * (0.026 + l), c.y - 0.008 - l * 0.45, c.z + 0.004)]; locks.push(lock([...way, ...curve(p, 8)], 0.0085, 0.005, 4, { seed: t * 9, full: 0.7 })); } }
  if (fr !== 'hers') { for (const l of locks) l.pts.forEach((p) => snug(p)); for (const t of ties) snug(t.ring || t.bun); }
  return { locks, ties };
}
// a ribbon, a pair of clips or a band, as plain meshes in the head's rest space (accent colour)
export function extra(kind, back, fringe) {
  if (CAST_EXTRAS[kind]) return ornament(kind, skull, C);
  const low = fringe === 'hers' ? 0.020 : 0;      // Mira's own hair lies closer to the skull
  const out = [], put = (g, m) => { g.applyMatrix4(m); out.push(g); }, frame = (p, dir, up = V(0, 1, 0)) => { const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p); };
  if (kind === 'ribbon') {
    const at = back === 'twintails' ? [-1, 1].map((s) => [V(s * 0.118, 1.604, -0.030), V(s * 0.55, 0.3, 0.8)]) : back === 'ponytail' ? [[V(0, 1.640, -0.128), V(0, 0.45, -1)]] : back === 'braid' ? [[V(0, 1.462, -0.140), V(0, 0.1, -1)]] : back === 'halfup' ? [[V(0, 1.606, -0.146), V(0, 0.15, -1)]] : back === 'sidepony' ? [[V(0.112, 1.452, -0.040), V(1, 0.1, 0.35)]] : [[skull(62, 44, 0.030 - low), skull(62, 44).sub(C)]], k = at.length > 1 ? 0.8 : 1;
    for (const [p, d] of at) { const m = frame(p, d).multiply(new THREE.Matrix4().makeScale(k, k, k));
      for (const s of [-1, 1]) { put(loop(s), m); put(tail(s), m); } const kn = new THREE.SphereGeometry(0.0105, 14, 10); kn.scale(0.95, 1.1, 0.75); put(kn, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.006))); } }
  if (kind === 'clip') for (const [e, t] of [[34, 0.35], [25, 0.35]]) { const g = new THREE.CapsuleGeometry(0.0035, 0.034, 4, 10); g.rotateZ(Math.PI / 2 + t); g.scale(1, 1, 0.7); const p = skull(47, e, 0.0235 - low); put(g, frame(p, p.clone().sub(C))); }
  if (kind === 'band') { const n = 40, m = 8, k = { crop: 0.009, wavy: 0.006, bob: 0, halfup: 0.001 }[back] ?? -0.001, top = k > 0.005 ? 0.002 : k, pos = [], idx = []; for (let i = 0; i <= n; i++) { const th = (i / n * 2 - 1) * 100 * Math.PI / 180, c = V(Math.sin(th) * (R.x + 0.0115 + k - low * (back === 'hers' || UP.has(back) ? 0.6 : 0.2)), Math.cos(th) * (R.y + 0.0095 + top - low * 0.6), 0.020 + 0.008 * Math.cos(th)), o = V(Math.sin(th), Math.cos(th), 0); for (let j = 0; j < m; j++) { const a = j / m * 2 * Math.PI, w = 0.0085, h = 0.0035; const p = c.clone().addScaledVector(o, Math.sin(a) * h); p.z += Math.cos(a) * w; p.add(C); pos.push(p.x, p.y, p.z); if (i < n) { const x = i * m + j, y = i * m + (j + 1) % m; idx.push(x, x + m, y, y, x + m, y + m); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); out.push(g); }
  if (fringe !== 'hers') for (const g of out) { const p = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i < p.count; i++) { snug(q.fromBufferAttribute(p, i)); p.setXYZ(i, q.x, q.y, q.z); } }
  return out;
}
// one puffed loop of a bow, and one hanging end
function loop(s) { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + 1) / 2, w = 0.30 + 0.70 * smooth(Math.min(1, t * 1.25)); p.setXYZ(i, s * (0.004 + 0.044 * t), p.getY(i) * 0.0245 * w + 0.005 * t, p.getZ(i) * 0.0095 * w + 0.004 * Math.sin(t * Math.PI)); } if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; } g.computeVertexNormals(); return g; }
function tail(s) { const g = new THREE.BoxGeometry(1, 1, 1, 4, 10, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), u = p.getX(i), w = 0.010 + 0.012 * t, cut = t > 0.99 ? 0.008 * (1 - Math.abs(u) * 2) : 0; p.setXYZ(i, s * (0.003 + 0.026 * t) + u * w, -0.004 - 0.058 * t + cut, p.getZ(i) * 0.004 - 0.002 + 0.006 * Math.sin(t * 3)); } g.computeVertexNormals(); return g; }

const wide = (W, u) => { const x = u * (W.length - 1), i = Math.min(W.length - 2, Math.floor(x)); return Math.max(0.0004, W[i] + (W[i + 1] - W[i]) * (x - i)); };
// locks -> one geometry (+ bone chains). joint list: { p, parent (-1 = head) }
export function build(style, skinTo) {
  const { locks, ties } = design(style), pos = [], nor = [], uv = [], lk = [], si = [], sw = [], idx = [], joints = [], chains = [], solid = [];
  const S = 8, T = V(0, 0, 0), B = V(0, 0, 0), N = V(0, 0, 0), q = V(0, 0, 0), total = locks.length; let braidTip = -1;
  locks.forEach((L, li) => {
    const n = L.pts.length, base = pos.length / 3, js = [], cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + L.pts[i].distanceTo(L.pts[i - 1])); const len = cum[n - 1];
    if (L.joints) { for (let k = 0; k <= L.joints; k++) { const at = len * (0.10 + 0.90 * k / L.joints); let i = 1; while (i < n - 1 && cum[i] < at) i++; const f = Math.min(1, (at - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])); js.push(joints.length); joints.push({ p: L.pts[i - 1].clone().lerp(L.pts[i], f), parent: k ? joints.length - 1 : -1 }); } L.hang = { js, cum, len }; js.firm = L.firm || 1; chains.push(js); if (L.even) braidTip = js[js.length - 1]; }
    for (let i = 0; i < n; i++) {
      const t = cum[i] / len; T.subVectors(L.pts[Math.min(n - 1, i + 1)], L.pts[Math.max(0, i - 1)]).normalize();
      if (L.core) N.subVectors(L.pts[i], L.core[i]); else if (L.around) N.subVectors(L.pts[i], L.around); else N.subVectors(L.pts[i], q.set(C.x, Math.min(C.y, L.pts[i].y), C.z)); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) N.set(0, 0, -1); N.normalize(); B.crossVectors(T, N).normalize();
      const w = L.ws ? wide(L.ws, i / (n - 1)) : L.w * (L.widths ? L.widths(t) : L.even ? 1 - 0.45 * t : (0.55 + 0.45 * smooth(Math.min(1, t * 4))) * (L.blunt ? 1 - (1 - L.blunt) * Math.max(0, t - 0.8) / 0.2 * 1 : Math.max(0.02, 1 - Math.max(0, (t - (L.full || 0.38)) / (1 - (L.full || 0.38))) ** (L.full ? 1.5 : 2.1)))), h = L.h * Math.min(1, w / L.w + 0.12);
      for (let s = 0; s <= S; s++) { const a = s / S * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), out = z > 0 ? h : h * 0.45; q.copy(L.pts[i]).addScaledVector(B, c * w).addScaledVector(N, z * out - (c * c) * h * 0.35); pos.push(q.x, q.y, q.z);
        q.set(0, 0, 0).addScaledVector(B, c / w * 0.006).addScaledVector(N, z / Math.max(out, 0.002) * 0.006).normalize(); nor.push(q.x, q.y, q.z);
        uv.push((li + 0.06 + 0.88 * s / S) / total, 0.02 + 0.80 * t); lk.push(s / S + (L.seed || 0) * 0.37, L.dull ? 0.3 + 0.7 * t : t);
        if (js.length) { const u = Math.max(0, Math.min(js.length - 1.001, (t - 0.10) / 0.90 * (js.length - 1))), k = Math.floor(u), f = u - k; const r = t < 0.10 ? 0 : 1; si.push(r ? js[k] + 1 : 0, r ? js[k + 1] + 1 : 0, 0, 0); sw.push(r ? 1 - f : 1, r ? f : 0, 0, 0); } else { si.push(L.follow && braidTip >= 0 ? braidTip + 1 : 0, 0, 0, 0); sw.push(1, 0, 0, 0); } } }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < S; s++) { const a = base + i * (S + 1) + s, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  });
  const add = (g, p, u) => { const b = pos.length / 3, gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv; for (let i = 0; i < gp.count; i++) { pos.push(gp.getX(i) + p.x, gp.getY(i) + p.y, gp.getZ(i) + p.z); nor.push(gn.getX(i), gn.getY(i), gn.getZ(i)); uv.push(u[0] + gu.getX(i) * u[2], u[1] + gu.getY(i) * u[2]); lk.push(gu.getX(i) * 3, 0.3 + 0.6 * gu.getY(i)); si.push(0, 0, 0, 0); sw.push(1, 0, 0, 0); } for (const k of g.index.array) idx.push(b + k); };
  ties.filter((t) => t.bun).forEach((t, i) => { const g = new THREE.TorusGeometry(t.r * 0.52, t.r * 0.52, 14, 22); g.scale(1, 1, 0.9); g.rotateX(-0.5); g.rotateY(Math.sign(t.bun.x) * 0.5); add(g, t.bun, [0.02 + i * 0.2, 0.85, 0.12]); });
  const rings = ties.filter((t) => t.ring).map((t) => { if (t.cloth) return scrunchie(t); if (t.cord) return cord(t); const g = new THREE.TorusGeometry(t.r * 0.72, t.r * 0.42, 10, 20); if (t.follow) g.scale(1, 1, t.thick || 1).rotateX(Math.PI / 2); else if (t.r > 0.03) g.rotateX(1.1); else if (Math.abs(t.ring.x) > 0.05) g.rotateY(Math.PI / 2); else if (t.ring.y > 1.55) g.rotateX(0.6); else g.rotateX(Math.PI / 2); g.translate(t.ring.x, t.ring.y, t.ring.z); if (t.follow && braidTip >= 0) { const n = g.attributes.position.count, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : braidTip + 1)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); } return g; });
  const g = new THREE.BufferGeometry(); if (!pos.length && !rings.length) return null;
  const f = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aLock', f(lk, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', f(sw, 4)); g.setIndex(idx);
  return { geometry: pos.length ? g : null, joints, chains, rings };
}
