// Hairstyles of the dating game's girls, traced from their drawings. Same units and helpers as hair.js (rest space of the head, +Z = front, + = her left).
// k = { V, over, skull, lock, fall, curve, tie, rnd, C } from hair.js. Each entry adds locks and ties.
import { sonyaFront, sonyaSides, vivFront, vivBack, petyaFront, petyaBack, yuzuFront, yuzuBack, donaFront, minieFront, mizuFront, mizuBack, celesteFront, celesteBack } from './castHair2.js';
export const CAST_FRINGES = { sidepart: 'Side part', tucked: 'Swept, one ear free', puff: 'Full, swept', messy: 'Messy parting', centre: 'Lock between the eyes', open: 'Open parting', cut: 'Straight cut, long sides', strands: 'Straight cut, parted strands' };
export const CAST_BACKS = { lowbun: 'Low side bun', updo: 'Loose low knot', ringlets: 'Ringlets', topknot: 'Long with topknot', straight: 'Long straight, braid', sidebraid: 'Side braid over the shoulder', highbun: 'High loose bun' };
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
  if (style === 'puff') return sonyaFront(k, out, L);
  if (style === 'messy') return donaFront(k, out, L);
  if (style === 'centre') return yuzuFront(k, out, L);
  if (style === 'open') return minieFront(k, out, L);
  if (style === 'cut') return mizuFront(k, out, L);
  if (style === 'strands') return celesteFront(k, out, L);
}

export function castBack(style, k, out, ties, L = 1, vol = 1) {
  const { V, over, skull, lock, curve, fall, rnd } = k;
  // long hair that hangs behind the shoulders
  const curtain = (end, n, w, sway, wave = 0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, az = 180 - t * 84, s = Math.sin(az * Math.PI / 180), b = Math.cos(t * Math.PI / 2), e = end + 0.05 * rnd(i) + 0.05 * Math.abs(t), x = s * (0.122 + 0.02 * vol * Math.abs(t)), z = -0.072 - 0.052 * b;
    out.push(lock([...over([[az, 86, 0.004], [az, 60, 0.010 * vol], [az, 30, 0.015 * vol], [az, 0, 0.012 * vol]], 10), ...curve([V(x * 0.97, 1.45, z * 0.93), V(x, 1.35, z - 0.012), V(x * 1.10 + s * wave * 0.5, 1.18, z - 0.030), V(x * 1.18 + sway * Math.sin(i) + s * wave, 1.06, z - 0.034), V(x * 1.17 + sway * Math.sin(i + 1) + s * wave * 0.2, 0.96, z - 0.036), V(x * 1.16 + s * wave * 0.7, e, z - 0.040)].filter((p, j, A) => j === A.length - 1 || p.y > e + 0.03), 16)], w * vol, 0.011, 5, { seed: i })); }
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1, x = 0.098 * t; out.push(lock(curve([skull(180 - t * 66, 12, -0.014), V(x, 1.43, -0.064), V(x * 1.1, 1.30, -0.090), V(x * 1.2, 1.05, -0.108), V(x * 1.2, end + 0.06, -0.114)], 18), 0.026 * vol, 0.010, 4, { seed: i + 60, dull: true })); } };
  if (style === 'lowbun') return vivBack(k, out, ties, L, vol);
  if (style === 'updo') return petyaBack(k, out, ties, L, vol);
  if (style === 'ringlets') { sonyaSides(k, out);                                 // Sonya: a full bob that ends in big rolled curls all round
    for (let i = 0; i < 15; i++) { const az = 62 + i * 16.9; if (Math.cos(az * Math.PI / 180) > -0.25) continue; out.push(lock([...over([[az, 87, 0.000], [az, 58, 0.008 * vol], [az, 28, 0.022 * vol], [az, 0, 0.016 * vol], [az, -20, 0.006 * vol]], 15)], 0.0265 * vol, 0.012, 0, { seed: i, even: true })); }
    // the ends swing out from the cheeks and shoulders and roll up inwards: an outer row of big rolls, a shorter one under it, wisps that turn the other way
    for (let row = 0; row < 2; row++) for (let i = 0, m = row ? 12 : 15; i < m; i++) { const az = (row ? 72 : 60) + i * (row ? 19.6 : 17.2); if (!row && Math.cos(az * Math.PI / 180) > 0.05) continue; const s0 = i % 2 ? 1 : -1, o = skull(az, 0).sub(k.C).setY(0).normalize(), u = V(o.z, 0, -o.x), side = Math.sin(az * Math.PI / 180), out1 = (row ? 0.016 : 0.022 + 0.004 * Math.abs(side) + 0.006 * s0) * vol, r1 = (row ? 0.021 : 0.0275 + 0.003 * rnd(i)) * vol, root = skull(az, row ? -14 : 4, (row ? 0.014 : 0.030) * vol), y1 = root.y - (row ? 0.066 : 0.100 + 0.016 * rnd(i + 2)) * L, tw = 0.55 * s0;
      const c = root.clone().addScaledVector(o, out1 - r1 * 0.9).setY(y1), up = k.curve([skull(az, row ? 14 : 50, (row ? 0.000 : 0.002) * vol), skull(az, row ? 0 : 28, (row ? 0.006 : 0.0175) * vol), root.clone().addScaledVector(o, 0.002), root.clone().addScaledVector(o, out1 * 0.42).addScaledVector(u, 0.012 * s0).add(V(0, (y1 - root.y) * 0.42, 0)), root.clone().addScaledVector(o, out1 * 0.98).addScaledVector(u, 0.004 * s0).add(V(0, (y1 - root.y) * 0.84, 0)), c.clone().addScaledVector(o, r1)], 22), core = up.map((p, j) => p.clone().addScaledVector(o, -0.05)), pts = [...up];
      for (let j = 1; j <= 26; j++) { const t = j / 26, a = -t * Math.PI * 2 * 1.35, r = r1 * (1 - 0.62 * t), q = c.clone().addScaledVector(o, Math.cos(a) * r).addScaledVector(u, tw * t * 0.030 * vol).add(V(0, Math.sin(a) * r * 1.12, 0)); pts.push(q); core.push(c.clone().addScaledVector(u, tw * t * 0.030 * vol)); }
      out.push(lock(pts, (row ? 0.0200 : 0.0245) * vol, 0.0062, 2, { seed: i + row * 20, core, widths: (t) => (0.03 + 0.97 * Math.min(1, t * 3.4)) * (t < 0.72 ? 1 : 1 - 0.45 * (t - 0.72) / 0.28) })); }
  }
  if (style === 'highbun') return celesteBack(k, out, ties, L, vol);
  if (style === 'sidebraid') return mizuBack(k, out, ties, L, vol);
  if (style === 'topknot') return yuzuBack(k, out, ties, L, vol);
  if (style === 'straight') { curtain(1.36 - 0.56 * L, 15, 0.0245, 0.004, 0.030);
    for (const s of [-1]) for (let q = 0; q < 3; q++) { const n = 26, pts = []; for (let j = 0; j <= n; j++) { const t = j / n, ph = t * Math.PI * 2 * 3.2 + q * Math.PI * 2 / 3, a = Math.min(1, 0.15 + t * 5), p = skull(s * (56 + 120 * t), 14 - 10 * t, 0.010 + 0.014 * a + 0.0045 * a * Math.sin(ph * 2)); p.y += Math.sin(ph) * 0.0085 * a; pts.push(p); } out.push(lock(pts, 0.0090, 0.0075, 0, { seed: q + 90, even: true, widths: (t) => Math.min(1, 0.2 + t * 5) })); } }
}
