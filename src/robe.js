// Shrine robe (drawn for Yuzuriha): what is laid over the crossed bodice cut in tops.js: big sleeves, a sash and a bow.
// A sleeve is a flat bag: its rings go round the arm and hang down from it. aHang says how far a point hangs; the vertex shader turns that part straight
// down, whatever the arm does, and lets it lag (HANG in paint.js, hang() in model.js). `flat` is the cut of the cloth for the neural solver.
import { clamp, sm } from './garment.js';

const AX = [0.126, 1.316], DX = [0.186, -0.398], L = Math.hypot(...DX), ROWS = 30, UP = 10, SIDE = 13, M = UP + SIDE * 2;
export const SLEEVE = [0.0, 0.93], bag = (t) => 0.020 + 0.085 * sm(0.10, 0.55, t) + 0.155 * sm(0.45, 0.93, t);
const armZ = (t) => -0.021 + 0.010 * t;
// w(names, weights) -> skin weights; add(key, point, normal, u, v, [lock x, y], weights, arm, { hang, flat, pin })
export function sleeves(add, w) {
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', d = [DX[0] / L * s, DX[1] / L], u = [d[1] * s, -d[0] * s], G = [], F = [], H = [];      // d along the arm, u across it towards the body
    for (let r = 0; r <= ROWS; r++) { const t = SLEEVE[0] + (SLEEVE[1] - SLEEVE[0]) * r / ROWS, c = [AX[0] * s + DX[0] * s * t, AX[1] + DX[1] * t, armZ(t)], R = 0.036 + 0.018 * sm(0.0, 0.30, t), b = bag(t), row = [], flat = [], hang = [];
      for (let i = 0; i < M; i++) { let across, z, h = 0; if (i <= UP) { const a = Math.PI * i / UP; across = -Math.sin(a) * R; z = Math.cos(a) * R; } else { const back = i <= UP + SIDE, k = back ? (i - UP) / SIDE : (M - i) / SIDE; h = Math.min(1, k * SIDE / (SIDE - 1)); z = (back ? -1 : 1) * R * (1 - 0.12 * h) * (back && i === UP + SIDE ? 0 : 1); across = 0.35 * R * sm(0, 0.3, k); }
        const q = [c[0] + u[0] * across, c[1] + u[1] * across, c[2] + z]; hang.push(b * h); flat.push([q[0] + u[0] * b * h, q[1] + u[1] * b * h, q[2]]); row.push([q[0], q[1] - b * h, q[2]]); } G.push(row); F.push(flat); H.push(hang); }
    const nor = G.map((x) => x.map(() => [0, 0, 0])), tris = []; for (let r = 0; r < ROWS; r++) for (let i = 0; i < M; i++) { const j = (i + 1) % M, q = [[r, i], [r + 1, i], [r + 1, j], [r, j]]; for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) tris.push(s > 0 ? t : [t[0], t[2], t[1]]); }
    for (const t of tris) { const [a, b, c] = t.map(([r, i]) => F[r][i]), e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const [r, i] of t) for (let k = 0; k < 3; k++) nor[r][i][k] += n[k]; }
    let out = 0; for (let r = 5; r < ROWS; r += 5) out += nor[r][UP / 2][0] * -u[0] + nor[r][UP / 2][1] * -u[1]; const turn = out < 0; if (turn) for (const row of nor) for (const n of row) for (let k = 0; k < 3; k++) n[k] = -n[k];
    for (const t0 of tris) { const t = turn ? [t0[0], t0[2], t0[1]] : t0, wrap = t.some((q) => q[1] === M - 1) && t.some((q) => q[1] === 0); for (const [r, i] of t) { const T = SLEEVE[0] + (SLEEVE[1] - SLEEVE[0]) * r / ROWS, n = nor[r][i], l = Math.hypot(...n) || 1, e = sm(0.40, 0.60, T), c = 1 - sm(0.02, 0.22, T), k = wrap && i === 0 ? M : i;
      add(`sl${S}/${r}/${k}`, G[r][i], n.map((x) => x / l), (s > 0 ? 0.01 : 0.51) + 0.46 * k / M, 0.67 + 0.31 * r / ROWS, [1, (1 - r / ROWS) * (SLEEVE[1] - SLEEVE[0]) * L], w(['Chest', 'UpperArm' + S, 'LowerArm' + S], [c * 0.55, (1 - e) * (1 - c * 0.55), e * (1 - c * 0.55)]), 1, { hang: H[r][i], flat: F[r][i], pin: r <= 5 || (i <= UP && r % 3 === 0 && i === UP / 2) }); } }
  }
}
const ell = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * Math.PI));
// R(y, angle) = how far the bodice reaches from the axis (0, ZC)
export function sash(sweep, put, R, ZC, w) {
  const hip = () => w(['Hips', 'Spine'], [0.7, 0.3]), at = (a, y, out) => { const r = R(y, a) + out; return [Math.sin(a) * r, y, ZC + Math.cos(a) * r]; };
  sweep(put, (t) => { const a = Math.PI - t * 2 * Math.PI; return [[0.938, 0.006], [0.938, 0.040], [0.962, 0.040], [0.990, 0.034], [1.014, 0.029], [1.034, 0.027], [1.037, 0.023], [1.037, 0.002]].map(([y, o]) => at(a, y, o)).reverse(); }, 56, hip, 'sash', 0.465);
  const f = at(0, 0.990, 0.036)[2];
  for (const s of [1, -1]) {
    sweep(put, (t) => { const x = s * (0.006 + 0.090 * t), k = Math.sin(Math.PI * (0.03 + t * 0.66)), h = 0.009 + 0.033 * k * (t < 0.97 ? 1 : 0.7), d = 0.004 + 0.011 * Math.sin(Math.PI * clamp(0.1 + 0.85 * t)); return ell(12, (a) => [x + s * 0.004 * Math.cos(a) ** 2, 0.996 + 0.004 * t + Math.sin(a) * h * s, f + 0.004 - 0.55 * x * x * 6 + Math.cos(a) * d]); }, 12, hip, 'loop' + s, 0.512);
    sweep(put, (t) => { const y = 0.985 - 0.170 * t, x = s * (0.013 + 0.026 * t), z = f - 0.004 + 0.034 * sm(0, 0.6, t) + 0.024 * t, W = 0.013 + 0.007 * t; return [[-W, 0], [-W, 0.004], [0, 0.0055], [W, 0.004], [W, 0], [0, -0.001]].map(([q, o]) => [x + q, y - 0.004 * s * q / W * t, z + o]); }, 16, hip, 'tail' + s, 0.559);
  }
  sweep(put, (t) => { const y = 1.013 - 0.036 * t, k = Math.sin(Math.PI * clamp(0.12 + 0.76 * t)); return ell(10, (a) => [Math.sin(a) * 0.014 * (0.8 + 0.2 * k), y, f + 0.007 + Math.cos(a) * 0.011 * k]); }, 6, hip, 'knot', 0.606);
}
