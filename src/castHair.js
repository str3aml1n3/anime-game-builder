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
    for (let i = 0; i < 9; i++) { const t = i / 8; add([[30 - 8 * t, 87, 0.022], [24 - 34 * t, 58 + 4 * t, 0.026], [14 - 50 * t, 29 + 5 * t, 0.029], [-7 - 50 * t, 3 - 5 * t, 0.020], [-17 - 52 * t, -8 - 8 * t, 0.017]], 0.0195, { seed: i, h: 0.008 }); }
    for (let i = 0; i < 4; i++) add([[34 + i * 5, 87, 0.022], [42 + i * 9, 56, 0.026], [48 + i * 11, 26, 0.028], [58 + i * 11, 0 - i * 3, 0.022], [66 + i * 10, -16 - i * 3, 0.023]], 0.0180, { seed: i + 10, h: 0.008 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const r = skull(s * (72 + i * 16), 8 - i * 8, 0.020); out.push(lock(curve([skull(s * (62 + i * 14), 34, 0.022), r, V(s * (0.158 + 0.006 * i), 1.505 - i * 0.022, 0.030 - i * 0.03), V(s * (0.186 + 0.004 * i), 1.512 - i * 0.020, 0.030 - i * 0.03)], 14), 0.0105, 0.006, 0, { seed: i + 20 + s })); }
  }
  if (style === 'messy') {                                    // Dona: an open middle, thin uneven strands down to the eyes, long wisps before the ears
    const S = [[-9, -4, 0.012], [-19, -9, 0.015], [-30, -5, 0.015], [-41, -15, 0.016], [-53, -11, 0.016], [13, 3, 0.012], [21, -8, 0.014], [31, -5, 0.015], [42, -14, 0.016], [54, -10, 0.016]];
    S.forEach(([a, e, w], i) => { const s = Math.sign(a), j = Math.abs(a); add([[s * 4 + a * 0.4, 86, 0.006], [s * 14 + a * 0.45, 62, 0.018], [s * 15 + a * 0.62, 32, 0.022], [a * 1.0 + s * 3, 8, 0.018], [a - s * (j < 25 ? 1 : 4), e, 0.013]], w * 1.12, { seed: i * 1.7 }); });
    for (const s of [-1, 1]) { add([[s * 24, 80, 0.010], [s * 40, 54, 0.021], [s * 58, 24, 0.022], [s * 70, -4, 0.018]], 0.021, { seed: 40 + s }); add([[s * 6, 72, 0.012], [s * 16, 46, 0.023], [s * 19, 20, 0.020], [s * 13, -2, 0.014]], 0.0075, { seed: 44 + s }); }
    for (const [a, e, dx, dy, dz] of [[-118, 56, -0.062, 0.014, -0.018], [-135, 64, -0.052, 0.034, -0.022], [-155, 72, -0.030, 0.040, -0.030]]) { const r = skull(a, e, 0.004), o = V(dx, dy, dz); out.push(lock(curve([skull(a * 0.8, 84, 0.004), r, r.clone().addScaledVector(o, 0.5).add(V(0, 0.010, 0)), r.clone().add(o)], 12), 0.0185, 0.009, 0, { seed: a })); }      // tufts that stand off the crown
    for (const [x, e, z, w] of [[-0.103, 1.335, 0.056, 0.0105], [-0.112, 1.385, 0.036, 0.0095], [0.100, 1.362, 0.056, 0.0095]]) { const s = Math.sign(x); out.push(lock([...over([[s * 56, 44, 0.018], [s * 66, 14, 0.019], [s * 73, -10, 0.014]], 8), ...curve([V(x, 1.462, z - 0.004), V(x * 1.02, (1.462 + e) / 2, z + 0.002), V(x * 0.86, e, z + 0.014)], 10)], w, 0.006, 2, { seed: 50 + e * 9 })); }
  }
  if (style === 'centre') return yuzuFront(k, out, L);
  if (style === 'open') {                                     // Minie: parted a little to her left, forehead free, long hair in front of both shoulders
    for (let i = 0; i < 7; i++) { const t = i / 6; add([[7 - 3 * t, 62 + 25 * t, 0.006], [-10 - 10 * t, 45 + 20 * t, 0.018], [-34 - 10 * t, 22 + 16 * t, 0.021], [-56 - 10 * t, -2 + 12 * t, 0.017], [-68 - 10 * t, -24 + 10 * t, 0.012]], 0.0190, { seed: i }); }
    for (let i = 0; i < 3; i++) add([[7 - i, 60, 0.008], [-1 - 6 * i, 42 - i, 0.021], [-17 - 9 * i, 19 - 2 * i, 0.022], [-40 - 7 * i, -4 - 3 * i, 0.018], [-56 - 6 * i, -26, 0.013]], 0.0140, { seed: i + 60 });
    add([[8, 64, 0.008], [16, 42, 0.021], [17, 18, 0.021], [8, -4, 0.014], [3, -13, 0.011]], 0.0135, { seed: 12 });
    for (let i = 0; i < 6; i++) { const t = i / 5; add([[10 + 3 * t, 62 + 25 * t, 0.006], [24 + 8 * t, 46 + 18 * t, 0.018], [36 + 14 * t, 22 + 16 * t, 0.021], [48 + 16 * t, -2 + 11 * t, 0.017], [62 + 12 * t, -24 + 9 * t, 0.012]], 0.0185, { seed: i + 20 }); }
    for (let i = 0; i < 5; i++) out.push(lock(front(k, [[-(40 + i * 9), 50, 0.016], [-(60 + i * 7), 16, 0.017], [-(74 + i * 5), -12, 0.013]], -(0.090 + 0.010 * i), -(0.004 + 0.026 * i), 1.36 - (0.42 + 0.06 * rnd(i)) * L, 0.026), 0.0195, 0.010, 4, { seed: i + 29 }));      // to the front on her right
    for (let i = 0; i < 3; i++) out.push(lock(front(k, [[40 + i * 13, 50, 0.016], [60 + i * 10, 16, 0.017], [76 + i * 7, -12, 0.013]], 0.098 + 0.010 * i, 0.100 + 0.014 * i, 1.36 - (0.07 + 0.03 * i) * L, 0.010), 0.0165, 0.009, 3, { seed: i + 31 }));
  }
}

export function castBack(style, k, out, ties, L = 1, vol = 1) {
  const { V, over, skull, lock, curve, fall, rnd } = k;
  // long hair that hangs behind the shoulders
  const curtain = (end, n, w, sway) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, az = 180 - t * 84, s = Math.sin(az * Math.PI / 180), b = Math.cos(t * Math.PI / 2), e = end + 0.05 * rnd(i) + 0.05 * Math.abs(t), x = s * (0.122 + 0.02 * vol * Math.abs(t)), z = -0.072 - 0.052 * b;
    out.push(lock([...over([[az, 86, 0.004], [az, 60, 0.010 * vol], [az, 30, 0.015 * vol], [az, 0, 0.012 * vol]], 10), ...curve([V(x * 0.97, 1.45, z * 0.93), V(x, 1.35, z - 0.012), V(x * 1.10, 1.18, z - 0.030), V(x * 1.18 + sway * Math.sin(i), 1.0, z - 0.034), V(x * 1.16, e, z - 0.040)].filter((p, j, A) => j === A.length - 1 || p.y > e + 0.03), 16)], w * vol, 0.011, 5, { seed: i })); }
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1, x = 0.098 * t; out.push(lock(curve([skull(180 - t * 66, 12, -0.014), V(x, 1.43, -0.064), V(x * 1.1, 1.30, -0.090), V(x * 1.2, 1.05, -0.108), V(x * 1.2, end + 0.06, -0.114)], 18), 0.026 * vol, 0.010, 4, { seed: i + 60, dull: true })); } };
  if (style === 'lowbun') return vivBack(k, out, ties, L, vol);
  if (style === 'updo') return petyaBack(k, out, ties, L, vol);
  if (style === 'ringlets') {                                 // Sonya: a full bob that ends in big rolled curls all round
    for (let i = 0; i < 15; i++) { const az = 62 + i * 16.9; out.push(lock([...over([[az, 87, 0.022], [az, 58, 0.026 * vol], [az, 28, 0.031 * vol], [az, 0, 0.031 * vol], [az, -20, 0.032 * vol]], 15)], 0.0265 * vol, 0.012, 0, { seed: i, even: true })); }
    // a curl is a ribbon wound round its own core
    for (let i = 0; i < 22; i++) { const low = i >= 12, m = low ? i - 12 : i, az = low ? 72 + m * 24 : 58 + m * 22.2, o = skull(az, 0).sub(k.C).setY(0).normalize(), u = V(o.z, 0, -o.x), side = i % 2 ? 1 : -1, r0 = (low ? 0.0185 : 0.0225) * vol, c0 = skull(az, low ? -20 : -8, (low ? 0.016 : 0.034) * vol), n = 44, len = (0.082 + 0.020 * rnd(i)) * L, turn = 2.4, pts = [], core = [];
      for (let j = 0; j <= n; j++) { const t = j / n, a = t * turn * Math.PI * 2 * side + i, r = r0 * (0.62 + 0.55 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.72)), c = c0.clone().addScaledVector(o, 0.016 * Math.sin(t * Math.PI * 0.8) * vol).add(V(0, -t * len, 0)); core.push(c); pts.push(c.clone().addScaledVector(o, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r)); }
      out.push(lock(pts, 0.0225 * vol, 0.0060, 2, { seed: i, even: true, core })); }
  }
  if (style === 'topknot') return yuzuBack(k, out, ties, L, vol);
  if (style === 'straight') { curtain(1.36 - 0.56 * L, 15, 0.0245, 0.004);
    for (const s of [-1]) for (let q = 0; q < 3; q++) { const n = 26, pts = []; for (let j = 0; j <= n; j++) { const t = j / n, ph = t * Math.PI * 2 * 3.2 + q * Math.PI * 2 / 3, p = skull(s * (60 + 116 * t), 14 - 10 * t, 0.024 + 0.0045 * Math.sin(ph * 2)); p.y += Math.sin(ph) * 0.0085; pts.push(p); } out.push(lock(pts, 0.0090, 0.0075, 0, { seed: q + 90, even: true })); } }
}
