// A heavy necklace: a rope braided from three thick strands, metal caps at its ends, a large round pendant with a wave pattern raised on it, and a tassel.
// It is laid over whatever she wears: the way of the rope is measured on the finished figure, so it goes on every body and every top. The pendant hangs on spring bones of its own.
import * as THREE from 'three';
import { clamp, sm } from './garment.js';
export const NECKLACES = { none: 'None', rope: 'Braided rope, big pendant', key: 'Key on a cord' };
const V = (x, y, z) => new THREE.Vector3(x, y, z), AZ = 0.012;

// how far cloth or skin reaches from the neck's axis; the open jacket is left out, the rope runs under it
function surface(fig, jacket) {
  const pts = []; for (const s of fig.shapes) { const P = s.pos.array; for (let i = 0; i < s.part.length; i++) { const p = s.part[i]; if (!p || s.arm[i] > 0.5 || !fig.parts[p]?.visible || p.startsWith(jacket) || !(p === 'body' || p === 'stage' || p === 'trim' || p.includes('-'))) continue; const y = P[i * 3 + 1] - fig.now.Chest.y + fig.rest.Chest.y; if (y > 1.10 && y < 1.44) pts.push([P[i * 3], y, P[i * 3 + 2] - AZ, 0]); } }
  for (const p of pts) p[3] = Math.hypot(p[0], p[2]); const cell = new Map(), key = (a, y) => Math.round(a / 0.09) * 1000 + Math.round(y / 0.008); for (const p of pts) { const k = key(Math.atan2(p[0], p[2]), p[1]); cell.set(k, Math.max(cell.get(k) || 0, p[3])); }
  const at = (a, y) => { let m = 0; for (const da of [-0.06, 0, 0.06]) for (const dy of [-0.008, 0, 0.008]) m = Math.max(m, cell.get(key(a + da, y + dy)) || 0); return m; };
  return { at, front: (x, y, r) => { let m = 0; for (const p of pts) if (p[2] > 0 && Math.hypot(p[0] - x, p[1] - y) < r) m = Math.max(m, p[2] + AZ); return m; } };
}
// returns { pieces: [[geometry with skin, colour name]], joints: three points (hook, foot of the pendant, end of the tassel) } in the rest space of the finished figure
export function necklace(fig, o) {
  const covered = !!o.jacket, S = surface(fig, covered ? { haori: 'haori', blazer: 'blazer', cardigan: 'cardigan' }[o.jacketCut] || 'jacket' : '-'), up = fig.now.Chest.y - fig.rest.Chest.y, pieces = [], lined = new Set(), R = 0.0375, Y = 1.224, HOOK = Y + R + 0.004, thick = 0.0078, wind = 0.0070;
  const depth = S.front(0, Y, R * 0.9) + 0.007, zTop = Math.max(depth - 0.002, S.front(0, HOOK, 0.012) + 0.010), hook = V(0, HOOK + up, zTop);
  const add = (g, color, weigh = () => 1) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = clamp(weigh(p.getX(i), p.getY(i) - up, i)); si[i * 4 + 1] = 1; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); pieces.push([g, color]); return g; };
  if (o.necklace === 'key') return key(S, up, pieces, lined, add);
  // ---- the way of one side, from the hook up over the collar and round the neck
  const way = [[0.024, HOOK + 0.007], [0.036, 1.290], [0.049, 1.318], [0.060, 1.343], [0.069, 1.364], [0.073, 1.382]], round = covered ? [] : [[1.75, 1.394], [2.25, 1.396], [2.75, 1.394], [Math.PI, 1.393]];
  for (const s of [1, -1]) {
    const pts = way.map(([x, y], i) => { let a = Math.asin(clamp(x / 0.12)); for (let k = 0; k < 8; k++) a = x / (S.at(a, y) || 0.1) >= 1 ? 1.35 : Math.asin(clamp(x / (S.at(a, y) || 0.1))); const r = Math.max(S.at(a, y), 0.05) + (covered && i > 3 ? 0.002 - 0.008 * (i - 3) : 0.0100); return V(s * Math.sin(a) * r, y + up, AZ + Math.cos(a) * r); });
    pts[0].z = Math.max(pts[0].z, zTop - 0.001); for (const [a, y] of round) { const r = Math.max(S.at(a, y), 0.050) + 0.0100; pts.push(V(s * Math.sin(a) * r, y + up, AZ + Math.cos(a) * r)); }
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = c.getLength(), N = Math.round(len / 0.0040), F = Array.from({ length: N + 1 }, (_, i) => { const p = c.getPointAt(i / N), T = c.getTangentAt(i / N), out = V(p.x, 0, p.z - AZ).normalize(); out.addScaledVector(T, -out.dot(T)).normalize(); return { p, T, out, side: new THREE.Vector3().crossVectors(T, out) }; });
    const free = (i) => 1 - sm(0.010, 0.075, i / N * len);
    for (let q = 0; q < 3; q++) { const line = F.map((f, i) => { const ph = i / N * len / 0.064 * 2 * Math.PI * s + q * 2 * Math.PI / 3; return f.p.clone().addScaledVector(f.side, Math.sin(ph) * wind * 1.15).addScaledVector(f.out, Math.sin(ph * 2) * wind * 0.55); }), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), N * 2, thick, 9, false), per = 10; lined.add(add(g, 'cRope', (x, y, i) => free(Math.floor(i / per) / 2))); }
    // the cap: a bell of metal over the end of the rope, with a rim at both ends
    const f = F[0], M = new THREE.Matrix4().makeBasis(f.side, f.T, f.out).setPosition(f.p), cap = new THREE.LatheGeometry([[0.0001, -0.0120], [0.0060, -0.0115], [0.0095, -0.0080], [0.0136, 0.0000], [0.0148, 0.0070], [0.0148, 0.0160]].map(([r, y]) => new THREE.Vector2(r, y)), 20); cap.applyMatrix4(M); lined.add(add(cap, 'cComb'));
    for (const [y, r] of [[0.0160, 0.0152], [0.0085, 0.0150]]) { const g = new THREE.TorusGeometry(r, 0.0018, 8, 22); g.rotateX(Math.PI / 2); g.translate(0, y, 0); g.applyMatrix4(M); add(g, y > 0.01 ? 'cComb' : 'cBronze'); }
    { const a = f.p.clone().addScaledVector(f.T, -0.0105), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(hook, 0.5).add(V(0, -0.0005, 0.001)), hook]), 6, 0.0026, 7, false); add(g, 'cComb'); }
  }
  // ---- the pendant: its back lies on her chest
  const mid = V(0, Y + up, depth), put = (g, c) => { g.translate(mid.x, mid.y, mid.z); add(g, c); };
  { const g = new THREE.TorusGeometry(0.0060, 0.0021, 8, 18); g.translate(0, R + 0.0035, 0.002); put(g, 'cComb'); }
  { const g = new THREE.LatheGeometry([[0.0001, 0.0032], [R * 0.86, 0.0032], [R * 0.90, 0.0022], [R * 0.94, 0.0044], [R * 0.985, 0.0040], [R, 0.0018], [R, -0.0030], [R * 0.96, -0.0048], [0.0001, -0.0048]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 44); g.rotateX(Math.PI / 2); put(g, 'cComb'); lined.add(g); }
  { const g = new THREE.CircleGeometry(R * 0.875, 40); g.translate(0, 0, 0.0034); put(g, 'cBronze'); }
  // the waves: rows of scales, the lower ones in front; only what no scale in front covers is laid on
  const W = 0.0150; for (let j = -7; j <= 7; j++) for (let i = -4; i <= 4; i++) { const cx = (i + (Math.abs(j) % 2) / 2) * 2 * W, cy = j * W / 2 - W * 0.25; for (const r of [0.93, 0.63, 0.33]) { let run = []; const flush = () => { if (run.length > 2) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run), run.length, 0.0011, 5, false); put(g, 'cComb'); } run = []; }; for (let k = 0; k <= 18; k++) { const a = Math.PI * k / 18, x = cx + Math.cos(a) * r * W, y = cy + Math.sin(a) * r * W; let hid = Math.hypot(x, y) > R * 0.86; for (let d = 1; d <= 2 && !hid; d++) for (const e of [-1, 0, 1]) { const x2 = cx + (d & 1 ? (e * 2 + 1) * W : e * 2 * W), y2 = cy - d * W / 2; if (Math.hypot(x - x2, y - y2) < W * 0.985 && y > y2) hid = true; } if (hid) flush(); else run.push(V(x, y, 0.0036)); } flush(); } }
  // ---- the tassel under it
  const foot = -R - 0.002; { const g = new THREE.SphereGeometry(0.0052, 12, 9); g.translate(0, foot - 0.002, 0); put(g, 'cComb'); }
  { const g = new THREE.CylinderGeometry(0.0070, 0.0062, 0.011, 14); g.scale(1, 1, 0.75); g.translate(0, foot - 0.011, 0); put(g, 'cComb'); } for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI * 2, r = i === 8 ? 0 : 1, p = [0, 0.35, 0.7, 1].map((t) => V(Math.cos(a) * r * (0.0042 + 0.0058 * t), foot - 0.014 - 0.046 * t, Math.sin(a) * r * (0.0030 + 0.0030 * t))), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, 0.0029, 6, false); put(g, 'cTassel'); lined.add(g); }
  for (const x of pieces.slice(-10)) { const g = x[0], n = g.attributes.position.count, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array; for (let i = 0; i < n; i++) { si[i * 4 + 1] = 2; sw[i * 4] = 0; sw[i * 4 + 1] = 1; } }
  return { pieces, lined, joints: [hook, V(0, Y + foot + up, depth), V(0, Y + foot - 0.060 + up, depth)] };
}
// a thin cord from under the collar down to an old key, which hangs from its middle
function key(S, up, pieces, lined, add) {
  const Y = 1.296, z0 = S.front(0, Y, 0.012), hook = V(0, Y + up, z0 + 0.0040), foot = Y - 0.040, zf = S.front(0, foot, 0.012), tilt = Math.atan2(zf - z0, 0.040);
  for (const s of [1, -1]) { const pts = [hook.clone()]; for (const [x, y, d] of [[0.011, 1.311, 0.0036], [0.022, 1.327, 0.0036], [0.032, 1.341, 0.0020], [0.040, 1.352, -0.0060], [0.047, 1.364, -0.0120]]) { let a = Math.asin(clamp(x / 0.1)); for (let k = 0; k < 8; k++) a = Math.asin(clamp(x / (S.at(a, y) || 0.1))); const r = Math.max(S.at(a, y), 0.05) + d; pts.push(V(s * Math.sin(a) * r, y + up, AZ + Math.cos(a) * r)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 24, 0.0013, 6, false), 'cBronze', (x, y) => 1 - sm(Y, Y + 0.03, y)); }
  const M = new THREE.Matrix4().makeRotationX(-tilt).setPosition(hook.x, hook.y, hook.z + 0.0012), put = (g, c = 'cComb') => { g.applyMatrix4(M); lined.add(add(g, c)); };
  { const g = new THREE.TorusGeometry(0.0072, 0.0019, 8, 24); g.scale(1.12, 0.94, 1); g.translate(0, -0.0070, 0); put(g); }      // the bow
  { const g = new THREE.CylinderGeometry(0.0021, 0.0021, 0.030, 10); g.translate(0, -0.0290, 0); put(g); }
  for (const [y, r] of [[-0.0150, 0.0032], [-0.0178, 0.0027]]) { const g = new THREE.CylinderGeometry(r, r, 0.0018, 12); g.translate(0, y, 0); put(g); }
  for (const [y, w] of [[-0.0360, 0.0068], [-0.0418, 0.0078]]) { const g = new THREE.BoxGeometry(w, 0.0034, 0.0022); g.translate(w / 2, y, 0); put(g); }
  return { pieces, lined, joints: [hook, V(0, Y - 0.018 + up, hook.z), V(0, foot + up, zf + 0.004)] };
}
