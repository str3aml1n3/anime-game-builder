// Paint rules for what the dating game's girls wear (GLSL, joined into paint.js). Same conventions: rest-pose coordinates in metres, sRGB colours,
// lk.x = 0 torso, 1 sleeve, 2 collar; lk.y = distance from the garment's nearest edge.
export const CAST_GLSL = /* glsl */`
uniform float uInk, uNeck; uniform int uPattern, uMole; uniform vec3 cLips; uniform float uLips, uRosy, uUnder, uNose, uTeeth; uniform vec3 uBrow[3], uCrease[3], uWing[3]; uniform vec2 uMoleAt; vec2 uv0;
float edge(float d);
// shadows and lights drawn on the skin itself (uInk): the neck under the chin, the thighs under a skirt, knees, a gleam on each thigh
vec3 skinInk(vec3 c, vec3 r, vec3 n, float leg) {
  if (uInk <= 0.0) return c; float ax = abs(r.x), y = r.y, f = step(0.0, r.z), s = 0.0, side = r.x < 0.0 ? -1.0 : 1.0; vec3 sh = c * (leg < 0.5 ? (uSlit > 0.5 ? vec3(0.78, 0.655, 0.685) : vec3(0.83, 0.68, 0.64)) : vec3(0.895, 0.77, 0.74));
  if (leg < 0.5) { s = uSlit > 0.5 ? step(1.30, y) * step(ax, 0.070) : edge(1.334 - 0.34 * r.x * step(0.0, r.x) + 0.10 * min(r.x, 0.0) + 0.006 * sin(r.x * 90.0) - y) * step(ax, 0.085); return mix(c, sh, uInk * s); }
  float x = ax - 0.088 - 0.02 * (y - 0.47); vec2 k = vec2(x * side, y - 0.470);
  s = edge(0.700 - 0.022 * sin(ax * 60.0 + side) - y); s = max(s, edge(ax - 0.040 - 0.018 * sin(y * 14.0)) * step(0.30, y));
  if (f > 0.5) { s = max(s, edge(abs(length((k - vec2(-0.004, 0.012)) / vec2(0.034, 0.030)) - 1.0) * 0.032 - 0.0035 * smoothstep(-0.2, 0.9, -(k.y - 0.012) / 0.030)) * step(k.y, 0.016)); }
  c = mix(c, sh, uInk * s); return mix(c, vec3(1.0, 0.985, 0.965), 0.9 * uInk * f * edge(length(vec2((x - 0.010) * 4.2, y - 0.655 - x * 0.5)) - 0.021)); }
// a stroke through three points, given as a curve over x; thick at each
float stroke(vec3 k[3], vec2 p) { float a = k[0].x, b = k[1].x, c = k[2].x, x = clamp(p.x, a, c), l0 = (x - b) * (x - c) / ((a - b) * (a - c)), l1 = (x - a) * (x - c) / ((b - a) * (b - c)), l2 = (x - a) * (x - b) / ((c - a) * (c - b)); float y = k[0].y * l0 + k[1].y * l1 + k[2].y * l2, w = max(0.0, x < b ? mix(k[0].z, k[1].z, (x - a) / (b - a)) : mix(k[1].z, k[2].z, (x - b) / (c - b))) * 0.5, sl = k[0].y * (2.0 * x - b - c) / ((a - b) * (a - c)) + k[1].y * (2.0 * x - a - c) / ((b - a) * (b - c)) + k[2].y * (2.0 * x - a - b) / ((c - a) * (c - b)); float d = length(vec2(p.x - x, (p.y - y) / sqrt(1.0 + sl * sl))), f = max(fwidth(p.y), 1e-5); return 1.0 - smoothstep(w - f * 0.6, w + f * 0.6, d); }
// tartan: two crossing sets of dark bands with thin light lines
vec3 plaid(vec2 p, vec3 a, vec3 b) {
  vec2 q = fract(p / 0.033); vec2 w = step(abs(q - 0.30), vec2(0.21)); vec3 c = mix(a, b, 0.74 * (w.x + w.y) * 0.5 + 0.30 * w.x * w.y);
  vec2 t = step(abs(q - 0.76), vec2(0.014, 0.012)) + step(abs(q - 0.30), vec2(0.010, 0.008)); return mix(c, vec3(0.93, 0.84, 0.66), 0.50 * min(1.0, t.x + t.y)); }
float edge(float d) { float w = clamp(fwidth(d) * 0.7, 0.0002, 0.004); return 1.0 - smoothstep(-w, w, d); }      // 1 inside
float dash(float v, float n) { return step(0.32, fract(v * n)); }
vec3 castTop(vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {
  vec3 b = toS(uStyle == 8 ? cJacket : cTop), ac = toS(cMain), wh = toS(cSecond), ink = b * tint(vec3(0.20, 0.17, 0.26)), d = b * tint(vec3(0.66, 0.62, 0.74)); float f = step(0.0, r.z), ax = abs(r.x), tor = step(lk.x, 0.5), y = r.y, e = lk.y, neck = tor * step(1.22, y), up = y - uHemY;
  vec3 col = cel(b, n, 0.42); float line = 0.0;
  if (uStyle == 5) {                             // the trims follow the cut itself, not distances stored per corner
    float hole = max(e, 0.0), ne; { ne = r.z < 0.0 ? 9.0 : max(0.0, 1.0); vec2 a = vec2(0.0, 1.264), p = vec2(ax, y); if (r.z >= 0.0) for (int i = 1; i < 11; i++) { float h = float(i) / 10.0; h *= h; vec2 b = vec2(0.074 * pow(h, 0.62), 1.264 + 0.085 * h), g = b - a; if (i == 10) g *= 1.5; ne = min(ne, length(p - a - g * clamp(dot(p - a, g) / dot(g, g), 0.0, 1.0))); a = b; } ne = min(ne, max(0.0, length(vec2(ax / 0.0792, min(0.0, y - 1.376) / 0.024)) - 1.0) * 0.059); e = min(e, ne); }
                               // basketball shirt: her left shoulder black, white side panels, red trim
    float left = smoothstep(-0.0006, 0.0006, r.x - 0.012 - max(0.0, 1.285 - y) * 1.7) * step(1.19, y); col = mix(col, cel(vec3(0.17, 0.16, 0.19), n, 0.42), left);
    float g = abs(atan(r.z - 0.030, ax)) * 0.13, w = 0.076 + 0.024 * cos((y - 0.90) * 15.0) - 1.3 * max(0.0, y - 1.232), low = step(y, 1.300) * step(0.0, w); d = mix(d, vec3(0.10, 0.09, 0.12), left); 
    col = mix(col, cel(vec3(0.97, 0.96, 0.97), n, 0.42), low * step(g, w)); col = mix(col, ac, low * band(g, w, w + 0.0060)); col = mix(col, vec3(0.16, 0.14, 0.18), low * band(g, w - 0.0110, w - 0.0045));
    vec2 q = (r.xy - vec2(-0.004, 1.128)) / 0.082; float P = 9.0; { vec2 g2 = q; float stem = max(abs(g2.x + 0.22) - 0.115, abs(g2.y - 0.5) - 0.5), foot = max(abs(g2.x + 0.22) - 0.21, abs(g2.y - 0.055) - 0.055), cap = max(abs(g2.x + 0.26) - 0.17, abs(g2.y - 0.945) - 0.055), bowl = abs(length(max(abs(vec2(g2.x - 0.02, g2.y - 0.70)) - vec2(0.12, 0.09), 0.0)) - 0.155) - 0.062; if (g2.x < -0.15) bowl = 9.0; P = min(min(stem, foot), min(cap, bowl)); }      // the letter on her chest
    if (r.z > 0.03) { col = mix(col, vec3(0.16, 0.14, 0.18), edge((P - 0.075) * 0.082)); col = mix(col, vec3(0.97, 0.96, 0.95), edge((P - 0.018) * 0.082)); }
    float red = max((1.0 - step(0.0125, ne)) * step(1.20, y), (1.0 - step(0.0095, hole)) * step(y, 1.300)) * (1.0 - left), pale = left * (1.0 - step(0.0125, hole)) * step(1.20, y); col = mix(col, ac, red); col = mix(col, cel(vec3(0.97, 0.96, 0.97), n, 0.42), pale); line = max(band(ne, 0.0125, 0.0138) * step(1.20, y) * (1.0 - left), band(hole, 0.0095, 0.0109) * step(1.20, y) * step(y, 1.300) * (1.0 - left)); line = max(line, 0.6 * left * band(ne, 0.0110, 0.0122)); line = max(line, band(up, 0.013, 0.0144));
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
  if (uStyle == 8 && lk.x > 1.5) { float k = lk.y * 12.0; vec3 c2 = cel(mix(b, vec3(1.0), 0.13), n, 0.45); return toL(mix(c2, ink, max(band(k, 3.86, 5.9), 0.0))); }      // collar and lapels, laid on in tops.js
  // blazer: lapels along the open front, collar, pockets, seams, cuff buttons
  float h = lk.x > 0.5 ? (uEnd - armT(r)) * 0.4393 : e, lw = 0.046 * smoothstep(1.075, 1.265, y) * (1.0 - 0.45 * smoothstep(1.305, 1.34, y)), lap = f * tor * step(e, lw), back = (1.0 - f) * tor * step(1.27, y) * step(e, 0.026);
  col = mix(col, cel(mix(b, vec3(1.0), 0.10), n, 0.55), max(lap, back)); line = max(f * tor * band(e, lw, lw + 0.0015) * step(1.080, y), (1.0 - f) * tor * step(1.27, y) * band(e, 0.026, 0.0275));
  line = max(line, lap * band(y - e * 0.55, 1.2705, 1.2722) * step(0.010, e));                                   // the notch
  float pk = f * tor * band(ax, 0.062, 0.118); line = max(line, pk * (band(up, 0.082, 0.0835) + band(up, 0.064, 0.0653))); line = max(line, f * tor * band(up, 0.0640, 0.0835) * (band(ax, 0.0607, 0.062) + band(ax, 0.118, 0.1193)));
  line = max(line, f * tor * band(ax, 0.0760, 0.0772) * band(y, 0.985, 1.19) * 0.7); line = max(line, (1.0 - f) * tor * max(band(ax, 0.0, 0.0008) * step(y, 1.33), band(ax, 0.070, 0.0714) * step(y, 1.25)));
  float bt = length(vec2(e - 0.020, y - 1.045)); line = max(line, f * tor * step(0.0, r.x) * band(bt, 0.0052, 0.0066)); if (f * tor * step(0.0, r.x) * step(bt, 0.0052) > 0.5) col = b * 0.42;
  if (lk.x > 0.5) line = max(line, step(0.0, -n.z) * 0.0 + band(h, 0.0260, 0.0272) * 0.6);
  return toL(mix(mix(col, d, clamp(line, 0.0, 1.0)), ink, 1.0 - smoothstep(0.0012, 0.0018, h))); }

// denim and sports trim over the plain shorts and trousers; col = the plain result (sRGB)
vec3 castBottom(vec3 col, vec3 r, vec3 n, vec2 lk) {
  vec3 b = toS(cBottom), gold = uPattern == 1 ? mix(b, vec3(0.80, 0.93, 0.97), 0.62) : mix(b, vec3(0.93, 0.82, 0.62), 0.62); float f = step(0.0, r.z), ax = abs(r.x), y = r.y;
  if (uPattern == 1) {
    col *= mix(1.0, 0.86, smoothstep(0.86, 0.70, y) * smoothstep(0.55, 0.66, y)) * mix(vec3(0.42, 0.52, 0.62), vec3(0.97, 0.98, 0.97), smoothstep(0.05, 0.92, abs(n.z)));      // darker down the thigh, as if shaded by hand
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
  if (uBrow[0].z > 0.0) { vec2 q = vec2(abs(r.x), r.y); vec3 hair = toS(cHair); o = mix(o, mix(vec3(0.20, 0.10, 0.10), hair, 0.38) * 0.80, stroke(uBrow, q)); if (uCrease[0].z > 0.0) o = mix(o, o * vec3(0.50, 0.30, 0.30), stroke(uCrease, q)); if (uWing[1].z > 0.0) o = mix(o, toS(cLips), 0.85 * stroke(uWing, q)); }
  if (uNose > 0.0) { vec2 q = r.xy - vec2(-0.0012, 1.4660); float h = 0.016 + 0.018 * uNose, w = 0.0045 + 0.0065 * uNose, t = clamp(q.y / h, 0.0, 1.0), wide = w * (t < 0.28 ? t / 0.28 : (1.0 - t) / 0.72), in_ = step(q.x, 0.0006 * uNose) * step(-wide, q.x) * step(0.0, q.y) * step(q.y, h); o = mix(o, o * vec3(0.82, 0.62, 0.58), min(1.0, uNose * 1.0) * in_); }
  if (uOh > 0.5) o = mix(o, vec3(0.20, 0.08, 0.09), step(abs(r.x), 0.0135) * band(r.y, 1.4387, 1.4421));
  if (uTeeth > 0.0) { float u = r.x / 0.0100, v = (0.0023 - 0.0006 * uTone) * (1.0 - u * u), g = step(abs(u), 1.0), yy = r.y - 1.4409 - 0.0004 * uTone; o = mix(o, vec3(0.30, 0.05, 0.07), g * step(abs(yy), v + 0.0004)); o = mix(o, vec3(0.985, 0.97, 0.97), g * step(abs(yy), v - 0.0002)); }
  if (uTone > 0.0) o = mix(o, vec3(1.0, 0.78, 0.74), 0.75 * uTone * uLips * edge(length((r.xy - vec2(0.0022, 1.4362)) / vec2(3.0, 1.0)) - 0.0008));      // light on the lower lip
  if (uInk > 0.0) { vec2 q = (vec2(abs(r.x), r.y) - vec2(0.0440, 1.5080)) / vec2(0.0270, 0.0115); o = mix(o, o * vec3(0.80, 0.63, 0.60), 0.42 * uInk * smoothstep(1.0, 0.35, length(q))); }      // eye shadow
  vec2 m = uMole > 0 ? uMoleAt : vec2(9.0); o = mix(o, vec3(0.24, 0.13, 0.12), 1.0 - smoothstep(0.0009, 0.0014, length(r.xy - m)));
  if (uTone > 0.0) { float up2 = r.y - 1.5098 + (abs(r.x) - 0.0452) * (abs(r.x) - 0.0452) * 15.0, u2 = abs(r.x) - 0.0452; o = mix(o, vec3(0.07, 0.05, 0.05), uTone * band(up2, -0.006, -0.0012 + 0.05 * max(0.0, u2)) * step(-0.0175, u2) * step(u2, 0.0195)); }      // liner along the upper lid
  if (uTone > 0.0) { vec2 q = vec2(abs(r.x), r.y); o = mix(o, o * vec3(0.93, 0.60, 0.55), 0.50 * uTone * smoothstep(0.0050, 0.0, abs(length((q - vec2(0.047, 1.4925)) / vec2(1.45, 1.0)) - 0.0140)) * step(0.030, q.x)); }      // reddened lids all round the eye
  vec2 b = (vec2(abs(r.x), r.y) - vec2(0.040, 1.4640)) / vec2(0.024, 0.0105); return mix(o, o * vec3(1.0, 0.66, 0.67), uRosy * exp(-dot(b, b))); }

// --- drawn folds: flat shadows with one clear edge, laid out by hand in rest coordinates like the shadows in the drawings ---
float wedge(vec2 p, vec2 a, vec2 b, float w, float bend) {      // a fold: wide at a, running out in a point at b
  vec2 d = b - a; float l = length(d), t = dot(p - a, d) / (l * l), o = (d.x * (p.y - a.y) - d.y * (p.x - a.x)) / l - bend * 4.0 * t * (1.0 - t); float h = w * (1.0 - t) * (0.75 + 0.25 * sin(t * 9.0));
  return t < 0.0 || t > 1.0 ? 0.0 : edge(abs(o + 0.3 * h) - h); }
float folds(vec3 r, vec3 n, float arm, vec2 lk) {
  float s = 0.0, ax = abs(r.x), y = r.y, f = step(0.0, r.z), side = r.x < 0.0 ? -1.0 : 1.0; vec2 p = vec2(ax, y);
  float turn = dot(n, normalize(vec3(-0.62, 0.22, 0.75 * (f * 2.0 - 1.0))));      // the side away from the light
  bool top = uKind == 11 && lk.x < 1.5 || uKind != 11 && uKind != 10 && uKind != 14;
  if (uKind == 11 && uStyle == 8 && lk.x > 1.5) return edge((turn - 0.02) * 0.05);
  if (uKind == 11 && uStyle == 7) {      // soft, wide patches instead of many small folds
    if (lk.x > 0.5) { vec2 d = vec2(ax, y) - vec2(0.126, 1.316); vec2 q = vec2(dot(d, vec2(0.4234, -0.9060)), dot(d, vec2(0.9060, 0.4234))); s = edge(q.y + 0.012 + 0.10 * (q.x - 0.12) - 0.012 * side); return s; }
    s = edge((turn - 0.10) * 0.05); if (f > 0.5) { vec2 c = abs(vec2(ax - 0.058 + 0.006 * side, y - 1.128 + 0.25 * (ax - 0.058))) - vec2(0.030, 0.034); s = max(s, edge(length(max(c, 0.0)) + min(max(c.x, c.y), 0.0) - 0.010)); s = max(s, wedge(p, vec2(0.128, 1.225), vec2(0.088 - 0.006 * side, 1.262), 0.0045, 0.003)); s = max(s, wedge(vec2(r.x, y), vec2(0.004, 1.082), vec2(-0.002, 1.140), 0.0026, 0.002)); s = max(s, wedge(p, vec2(0.112, 1.080), vec2(0.104, 1.150), 0.0060, 0.003)); }
    else { s = max(s, wedge(p, vec2(0.060, 1.080), vec2(0.040, 1.210), 0.0070, 0.004)); s = max(s, wedge(p, vec2(0.120, 1.240), vec2(0.050, 1.205), 0.0050, -0.004)); } return s; }
  if (top && (uKind != 11 || lk.x < 0.5)) {
    float wob = 0.10 * sin(y * 52.0 + 2.0 * sin(y * 23.0)) + 0.05 * sin(y * 131.0); s = mix(edge((turn + 0.04 + wob) * 0.05), smoothstep(0.16, -0.16, turn + 0.04 + 0.4 * wob), uTone); s *= 1.0 - smoothstep(1.275, 1.310, y) * smoothstep(0.075, 0.105, ax);      // none on the shoulder itself, it broke into teeth at the sleeve's seam
    if (f > 0.5) {
      float line = 1.146 - 2.1 * ax * exp(-ax * 24.0) * 0.35 + 3.4 * max(0.0, ax - 0.055) * max(0.0, ax - 0.055) * 2.0, deep = 0.017 + 0.010 * sin(ax * 70.0 + clamp(r.x / 0.03, -1.0, 1.0)) + 0.10 * max(0.0, ax - 0.05) + 0.010 * clamp(r.x / 0.03, -1.0, 1.0); if (uTone > 0.0 && uKind == 0) deep += 0.022 * uTone;
      if (uStyle == 4 && uKind == 11) { float arch = 1.176 - 9.0 * (ax - 0.060) * (ax - 0.060) + 0.004 * side; s = max(s, edge(y - arch) * step(1.050, y)); s *= 1.0 - wedge(vec2(r.x, y), vec2(-0.004, 1.134), vec2(0.062, 1.168), 0.0045, 0.004); }
      else s = max(s, edge(max(y - line, line - deep - y)) * step(0.01, uUnder));
      s = max(s, wedge(p, vec2(0.140, 1.262), vec2(0.072 + 0.008 * side, 1.243), 0.0055, 0.004)); s = max(s, wedge(p, vec2(0.140, 1.238), vec2(0.092 - 0.010 * side, 1.196), 0.0045, -0.004));
      s = max(s, wedge(p, vec2(0.125, 1.098), vec2(0.040 + 0.010 * side, 1.108 + 0.006 * side), 0.0050, -0.005)); s = max(s, wedge(p, vec2(0.128, 1.060), vec2(0.066 - 0.016 * side, 1.036), 0.0055, 0.004)); s = max(s, wedge(vec2(r.x, y), vec2(-0.014, 1.040), vec2(0.036, 1.092), 0.0035, 0.004));
    } else { s = max(s, wedge(p, vec2(0.130, 1.250), vec2(0.040, 1.222), 0.0055, -0.006)); s = max(s, wedge(p, vec2(0.120, 1.110), vec2(0.018, 1.085 + 0.006 * side), 0.0055, 0.005)); s = max(s, wedge(p, vec2(0.125, 1.060), vec2(0.040, 1.050), 0.0050, -0.004)); }
    float a = atan(r.x, r.z) * 0.13, up = y - uHemY - (uStyle == 6 || uStyle == 1 ? 0.034 : 0.0);      // gathered above the hem
    if (uKind == 11 && uStyle != 5 && uStyle != 8 && uStyle != 4 && up > 0.0) { float c = floor(a / 0.034), h = 0.022 + 0.045 * fract(sin(c * 12.99) * 43.7), q = (fract(a / 0.034) - 0.35 - 0.3 * fract(sin(c * 7.1) * 91.3)) * 0.034 + up * 0.40 * sin(c * 2.3); s = max(s, up < h ? edge(abs(q) - 0.0026 * (1.0 - up / h)) : 0.0); } }
  else if (uKind == 11 && lk.x < 1.5 && uStyle == 4) {      // hanging sleeves: long soft falls
    float k = fract(uv0.x * 2.0) * 9.0, c = floor(k), t = lk.y; float h = 0.14 + 0.20 * fract(sin(c * 5.3 + side) * 37.1); s = t < h && t > 0.011 ? edge((abs(fract(k) - 0.5) - 0.24 * (1.0 - t / h)) * 0.03) : 0.0; s = max(s, edge((turn - 0.05) * 0.05)); }
  else if (uKind == 11 && lk.x < 1.5) {      // sleeves: across the inside of the elbow and out of the armpit
    vec2 d = vec2(ax, y) - vec2(0.126, 1.316); vec2 q = vec2(dot(d, vec2(0.4234, -0.9060)), dot(d, vec2(0.9060, 0.4234))); float z = f * 2.0 - 1.0;
    s = edge(q.y + 0.016 + 0.006 * sin(q.x * 60.0) - 0.010 * side); s = max(s, wedge(q, vec2(0.030, -0.050), vec2(0.066, 0.022), 0.0060, 0.006 * z)); s = max(s, wedge(q, vec2(0.075, -0.045), vec2(0.108, 0.012), 0.0050, -0.005));
    s = max(s, wedge(q, vec2(0.205, -0.045), vec2(0.176 - 0.006 * z, 0.020), 0.0060, 0.004)); s = max(s, wedge(q, vec2(0.215, -0.045), vec2(0.232, 0.026), 0.0070, -0.005 * z)); s = max(s, wedge(q, vec2(0.236, -0.040), vec2(0.275, 0.014), 0.0050, 0.004));
    s = max(s, wedge(q, vec2(0.385, -0.030), vec2(0.340, 0.016), 0.0050, 0.004)); s = max(s, wedge(q, vec2(0.392, 0.030), vec2(0.360, -0.006), 0.0040, 0.003));  s *= smoothstep(0.045, 0.085, q.x); }
  else if (uKind == 10 || uKind == 14) {
    float wob = 0.09 * sin(y * 40.0 + 1.5 * sin(y * 17.0)); s = edge((turn - 0.02 + wob) * 0.05);
    if (uKind == 10 && uPattern == 1) { s = edge((turn - 0.02 + 0.5 * wob) * 0.05); if (f > 0.5) { s = max(s, wedge(p, vec2(0.150, 0.862), vec2(0.105, 0.850 + 0.006 * side), 0.0040, -0.003)); s = max(s, wedge(p, vec2(0.128, 0.500), vec2(0.070, 0.482), 0.0050, 0.004)); s = max(s, wedge(p, vec2(0.044, 0.470), vec2(0.096, 0.448), 0.0045, -0.003)); s = max(s, wedge(p, vec2(0.126, 0.150), vec2(0.066, 0.165), 0.0050, 0.004)); } else { s = max(s, wedge(p, vec2(0.010, 0.828), vec2(0.100, 0.842), 0.0050, -0.010)); s = max(s, wedge(p, vec2(0.046, 0.480), vec2(0.110, 0.470), 0.0050, 0.004)); } return s; }
    if (uKind == 10 && uBottom != 5) {
      if (f > 0.5) { s = max(s, wedge(p, vec2(0.006, 0.852), vec2(0.082, 0.884), 0.0055, 0.004)); s = max(s, wedge(p, vec2(0.010, 0.836), vec2(0.105, 0.846), 0.0050, 0.005)); s = max(s, wedge(p, vec2(0.150, 0.880), vec2(0.088, 0.862 + 0.008 * side), 0.0050, -0.003)); s = max(s, wedge(p, vec2(0.018, 0.800), vec2(0.070, 0.820), 0.0040, 0.003)); }
      else { s = max(s, wedge(p, vec2(0.010, 0.828), vec2(0.110, 0.842), 0.0060, -0.010)); }
      s = max(s, wedge(p, vec2(0.040, 0.520), vec2(0.105, 0.500 + 0.006 * side), 0.0060, -0.004)); s = max(s, wedge(p, vec2(0.130, 0.488), vec2(0.066, 0.470), 0.0060, 0.004)); s = max(s, wedge(p, vec2(0.044, 0.470), vec2(0.100, 0.444), 0.0050, -0.003)); s = max(s, wedge(p, vec2(0.128, 0.150), vec2(0.066, 0.165), 0.0060, 0.004)); s = max(s, wedge(p, vec2(0.046, 0.125), vec2(0.106, 0.130), 0.0055, 0.004)); }
    if (uKind == 10 && uBottom == 5) { s = max(s, wedge(p, vec2(0.155, 0.945), vec2(0.050 + 0.02 * side, 0.925), 0.0055, -0.004)); s = max(s, wedge(p, vec2(0.155, 0.900), vec2(0.075 - 0.02 * side, 0.868), 0.0055, 0.004)); s = max(s, wedge(p, vec2(0.150, 0.800), vec2(0.060, 0.822), 0.0050, 0.004)); } }
  if (uKind == 11 && uStyle != 4 && lk.x < 1.5) s *= lk.x > 0.5 ? smoothstep(0.50, 0.80, arm) : 1.0 - smoothstep(0.20, 0.50, arm);      // both sides of the sleeve's seam meet in the plain colour
  return s; }
// skin of the neck and chest: the jaw's shadow falls to one side, collar bones as two short lines
vec3 neckline(vec3 c, vec3 r, vec3 n) {
  if (r.y < 1.20) return c; vec2 p = vec2(abs(r.x), r.y); float s = edge(1.372 + 0.62 * r.x + 0.010 * sin(r.x * 60.0) - r.y) * smoothstep(1.310, 1.335, r.y) * smoothstep(0.085, 0.065, abs(r.x)); s = max(s, edge(1.400 - 0.075 * uNeck + 0.10 * abs(r.x) - r.y)) * smoothstep(-0.055, 0.000, r.z);
  float bone = max(wedge(p, vec2(0.012, 1.3390), vec2(0.082, 1.3560), 0.0016, -0.0050), 0.7 * wedge(p, vec2(0.010, 1.3400), vec2(0.022, 1.3720), 0.0012, 0.003));
  return c * mix(vec3(1.0), vec3(0.72, 0.40, 0.33), max(0.95 * s, 0.85 * bone) * uTone) * mix(vec3(1.0), mix(vec3(0.86, 0.70, 0.64), vec3(1.0), smoothstep(-0.30, 0.45, dot(n, vec3(-0.10, 0.45, 0.80)))), uTone); }
vec3 folded(vec3 c, vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {      // c is linear
  bool cami = uKind == 0 && uTop == 5 && r.y > 0.95 && arm < 0.5 && topMask(r, arm, 5) > 0.5; if (!(uKind == 11 || uKind == 10 || uKind == 14 && lk.x < 1.5 || cami)) return uTone > 0.0 && uKind == 0 && arm < 0.5 ? neckline(c, r, n) : c;
  uv0 = uv; c *= mix(vec3(1.0), mix(mix(vec3(0.50, 0.48, 0.47), vec3(0.74, 0.72, 0.71), smoothstep(0.55, 0.80, dot(c, LUM))), vec3(1.10), smoothstep(-0.50, 0.75, dot(n, vec3(-0.10, 0.60, 0.72)))), uTone);      // painted, not flat: a wash from light to shade
  if (uKind == 11 && uStyle == 6 && lk.x < 1.5) c *= mix(vec3(1.0), mix(vec3(0.42, 0.55, 0.36), vec3(1.12, 1.06, 1.0), smoothstep(1.03, 1.27, r.y)), uTone);
  if (uKind == 11 && uStyle == 4 && lk.x < 1.5) return c * mix(vec3(1.0), mix(vec3(0.54, 0.47, 0.64), vec3(0.42, 0.47, 0.60), smoothstep(0.35, 0.75, dot(c, LUM))), folds(r, n, arm, lk));
  if (uKind == 11 && uStyle == 7) return c * mix(vec3(1.0), vec3(0.60, 0.58, 0.58), folds(r, n, arm, lk)); if (uKind == 10 && uPattern == 1) return c * mix(vec3(1.0), vec3(0.42, 0.50, 0.60), folds(r, n, arm, lk));
  return c * mix(vec3(1.0), tint(mix(vec3(0.54, 0.47, 0.64), vec3(0.64, 0.62, 0.77), smoothstep(0.35, 0.75, dot(c, LUM)))), folds(r, n, arm, lk)); }
`;
