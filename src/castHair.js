// Hairstyles of the dating game's girls, traced from their drawings. Same units and helpers as hair.js (rest space of the head, +Z = front, + = her left).
// k = { V, over, skull, lock, fall, curve, tie, rnd, C } from hair.js. Each entry adds locks and ties.
import { vivFront, vivBack, petyaFront, petyaBack, yuzuFront, yuzuBack } from './castHair2.js';
export const CAST_FRINGES = { sidepart: 'Side part', tucked: 'Swept, one ear free', puff: 'Full, swept', messy: 'Messy parting', centre: 'Lock between the eyes', open: 'Open parting' };
export const CAST_BACKS = { lowbun: 'Low side bun', updo: 'Loose low knot', ringlets: 'Ringlets', topknot: 'Long with topknot', straight: 'Long straight, braid' };
export const CAST_UP = Object.keys(CAST_BACKS);

// a lock that runs over the skull and then lies on the chest: x at the collar, x at the end, height of the end
const front = (k, stops, x0, x1, end, lay = 0) => {
  const S = stops.map(([a, e, l]) => k.skull(a, e, l)), last = S[S.length - 1], p = [k.V((last.x + x0) / 2, 1.445, last.z * 0.62 + 0.068 * 0.38), k.V(x0 * 0.99, 1.385, last.z * 0.22 + 0.060 + lay * 0.4), k.V((x0 * 2 + x1) / 3, 1.315, 0.100 + lay)];
  if (end < 1.27) p.push(k.V((x0 + 2 * x1) / 3, 1.235, 0.150 + lay)); if (end < 1.17) p.push(k.V(x1, 1.14, 0.150 + lay)); if (end < 1.05) p.push(k.V(x1 * 1.05, 1.03, 0.125 + lay)); p.push(k.V(x1, end, p[p.length - 1].z - (end < 1.17 ? 0.012 : -0.012)));
  return [...k.over(stops, 9).slice(0, -2), ...k.curve([S[S.length - 1], ...p.filter((q, i) => i === p.length - 1 || q.y > end + 0.02)], 17)]; };

export function castFringe(style, k, out, L = 1) {
  const { V, over, skull, lock, curve, rnd } = k, add = (stops, w, o = {}) => out.push(lock(over(stops, o.n || 18), w, o.h || 0.0065, 0, { seed: o.seed || out.length }));
  if (style === 'sidepart') return vivFront(k, out, L);
  if (style === 'tucked') return petyaFront(k, out, L);
  if (style === 'puff') {                                     // Sonya: a round, full top; bangs sweep over her right eye; flicks at the sides
    for (let i = 0; i < 9; i++) { const t = i / 8; add([[34 - 8 * t, 87, 0.004], [28 - 34 * t, 58 + 4 * t, 0.014], [16 - 50 * t, 29 + 5 * t, 0.025], [-7 - 50 * t, 1 - 5 * t, 0.020], [-20 - 52 * t, -12 - 7 * t, 0.017]], 0.0195, { seed: i, h: 0.008 }); }
    for (let i = 0; i < 4; i++) add([[34 + i * 5, 87, 0.004], [42 + i * 9, 56, 0.014], [48 + i * 11, 26, 0.024], [58 + i * 11, 0 - i * 3, 0.022], [66 + i * 10, -16 - i * 3, 0.023]], 0.0180, { seed: i + 10, h: 0.008 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const r = skull(s * (72 + i * 16), 8 - i * 8, 0.020); out.push(lock(curve([skull(s * (62 + i * 14), 34, 0.022), r, V(s * (0.158 + 0.006 * i), 1.505 - i * 0.022, 0.030 - i * 0.03), V(s * (0.186 + 0.004 * i), 1.512 - i * 0.020, 0.030 - i * 0.03)], 14), 0.0105, 0.006, 0, { seed: i + 20 + s })); }
  }
  if (style === 'messy') {                                    // Dona: an open middle, thin uneven strands down to the eyes, long wisps before the ears
    const S = [[-9, -4, 0.012], [-19, -9, 0.015], [-30, -5, 0.015], [-41, -15, 0.016], [-53, -11, 0.016], [13, 3, 0.012], [21, -8, 0.014], [31, -5, 0.015], [42, -14, 0.016], [54, -10, 0.016]];
    S.forEach(([a, e, w], i) => { const s = Math.sign(a), j = Math.abs(a); add([[s * 4 + a * 0.4, 86, 0.006], [s * 14 + a * 0.45, 62, 0.018], [s * 15 + a * 0.62, 32, 0.022], [a * 1.0 + s * 3, 8, 0.018], [a - s * (j < 25 ? 1 : 4), e, 0.013]], w * 1.12, { seed: i * 1.7 }); });
    for (const s of [-1, 1]) { add([[s * 24, 80, 0.010], [s * 40, 54, 0.021], [s * 58, 24, 0.022], [s * 70, -4, 0.018]], 0.021, { seed: 40 + s }); add([[s * 6, 72, 0.012], [s * 16, 46, 0.023], [s * 19, 20, 0.020], [s * 13, -2, 0.014]], 0.0075, { seed: 44 + s }); }
    for (const [a, e, dx, dy, dz] of [[-118, 56, -0.062, 0.014, -0.018], [-135, 64, -0.052, 0.034, -0.022], [-155, 72, -0.030, 0.040, -0.030]]) { const r = skull(a, e, 0.004), o = V(dx, dy, dz); out.push(lock(curve([skull(a * 0.8, 84, 0.004), r, r.clone().addScaledVector(o, 0.5).add(V(0, 0.010, 0)), r.clone().add(o)], 12), 0.0185, 0.009, 0, { seed: a })); }      // tufts that stand off the crown
    for (const [x, e, z, w] of [[-0.090, 1.350, 0.060, 0.0105], [-0.100, 1.392, 0.040, 0.0095], [0.100, 1.362, 0.056, 0.0095]]) { const s = Math.sign(x); out.push(lock([...over([[s * 56, 44, 0.018], [s * 66, 14, 0.019], [s * 73, -10, 0.014]], 8), ...curve([V(x, 1.462, z - 0.004), V(x * 1.02, (1.462 + e) / 2, z + 0.002), V(x * 0.86, e, z + 0.014)], 10)], w, 0.006, 2, { seed: 50 + e * 9 })); }
  }
  if (style === 'centre') return yuzuFront(k, out, L);
  if (style === 'open') {                                     // Minie: parted a little to her left, forehead free, long hair in front of both shoulders
    for (let i = 0; i < 7; i++) { const t = i / 6; add([[7 - 3 * t, 62 + 25 * t, 0.006], [-10 - 10 * t, 45 + 20 * t, 0.018], [-34 - 10 * t, 22 + 16 * t, 0.021], [-56 - 10 * t, -2 + 12 * t, 0.017], [-68 - 10 * t, -24 + 10 * t, 0.012]], 0.0190, { seed: i }); }
    for (let i = 0; i < 3; i++) add([[7 - i, 60, 0.008], [-1 - 6 * i, 42 - i, 0.021], [-17 - 9 * i, 19 - 2 * i, 0.022], [-40 - 7 * i, -4 - 3 * i, 0.018], [-56 - 6 * i, -26, 0.013]], 0.0140, { seed: i + 60 });
    add([[8, 64, 0.008], [16, 42, 0.021], [17, 18, 0.021], [8, -4, 0.014], [3, -13, 0.011]], 0.0135, { seed: 12 });
    for (let i = 0; i < 6; i++) { const t = i / 5; add([[10 + 3 * t, 62 + 25 * t, 0.006], [24 + 8 * t, 46 + 18 * t, 0.018], [36 + 14 * t, 22 + 16 * t, 0.021], [48 + 16 * t, -2 + 11 * t, 0.017], [62 + 12 * t, -24 + 9 * t, 0.012]], 0.0185, { seed: i + 20 }); }
    // to the front on her right: one broad, waving mass that swings from the cheek to the middle of the chest and ends in hooks; thinner on her left
    const wave = (roots, X, w, seed, lay, n = 5) => { const S = roots.map(([a, e, l]) => skull(a, e, l)), last = S[S.length - 1], Z = [[1.445, 0.052], [1.40, 0.062], [1.34, 0.088], [1.27, 0.136], [1.20, 0.156], [1.10, 0.146], [0.90, 0.130]], z = (y) => { for (let i = 0; i + 1 < Z.length; i++) if (y >= Z[i + 1][0]) { const t = Math.min(1, (Z[i][0] - y) / (Z[i][0] - Z[i + 1][0])); return Z[i][1] + (Z[i + 1][1] - Z[i][1]) * Math.max(0, t); } return 0.13; };
      out.push(lock([...over(roots, 9).slice(0, -2), ...curve([last, ...X.map(([x, y]) => { const yy = y > 1.36 ? y : 1.36 - (1.36 - y) * L; return V(x * (1 - 0.26 * Math.max(0, Math.min(1, (1.40 - yy) / 0.20))) + (x < 0 ? 0.012 * Math.max(0, Math.min(1, (1.36 - yy) / 0.20)) : 0), yy, z(yy) + lay * Math.min(1, (1.45 - y) / 0.1)); })], 26)], w, 0.0095, n, { seed, full: 0.62 })); };
    wave([[-40, 50, 0.016], [-60, 16, 0.018], [-72, -12, 0.015]], [[-0.095, 1.43], [-0.086, 1.36], [-0.062, 1.27], [-0.040, 1.18], [-0.062, 1.09], [-0.094, 1.01], [-0.060, 0.93]], 0.0215, 1, 0.036);
    wave([[-48, 50, 0.017], [-66, 16, 0.019], [-78, -12, 0.016]], [[-0.108, 1.43], [-0.108, 1.36], [-0.088, 1.27], [-0.070, 1.18], [-0.100, 1.09], [-0.106, 1.02], [-0.074, 0.95]], 0.0215, 2, 0.028);
    wave([[-56, 50, 0.017], [-72, 16, 0.018], [-84, -12, 0.015]], [[-0.120, 1.43], [-0.126, 1.36], [-0.114, 1.27], [-0.106, 1.18], [-0.112, 1.10], [-0.118, 1.05], [-0.092, 0.99]], 0.0200, 3, 0.020);
    wave([[-36, 48, 0.018], [-57, 14, 0.020], [-68, -14, 0.017]], [[-0.088, 1.43], [-0.074, 1.36], [-0.040, 1.27], [-0.012, 1.19], [-0.030, 1.11], [-0.064, 1.05], [-0.048, 1.00]], 0.0140, 4, 0.040);
    wave([[44, 50, 0.016], [62, 16, 0.017], [78, -12, 0.013]], [[0.100, 1.43], [0.106, 1.38], [0.108, 1.34], [0.110, 1.31]], 0.0165, 5, 0.020, 3); wave([[56, 50, 0.016], [72, 16, 0.017], [86, -12, 0.013]], [[0.114, 1.43], [0.124, 1.38], [0.128, 1.33], [0.130, 1.28]], 0.0165, 6, 0.016, 3);
  }
}

export function castBack(style, k, out, ties, L = 1, vol = 1) {
  const { V, over, skull, lock, curve, fall, rnd } = k;
  // long hair that hangs behind the shoulders
  const curtain = (end, n, w, sway, wave = 0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, az = 180 - t * 84, s = Math.sin(az * Math.PI / 180), b = Math.cos(t * Math.PI / 2), e = end + 0.05 * rnd(i) + 0.05 * Math.abs(t), x = s * (0.122 + 0.02 * vol * Math.abs(t)), z = -0.072 - 0.052 * b;
    out.push(lock([...over([[az, 86, 0.004], [az, 60, 0.010 * vol], [az, 30, 0.015 * vol], [az, 0, 0.012 * vol]], 10), ...curve([V(x * 0.97, 1.45, z * 0.93), V(x, 1.35, z - 0.012), V(x * 1.10 + s * wave * 0.5, 1.18, z - 0.030), V(x * 1.18 + sway * Math.sin(i) + s * wave, 1.06, z - 0.034), V(x * 1.17 + sway * Math.sin(i + 1) + s * wave * 0.2, 0.96, z - 0.036), V(x * 1.16 + s * wave * 0.7, e, z - 0.040)].filter((p, j, A) => j === A.length - 1 || p.y > e + 0.03), 16)], w * vol, 0.011, 5, { seed: i })); }
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1, x = 0.098 * t; out.push(lock(curve([skull(180 - t * 66, 12, -0.014), V(x, 1.43, -0.064), V(x * 1.1, 1.30, -0.090), V(x * 1.2, 1.05, -0.108), V(x * 1.2, end + 0.06, -0.114)], 18), 0.026 * vol, 0.010, 4, { seed: i + 60, dull: true })); } };
  if (style === 'lowbun') return vivBack(k, out, ties, L, vol);
  if (style === 'updo') return petyaBack(k, out, ties, L, vol);
  if (style === 'ringlets') {                                 // Sonya: a full bob that ends in big rolled curls all round
    for (let i = 0; i < 15; i++) { const az = 62 + i * 16.9; out.push(lock([...over([[az, 87, 0.004], [az, 58, 0.014 * vol], [az, 28, 0.026 * vol], [az, 0, 0.016 * vol], [az, -20, 0.006 * vol]], 15)], 0.0265 * vol, 0.012, 0, { seed: i, even: true })); }
    // the ends swing out from the cheeks and shoulders and roll up inwards: an outer row of big rolls, a shorter one under it, wisps that turn the other way
    for (let row = 0; row < 2; row++) for (let i = 0, m = row ? 12 : 15; i < m; i++) { const az = (row ? 72 : 60) + i * (row ? 19.6 : 17.2), s0 = i % 2 ? 1 : -1, o = skull(az, 0).sub(k.C).setY(0).normalize(), u = V(o.z, 0, -o.x), side = Math.sin(az * Math.PI / 180), out1 = (row ? 0.016 : 0.022 + 0.004 * Math.abs(side) + 0.006 * s0) * vol, r1 = (row ? 0.021 : 0.0275 + 0.003 * rnd(i)) * vol, root = skull(az, row ? -14 : 4, (row ? 0.014 : 0.030) * vol), y1 = root.y - (row ? 0.066 : 0.100 + 0.016 * rnd(i + 2)) * L, tw = 0.55 * s0;
      const c = root.clone().addScaledVector(o, out1 - r1 * 0.9).setY(y1), up = k.curve([skull(az, row ? 14 : 50, (row ? 0.002 : 0.015) * vol), skull(az, row ? 0 : 28, (row ? 0.008 : 0.0265) * vol), root.clone().addScaledVector(o, 0.002), root.clone().addScaledVector(o, out1 * 0.42).addScaledVector(u, 0.012 * s0).add(V(0, (y1 - root.y) * 0.42, 0)), root.clone().addScaledVector(o, out1 * 0.98).addScaledVector(u, 0.004 * s0).add(V(0, (y1 - root.y) * 0.84, 0)), c.clone().addScaledVector(o, r1)], 22), core = up.map((p, j) => p.clone().addScaledVector(o, -0.05)), pts = [...up];
      for (let j = 1; j <= 26; j++) { const t = j / 26, a = -t * Math.PI * 2 * 1.35, r = r1 * (1 - 0.62 * t), q = c.clone().addScaledVector(o, Math.cos(a) * r).addScaledVector(u, tw * t * 0.030 * vol).add(V(0, Math.sin(a) * r * 1.12, 0)); pts.push(q); core.push(c.clone().addScaledVector(u, tw * t * 0.030 * vol)); }
      out.push(lock(pts, (row ? 0.0200 : 0.0245) * vol, 0.0062, 2, { seed: i + row * 20, core, widths: (t) => (0.25 + 0.75 * Math.min(1, t * 5)) * (t < 0.72 ? 1 : 1 - 0.45 * (t - 0.72) / 0.28) })); }
  }
  if (style === 'topknot') return yuzuBack(k, out, ties, L, vol);
  if (style === 'straight') { curtain(1.36 - 0.56 * L, 15, 0.0245, 0.004, 0.030);
    for (const s of [-1]) for (let q = 0; q < 3; q++) { const n = 26, pts = []; for (let j = 0; j <= n; j++) { const t = j / n, ph = t * Math.PI * 2 * 3.2 + q * Math.PI * 2 / 3, p = skull(s * (60 + 116 * t), 14 - 10 * t, 0.024 + 0.0045 * Math.sin(ph * 2)); p.y += Math.sin(ph) * 0.0085; pts.push(p); } out.push(lock(pts, 0.0090, 0.0075, 0, { seed: q + 90, even: true })); } }
}
