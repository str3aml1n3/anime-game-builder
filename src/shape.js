// A girl's own outline, traced from her drawing (tools/check/outline.js): how much wider or narrower than the base she is at each height, as short tables over the heights of the rest pose.
// shape = { face: [[y, wide], ...], skull: how high the head is above the eyes, gap: how much further apart the eyes are (metres), body: [[y, front, back], ...], rise: [[y, metres], ...], high: a skirt worn higher (metres), hair: [[y, wide], ...] }. Without it nothing changes.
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
  if (!s) return p; const t = s.face, y = hair ? Math.max(p.y, 1.47) : p.y; if (t) { const k = row(t, y); p.x *= k; p.z = p.z > 0 ? p.z * (1 + (k - 1) * 0.25) : p.z * (1 + (k - 1) * 0.6); }
  if (s.skull && p.y > EYE) { const d = p.y - EYE; p.y = EYE + d * (1 + (s.skull - 1) * sm(0, 0.09, d)); } if (hair && s.hair) { const k = row(s.hair, p.y); p.x *= k; p.z = p.z < 0 ? p.z * (1 + (k - 1) * 0.6) : p.z; } return p;
}
// a point of body or clothes; arm = how much it belongs to the arm. Front and back have their own width, so a fuller chest does not make a broad back
export function bodyShape(p, s, arm) {
  if (!s?.body || p.y > NECK + 0.03) return p; const f = sm(-0.02, 0.07, p.z), k = row(s.body, p.y, 2) * (1 - f) + row(s.body, p.y, 1) * f; p.x *= 1 + (k - 1) * (1 - Math.min(1, arm * 1.6)); p.y += rise(s, p.y) * (1 - Math.min(1, arm * 1.6)); return p;
}
// a higher or lower waistline: metres up at each height
export const rise = (s, y, skirt = false) => (s?.rise ? row(s.rise, y) : 0) + (skirt && s?.high ? s.high * Math.min(1, Math.max(0, (y - 0.80) / 0.14)) : 0);      // only its upper part is drawn up, over the hips it stays as it falls
