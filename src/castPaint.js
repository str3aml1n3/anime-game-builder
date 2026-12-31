// Paint rules for what the dating game's girls wear (GLSL, joined into paint.js). Same conventions: rest-pose coordinates in metres, sRGB colours,
// lk.x = 0 torso, 1 sleeve, 2 collar; lk.y = distance from the garment's nearest edge.
export const CAST_GLSL = /* glsl */`
uniform vec3 uHole[24]; uniform float uInk, uNeck; uniform int uPattern, uMole; uniform vec3 cLips; uniform float uLips, uRosy, uUnder, uNose, uTeeth; uniform vec3 uShut; uniform vec3 uBrow[3], uCrease[3], uWing[3], uLash[3], uLidTone[3], uRidge[3], cLid; uniform vec2 uMoleAt; vec2 uv0;
float edge(float d);
// a stroke through three points, given as a curve over x; thick at each
float stroke(vec3 k0, vec3 k1, vec3 k2, vec2 p) { float a = k0.x, b = k1.x, c = k2.x, x = clamp(p.x, a, c), l0 = (x - b) * (x - c) / ((a - b) * (a - c)), l1 = (x - a) * (x - c) / ((b - a) * (b - c)), l2 = (x - a) * (x - b) / ((c - a) * (c - b)); float y = k0.y * l0 + k1.y * l1 + k2.y * l2, w = max(0.0, x < b ? mix(k0.z, k1.z, (x - a) / (b - a)) : mix(k1.z, k2.z, (x - b) / (c - b))) * 0.5, sl = k0.y * (2.0 * x - b - c) / ((a - b) * (a - c)) + k1.y * (2.0 * x - a - c) / ((b - a) * (b - c)) + k2.y * (2.0 * x - a - b) / ((c - a) * (c - b)); float d = length(vec2(p.x - x, (p.y - y) / sqrt(1.0 + sl * sl))), f = max(fwidth(p.y), 1e-5); return 1.0 - smoothstep(w - f * 0.6, w + f * 0.6, d); }
// tartan: two crossing sets of dark bands with thin light lines
vec3 plaid(vec2 p, vec3 a, vec3 b) {
  vec2 q = fract(p / 0.033); vec2 w = step(abs(q - 0.30), vec2(0.21)); vec3 c = mix(a, b, 0.74 * (w.x + w.y) * 0.5 + 0.30 * w.x * w.y);
  vec2 t = step(abs(q - 0.76), vec2(0.014, 0.012)) + step(abs(q - 0.30), vec2(0.010, 0.008)); return mix(c, vec3(0.93, 0.84, 0.66), 0.50 * min(1.0, t.x + t.y)); }
float edge(float d) { float w = clamp(fwidth(d) * 0.7, 0.0002, 0.004); return 1.0 - smoothstep(-w, w, d); }      // 1 inside
float dash(float v, float n) { return step(0.32, fract(v * n)); }
vec3 castTop(vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {
  vec3 b = toS(uStyle == 8 || uStyle == 11 ? cJacket : cTop), ac = toS(cMain), wh = toS(cSecond), ink = b * tint(vec3(0.20, 0.17, 0.26)), d = b * tint(vec3(0.66, 0.62, 0.74)); float f = step(0.0, r.z), ax = abs(r.x), tor = step(lk.x, 0.5), y = r.y, e = lk.y, neck = tor * step(1.22, y), up = y - uHemY;
  vec3 col = cel(b, n, 0.42); float line = 0.0;
  if (uStyle == 5) {                             // the trims follow the cut itself, not distances stored per corner
    float hole = max(e, 0.0), ne; { ne = r.z < 0.0 ? 9.0 : max(0.0, 1.0); vec2 a = vec2(0.0, 1.264), p = vec2(ax, y); if (r.z >= 0.0) for (int i = 1; i < 11; i++) { float h = float(i) / 10.0; h *= h; vec2 b = vec2(0.074 * pow(h, 0.62), 1.264 + 0.085 * h), g = b - a; if (i == 10) g *= 1.5; ne = min(ne, length(p - a - g * clamp(dot(p - a, g) / dot(g, g), 0.0, 1.0))); a = b; } ne = min(ne, max(0.0, length(vec2(ax / 0.0792, min(0.0, y - 1.376) / 0.024)) - 1.0) * 0.059); e = min(e, ne); }
                               // basketball shirt: her left shoulder black, white side panels, red trim
    float left = smoothstep(-0.0006, 0.0006, r.x - 0.012 - max(0.0, 1.285 - y) * 1.7) * step(1.19, y); col = mix(col, cel(vec3(0.17, 0.16, 0.19), n, 0.42), left);
    float g = abs(atan(r.z - 0.030, ax)) * 0.13, w = 0.076 + 0.024 * cos((y - 0.90) * 15.0) - 1.3 * max(0.0, y - 1.232), low = step(y, 1.300) * step(0.0, w); d = mix(d, vec3(0.10, 0.09, 0.12), left); 
    col = mix(col, cel(vec3(0.97, 0.96, 0.97), n, 0.42), low * step(g, w)); col = mix(col, ac, low * band(g, w, w + 0.0060)); col = mix(col, vec3(0.16, 0.14, 0.18), low * band(g, w - 0.0110, w - 0.0045));
    vec2 q = (r.xy - vec2(-0.004, 1.128)) / 0.082; float P = 9.0; { vec2 g2 = q; float stem = max(abs(g2.x + 0.22) - 0.115, abs(g2.y - 0.5) - 0.5), foot = max(abs(g2.x + 0.22) - 0.21, abs(g2.y - 0.055) - 0.055), cap = max(abs(g2.x + 0.26) - 0.17, abs(g2.y - 0.945) - 0.055), bowl = abs(length(max(abs(vec2(g2.x - 0.02, g2.y - 0.70)) - vec2(0.12, 0.09), 0.0)) - 0.155) - 0.062; if (g2.x < -0.15) bowl = 9.0; P = min(min(stem, foot), min(cap, bowl)); }      // the letter on her chest
    if (r.z > 0.03) { col = mix(col, vec3(0.16, 0.14, 0.18), edge((P - 0.075) * 0.082)); col = mix(col, vec3(0.97, 0.96, 0.95), edge((P - 0.018) * 0.082)); }
    float trim = 9.0; if (left > 0.0 && y > 1.20) for (int i = 0; i < 24; i++) { vec3 a = uHole[i], g = uHole[(i + 1) % 24] - a; trim = min(trim, length(r - a - g * clamp(dot(r - a, g) / max(dot(g, g), 1e-9), 0.0, 1.0))); }      // to the armhole's edge, measured for every pixel: per corner it came out lumpy
    float red = max((1.0 - step(0.0125, ne)) * step(1.20, y), (1.0 - step(0.0095, hole)) * step(y, 1.300)) * (1.0 - left), pale = left * edge(trim - 0.0125) * step(1.20, y); col = mix(col, ac, red); col = mix(col, cel(vec3(0.97, 0.96, 0.97), n, 0.42), pale); line = max(band(ne, 0.0125, 0.0138) * step(1.20, y) * (1.0 - left), band(hole, 0.0095, 0.0109) * step(1.20, y) * step(y, 1.300) * (1.0 - left)); line = max(line, 0.6 * left * band(ne, 0.0110, 0.0122)); line = max(line, band(up, 0.013, 0.0144));
    return toL(mix(mix(col, d, line), ink, 1.0 - smoothstep(0.0012, 0.0018, y > 1.20 ? e : up))); }
  if (uStyle == 6) {                             // knitted V-neck over a white shirt
    vec3 s = cel(wh, n, 0.42), sd = wh * vec3(0.72, 0.76, 0.82);
    if (lk.x > 1.5) return toL(mix(mix(cel(wh, n, 0.35), mix(b, wh, 0.35), band(e, 0.500, 0.520)), vec3(0.22, 0.24, 0.24), max(band(e, 0.574, 0.70), band(e, 0.30, 0.66) * (1.0 - step(0.0118, uv.x) * step(uv.x, 0.9782)))));
    if (lk.x > 0.5) { float c = (uEnd - armT(r)) * 0.4393; line = band(c, 0.0270, 0.0284) + 0.5 * step(c, 0.027) * step(0.66, fract(uv.x * 70.0)); return toL(mix(mix(col, d, line), ink, 1.0 - smoothstep(0.0012, 0.0018, c))); }
    float v = (ax - max(0.0, y - 1.262) * 0.62) * 0.85, open = f * step(1.262, y) * (1.0 - smoothstep(-0.0005, 0.0005, v)); float k = max(max(v, (1.262 - y) * 0.85), 0.0);
    float ribs = f * (1.0 - step(0.0105, k)) * step(1.24, y) * (1.0 - open), hem = 1.0 - step(0.034, up);
    line = max(0.55 * hem * step(0.66, fract(uv.x * 100.0)), band(up, 0.034, 0.0355)); line = max(line, ribs * step(0.66, fract(y * 190.0)) * 0.5); line = max(line, f * band(k, 0.0105, 0.0118) * step(1.24, y));
    line = max(line, 0.45 * tor * (1.0 - hem) * (1.0 - ribs) * band(abs(fract(ax / 0.030) - 0.5) * 0.030, 0.0000, 0.0006) * step(ax, 0.10));      // the knit's long ribs
    col = mix(mix(col, d, line), ink, 0.75 * f * (1.0 - open) * (1.0 - smoothstep(0.0009, 0.0014, k)) * step(1.255, y)); col = mix(col, mix(s, sd, step(ax, 0.0012) + band(ax, 0.0105, 0.0116)), open); { float bare = open * edge(ax * 1.05 - max(0.0, y - 1.295) * 0.62); col = mix(col, toS(cSkin) * mix(vec3(1.0), vec3(0.93, 0.80, 0.76), 0.5 * uNeck), bare); }      // the top buttons are open
    return toL(mix(col, ink, 1.0 - smoothstep(0.0012, 0.0018, up))); }
  if (uStyle == 7) {                             // short boxy T-shirt with a V-neck
    float v = r.z < 0.0 ? 9.0 : (ax - max(0.0, y - 1.252) * 0.66) * 0.83 / 0.058 + max(0.0, 1.252 - y) * 0.55 / 0.058, ne = min(length(vec2(ax / 0.0763, min(0.0, y - 1.376) / 0.024)) - 1.0, v) * 0.0615, h = lk.x > 0.5 ? (uEnd - armT(r)) * 0.4393 : neck > 0.5 ? ne : up; { float t = armT(r); line = lk.x > 0.5 ? band(t, 0.150, 0.158) * step(0.0, r.z + 0.03) : 0.0; }      // dropped shoulder seam
    return toL(mix(mix(col, mix(d, ink, 0.4), line), ink, 1.0 - smoothstep(0.0012, 0.0018, abs(h)))); }
  if (uStyle == 11) {                            // open cardigan: ribs run along the band, up the hem and the cuffs
    if (lk.x > 1.5) { float k = lk.y * 12.0; return toL(mix(mix(cel(b, n, 0.42), d, max(band(k, 1.9, 2.05) * 0.6, band(k, 4.6, 12.0))), ink, band(k, 3.85, 4.6))); }
    float cuff = step(0.5, lk.x), h = cuff > 0.5 ? (uEnd - armT(r)) * 0.4393 : up, rib = 1.0 - step(0.036, h); line = max(band(h, 0.0360, 0.0376), 0.75 * rib * step(0.66, fract(uv.x * (cuff > 0.5 ? 64.0 : 100.0))));
    return toL(mix(mix(col, d, line), ink, 1.0 - smoothstep(0.0012, 0.0018, cuff > 0.5 ? h : min(up, y > 1.30 ? e : 1.0)))); }
  if (uStyle == 8 && lk.x > 1.5) { float k = lk.y * 12.0, wide = 0.0050 + max(0.0, 0.084 * clamp((y - 1.110) / 0.147, 0.0, 1.0) - 0.0035); /* as in wide() of tops.js: the line keeps 1.5 mm where the band gets narrow */ vec3 c2 = cel(mix(b, vec3(1.0), 0.13), n, 0.45); return toL(mix(c2, ink, band(k, min(3.80, 4.0 - (r.z > 0.0 ? 0.0055 : 0.0025) / wide), 6.5) * (r.z > 0.0 ? smoothstep(1.060, 1.100, y) : 1.0))); }      // collar and lapels, laid on in tops.js
  // blazer: lapels along the open front, collar, pockets, seams, cuff buttons
  float h = lk.x > 0.5 ? (uEnd - armT(r)) * 0.4393 : e;
  float pk = f * tor * band(ax, 0.062, 0.118); line = max(line, pk * (band(up, 0.082, 0.0835) + band(up, 0.064, 0.0653))); line = max(line, f * tor * band(up, 0.0640, 0.0835) * (band(ax, 0.0607, 0.062) + band(ax, 0.118, 0.1193)));
  line = max(line, f * tor * band(ax, 0.0760, 0.0772) * band(y, 0.985, 1.19) * 0.7); line = max(line, (1.0 - f) * tor * max(band(ax, 0.0, 0.0008) * step(y, 1.33), band(ax, 0.070, 0.0714) * step(y, 1.25)));
  float bt = length(vec2((atan(ax, r.z) - 0.985) * 0.17, y - 1.045)); /* by the way round her: the mark of the edge is squeezed where the front is drawn out */ line = max(line, f * tor * step(0.0, r.x) * band(bt, 0.0052, 0.0066)); if (f * tor * step(0.0, r.x) * step(bt, 0.0052) > 0.5) col = b * 0.42;
  if (lk.x > 0.5) { line = max(line, band(h, 0.0260, 0.0272) * 0.6);
    // drawn folds of the sleeve: they run together in the crook of the elbow, one more below the shoulder; none on the outside
    vec2 w = vec2(ax, y) - vec2(0.126, 1.316), q = vec2(dot(w, vec2(0.9060, 0.4234)), dot(w, vec2(0.4234, -0.9060))); float g = r.x < 0.0 ? 0.006 : 0.0, k;
    k = max(max(stroke(vec3(-0.0600, 0.214, 0.004), vec3(-0.0260, 0.206, 0.0034), vec3(0.0120, 0.178 - g, 0.0002), q), stroke(vec3(-0.0600, 0.226, 0.0042), vec3(-0.0200, 0.230, 0.0036), vec3(0.0280, 0.224 + g, 0.0002), q)), max(stroke(vec3(-0.0600, 0.238, 0.0038), vec3(-0.0300, 0.252, 0.003), vec3(0.0020, 0.276 + g, 0.0002), q), 0.8 * stroke(vec3(-0.0550, 0.066, 0.0036), vec3(-0.0260, 0.088, 0.0028), vec3(-0.0020, 0.126 + g, 0.0002), q))) * smoothstep(0.034, 0.020, q.x); line = max(line, k * uTone); }
  return toL(mix(mix(col, d, clamp(line, 0.0, 1.0)), ink, (1.0 - smoothstep(0.0012, 0.0018, h)) * (1.0 - f * tor * smoothstep(1.015, 1.035, y)))); }      // above the hem the lapel covers the edge: its line, drawn out by the cloth, looked out from under it

// a place on a hanging sleeve as it lies when the forearm is level by uLevel (sine, cosine of its angle from straight down, how far the cloth has come forward): by rest coordinates alone the pattern was drawn out into streaks on a raised arm
vec2 sleeved(vec3 r) { vec3 q = uLevel; float t = (abs(r.x) - 0.126) / 0.4234, h = 1.316 - 0.9060 * t - r.y; t += q.z * h; return vec2(0.126 + q.x * t, 1.316 - q.y * t - h); }
// the wave pattern of a haori: rows of scales made of rings, each row half a step aside and in front of the one above. keep(cell) decides where the pattern ends, always between two scales
float waves(vec2 p, float R, float top, float cuff) {      // cuff: p is a place on the hanging sleeve in the rest pose, the pattern fills its lower corner
  float j0 = floor(p.y / (R * 0.5)); for (int k = -2; k <= 0; k++) { float j = j0 + float(k), sh = mod(j, 2.0) * R, i = floor((p.x - sh) / (2.0 * R) + 0.5); vec2 c = vec2(i * 2.0 * R + sh, j * R * 0.5); float d = length(p - c) / R; if (d > 1.0 || p.y < c.y) continue;
    float rough = fract(sin(floor(abs(c.x) / R + 0.5) * 6.7 + floor(j / 2.0) * 78.2) * 437.58); float m = c.y + R * 0.6; if (cuff > 0.5) { vec3 q = uLevel; float t = (c.x - 0.126) / q.x, down = (1.316 - c.y - q.y * t) / (1.0 - q.y * q.z), al = 0.432 - (t - q.z * down); down -= R * 0.6; m = max(0.0, al) * 0.62 + max(0.0, 0.170 - down) * 0.75; } if (m > top * (0.89 + 0.11 * rough)) continue;
    float w = clamp(fwidth(d), 0.001, 0.2); vec3 a = smoothstep(vec3(0.72, 0.42, 0.13) - w, vec3(0.72, 0.42, 0.13) + w, vec3(d)) * (1.0 - smoothstep(vec3(0.93, 0.61, 0.31) - w, vec3(0.93, 0.61, 0.31) + w, vec3(d))); return max(a.x, max(a.y, a.z)); }
  return 0.0; }
// a crossed kimono top with its sash (9) and the short open jacket over it (10)
vec3 kimonoTop(vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {
  vec3 b = toS(uStyle == 10 ? cJacket : cTop), wh = toS(cSecond), gold = toS(cGold), ac = toS(cMain), ink = b * vec3(0.26, 0.24, 0.32), d = b * vec3(0.62, 0.62, 0.70), c = cel(b, n, 0.30); float f = step(0.0, r.z), ax = abs(r.x), y = r.y, u0 = (uv.x - 0.01) / 0.97;
  if (uStyle == 10) {
    if (lk.x > 1.5) { float k = lk.y * 12.0; return toL(mix(cel(b * 0.93, n, 0.30), ink, max(band(k, 3.75, 5.9), 0.0))); }      // the band along the opening
    if (lk.x > 0.5) { float around = clamp((uv.x - (uv.x > 0.5 ? 0.51 : 0.01)) / 0.46, 0.0, 1.0) * 36.0, low = around > 23.0 ? 36.0 - around : around - 10.0; float g = waves(sleeved(r), 0.0435, 0.150, 1.0) * step(0.0, low); return toL(mix(mix(c, wh, g), ink, 1.0 - smoothstep(0.0010, 0.0017, lk.y))); }
    float up = max(y - uHemY, 0.0) * 1.12, a = atan(r.x, r.z - 0.028); float g = waves(vec2(a * 0.180, up - 0.004), 0.0435, 0.180, 0.0); c = mix(c, wh, g);
    vec2 q = vec2((atan(r.x, r.z - 0.028) - 0.98) * 0.125, y - 1.228) / 0.0150; float l = length(q); if (f > 0.5 && l < 1.0) c = mix(c, wh, max(band(l, 0.80, 0.97), max(step(length(q - vec2(-0.15, -0.55)), 0.62) * step(0.34, length(q - vec2(-0.15, -0.55))), step(length(q - vec2(0.1, 0.42)), 0.20))));      // her crest
    float seam = f * band(ax, 0.1250, 0.1258) * step(y, 1.10) * step(up, 0.9) + (1.0 - f) * band(ax, 0.0, 0.0008) * step(y, 1.34); c = mix(c, d, 0.8 * seam);
    return toL(mix(c, ink, 1.0 - smoothstep(0.0010, 0.0017, min(y > 1.0 ? lk.y : 1.0, up)))); }
  if (lk.x > 1.5) { float slot = floor((uv.y - 0.4645) / 0.047 + 0.001), k = lk.y; if (slot > 0.5) u0 *= 4.0; vec3 o = cel(toS(cBottom), n, 0.30), oi = toS(cBottom) * 0.42;
    if (slot < 0.5) { o = mix(o, oi, band(y, 1.0605, 1.0617)); if (r.x > -0.02) o = mix(o, gold, f * band(y, 1.0985, 1.1050)); if (y > 1.1230) o = cel(gold, n, 0.35); if (y > 1.1340) o = cel(mix(ac, vec3(1.0), 0.18), n, 0.35); return toL(mix(o, oi, max(band(y, 1.1218, 1.1234), band(y, 1.1332, 1.1346)))); }
    if (slot < 1.5) { float e = abs(k - 0.25); o = mix(o, gold, band(k - 0.5, 0.270, 0.390)); return toL(mix(o, oi, max(step(0.968, u0), band(abs(k - 0.5), 0.385, 0.40) * step(0.5, k)))); }
    if (slot < 2.5) { o = mix(o, gold, step(k, 0.300)); return toL(mix(o, oi, max(max(1.0 - smoothstep(0.018, 0.032, k), band(k, 0.296, 0.314)), max(smoothstep(0.955, 0.972, u0), band(k, 0.655, 0.68))))); }
    return toL(o); }
  if (lk.x > 0.5) { float h = (uEnd - armT(r)) * 0.4393; return toL(mix(c, ink, 1.0 - smoothstep(0.0010, 0.0017, h))); }
  if (y < 1.056) return toL(cel(toS(cBottom), n, 0.30));      // under the sash: waistband, not shirt
  float ne = mix(length(vec2(r.x / 0.068, min(0.0, r.y - 1.374) / 0.030)) - 1.0, (ax - max(0.0, y - 1.334) * 0.62) / 0.058, smoothstep(-0.030, 0.012, r.z)) * 0.058;
  // her left side lies on top; from the skin outwards: black under-collar, white collar, the broad collar of the top itself
  float low = step(y, 1.334), run = r.x + (1.334 - y) * 0.42, over = f * low, s = mix(ne, run, over), oth = (1.334 - y) * 0.42 - r.x; vec3 blk = vec3(0.11, 0.10, 0.13);
  if (over > 0.5 && run < 0.0) s = oth;      // the right side runs on under the left
  float zone = step(1.200, y); c = mix(c, d, band(s, 0.0520, 0.0532) * step(1.12, y)); float w1 = 0.0140 * smoothstep(1.262, 1.302, y), w2 = w1 + 0.0110 * smoothstep(1.205, 1.250, y); c = mix(c, ink, zone * band(s, w2 - 0.0004, w2 + 0.0010)); c = mix(c, wh, zone * edge(s - w2) * step(0.0006, w2)); c = mix(c, blk, edge(s - w1) * step(0.0006, w1));
  c = mix(c, ink, over * band(run, -0.0010, 0.0008));
  return toL(mix(c, ink, (1.0 - smoothstep(0.0010, 0.0016, lk.y)) * step(1.30, y))); }

// denim and sports trim over the plain shorts and trousers; col = the plain result (sRGB)
vec3 castBottom(vec3 col, vec3 r, vec3 n, vec2 lk) {
  vec3 b = toS(cBottom), gold = uPattern == 1 ? mix(b, vec3(0.80, 0.93, 0.97), 0.62) : mix(b, vec3(0.93, 0.82, 0.62), 0.62); float f = step(0.0, r.z), ax = abs(r.x), y = r.y;
  if (uPattern == 1) {
    float st = band(abs(lk.x - 0.5), 0.017, 0.024) * step(y, 0.945) * step(lk.x, 1.0) * dash(y, 150.0); st = max(st, (band(y, 0.9425, 0.9437) + band(y, 0.9640, 0.9652)) * dash(atan(r.x, r.z), 24.0)); st = max(st, band(lk.y, 0.0150, 0.0162) * dash(atan(r.z, ax - 0.084), 9.0));
    { float pq = length((vec2(ax, y) - vec2(0.150, 0.952)) / vec2(0.082, 0.058)) - 1.0; pq *= 0.065; float inp = f * step(y, 0.942) * step(lk.x, 0.46); st = max(st, inp * band(pq, 0.0030, 0.0042) * dash(atan(y - 0.952, ax - 0.150), 26.0)); st = max(st, inp * band(pq, 0.0072, 0.0082) * dash(atan(y - 0.952, ax - 0.150), 26.0)); col = mix(col, b * 0.38, inp * band(pq, -0.0011, 0.0004)); col = mix(col, b * 0.38, (1.0 - step(0.0008, abs(y - 0.9405)))); float lp = abs(ax - 0.062); if (y > 0.938) { col = mix(col, b * 0.38, band(lp, 0.0048, 0.0058)); st = max(st, band(lp, 0.0026, 0.0034)); } }
    st = max(st, f * (band(r.x, 0.0175, 0.0187) * band(y, 0.885, 0.942) + band(length(vec2(r.x, y - 0.885)), 0.0175, 0.0187) * step(y, 0.885) * step(0.0, r.x)) * dash(y + r.x, 150.0));
    vec2 p = vec2(ax - 0.066, y - 0.868); float box = max(abs(p.x) - 0.031, max(p.y - 0.036, -p.y - 0.032 + abs(p.x) * 0.45)), yoke = band(y - ax * 0.16, 0.9150, 0.9163); st = max(st, (1.0 - f) * max(max(band(box, -0.0008, 0.0006) + band(box, -0.0042, -0.0030) * dash(p.x + p.y, 150.0), yoke), band(p.y - abs(p.x) * -0.35, 0.010, 0.0112) * step(box, -0.004)));
    col = mix(col, gold, clamp(st, 0.0, 1.0) * 0.85); float bt = length(vec2(r.x, y - 0.9555)); if (f > 0.5) { col = mix(col, b * 0.3, 1.0 - smoothstep(0.0078, 0.0084, bt)); col = mix(col, mix(vec3(0.62, 0.64, 0.70), vec3(0.90, 0.90, 0.94), step(0.0035, abs(bt - 0.0015))), 1.0 - smoothstep(0.0066, 0.0072, bt)); } }
  if (uPattern == 3) { float s = abs(lk.x - 0.5) * step(lk.x, 1.0) + step(1.0001, lk.x); vec3 w = cel(vec3(0.97, 0.96, 0.97), n, 0.60); col = mix(col, w, (1.0 - smoothstep(0.085, 0.088, s)) * step(y, 0.945)); col = mix(col, vec3(0.16, 0.14, 0.18), band(s, 0.020, 0.045) * step(y, 0.945)); col = mix(col, toS(cMain), band(s, 0.088, 0.104) * step(y, 0.945)); col = mix(col, w, band(lk.y, 0.0120, 0.0190)); }
  if (uPattern == 2) col = plaid(vec2(atan(r.x, r.z - 0.02) * 0.155, y), b, toS(cMain)) * clamp(dot(col, LUM) / max(dot(b, LUM), 0.02), 0.45, 1.12);
  return col; }

// lipstick, a mole and lasting pink cheeks
// gold flowers on a scroll along the wrist, p = (from the edge, across) in metres
float petals(vec2 p, float R) { float l = length(p), a = atan(p.y, p.x), e = R * (0.88 + 0.12 * cos(a * 8.0)); return step(l, e) * (1.0 - 0.45 * max(max(band(l, R * 0.32, R * 0.42), step(R * 0.42, l) * smoothstep(0.80, 0.96, -cos(a * 8.0))), band(l, e - 0.0010, e))); }
float scroll(vec2 p) { float g = 0.0; g = max(g, petals(p - vec2(0.046, -0.010), 0.0150)); g = max(g, petals(p - vec2(0.068, 0.006), 0.0125)); g = max(g, petals(p - vec2(0.088, -0.012), 0.0165)); g = max(g, petals(p - vec2(0.112, 0.004), 0.0130)); g = max(g, petals(p - vec2(0.133, -0.008), 0.0120)); g = max(g, petals(p - vec2(0.153, 0.002), 0.0090)); return g; }
vec3 castFace(vec3 o, vec3 r) {
  if (r.z < 0.0) return o; float w = 0.0145, t = clamp(1.0 - pow(abs(r.x) / w, 2.0), 0.0, 1.0), up = 0.0042 * sqrt(t) - 0.0010 * exp(-pow(r.x / 0.0030, 2.0)), y = r.y - 1.4415;
  float lip = step(0.001, t) * smoothstep(-(0.0056 + 0.0030 * uTone) * t - 0.0006, -(0.0056 + 0.0030 * uTone) * t + 0.0002, y) * (1.0 - smoothstep(up - 0.0004, up + 0.0004, y)); o = mix(o, toS(cLips) * mix(0.80, 1.0, step(y, 0.0)), lip * uLips * smoothstep(0.30, 0.55, dot(o, LUM)));
  if (uBrow[0].z > 0.0) { vec2 q = vec2(abs(r.x), r.y); vec3 hair = toS(cHair); o = mix(o, mix(vec3(0.20, 0.10, 0.10), hair, 0.38) * 0.80, stroke(uBrow[0], uBrow[1], uBrow[2], q)); if (uCrease[0].z > 0.0) o = mix(o, o * vec3(0.50, 0.30, 0.30), stroke(uCrease[0], uCrease[1], uCrease[2], q) * (1.0 - smoothstep(0.4, 0.9, r.x > 0.0 ? uShut.x : uShut.y))); float open = 1.0 - smoothstep(0.35, 0.75, r.x > 0.0 ? uShut.x : uShut.y); if (uWing[1].z > 0.0) o = mix(o, toS(cLips), 0.85 * mix(0.3, 1.0, open) * stroke(uWing[0], uWing[1], uWing[2], q)); if (uLidTone[1].z > 0.0) o = mix(o, toS(cLid), 0.9 * open * stroke(uLidTone[0], uLidTone[1], uLidTone[2], q)); if (uLash[1].z > 0.0) o = mix(o, vec3(0.07, 0.05, 0.05), open * stroke(uLash[0], uLash[1], uLash[2], q));      // drawn lash line with its tip, over a coloured lid
    if (uRidge[1].z > 0.0) { vec2 z = (r.xy - vec2(0.0, 1.4620)) / vec2(0.016, 0.018); o = mix(o, toS(cSkin), smoothstep(1.0, 0.8, dot(z, z))); } if (uRidge[1].z > 0.0) o = mix(o, o * vec3(0.55, 0.36, 0.34), stroke(uRidge[0], uRidge[1], uRidge[2], vec2(1.480 - r.y, r.x))); }      // one side of the nose: a line that runs down, so height and width change places
  if (uOh > 0.5) o = mix(o, vec3(0.20, 0.08, 0.09), step(abs(r.x), 0.0135) * band(r.y, 1.4387, 1.4421));
  if (uTeeth > 0.0 && uShut.z < 0.12) { float u = r.x / 0.0100, v = (0.0023 - 0.0006 * uTone) * (1.0 - u * u), g = step(abs(u), 1.0), yy = r.y - 1.4409 - 0.0004 * uTone; o = mix(o, vec3(0.30, 0.05, 0.07), g * step(abs(yy), v + 0.0004)); o = mix(o, vec3(0.985, 0.97, 0.97), g * step(abs(yy), v - 0.0002)); }
  if (uTone > 0.0) o = mix(o, vec3(1.0, 0.78, 0.74), 0.75 * uTone * uLips * edge(length((r.xy - vec2(0.0022, 1.4362)) / vec2(3.0, 1.0)) - 0.0008));      // light on the lower lip
  if (uInk > 0.0) { vec2 q = (vec2(abs(r.x), r.y) - vec2(0.0440, 1.5080)) / vec2(0.0270, 0.0115); o = mix(o, o * vec3(0.80, 0.63, 0.60), 0.42 * uInk * smoothstep(1.0, 0.35, length(q))); }      // eye shadow
  vec2 m = uMole > 0 ? uMoleAt : vec2(9.0); o = mix(o, vec3(0.24, 0.13, 0.12), 1.0 - smoothstep(0.0009, 0.0014, length(r.xy - m)));
  if (uTone > 0.0 && uLash[1].z <= 0.0) { float up2 = r.y - 1.5098 + (abs(r.x) - 0.0452) * (abs(r.x) - 0.0452) * 15.0, u2 = abs(r.x) - 0.0452; o = mix(o, vec3(0.07, 0.05, 0.05), uTone * (1.0 - smoothstep(0.35, 0.75, r.x > 0.0 ? uShut.x : uShut.y)) * band(up2, -0.006, -0.0012 + 0.05 * max(0.0, u2)) * step(-0.0175, u2) * step(u2, 0.0195)); }      // liner along the upper lid
  if (uTone > 0.0) { vec2 q = vec2(abs(r.x), r.y); o = mix(o, o * vec3(0.93, 0.60, 0.55), 0.50 * uTone * smoothstep(0.0050, 0.0, abs(length((q - vec2(0.047, 1.4925)) / vec2(1.45, 1.0)) - 0.0140)) * step(0.030, q.x)); }      // reddened lids all round the eye
  vec2 b = (vec2(abs(r.x), r.y) - vec2(0.040, 1.4640)) / (uInk > 0.5 ? vec2(0.034, 0.0125) : vec2(0.024, 0.0105)); return mix(o, o * vec3(1.0, 0.66, 0.67), uRosy * exp(-dot(b, b))); }

`;
