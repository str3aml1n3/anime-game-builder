// Loose tops: a T-shirt, a hoodie, an open jacket and a buttoned shirt. The smoothed body and arms are cut along the garment's edges (triangles are
// split exactly on the edge), then the cloth is moved outwards: around the torso it hangs from the bust and shoulder blades instead
// of following the waist, along the arms it widens. Skin weights come along with the cut, so it moves like the skin below it.
import * as THREE from 'three';
import { clamp, sm, reach, at, blur, DIR } from './garment.js';
import { sleeves, sash } from './robe.js';

const ZC = 0.030, A = [0.126, 1.316], D = [0.186, -0.398], DD = D[0] ** 2 + D[1] ** 2, DL = Math.sqrt(DD), ARMZ = -0.021;
export const armT = (x, y) => ((Math.abs(x) - A[0]) * D[0] + (y - A[1]) * D[1]) / DD;
// hem: lower edge over trousers / over a skirt's belt; sleeve: end along the arm (1 = wrist); fall: how fast the hanging cloth narrows; neck: size of the neck hole
// a wide neckline that ends in a soft point: steep beside the straps, flat towards the middle
export const scoop = (h) => h <= 0 ? 0 : 0.074 * Math.pow(Math.min(1, h / 0.085), 0.62);
export const STYLES = {
  loose: { id: 0, hem: [0.868, 0.992], sleeve: 0.43, ease: 0.018, arm: [0.014, 0.040], fall: 0.20, neck: 1.0 },
  // long: how far the hem hangs below the cut; folds: depth of the folds towards the hem; its hem swings (uWide in paint.js, sway() in model.js)
  wide: { id: 0, hem: [0.868, 0.992], sleeve: 0.56, ease: 0.036, arm: [0.018, 0.058], fall: 0.05, neck: 1.10, long: [0.075, 0.0], folds: 0.011 },
  // a crossed shrine robe; its big sleeves, sash and bow are laid on in robe.js. hide: how much of the arm is left out inside the sleeve
  // the dating game's girls. vee: point of a V-neck; bare: no sleeves, shoulder edge at this x; skin: how high the body inside is left out; gap: opening of a jacket (metres each side) by height
  jersey: { id: 5, hem: [0.868, 0.985], sleeve: -9, ease: 0.013, arm: [0.010, 0.012], fall: 0.12, neck: 1.10, vee: 1.264, round: true, lap: 0.62, bare: 0.128, skin: 1.17 },
  knit: { id: 6, hem: [0.905, 1.076], sleeve: 0.36, ease: 0.013, arm: [0.012, 0.020], fall: 0.10, neck: 0.86, cuff: true, plain: true, points: true, cinch: 0.13 },
  boxy: { id: 7, lean: 0.20, hem: [1.078, 1.078], sleeve: 0.44, ease: 0.020, flare: 0.001, cone: 0.057, arm: [0.010, 0.060], fall: 0.02, neck: 1.06, vee: 1.252, skin: 1.215 },
  blazer: { id: 8, hem: [0.985, 0.985], sleeve: 0.950, ease: 0.024, arm: [0.026, 0.027], fall: 0.07, neck: 1.16, cuff: true, plain: true, open: true, pad: [0.022, 0.012], gap: (y) => { const d = clamp((y - 0.985) / 0.045); return 0.104 - 0.030 * sm(1.23, 1.34, y) + 0.045 * (1 - Math.sqrt(1 - (1 - d) ** 2)); } },
  slouch: { id: 1, hem: [0.868, 0.900], sleeve: 0.985, ease: 0.034, arm: [0.020, 0.036], fall: 0.05, neck: 1.12, cuff: true, hood: true, big: true, folds: 0.004 },
  robe: { id: 4, hem: [0.945, 0.985], sleeve: 0.20, hide: 0.80, ease: 0.010, arm: [0.010, 0.012], fall: 0.62, neck: 1.0, skin: 1.20, plain: true, cross: true },
  hoodie: { id: 1, hem: [0.890, 0.985], sleeve: 0.975, ease: 0.018, arm: [0.012, 0.016], fall: 0.14, neck: 1.12, cuff: true, hood: true },
  jacket: { id: 2, hem: [0.925, 0.985], sleeve: 0.955, ease: 0.021, arm: [0.017, 0.019], fall: 0.13, neck: 1.22, cuff: true, open: true, collar: true },
  shirt: { id: 3, hem: [0.888, 0.985], sleeve: 0.965, ease: 0.013, arm: [0.010, 0.017], fall: 0.10, neck: 0.86, cuff: true, plain: true, points: true },
};
export const topName = (style, o) => `${style}-${o.bottom === 'skirt' || o.bottom === 'long' ? 'belt' : style === 'shirt' && o.tuck ? 'tuck' : 'long'}`;
export const TUCK = 0.952, hemOf = (name) => { const [style, fit] = name.split('-'); return fit === 'tuck' ? TUCK : STYLES[style].hem[fit === 'belt' ? 1 : 0]; };

// the robe's neck: a V in front, close to the neck behind
const crossR = ([x, y, z]) => { const v = (Math.abs(x) - Math.max(0, y - 1.330) * 0.60) / 0.058, b = Math.hypot(x / 0.074, Math.min(0, y - 1.374) / 0.030) - 1, k = sm(-0.030, 0.012, z); return v * k + b * (1 - k); };
export function cutTop(s, S, index, name) {
  const [style, fit] = name.split('-'), st = STYLES[style], belt = fit === 'belt', tuck = fit === 'tuck', hem = hemOf(name), N = s.part.length;
  // ---- cut: a list of corners [x, y, z, arm, weights as {joint: w}], welded by place
  const P = [], key = new Map(), of = (i) => { const p = [S.p[i * 3], S.p[i * 3 + 1], S.p[i * 3 + 2]], k = p.map((v) => Math.round(v * 2e4)).join(); if (!key.has(k)) { const w = {}; for (let c = 0; c < 4; c++) { const v = s.sw.array[i * 4 + c]; if (v) w[s.si.array[i * 4 + c]] = v; } key.set(k, P.length); P.push({ p, a: s.arm[i], w }); } return key.get(k); };
  let tri = []; for (let k = 0; k < index.length; k += 3) { const t = [of(index[k]), of(index[k + 1]), of(index[k + 2])]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tri.push(t); }
  const isArm = (t) => P[t[0]].a + P[t[1]].a + P[t[2]].a > 1.5, neckR = (p) => st.cross ? crossR(p) : st.vee ? Math.min(Math.hypot(p[0] / (0.072 * st.neck), Math.min(0, p[1] - 1.376) / 0.024) - 1, p[2] < 0 ? 9 : (Math.abs(p[0]) - (st.round ? scoop(p[1] - st.vee) : Math.max(0, p[1] - st.vee) * 0.66)) * 0.83 / 0.058 + (p[1] < st.vee ? (st.vee - p[1]) * 0.55 / 0.058 : 0)) : st.points ? (ringY(p[2]) - p[1]) / 0.05 : Math.hypot(p[0] / (0.072 * st.neck), Math.min(0, p[1] - 1.372) / ((0.024 + 0.028 * sm(-0.03, 0.04, p[2])) * st.neck)) - 1, gap = st.gap || ((y) => 0.034 + 0.030 * sm(1.10, 1.34, y));
  const cut = (f, only) => { const made = new Map(), out = [], mid = (a, b, fa, fb) => { const k = a < b ? `${a}/${b}` : `${b}/${a}`; if (!made.has(k)) { const t = fa / (fa - fb), A1 = P[a], B1 = P[b], w = {}; for (const j in A1.w) w[j] = A1.w[j] * (1 - t); for (const j in B1.w) w[j] = (w[j] || 0) + B1.w[j] * t; made.set(k, P.length); P.push({ p: A1.p.map((v, c) => v + (B1.p[c] - v) * t), a: A1.a + (B1.a - A1.a) * t, w }); } return made.get(k); };
    for (const t of tri) { if (!only(t)) { out.push(t); continue; } const F = t.map((i) => f(P[i].p)), poly = []; for (let c = 0; c < 3; c++) { const n = (c + 1) % 3; if (F[c] >= 0) poly.push(t[c]); if ((F[c] >= 0) !== (F[n] >= 0)) poly.push(mid(t[c], t[n], F[c], F[n])); } for (let c = 1; c + 1 < poly.length; c++) out.push([poly[0], poly[c], poly[c + 1]]); } tri = out; };
  cut((p) => p[1] - hem, (t) => !isArm(t)); if (!st.bare) cut((p) => st.sleeve - armT(p[0], p[1]), isArm); cut((p) => 1.405 - p[1], (t) => !isArm(t)); cut(neckR, (t) => !isArm(t));
  const arms = (p) => st.bare + Math.max(0, 1.262 - p[1]) ** 2 * 16 - Math.abs(p[0]) - Math.max(0, p[1] - 1.25) * 0.26; if (st.bare) { cut((p) => Math.min(arms(p), (0.16 - armT(p[0], p[1])) * DL), isArm); cut(arms, (t) => !isArm(t)); }
  if (st.open) { cut((p) => p[0] - gap(p[1]), (t) => !isArm(t) && t.every((i) => P[i].p[2] > 0.035) && t.reduce((x, i) => x + P[i].p[0], 0) > 0); cut((p) => -p[0] - gap(p[1]), (t) => !isArm(t) && t.every((i) => P[i].p[2] > 0.035) && t.reduce((x, i) => x + P[i].p[0], 0) <= 0); }
  tri = simplify(P, tri, 0.0085);
  // a round wide sleeve needs more corners than the arm under it, or its outline is a zigzag: every triangle in four
  if (st.cone) { const made = new Map(), mid = (a, b) => { const k = a < b ? `${a}/${b}` : `${b}/${a}`; if (!made.has(k)) { const w = {}; for (const q of [P[a], P[b]]) for (const j in q.w) w[j] = (w[j] || 0) + q.w[j] / 2; made.set(k, P.length); P.push({ p: P[a].p.map((v, c) => (v + P[b].p[c]) / 2), a: (P[a].a + P[b].a) / 2, w }); } return made.get(k); }; tri = tri.filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]).flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; }); }
  const used = new Map(), V = []; tri = tri.filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]).map((t) => t.map((i) => { if (!used.has(i)) { used.set(i, V.length); V.push(P[i]); } return used.get(i); }));
  const n = V.length, near = V.map(() => new Set()), edge = new Map(); for (const t of tri) for (let c = 0; c < 3; c++) { const a = t[c], b = t[(c + 1) % 3]; near[a].add(b); near[b].add(a); const k = a < b ? a * n + b : b * n + a; edge.set(k, (edge.get(k) || 0) + 1); }
  const rim = V.map(() => []); for (const [k, m] of edge) if (m === 1) { const a = Math.floor(k / n), b = k % n; rim[a].push(b); rim[b].push(a); } const adj = near.map((x, i) => (rim[i].length ? rim[i] : [...x]));
  const T = V.map((v) => armT(v.p[0], v.p[1])), far = V.map((v, i) => { const [x, y, z] = v.p, d = []; if (v.a < 0.5) { d.push(y - hem, Math.max(0, neckR(v.p)) * 0.058 * st.neck); if (st.open && z > 0.03) d.push(Math.abs(x) - gap(y)); if (st.bare) d.push(arms(v.p)); } else d.push(st.bare ? arms(v.p) : (st.sleeve - T[i]) * DL); return Math.max(0, Math.min(...d)); });
  // ---- the outline the torso hangs in
  const rows = [], Y0 = hem - 0.01, dy = 0.012, pts = []; for (let i = 0; i < N; i++) { const q = s.part[i]; if (q === 'body' && s.arm[i] < 0.5) pts.push([S.p[i * 3], S.p[i * 3 + 1], S.p[i * 3 + 2]]); else if ((q === 'legL' || q === 'legR') && s.p0[i * 3 + 1] < 0.885) pts.push([s.p0[i * 3], s.p0[i * 3 + 1], s.p0[i * 3 + 2]]); }
  for (let y = Y0; y < 1.36; y += dy) rows.push(reach(pts.filter((p) => Math.abs(p[1] - y) < 0.011 && Math.abs(p[0]) < 0.15).map((p) => [p[0], p[2]]), 0, ZC)); blur(rows, 2); const skin = rows.map((r) => r.slice());
  for (let r = rows.length - 2 - Math.round(0.12 / dy); r >= 0; r--) for (let k = 0; k < DIR; k++) rows[r][k] = Math.max(rows[r][k], rows[r + 1][k] - dy * st.fall); blur(rows, 3);
  const R = (y, a, rows_ = rows) => { const t = clamp((y - Y0) / dy, 0, rows.length - 1.001), i = Math.floor(t); return at(rows_[i], a) + (at(rows_[i + 1], a) - at(rows_[i], a)) * (t - i); };
  const nrm = () => { const M = V.map(() => [0, 0, 0]); for (const t of tri) { const [a, b, c] = t.map((i) => V[i].p), u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of t) for (let k = 0; k < 3; k++) M[i][k] += m[k]; } return M.map((m) => { const l = Math.hypot(...m) || 1; return m.map((x) => x / l); }); };
  const spread = (F, rounds) => { for (let r = 0; r < rounds; r++) { const old = F.map((x) => [...x]); F.forEach((x, i) => { if (adj[i].length) for (let c = 0; c < x.length; c++) { let m = 0; for (const j of adj[i]) m += old[j][c]; x[c] += (m / adj[i].length - x[c]) * 0.6; } }); } return F; };
  const n0 = spread(nrm(), 6), rest = V.map((v) => [...v.p]), band = st.cuff && !st.plain ? 0.045 : 0;
  const move = V.map((v, i) => { const [x, y, z] = v.p, a = sm(0.05, 0.75, v.a), up = sm(1.235, 1.325, y), t = T[i];
    // torso: out to the hanging outline; a ribbed hem gathers it again
    const ang = Math.atan2(x, z - ZC), r = Math.hypot(x, z - ZC) || 1e-6, want0 = R(y, ang) + st.ease + (tuck ? 0.007 * sm(1.08, 1.01, y) : (st.cross ? 0 : belt ? 0.024 * sm(hem + 0.10, hem, y) : (st.points ? 0.016 : 0.010) * sm(1.02, 0.94, y)) ) - (band ? 0.010 * (1 - sm(0, band * 1.15, y - hem)) : 0), inn = tuck ? sm(1.005, 0.976, y) : 0, want = want0 + (R(y, ang, skin) + 0.0015 - want0) * inn, g = Math.max(inn ? 0.001 : 0.003, want - r), T3 = [Math.sin(ang) * g, 0, Math.cos(ang) * g], thin = Math.min(1, Math.max(0, neckR(v.p)) * 1.6 + 0.45), S3 = n0[i].map((c) => c * (st.ease * 0.72) * thin);
    // arm: away from the arm's own axis, wider towards the opening, gathered at a cuff
    const open = clamp(t / st.sleeve), e = (st.arm[0] + (st.arm[1] - st.arm[0]) * open - (st.cuff ? 0.011 * sm(st.sleeve - 0.12, st.sleeve - 0.06, t) : 0)) * (0.8 + 0.2 * sm(0, 0.2, t)), sx = Math.sign(x), cx = sx * (A[0] + D[0] * t), cy = A[1] + D[1] * t, q = [x - cx, y - cy, z - ARMZ], l = Math.hypot(...q) || 1, A3 = [0, 1, 2].map((c) => (q[c] / l * 0.75 + n0[i][c] * 0.25) * e);
    const pad = st.pad ? sm(0.060, 0.125, Math.abs(x)) * sm(1.235, 1.300, y) * sm(0.36, 0.02, t) : 0;      // shoulder pads: wider and squarer than the shoulder
    return [0, 1, 2].map((c) => (T3[c] * (1 - up) + S3[c] * up) * (1 - a) + A3[c] * a + (pad ? [Math.sign(x) * st.pad[0], st.pad[1], 0][c] * pad : 0)); });
  spread(move, 9); V.forEach((v, i) => { for (let c = 0; c < 3; c++) v.p[c] += move[i][c]; });
  for (let r = 0; r < 14; r++) { const old = V.map((v) => [...v.p]); V.forEach((v, i) => { if (rim[i].length > 2 || (rim[i].length && r > 4)) return; for (const c of rim[i].length ? [0, 2] : [0, 1, 2]) { let m = 0; for (const j of adj[i]) m += old[j][c]; v.p[c] += (m / adj[i].length - v.p[c]) * 0.45; } }); }
  // never closer to the skin than a few millimetres
  V.forEach((v, i) => { const d = [0, 1, 2].reduce((m, c) => m + (v.p[c] - rest[i][c]) * n0[i][c], 0), min = Math.max(st.open ? 0.011 : tuck ? 0.0015 + 0.0045 * sm(0.98, 1.0, rest[i][1]) : 0.006, 0.8 * [0, 1, 2].reduce((m, c) => m + move[i][c] * n0[i][c], 0)); if (d < min) for (let c = 0; c < 3; c++) v.p[c] += n0[i][c] * (min - d); });
  // a big hoodie: the cloth lies crumpled in the armpit, where arm and torso were both pushed out; smooth it there (the skin inside is not drawn)
  if (st.big) for (const sx of [-1, 1]) { let pit = -1; V.forEach((v, i) => { if (v.a > 0.3 && v.a < 0.7 && rest[i][0] * sx > 0 && (pit < 0 || rest[i][1] < rest[pit][1])) pit = i; }); if (pit < 0) continue; const c0 = rest[pit], K = rest.map((p) => sm(0.085, 0.035, Math.hypot(p[0] - c0[0], p[1] - c0[1], (p[2] - c0[2]) * 0.6)));
    for (let r = 0; r < 30; r++) { const old = V.map((v) => [...v.p]); V.forEach((v, i) => { if (!K[i] || rim[i].length) return; for (let c = 0; c < 3; c++) { let m = 0; for (const j of adj[i]) m += old[j][c]; v.p[c] += (m / adj[i].length - v.p[c]) * 0.5 * K[i]; } }); } }
  // wide short sleeves: a plain cone from the shoulder seam to the opening, standing off the outside of the arm
  if (st.flare) V.forEach((v, i) => { const t = clamp(T[i], 0, st.sleeve), k = sm(0.02, 0.26, t) * sm(0.5, 0.95, v.a); if (!k) return; const o = t / st.sleeve, sx = Math.sign(v.p[0]) || 1, d = [D[0] / DL * sx, D[1] / DL], u = [-d[1] * sx, d[0] * sx], off = st.flare * o, c0 = [A[0] * sx + D[0] * sx * t + u[0] * off, A[1] + D[1] * t + u[1] * off], q = [(v.p[0] - c0[0]) * u[0] + (v.p[1] - c0[1]) * u[1], v.p[2] - ARMZ], l = Math.hypot(...q) || 1, r = 0.053 + (st.cone - 0.053) * o, to = [c0[0] + u[0] * q[0] / l * r, c0[1] + u[1] * q[0] / l * r, ARMZ + q[1] / l * r * 1.05]; for (let c = 0; c < 3; c++) v.p[c] += (to[c] - v.p[c]) * k; });
  // a big shirt: folds that open towards the hem, and a hem further down
  if (st.long) { const L = st.long[belt ? 1 : 0]; V.forEach((v, i) => { if (v.a > 0.5) return; const [x, y, z] = v.p, k = sm(1.22, hem, y) * (1 - sm(0.2, 0.5, v.a)), a = Math.atan2(x, z - ZC), r = Math.hypot(x, z - ZC) || 1e-6, f = st.folds * k * (1.1 + Math.sin(a * 7 + 0.6 + 0.5 * Math.sin(a * 2)) + 0.45 * Math.sin(a * 4 + 2.1)); v.p[0] += x / r * f; v.p[2] += (z - ZC) / r * f; v.p[1] -= L * k; }); }
  // below the waist the cloth lies on the thighs: take part of their weights, or a raised leg comes through the hem
  const leg = []; for (let i = 0; i < N; i++) if (s.part[i] === 'legL' && s.p0[i * 3 + 1] > 0.84 && s.p0[i * 3 + 1] < 0.93) leg.push(i); const flip = s.joints.map((n) => s.joints.indexOf(n.replace(/([LR])$/, (x) => (x === 'L' ? 'R' : 'L'))));
  if (!belt && !tuck) for (const v of V) { const k = (st.points ? 0.97 : 0.85) * sm(0.99, 0.91, v.p[1]) * (v.a < 0.5 ? 1 : 0); if (!k) continue; const x = Math.abs(v.p[0]); let best = 0, bd = 9; for (const i of leg) { const d = (s.p0[i * 3] - x) ** 2 + (s.p0[i * 3 + 1] - Math.min(0.92, v.p[1])) ** 2 + (s.p0[i * 3 + 2] - v.p[2]) ** 2; if (d < bd) { bd = d; best = i; } }
    const w = {}; for (const j in v.w) w[j] = v.w[j] * (1 - k); const side = 0.5 + 0.5 * sm(0, 0.05, x); for (let c = 0; c < 4; c++) { const j = s.si.array[best * 4 + c], y = s.sw.array[best * 4 + c] * k; if (!y) continue; const [a, b] = v.p[0] >= 0 ? [j, flip[j]] : [flip[j], j]; w[a] = (w[a] || 0) + y * side; w[b] = (w[b] || 0) + y * (1 - side); } v.w = w; }
  // a short wide sleeve hangs from the upper arm: the elbow does not move it
  if (st.cone) for (const v of V) for (const j in v.w) { const at = s.joints[j]; if (!/^(LowerArm|Hand)[LR]$/.test(at)) continue; const up = s.joints.indexOf('UpperArm' + at.slice(-1)); v.w[up] = (v.w[up] || 0) + v.w[j]; delete v.w[j]; }
  if (st.cinch) for (const v of V) if (v.a < 0.5) { const c = 1 - st.cinch * sm(hem + 0.075, hem + 0.030, v.p[1]); v.p = [v.p[0] * c, v.p[1], 0.012 + (v.p[2] - 0.012) * (1 - (1 - c) * 1.5)]; }      // the ribbed hem holds on to the waist, the knit falls over it
  if (st.lean) for (const v of V) if (v.a < 0.5 && v.p[2] > 0.02) v.p[2] -= st.lean * (v.p[2] - 0.02) * sm(1.21, hem, v.p[1]);      // in front the cloth falls back towards the belly instead of standing off like a tent
  const joints = [...new Set(V.flatMap((v) => Object.keys(v.w)))], W = spread(V.map((v) => joints.map((j) => v.w[j] || 0)), 5), Nn = nrm();
  if (st.lap) { const legs = ['UpperLegL', 'UpperLegR'].map((n) => { const j = String(s.joints.indexOf(n)); if (!joints.includes(j)) joints.push(j); return joints.indexOf(j); });      // a long hem is lifted by the thigh under it, or the shorts come through in a run
    V.forEach((v, i) => { const [x, y, z] = v.p, k = v.a > 0.5 ? 0 : st.lap * sm(1.0, 0.885, y) * (0.35 + 0.65 * sm(-0.03, 0.06, z)), l = sm(-0.045, 0.045, x), w = W[i] = joints.map((_, j) => (W[i][j] || 0) * (1 - k)); w[legs[0]] += k * l; w[legs[1]] += k * (1 - l); }); }
  // a blazer's collar and lapels: one flat band along the opening, from hem over the neck to hem, lying on the cloth; its width gives lapel, notch and collar
  const lapels = () => {
    const ok = (i) => V[i].a < 0.5 && rest[i][1] > hem + 0.002, front = (i) => rest[i][2] > 0.03 && Math.abs(Math.abs(rest[i][0]) - gap(rest[i][1])) < 0.012; let at0 = -1; V.forEach((v, i) => { if (rim[i].length && ok(i) && front(i) && rest[i][0] > 0 && (at0 < 0 || rest[i][1] < rest[at0][1])) at0 = i; });
    const walk = (i, up) => { const path = [i], seen = new Set(path); for (;;) { const c = rim[path[path.length - 1]].filter((j) => !seen.has(j) && ok(j)), n = path.length > 1 ? c[0] : c[up ? 1 : 0]; if (n === undefined) break; seen.add(n); path.push(n); } return path; }, path = [walk(at0, 0), walk(at0, 1)].sort((a, b) => b.length - a.length)[0];
    const torso = V.map((v, i) => i).filter((i) => rest[i][1] > 1.0 && (V[i].a < 0.9 || rest[i][1] > 1.2)), sub = (a, b) => a.map((x, c) => x - b[c]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(...sub(V[path[i]].p, V[path[i - 1]].p)));
    const Ns = spread(nrm(), 3), near4 = (q) => torso.map((i) => [Math.hypot(...sub(V[i].p, q)), i]).sort((a, b) => a[0] - b[0]).slice(0, 5), lie = (q, up) => { const B = near4(q); let w = 0, h = 0, m = [0, 0, 0]; for (const [d, i] of B) { const k = 1 / (d * d + 1e-5); w += k; h += k * dot(sub(V[i].p, q), Ns[i]); m = m.map((x, c) => x + k * Ns[i][c]); } const l = Math.hypot(...m); return q.map((x, c) => x + m[c] / l * (h / w + up)); };
    const L = len[len.length - 1], on = (s2) => { let i = 0; while (i < path.length - 2 && len[i + 1] < s2) i++; const f = clamp((s2 - len[i]) / (len[i + 1] - len[i] || 1)), mixp = (A) => A[path[i]].map((x, c) => x + (A[path[i + 1]][c] - x) * f); return { p: mixp(V.map((v) => v.p)), y: rest[path[i]][1] * (1 - f) + rest[path[i + 1]][1] * f, z: rest[path[i]][2] * (1 - f) + rest[path[i + 1]][2] * f, i }; };
    const P3 = V.map((v) => v.p), wide = (y, z) => { const lap = 0.074 * clamp((y - 1.115) / 0.147) * (1 - sm(1.268, 1.274, y)), col = 0.056 * sm(1.274, 1.282, y) * (1 - 0.25 * sm(0.03, -0.03, z)); return 0.0050 + Math.max(lap - 0.0035, z < 0.0 || y > 1.274 ? col : 0); }; void P3;
    const out = (c, s2) => { const a = on(Math.max(0, s2 - 0.012)).p, b = on(Math.min(L, s2 + 0.012)).p, dir = sub(b, a), nn = lie(c.p, 1).map((x, k) => x - lie(c.p, 0)[k]); return [dir[1] * nn[2] - dir[2] * nn[1], dir[2] * nn[0] - dir[0] * nn[2], dir[0] * nn[1] - dir[1] * nn[0]]; };
    let mid = 0; while (mid < L && on(mid).y < 1.18) mid += 0.005; const M0 = on(mid), side = out(M0, mid)[0] * M0.p[0] > 0 ? 1 : -1;      // which side of the edge the cloth is on
    sweep(put, (t) => { const s2 = t * L, c = on(s2), out3 = out(c, s2), l = Math.hypot(...out3) || 1, w = wide(c.y, c.z), sg = side, rise = sm(0, 0.03, w), pt = (u, up) => lie(c.p.map((x, k) => x + out3[k] / l * sg * u), 0.0005 + (up - 0.0005) * rise);
      return [pt(-0.002, 0.003), pt(w * 0.25, 0.0055), pt(w * 0.5, 0.0060), pt(w * 0.75, 0.0058), pt(w * 0.96, 0.0050), pt(w, 0.0035), pt(w * 0.98, 0.0015), pt(w * 0.75, 0.0015), pt(w * 0.5, 0.0015), pt(w * 0.25, 0.0012), pt(0, 0.0005), pt(-0.002, 0.0015)]; },
    170, (t, q) => W[near4(q)[0][1]], 'lapel', 0.49);
  };
  // ---- to a geometry: own texture layout (torso and sleeves unrolled), uv seams split
  // sleeveless: how far every corner is from the edge of the armhole, along the cloth
  const seg = st.bare ? [...edge].filter(([, m]) => m === 1).map(([k]) => [Math.floor(k / n), k % n]).filter(([a, b]) => Math.abs(arms(rest[a])) < 0.002 && Math.abs(arms(rest[b])) < 0.002).map((e) => e.map((i) => rest[i])) : [], hole = st.bare ? rest.map((p) => { let d = 1; for (const [a, b] of seg) { const e = [0, 1, 2].map((c) => b[c] - a[c]), t = clamp([0, 1, 2].reduce((m, c) => m + (p[c] - a[c]) * e[c], 0) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2 + 1e-12)); d = Math.min(d, Math.hypot(...[0, 1, 2].map((c) => p[c] - a[c] - e[c] * t))); } return d; }) : null;
  // the left armhole's edge as 24 points in order, for the paint
  let ring = null; if (st.bare) { const next = new Map(); for (const [k, m] of edge) if (m === 1) { const a = Math.floor(k / n), b = k % n; if (rest[a][0] > 0 && Math.abs(arms(rest[a])) < 0.002 && Math.abs(arms(rest[b])) < 0.002) for (const [p, q] of [[a, b], [b, a]]) (next.get(p) || next.set(p, []).get(p)).push(q); }
    const path = [next.keys().next().value], seen = new Set(path); for (;;) { const c = next.get(path[path.length - 1]).find((j) => !seen.has(j)); if (c === undefined) break; seen.add(c); path.push(c); } ring = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(...V[path[Math.floor(i / 24 * path.length)]].p)); ring.whole = path.length / next.size; }
  const ids = new Map(), out = { pos: [], nor: [], uv: [], lk: [], si: [], sw: [], idx: [], arm: [] }, extra = { hang: [], flat: [], pin: [] }, put = (k, p, m, u, w, l, sk, a, x) => { if (!ids.has(k)) { const at = out.pos.length / 3; if (st.cross) { extra.hang[at] = x?.hang || 0; extra.flat.push(...(x?.flat || p)); extra.pin[at] = x ? +x.pin : 1; } ids.set(k, out.pos.length / 3); out.pos.push(...p); out.nor.push(...m); out.uv.push(u, w); out.lk.push(...l); out.arm.push(a); const top = sk.map((x, i) => [x, +joints[i]]).sort((x, y) => y[0] - x[0]).slice(0, 4), sum = top.reduce((x, y) => x + y[0], 0) || 1; for (let c = 0; c < 4; c++) { out.si.push(top[c]?.[1] || 0); out.sw.push((top[c]?.[0] || 0) / sum); } } out.idx.push(ids.get(k)); };
  for (const t of tri) { const arm = V[t[0]].a + V[t[1]].a + V[t[2]].a > 1.5, side = V[t[0]].p[0] > 0, ang = t.map((i) => { const p = rest[i]; if (!arm) return Math.atan2(-p[0], -(p[2] - ZC)) / (2 * Math.PI) + 0.5; const c = T[i], q = (Math.abs(p[0]) - A[0] - D[0] * c) * -D[1] / DL + (p[1] - A[1] - D[1] * c) * D[0] / DL; return Math.atan2(q, p[2] - ARMZ) / (2 * Math.PI) + 0.5; }); if (Math.max(...ang) - Math.min(...ang) > 0.5) for (let c = 0; c < 3; c++) if (ang[c] < 0.5) ang[c] += 1;
    const sliver = style === 'blazer' && !arm && t.every((i) => far[i] < 0.0015);      // a triangle with all corners on the edge would be ink all over
    t.forEach((i, c) => { const u = arm ? (side ? 0.01 : 0.51) + ang[c] * 0.40 : 0.01 + ang[c] * 0.83, w = arm ? 0.98 - 0.40 * clamp((T[i] + 0.25) / 1.3) : 0.02 + 0.44 * (rest[i][1] - 0.85) / 0.57; put(`${i}/${arm ? side ? 1 : 2 : 0}/${ang[c].toFixed(4)}${sliver ? 's' : ''}`, V[i].p, Nn[i], u, w, [arm ? 1 : 0, sliver ? 0.004 : st.bare ? hole[i] : far[i]], W[i], V[i].a); }); }
  if (st.hood) hood(put, joints, s.joints, st.big); if (style === 'blazer') lapels(); if (st.collar) collar(put, joints, s.joints); if (st.points) shirtCollar(put, joints, s.joints, neckline(s, S), style === 'knit');
  if (st.cross) { const w = (names, v) => { for (const n of names) { const j = String(s.joints.indexOf(n)); if (!joints.includes(j)) joints.push(j); } return joints.map((j) => { const k = names.indexOf(s.joints[+j]); return k < 0 ? 0 : v[k]; }); }; w(['Hips', 'Spine', 'Chest', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR'], []); const from = out.idx.length; sleeves(put, w); extra.sim = [from, out.idx.length]; sash(sweep, put, (y, a) => R(y, a), ZC, w); }
  const g = new THREE.BufferGeometry(), set = (k, B, c) => g.setAttribute(k, new THREE.BufferAttribute(B, c)); set('position', new Float32Array(out.pos), 3); set('normal', new Float32Array(out.nor), 3); set('uv', new Float32Array(out.uv), 2); set('aLock', new Float32Array(out.lk), 2); set('skinIndex', new Uint16Array(out.si), 4); set('skinWeight', new Float32Array(out.sw), 4); g.setIndex(out.idx); g.userData.arm = new Float32Array(out.arm); g.userData.ring = ring; if (st.cross) { set('aHang', new Float32Array(extra.hang), 1); g.userData.flat = new Float32Array(extra.flat); g.userData.pin = extra.pin; g.userData.sim = extra.sim; } return g;
}
// a closed profile swept along a path: used for the folded-down hood and the jacket's collar. section(t) -> list of points; lk.x = 2 marks it for the paint
function sweep(put, sect, rows, weights, tag, v0, closed = true) {
  const G = Array.from({ length: rows + 1 }, (_, r) => sect(r / rows)), m = G[0].length, nor = G.map((row) => row.map(() => [0, 0, 0])), quad = [], C = closed ? m : m - 1;
  for (let r = 0; r < rows; r++) for (let i = 0; i < C; i++) { const j = (i + 1) % m; quad.push([[r, i], [r, j], [r + 1, j]], [[r, i], [r + 1, j], [r + 1, i]]); }
  for (const t of quad) { const [a, b, c] = t.map(([r, i]) => G[r][i]), u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const [r, i] of t) for (let k = 0; k < 3; k++) nor[r][i][k] += n[k]; }
  for (const t of quad) { const wrap = Math.max(...t.map((q) => q[1])) === m - 1 && Math.min(...t.map((q) => q[1])) === 0; for (const [r, i] of t) { const n = nor[r][i], l = Math.hypot(...n) || 1, k = wrap && i === 0 ? m : i; put(`${tag}/${r}/${k}`, G[r][i], n.map((x) => x / l), 0.01 + 0.97 * r / rows, v0 + 0.045 * k / m, [2, k / m], weights(r / rows, G[r][i]), 0); } }
}
const byName = (joints, names, w) => { const f = names.map((n) => names && n), out = joints.map(() => 0); f.forEach((n, i) => { const k = joints.indexOf(String(n)); if (k >= 0) out[k] = w[i]; }); return out; };
function hood(put, joints, all, big) {
  const ch = all.indexOf('Chest'), nk = all.indexOf('Neck'); if (!joints.includes(String(nk))) { joints.push(String(nk)); }
  // the path runs from the front of the neck round the back; the bag of the hood is widest between the shoulder blades
  sweep(put, (t) => { const a = (t * 2 - 1) * Math.PI * (big ? 1 : 0.93), back = (1 - Math.cos(a - Math.PI * Math.sign(a || 1))) / 2, b = sm(0.35, 1, 1 - Math.abs(t * 2 - 1)), cx = Math.sin(Math.PI + a) * (0.077 + 0.009 * b), fr = sm(0.45, 0, 1 - Math.abs(t * 2 - 1)), cz = 0.012 - Math.cos(a) * (0.070 + 0.012 * b) * (1 - 0.15 * b) + (big ? 0.070 * fr : 0), cy = 1.360 + 0.040 * b - 0.030 * (1 - b) + (big ? 0.012 - 0.040 * fr : 0), rx = big ? 0.0155 + 0.022 * b : 0.0125 + 0.021 * b, ry = big ? 0.030 + 0.040 * b : 0.0150 + 0.050 * b, out = []; void back;
    const ox = Math.sin(Math.PI + a), oz = -Math.cos(a); for (let k = 0; k < 14; k++) { const q = k / 14 * 2 * Math.PI, u = Math.cos(q) * rx, v = Math.sin(q) * ry, low = v < 0 ? 1 : 0.55; out.push([cx + ox * (u + rx * 0.55 + (v < 0 ? -v * 0.10 : -v * 0.25)), cy + v * low - 0.004, cz + oz * (u + rx * 0.55 + (v < 0 ? -v * 0.10 : -v * 0.25))]); } return out; }, 40, () => byName(joints, [ch, nk], [0.85, 0.15]), 'hood', 0.49);
}
function collar(put, joints, all) {
  const ch = all.indexOf('Chest'), nk = all.indexOf('Neck'); if (!joints.includes(String(nk))) joints.push(String(nk));
  sweep(put, (t) => { const a = (t * 2 - 1) * Math.PI * 0.83, b = sm(0, 0.55, 1 - Math.abs(t * 2 - 1)), ox = Math.sin(Math.PI + a), oz = -Math.cos(a), r = 0.074 + 0.004 * b, cx = ox * r, cz = 0.010 + oz * (r - 0.004), end = sm(0, 0.10, 1 - Math.abs(t * 2 - 1)), cy = 1.336 + 0.028 * b, h = 0.010 + 0.020 * end, w = 0.0085; return [[0, -0.006], [-0.002, h * 0.6], [0.001, h], [w * 0.6, h + 0.003], [w + 0.003, h * 0.85], [w + 0.010, h * 0.1], [w + 0.014, -0.012 - 0.010 * b], [w + 0.004, -0.014 - 0.010 * b]].map(([u, v]) => [cx + ox * u, cy + v, cz + oz * u]); }, 36, () => byName(joints, [ch, nk], [0.8, 0.2]), 'collar', 0.49);
}

// how far the skin of the neck and the shoulders reaches from the neck's axis: rows of 4 mm from 1.28 up, 10 degrees apart, front to back
const NZ = 0.008, NY = 1.28, NS = 0.004, NR = 34;
function neckline(s, S) {
  const pts = []; for (let i = 0; i < s.part.length; i++) if (s.part[i] === 'body' && s.arm[i] < 0.5 && S.p[i * 3 + 1] > NY - 0.01) { const x = Math.abs(S.p[i * 3]), z = S.p[i * 3 + 2] - NZ; pts.push([S.p[i * 3 + 1], Math.atan2(x, z) * 18 / Math.PI, Math.hypot(x, z)]); }
  let G = Array.from({ length: NR }, (_, r) => Array.from({ length: 19 }, (_, a) => { let m = 0; for (const p of pts) if (Math.abs(p[0] - NY - r * NS) < 0.005 && Math.abs(p[1] - a) < 0.9 && p[2] > m) m = p[2]; return m; }));
  for (let r = NR - 1; r >= 0; r--) for (let a = 0; a < 19; a++) if (!G[r][a]) G[r][a] = Math.max(G[r][a - 1] || 0, G[r][a + 1] || 0) || G[r + 1]?.[a] || 0.045;
  for (let k = 0; k < 2; k++) { const g = (r, a) => G[clamp(r, 0, NR - 1)][a < 0 ? -a : a > 18 ? 36 - a : a]; G = G.map((row, r) => row.map((x, a) => (g(r, a) * 2 + g(r - 1, a) + g(r + 1, a) + g(r, a - 1) + g(r, a + 1)) / 6)); }
  return (y, ang) => { const r = clamp((y - NY) / NS, 0, NR - 1.001), a = clamp(Math.abs(ang) * 18 / Math.PI, 0, 17.999), i = Math.floor(r), j = Math.floor(a), f = r - i, h = a - j; return (G[i][j] * (1 - h) + G[i][j + 1] * h) * (1 - f) + (G[i + 1][j] * (1 - h) + G[i + 1][j + 1] * h) * f; };
}
const ringY = (z) => 1.354 + 0.031 * sm(0.075, -0.040, z);
// a shirt's collar: a stand round the neck and a leaf folded over it that lies on the shoulders, drawn out into two points beside the top button
function shirtCollar(put, joints, all, skin, long) {
  const ch = all.indexOf('Chest'), nk = all.indexOf('Neck'); if (!joints.includes(String(nk))) joints.push(String(nk));
  sweep(put, (t) => { const m = 1 - Math.abs(t * 2 - 1), sg = -Math.sign(t * 2 - 1) || -1, front = sm(0.42, 0.0, m), sharp = Math.max(0, 1 - m / 0.30), a = long ? 0.36 + m * (Math.PI - 0.36) : Math.max(0.004, m * Math.PI), base = 1.354 + 0.031 * sm(0.25, 0.85, m), top = base + 0.014 + 0.006 * (1 - front), L = long ? 0.034 + 0.040 * sharp : 0.036 + 0.020 * front ** 2, back = long ? 0.42 * sharp : 0.34 * front ** 2;
    const at = (r, y, f) => { const q = sg * (a + back * f); return [Math.sin(q) * r, y, NZ + Math.cos(q) * r]; }, S = (y, d, f = 0) => at(skin(y, a + back * f) + d, y, f);
    // the leaf follows the slope of the shoulders for its own length
    const leaf = []; let y = top, r = skin(top, a) + 0.010, l = 0; for (let k = 0; k < 60 && l < L; k++) { const y2 = y - 0.0015, r2 = Math.max(r, skin(y2, a + back * l / L) + 0.010 + 0.006 * Math.min(1, l / 0.015)); l += Math.hypot(0.0015, r2 - r); y = y2; r = r2; leaf.push([l, r, y]); }
    const on = (f, d) => { const q = leaf.find((p) => p[0] >= f * l - 1e-9) || leaf[leaf.length - 1]; return at(q[1] + d * 0.6, q[2] + d * 0.8, f); };
    return [S(base - 0.012, 0.001), S((base + top) / 2, 0.003), S(top, 0.0035), at(skin(top, a) + 0.007, top + 0.003, 0), on(0.12, 0.0035), on(0.4, 0.0035), on(0.7, 0.0035), on(1, 0.0035), on(1, 0), on(0.6, 0), on(0.15, -0.0005), S(base - 0.012, 0.006)]; },
  64, () => byName(joints, [ch, nk], [0.75, 0.25]), 'points', 0.49);
}

// joins vertices that lie closer than d, so the cloth gets even triangles instead of the slivers of the modelled frill; edges of the cut keep their place
function simplify(P, tri, d) {
  for (let pass = 0; pass < 14; pass++) {
    const count = new Map(), k2 = (a, b) => (a < b ? `${a}/${b}` : `${b}/${a}`); for (const t of tri) for (let c = 0; c < 3; c++) { const k = k2(t[c], t[(c + 1) % 3]); count.set(k, (count.get(k) || 0) + 1); }
    const rim = new Set(), E = []; for (const [k, n] of count) { const [a, b] = k.split('/').map(Number); if (n === 1) { rim.add(a); rim.add(b); } E.push([Math.hypot(...P[a].p.map((v, c) => v - P[b].p[c])), a, b, n]); }
    const busy = new Set(), to = new Map(), near = new Map(); for (const [, a, b] of E) { for (const [x, y] of [[a, b], [b, a]]) { if (!near.has(x)) near.set(x, new Set()); near.get(x).add(y); } }
    E.sort((x, y) => x[0] - y[0]); let done = 0;
    for (const [l, a, b, n] of E) { if (l > d) break; if (busy.has(a) || busy.has(b)) continue; const ra = rim.has(a), rb = rim.has(b); if (ra && rb && n !== 1) continue; let common = 0; for (const x of near.get(a)) if (near.get(b).has(x)) common++; if (common > (n === 1 ? 1 : 2)) continue;
      const keep = rb && !ra ? b : a, gone = keep === a ? b : a; if (ra === rb) { const K = P[keep], G = P[gone], w = {}; for (const j in K.w) w[j] = K.w[j] / 2; for (const j in G.w) w[j] = (w[j] || 0) + G.w[j] / 2; P[keep] = { p: K.p.map((v, c) => (v + G.p[c]) / 2), a: (K.a + G.a) / 2, w }; }
      to.set(gone, keep); for (const x of [a, b, ...near.get(a), ...near.get(b)]) busy.add(x); done++; }
    tri = tri.map((t) => t.map((i) => to.get(i) ?? i)).filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]); if (!done) break;
  }
  return tri;
}
