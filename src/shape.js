// A girl's own outline, traced from her drawing (tools/check/outline.js): how much wider or narrower than the base she is at each height, as short tables over the heights of the rest pose.
// shape = { face: [[y, wide], ...], cover: the same for hair and glasses (without it they follow the face), throat: width of the neck, skull: how high the head is above the eyes, gap: how much further apart the eyes are (metres), body: [[y, front, back], ...], rise: [[y, metres], ...], high: a skirt worn higher (metres), skirt: [[y, wide], ...] its own line, hair: [[y, wide], ...] }. Without it nothing changes.
export const EYE = 1.4924; const NECK = 1.40;
// smooth curve through the rows of a table, constant beyond its ends
export function row(t, y, c = 1) {
  const n = t.length; if (y <= t[0][0]) return t[0][c] ?? t[0][1]; if (y >= t[n - 1][0]) return t[n - 1][c] ?? t[n - 1][1]; let i = 0; while (y > t[i + 1][0]) i++;
  const v = (j) => { const r = t[Math.max(0, Math.min(n - 1, j))]; return r[c] ?? r[1]; }, a = t[i][0], h = t[i + 1][0] - a, u = (y - a) / h, sl = (j) => (j <= 0 || j >= n - 1 ? 0 : (v(j + 1) - v(j)) * (v(j) - v(j - 1)) <= 0 ? 0 : (v(j + 1) - v(j - 1)) / (t[j + 1][0] - t[j - 1][0])), p = v(i), q = v(i + 1), m = sl(i) * h, k = sl(i + 1) * h;
  return p + u * (m + u * (3 * (q - p) - 2 * m - k + u * (2 * (p - q) + m + k)));
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a point of the head, or of hair on it, in the head's rest space. Hair follows the face down to the cheeks and keeps that width below them
export function faceShape(p, s, hair = false) {
  if (!s) return p; const t = (hair && s.cover) || s.face, y = hair ? Math.max(p.y, 1.47) : p.y; if (t) { const k = row(t, y); p.x *= k; p.z = p.z > 0 ? p.z * (1 + (k - 1) * 0.25) : p.z * (1 + (k - 1) * 0.6); }
  if (s.skull && p.y > EYE) { const d = p.y - EYE; p.y = EYE + d * (1 + (s.skull - 1) * sm(0, 0.09, d)); } if (hair && s.hair) { const k = row(s.hair, p.y); p.x *= k; p.z = p.z < 0 ? p.z * (1 + (k - 1) * 0.6) : p.z; } return p;
}
// The head everyone but Mira starts from (hers was fitted to her own drawings, under her own hair): a round skull that is widest above the ears, a curved forehead,
// a jaw with a corner under the ear and a chin that does not fall back. Positions only, in the head's rest space, before a girl's own tables.
const bell = (x, w) => Math.exp(-((x / w) ** 2));
export function form(p) {
  const { y } = p, ax = Math.abs(p.x), side = sm(0.026, 0.066, ax);
  if (y > 1.515) { p.x *= 1 + side * 0.13 * sm(1.500, 1.590, y) * (1 - 0.6 * sm(1.590, 1.640, y)); if (p.z > 0) p.z += 0.006 * bell(y - 1.560, 0.032) * sm(0.02, 0.08, p.z); }
  if (y < 1.475) { const low = sm(1.475, 1.445, y); if (p.z > 0.03) p.z += 0.0055 * sm(1.440, 1.402, y) * sm(0.03, 0.08, p.z); p.y -= 0.014 * low * sm(0.018, 0.044, ax) * bell(p.z - 0.006, 0.034); }
  if (p.z > 0.05) p.z -= 0.0035 * bell(y - 1.498, 0.017) * sm(0.030, 0.006, ax);      // the root of the nose
  if (p.z > 0.02) { const f = sm(0.02, 0.06, p.z); p.x *= 1 + f * sm(0.040, 0.062, ax) * 0.022 * bell(y - 1.468, 0.014); p.z -= f * 0.0020 * Math.min(1.4, (ax / 0.060) ** 2); }
  if (ax > 0.0735 && y > 1.452 && y < 1.515 && Math.abs(p.z - 0.004) < 0.022) p.y -= 0.006 * sm(0.0735, 0.0768, ax);      // ears a little lower
  return p;
}
// Everybody's lower face, seen at an angle: fullest right under the eyes, then falling away to a small chin. The mesh had its fullest place beside the mouth, which read as a snout.
// Rows: height, then how far (mm) the surface goes back at 0, 20, 30, 40 and 50 mm from the middle
const TAPER = [[1.3950, 2, 2, 2, 2, 2], [1.4125, 3, 5, 8, 9, 9], [1.4250, 2.5, 8, 14, 14, 12], [1.4375, 2.5, 6, 11, 17, 16], [1.4500, 3, 2.5, 5, 11, 14], [1.4625, 5, 0.5, 1, 3, 6], [1.4760, 0, 0, 0, 0, 0]], ACROSS = [0, 0.020, 0.030, 0.040, 0.050];
export function taper(p, inside = false) {
  if (p.y > 1.476 || p.z < 0.02) return p; const ax = Math.min(0.0499, Math.abs(p.x)); let i = 0; while (ax > ACROSS[i + 1]) i++; const u = (ax - ACROSS[i]) / (ACROSS[i + 1] - ACROSS[i]), a = row(TAPER, p.y, i + 1), b = row(TAPER, p.y, i + 2), k = u * u * (3 - 2 * u);
  p.z -= (a + (b - a) * (i ? u : k)) * 0.001 * (inside ? 1 : sm(0.03, 0.062, p.z)); return p;
}
// Seen at an angle the far cheek stands well clear of the eye in every drawing (tools/check/turned.py, Mira at 30 and 45 degrees); on the mesh the face curved back right beside the eye. Outer face forward, eyes and lashes with it.
export function cheek(p) {
  const ax = Math.abs(p.x), { y } = p; if (p.z < 0 || y > 1.58) return p;
  p.z += 0.0065 * sm(0.028, 0.060, ax) * (1 - sm(0.070, 0.082, ax)) * sm(0, 0.050, p.z) * sm(1.420, 1.462, y) * (1 - sm(1.525, 1.580, y));
  return p;
}
// The far edge of the lower face, from the cheekbone to the chin, is one line in every 3/4 drawing. A narrow face from the front leaves the mouth standing out between two hollows there:
// for eight angles the edge is measured per height, and where it runs inside the line over its own high points the skin comes forward. Forward only, so the front view stays as traced. pos = finished head, tri = its triangles, eye = height of the eyes, own(i) = is vertex i moved
const TURN = [0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05];
export function evenEdge(pos, tri, eye, own) {
  let chin = 9; for (const i of tri) { const k = i * 3; if (Math.abs(pos[k]) < 0.010 && pos[k + 2] > 0.055 && pos[k + 1] < chin) chin = pos[k + 1]; } const N = 26, top = eye - (eye - chin) * 0.12, low = chin + 0.002, st = (top - low) / (N - 1);
  for (let pass = 0; pass < 2; pass++) {
    const H = TURN.map(() => new Float32Array(N).fill(-9)), D = [];
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { let a = tri[t + e] * 3, b = tri[t + (e + 1) % 3] * 3; if (pos[a + 2] < 0.02 || pos[b + 2] < 0.02) continue; if (pos[a + 1] > pos[b + 1]) [a, b] = [b, a]; const y0 = pos[a + 1], y1 = pos[b + 1]; if (y1 < low || y0 > top || y1 - y0 < 1e-6) continue;
      for (let r = Math.max(0, Math.ceil((y0 - low) / st)); r < N && low + r * st <= y1; r++) { const u = (low + r * st - y0) / (y1 - y0), x = Math.abs(pos[a] + (pos[b] - pos[a]) * u), z = pos[a + 2] + (pos[b + 2] - pos[a + 2]) * u; if (x < 0.012 && r * st > (top - low) * 0.42) continue; for (let q = 0; q < TURN.length; q++) { const h = x * Math.cos(TURN[q]) + z * Math.sin(TURN[q]); if (h > H[q][r]) H[q][r] = h; } } }
    for (const h of H) { const hull = [0]; for (let r = 1; r < N; r++) { while (hull.length > 1) { const a = hull[hull.length - 2], b = hull[hull.length - 1]; if ((h[b] - h[a]) * (r - a) <= (h[r] - h[a]) * (b - a)) hull.pop(); else break; } hull.push(r); } const d = new Float32Array(N); for (let i = 0; i + 1 < hull.length; i++) for (let r = hull[i]; r < hull[i + 1]; r++) d[r] = h[hull[i]] + (h[hull[i + 1]] - h[hull[i]]) * (r - hull[i]) / (hull[i + 1] - hull[i]) - h[r]; D.push(d.map((v, r) => (2 * v + (d[r - 1] ?? 0) + (d[r + 1] ?? 0)) / 4)); }
    for (let k = 0, p = pos; k < p.length; k += 3) { if (!own(k / 3)) continue; const f = (p[k + 1] - low) / st; if (f < 0 || f > N - 1 || p[k + 2] < 0.02) continue; const r = Math.min(N - 2, f | 0), u = f - r, x = Math.abs(p[k]); let dz = 0; for (let q = 0; q < TURN.length; q++) { const d = D[q][r] * (1 - u) + D[q][r + 1] * u; if (d < 1e-5) continue; const c = Math.cos(TURN[q]), s = Math.sin(TURN[q]), g = (H[q][r] * (1 - u) + H[q][r + 1] * u - x * c - p[k + 2] * s) / 0.0035; dz = Math.max(dz, d / s * Math.exp(-g * g)); } p[k + 2] += Math.min(0.007, dz) * (f > (N - 1) * 0.42 ? sm(0.006, 0.018, x) : 1); }
  }
}
// a point of body or clothes; arm = how much it belongs to the arm. Front and back have their own width, so a fuller chest does not make a broad back
export function bodyShape(p, s, arm, low = 0, full = 1) {      // low: a short loose top hangs from here down as wide as it is here; full: with a small chest the front is no wider than the back
  if (s?.throat && p.y > 1.345 && Math.abs(p.x) < 0.09) { const k = 1 + (s.throat - 1) * sm(1.345, 1.385, p.y); p.x *= k; p.z *= k; }
  if (!s?.body || p.y > NECK + 0.03) return p; const f = sm(-0.02, 0.07, p.z), y = Math.max(low, p.y), B = row(s.body, y, 2), F = row(s.body, y, 1), k = B * (1 - f) + (y > 1.09 && F > B ? B + (F - B) * full : F) * f; p.x *= 1 + (k - 1) * (1 - Math.min(1, arm * 1.6)); p.y += rise(s, p.y) * (1 - Math.min(1, arm * 1.6)); return p;
}
// Bare legs, traced on the 3/4 drawings of the bare base figure (2026-12-30): slim ankles, a calf, a narrower place under the knee. Boots keep the size they were drawn with. Rows: height, size round the leg's own middle; then that middle's depth
const LEG = [[0.105, 1], [0.170, 0.80], [0.205, 0.80], [0.240, 0.86], [0.285, 0.92], [0.330, 0.96], [0.390, 0.99], [0.430, 0.97], [0.468, 0.925], [0.510, 0.95], [0.560, 1]], SHIN = [[0.10, -0.050], [0.20, -0.050], [0.30, -0.042], [0.40, -0.033], [0.50, -0.009], [0.60, 0.004]];
export function legShape(p) { if (p.y < 0.105 || p.y > 0.56) return p; const k = row(LEG, p.y), x = Math.sign(p.x) * 0.0855, z = row(SHIN, p.y); p.x = x + (p.x - x) * k; p.z = z + (p.z - z) * k; return p; }
// The bare trunk from the same drawings: the waist sits higher and is narrower, the hips begin right under it. For everyone without a traced body of her own; Mira's stage outfit has its own drawings
const TRUNK = [[0.78, 1], [0.86, 1.03], [0.92, 1.055], [0.97, 1.085], [1.015, 1.075], [1.050, 1.02], [1.080, 0.965], [1.112, 0.945], [1.140, 0.965], [1.175, 1]];
export function trunk(p, arm) { if (p.y < 0.78 || p.y > 1.175) return p; const k = 1 + (row(TRUNK, p.y) - 1) * (1 - Math.min(1, arm * 1.6)); p.x *= k; p.z = 0.025 + (p.z - 0.025) * (1 + (k - 1) * 0.6); return p; }
// a jacket hangs from the widest place above: its table never falls faster than cloth does
const HUNG = new WeakMap(); export function hung(s) { if (!s?.body) return s; if (!HUNG.has(s.body)) { const t = []; let a = 0, b = 0; for (let y = 1.31; y > 0.84; y -= 0.02) { a = Math.max(Math.min(1.24, row(s.body, y, 1)), a - 0.020); b = Math.max(Math.min(1.24, row(s.body, y, 2)), b - 0.045); const hip = 0.12 * Math.min(1, Math.max(0, (1.065 - y) / 0.08)); t.unshift([y, a + hip, b + hip * 0.5]); } HUNG.set(s.body, { ...s, body: t }); } return HUNG.get(s.body); }
// a higher or lower waistline: metres up at each height
export const rise = (s, y, skirt = false) => (s?.rise ? row(s.rise, y) : 0) + (skirt && s?.high ? s.high * Math.min(1, Math.max(0, (y - 0.80) / 0.14)) : 0);      // only its upper part is drawn up, over the hips it stays as it falls

// what is drawn on the face, traced as well. look = { brow: [[x, y, thick] x 3], crease: [[x, y, thick] x 3], mouth: [lower, wide, corners up, open at rest, her left corner higher than the right], nose: [lower, shade], corner: outer eye corner further out, mole: [x, y],
// lash: a drawn lash line running out to a tip, lidTone: colour above it (lidColor), ridge: the line on one side of the nose, from the top down,
// wing: eye shadow at the outer corner, in the colour of the lips,
// lens: [x, y, half width, half height, rim below, rim above; 0 above = half rims, y is their open upper edge], low: colour of the lower iris, mix: how much of it }: metres on her finished face, x from the middle, y from the eyes
const MOUTH = 1.4415, NOSE = 1.4690;
const back = (s, y) => 1 / (s?.face ? row(s.face, EYE + y) : 1);
const worn = (s, y) => (s?.cover ? 1 / row(s.cover, EYE + y) : back(s, y)) / (s?.hair ? row(s.hair, EYE + y) : 1);      // the glasses go through the same rule as the hair
export function drawn(s) {
  const L = s?.look, at = ([x, y, w = 0]) => [x * back(s, y), EYE + y, w]; if (!L) return null;
  return { brow: L.brow?.map(at), crease: L.crease?.map(at), wing: L.wing?.map(at), lash: L.lash?.map(at), lidTone: L.lidTone?.map(at), ridge: L.ridge?.map(([x, y, w]) => [1.480 - EYE - y, x * back(s, y), w]), lidColor: L.lidColor, mole: L.mole && at(L.mole).slice(0, 2), nose: L.nose?.[1] || 0, teeth: L.mouth?.[3] || 0, lens: L.lens && [L.lens[0] * worn(s, L.lens[1]), EYE + L.lens[1], L.lens[2] * worn(s, L.lens[1]), ...L.lens.slice(3)], low: L.low, mix: L.mix || 0, tone: L.tone || 0, ink: L.ink || 0, thin: L.thin || 0, neck: L.neck || 0 };
}
// the band of the upper lashes in rest space: its lower edge stays on the eye, the upper one comes down; corners and points keep more of their size
export function fine(x, y) { const u = Math.abs(x) - 0.0452, t = y - (1.5084 - u * u * 15); return y > 1.48 && t > 0 ? y - t * 0.50 * Math.exp(-((u / 0.021) ** 4)) : y; }
export function features(p, s, lash = false) {
  const L = s?.look; if (!L || p.z < 0) return p;
  if (L.mouth) { const [dy, wide, up, , smirk = 0] = L.mouth, e = (p.x / 0.036) ** 2 + ((p.y - MOUTH) / 0.0155) ** 2, f = Math.exp(-e * e); p.y += f * (dy + up * Math.min(1.5, (p.x / 0.0145) ** 2) + smirk * Math.max(-0.8, Math.min(1.4, p.x / 0.0145))); const ax = Math.abs(p.x), v = ((p.y - MOUTH) / 0.0155) ** 2; p.x += Math.sign(p.x) * (wide - 1) * Math.min(ax, 0.0195) * Math.exp(-(((Math.min(ax, 0.0195) / 0.036) ** 2 + v) ** 2)) * (1 - sm(0.0195, 0.056, ax)); }      // the cheek beside a widened mouth gives way slowly: squeezed into a few millimetres it folded, a nick in the far cheek's line
  if (L.nose) { const e = (p.x / 0.018) ** 2 + ((p.y - NOSE) / 0.012) ** 2; p.y += L.nose[0] * Math.exp(-e * e); }
  // the opening of the lids ends at the last lash, not further out (it showed a second white corner there)
  if (L.close && !lash && p.z > 0.02) { const u = Math.abs(p.x) - 0.0690, t = Math.abs(p.y - 1.4915) / (p.y > 1.4915 ? 0.0135 : 0.0165); p.x -= Math.sign(p.x) * L.close * (u > 0 ? 1 - sm(0, 0.011, u) : Math.exp(-((u / 0.0105) ** 2))) * Math.exp(-(t ** 3)); }
  if (L.corner) { const u = Math.abs(p.x) - 0.0454, v = (p.y - EYE) / (p.y > EYE ? 0.030 : 0.016), f = (lash ? sm(0.002, 0.013, u) : sm(0.009, 0.024, u)) * (1 - sm(0.026, 0.060, u)) * Math.exp(-(v ** 4)); p.x += Math.sign(p.x) * L.corner * f; if (lash) { p.z += 0.30 * L.corner * f + 0.0012; if (L.close) p.x += Math.sign(p.x) * L.close * sm(0.006, 0.0165, u) * (1 - sm(1.505, 1.511, p.y)); } }
  return p;
}

// Her outline from the side: the small of the back goes in, the belly is a soft curve with its lowest point well above the crotch, the seat is round and ends in a fold over the thigh.
// By the base mesh alone the trunk was as deep as it was wide, a tube. Rows: height, metres forward (+) or back (-) of the back and of the front
const BACK = [[0.785, 0], [0.808, 0.004], [0.835, -0.005], [0.865, -0.011], [0.895, -0.011], [0.925, -0.004], [0.955, 0.006], [0.990, 0.015], [1.030, 0.021], [1.075, 0.022], [1.120, 0.016], [1.165, 0.008], [1.210, 0.002], [1.250, 0]];
const FRONT = [[0.785, 0], [0.830, -0.004], [0.870, -0.008], [0.905, -0.006], [0.940, 0], [0.975, 0.003], [1.010, 0.001], [1.050, -0.006], [1.090, -0.012], [1.130, -0.013], [1.170, -0.007], [1.210, 0]];
const FOLD = 0.876;
// seat = the setting (1 = as drawn). hang: 0 = follows the skin, 1 = cloth that hangs over the hollow of the back; tight: cloth that is stretched from the seat down to this height and shows no fold
function side(x, y, z, seat, hang, tight) {
  const f = sm(-0.030, 0.095, z), a = Math.abs(x), u = a - 0.066, X = Math.exp(-((u * (u < 0 && tight ? (tight < 0.6901 ? 0 : 0.45) : 1) / 0.062) ** 2)); let b = row(BACK, y); const g = Math.exp(-(((y - FOLD) / (y > FOLD ? 0.052 : 0.036)) ** 2)) * X;      // cloth is stretched from one side to the other
  let s = g * (seat - 1);
  if (tight && y < FOLD) { const t = (FOLD - y) / (FOLD - tight), k = Math.max(0, 1 - t); b = Math.min(b, row(BACK, FOLD) * k); s = Math.max(g, k * k * (3 - 2 * k) * X) * (seat - 1); }
  if (b > 0) b *= 1 - 0.65 * hang; const q = row(FRONT, y) * (1 - 0.6 * hang); return (b - 0.030 * s) * (1 - f) + q * f;
}
export const HANGS = { loose: 1, wide: 1, jersey: 0.8, knit: 0.6, boxy: 1, slouch: 1, hoodie: 0.8, jacket: 0.7, shirt: 0.6, robe: 0.5, kimono: 0.3, haori: 1, blazer: 0.5, cardigan: 0.8 };
export const TIGHT = { trousers: 0.700, belt: 0.700, shorts: 0.695, hoops: 0.560, pencil: 0.690, midi: 0.600 };
// moves the point p and turns its normal n with the surface
export function figure(p, n, seat, arm, hang = 0, tight = 0) {
  if (p.y > 1.25 || p.y < 0.55 || p.y < 0.785 && !tight) return; const w = 1 - Math.min(1, arm * 1.6); if (w <= 0) return; const { x, y, z } = p, H = 0.002, at = (a, b, c) => side(a, b, c, seat, hang, tight) * w, d = at(x, y, z);
  const nz = n.z / Math.max(0.4, 1 + (at(x, y, z + H) - at(x, y, z - H)) / (2 * H)); n.x -= nz * (at(x + H, y, z) - at(x - H, y, z)) / (2 * H); n.y -= nz * (at(x, y + H, z) - at(x, y - H, z)) / (2 * H); n.z = nz; n.normalize(); p.z += d;
}
