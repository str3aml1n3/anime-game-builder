// Paint rules for what the dating game's girls wear (GLSL, joined into paint.js). Same conventions: rest-pose coordinates in metres, sRGB colours,
// lk.x = 0 torso, 1 sleeve, 2 collar; lk.y = distance from the garment's nearest edge.
export const CAST_GLSL = /* glsl */`
uniform int uPattern, uMole; uniform vec3 cLips; uniform float uLips, uRosy, uNose, uTeeth; uniform vec3 uBrow[3], uCrease[3], uWing[3]; uniform vec2 uMoleAt;
// a stroke through three points, given as a curve over x; thick at each
float stroke(vec3 k[3], vec2 p) { float a = k[0].x, b = k[1].x, c = k[2].x, x = clamp(p.x, a, c), l0 = (x - b) * (x - c) / ((a - b) * (a - c)), l1 = (x - a) * (x - c) / ((b - a) * (b - c)), l2 = (x - a) * (x - b) / ((c - a) * (c - b)); float y = k[0].y * l0 + k[1].y * l1 + k[2].y * l2, w = max(0.0, x < b ? mix(k[0].z, k[1].z, (x - a) / (b - a)) : mix(k[1].z, k[2].z, (x - b) / (c - b))) * 0.5, sl = k[0].y * (2.0 * x - b - c) / ((a - b) * (a - c)) + k[1].y * (2.0 * x - a - c) / ((b - a) * (b - c)) + k[2].y * (2.0 * x - a - b) / ((c - a) * (c - b)); float d = length(vec2(p.x - x, (p.y - y) / sqrt(1.0 + sl * sl))), f = max(fwidth(p.y), 1e-5); return 1.0 - smoothstep(w - f * 0.6, w + f * 0.6, d); }
// tartan: two crossing sets of dark bands with thin light lines
vec3 plaid(vec2 p, vec3 a, vec3 b) {
  vec2 q = fract(p / 0.046); vec2 w = step(abs(q - 0.30), vec2(0.17)); vec3 c = mix(a, b, 0.62 * (w.x + w.y) * 0.5 + 0.30 * w.x * w.y);
  vec2 t = step(abs(q - 0.76), vec2(0.022)) + step(abs(q - 0.30), vec2(0.018)); return mix(c, mix(vec3(0.95, 0.86, 0.55), a, 0.35), 0.60 * min(1.0, t.x + t.y)); }
float dash(float v, float n) { return step(0.32, fract(v * n)); }
vec3 castTop(vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {
  vec3 b = toS(uStyle == 8 ? cJacket : cTop), ac = toS(cMain), wh = toS(cSecond), ink = b * vec3(0.20, 0.17, 0.26), d = b * vec3(0.66, 0.62, 0.74); float f = step(0.0, r.z), ax = abs(r.x), tor = step(lk.x, 0.5), y = r.y, e = lk.y, neck = tor * step(1.22, y), up = y - uHemY;
  vec3 col = cel(b, n, 0.42); float line = 0.0;
  if (uStyle == 5) {                             // the trims follow the cut itself, not distances stored per corner
    { float v = r.z < 0.0 ? 9.0 : (ax - max(0.0, y - 1.264) * 0.66) * 0.83 / 0.058 + max(0.0, 1.264 - y) * 0.55 / 0.058; e = max(0.0, min(e, min(length(vec2(ax / 0.0792, min(0.0, y - 1.376) / 0.024)) - 1.0, v) * 0.059)); }
                               // basketball shirt: her left shoulder black, white side panels, red trim
    float left = smoothstep(-0.0006, 0.0006, r.x - 0.030 - max(0.0, 1.315 - y) * 1.5) * step(1.20, y); col = mix(col, cel(vec3(0.17, 0.16, 0.19), n, 0.42), left);
    float g = abs(atan(r.z - 0.030, ax)) * 0.13, w = 0.050 + 0.022 * cos((y - 0.90) * 15.0) - 1.3 * max(0.0, y - 1.232), low = step(y, 1.300) * step(0.0, w); d = mix(d, vec3(0.10, 0.09, 0.12), left); vec3 trim = mix(ac, vec3(0.96), left);
    col = mix(col, cel(vec3(0.97, 0.96, 0.97), n, 0.42), low * step(g, w)); col = mix(col, ac, low * band(g, w, w + 0.0060)); col = mix(col, vec3(0.16, 0.14, 0.18), low * band(g, w - 0.0110, w - 0.0045));
    col = mix(col, trim, (1.0 - step(0.0095, e)) * step(1.20, y)); line = band(e, 0.0095, 0.0109) * step(1.20, y); line = max(line, band(up, 0.013, 0.0144));
    return toL(mix(mix(col, d, line), ink, 1.0 - smoothstep(0.0012, 0.0018, y > 1.20 ? e : up))); }
  if (uStyle == 6) {                             // knitted V-neck over a white shirt
    vec3 s = cel(wh, n, 0.42), sd = wh * vec3(0.72, 0.76, 0.82);
    if (lk.x > 1.5) return toL(mix(mix(cel(wh, n, 0.35), mix(b, wh, 0.35), band(e, 0.500, 0.520)), vec3(0.22, 0.24, 0.24), max(band(e, 0.574, 0.70), band(e, 0.30, 0.66) * (1.0 - step(0.0118, uv.x) * step(uv.x, 0.9782)))));
    if (lk.x > 0.5) { float c = (uEnd - armT(r)) * 0.4393; line = band(c, 0.0270, 0.0284) + 0.5 * step(c, 0.027) * step(0.66, fract(uv.x * 70.0)); return toL(mix(mix(col, d, line), ink, 1.0 - smoothstep(0.0012, 0.0018, c))); }
    float v = (ax - max(0.0, y - 1.262) * 0.62) * 0.85, open = f * step(1.262, y) * (1.0 - smoothstep(-0.0005, 0.0005, v)); float k = max(max(v, (1.262 - y) * 0.85), 0.0);
    float ribs = f * (1.0 - step(0.0105, k)) * step(1.24, y) * (1.0 - open), hem = 1.0 - step(0.034, up);
    line = max(0.55 * hem * step(0.66, fract(uv.x * 100.0)), band(up, 0.034, 0.0355)); line = max(line, ribs * step(0.66, fract(y * 190.0)) * 0.5); line = max(line, f * band(k, 0.0105, 0.0118) * step(1.24, y));
    line = max(line, 0.45 * tor * (1.0 - hem) * (1.0 - ribs) * band(abs(fract(ax / 0.030) - 0.5) * 0.030, 0.0000, 0.0006) * step(ax, 0.10));      // the knit's long ribs
    col = mix(mix(col, d, line), ink, 0.75 * f * (1.0 - open) * (1.0 - smoothstep(0.0009, 0.0014, k)) * step(1.255, y)); col = mix(col, mix(s, sd, step(ax, 0.0012) + band(ax, 0.0105, 0.0116)), open);
    return toL(mix(col, ink, 1.0 - smoothstep(0.0012, 0.0018, up))); }
  if (uStyle == 7) {                             // short boxy T-shirt with a V-neck
    float h = lk.x > 0.5 ? (uEnd - armT(r)) * 0.4393 : neck > 0.5 ? e : up; line = band(h, 0.0130, 0.0145);
    return toL(mix(mix(col, mix(d, ink, 0.4), line), ink, 1.0 - smoothstep(0.0012, 0.0018, h))); }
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
  vec3 b = toS(cBottom), gold = mix(b, vec3(0.93, 0.82, 0.62), 0.62); float f = step(0.0, r.z), ax = abs(r.x), y = r.y;
  if (uPattern == 1) {
    float fade = smoothstep(0.045, 0.0, abs(ax - 0.088)) * band(y, 0.30, 0.90) * smoothstep(0.30, 0.45, y) * smoothstep(0.90, 0.74, y); col = mix(col, mix(b, vec3(1.0), 0.32), 0.45 * fade); col *= 0.975 + 0.05 * step(0.5, fract((r.y + r.x * 0.6 + r.z) * 260.0));
    float st = band(abs(lk.x - 0.5), 0.017, 0.024) * step(y, 0.945) * step(lk.x, 1.0) * dash(y, 150.0); st = max(st, (band(y, 0.9425, 0.9437) + band(y, 0.9640, 0.9652)) * dash(atan(r.x, r.z), 24.0)); st = max(st, band(lk.y, 0.0150, 0.0162) * dash(atan(r.z, ax - 0.084), 9.0));
    float pd = dot(vec2(ax, y) - vec2(0.075, 0.950), normalize(vec2(0.055, 0.050))); st = max(st, f * band(pd, 0.0035, 0.0047) * band(y, 0.898, 0.942) * step(lk.x, 0.46) * dash(y, 150.0));
    st = max(st, f * (band(r.x, 0.0175, 0.0187) * band(y, 0.885, 0.942) + band(length(vec2(r.x, y - 0.885)), 0.0175, 0.0187) * step(y, 0.885) * step(0.0, r.x)) * dash(y + r.x, 150.0));
    vec2 p = vec2(ax - 0.066, y - 0.868); float box = max(abs(p.x) - 0.031, max(p.y - 0.036, -p.y - 0.032 + abs(p.x) * 0.45)), yoke = band(y - ax * 0.16, 0.9150, 0.9163); st = max(st, (1.0 - f) * max(max(band(box, -0.0008, 0.0006) + band(box, -0.0042, -0.0030) * dash(p.x + p.y, 150.0), yoke), band(p.y - abs(p.x) * -0.35, 0.010, 0.0112) * step(box, -0.004)));
    col = mix(col, gold, clamp(st, 0.0, 1.0) * 0.85); float bt = length(vec2(r.x, y - 0.9555)); if (f > 0.5) { col = mix(col, b * 0.3, 1.0 - smoothstep(0.0078, 0.0084, bt)); col = mix(col, toS(cGold) * 0.9 + 0.1, 1.0 - smoothstep(0.0066, 0.0072, bt)); } }
  if (uPattern == 3) { float s = abs(lk.x - 0.5) * step(lk.x, 1.0) + step(1.0001, lk.x); vec3 w = cel(vec3(0.97, 0.96, 0.97), n, 0.60); col = mix(col, w, (1.0 - smoothstep(0.085, 0.088, s)) * step(y, 0.945)); col = mix(col, vec3(0.16, 0.14, 0.18), band(s, 0.020, 0.045) * step(y, 0.945)); col = mix(col, toS(cMain), band(s, 0.088, 0.104) * step(y, 0.945)); col = mix(col, w, band(lk.y, 0.0120, 0.0190)); }
  if (uPattern == 2) col = plaid(vec2(atan(r.x, r.z - 0.02) * 0.155, y), b, toS(cMain)) * clamp(dot(col, LUM) / max(dot(b, LUM), 0.02), 0.45, 1.12);
  return col; }

// lipstick, a mole and lasting pink cheeks
vec3 castFace(vec3 o, vec3 r) {
  if (r.z < 0.0) return o; float w = 0.0145, t = clamp(1.0 - pow(abs(r.x) / w, 2.0), 0.0, 1.0), up = 0.0042 * sqrt(t) - 0.0010 * exp(-pow(r.x / 0.0030, 2.0)), y = r.y - 1.4415;
  float lip = step(0.001, t) * smoothstep(-0.0056 * t - 0.0006, -0.0056 * t + 0.0002, y) * (1.0 - smoothstep(up - 0.0004, up + 0.0004, y)); o = mix(o, toS(cLips) * mix(0.80, 1.0, step(y, 0.0)), lip * uLips * smoothstep(0.30, 0.55, dot(o, LUM)));
  if (uBrow[0].z > 0.0) { vec2 q = vec2(abs(r.x), r.y); vec3 hair = toS(cHair); o = mix(o, mix(vec3(0.20, 0.10, 0.10), hair, 0.38) * 0.80, stroke(uBrow, q)); if (uCrease[0].z > 0.0) o = mix(o, o * vec3(0.50, 0.30, 0.30), stroke(uCrease, q)); if (uWing[1].z > 0.0) o = mix(o, toS(cLips), 0.85 * stroke(uWing, q)); }
  if (uNose > 0.0) { vec2 q = r.xy - vec2(-0.0012, 1.4660); float h = 0.016 + 0.018 * uNose, w = 0.0045 + 0.0065 * uNose, t = clamp(q.y / h, 0.0, 1.0), wide = w * (t < 0.28 ? t / 0.28 : (1.0 - t) / 0.72), in_ = step(q.x, 0.0006 * uNose) * step(-wide, q.x) * step(0.0, q.y) * step(q.y, h); o = mix(o, o * vec3(0.82, 0.62, 0.58), min(1.0, uNose * 1.0) * in_); }
  if (uTeeth > 0.0) { float u = r.x / 0.0100, v = 0.0023 * (1.0 - u * u), g = step(abs(u), 1.0), yy = r.y - 1.4409; o = mix(o, vec3(0.30, 0.05, 0.07), g * step(abs(yy), v + 0.0004)); o = mix(o, vec3(0.985, 0.97, 0.97), g * step(abs(yy), v - 0.0002)); }
  vec2 m = uMole > 0 ? uMoleAt : vec2(9.0); o = mix(o, vec3(0.24, 0.13, 0.12), 1.0 - smoothstep(0.0009, 0.0014, length(r.xy - m)));
  vec2 b = (vec2(abs(r.x), r.y) - vec2(0.040, 1.4640)) / vec2(0.024, 0.0105); return mix(o, o * vec3(1.0, 0.66, 0.67), uRosy * exp(-dot(b, b))); }
`;
