// The last layer of the look: how cloth, leather, metal, hair and skin answer the light, a bright rim round her, the colours of the place on her, and one grade over the whole picture.
// Everything is worked out inside the shaders that are there anyway: no second picture, no textures to load. Shade itself still comes from the light alone (paint.js).
import * as THREE from 'three';

const c = (h) => new THREE.Color(h), v = (x, y, z) => new THREE.Vector3(x, y, z);
export const polish = {      // shared by figure, stool and places
  uPolish: { value: 1 }, cRim: { value: c('#ffffff') }, cAir: { value: v(1, 1, 1) }, uGrade: { value: new THREE.Vector4(1, 1, 0, 0.22) }, cDeep: { value: v(1, 1, 1) }, cHigh: { value: v(1, 1, 1) },      // uGrade: exposure, saturation, contrast, strength of the rim
};
// rim = colour of the light from behind and how strong, air = what the place does to her shaded side, grade = exposure, saturation, contrast, deep / high = tint of dark and light tones
const PLAIN = { rim: ['#ffffff', 0.34], air: [1, 1, 1], grade: [1, 1.04, 0.10], deep: [1, 1, 1], high: [1, 1, 1] };
const AIR = {
  bedroom: { rim: ['#ffe2bd', 0.40], air: [1.04, 0.98, 0.94], grade: [1, 1.05, 0.14], deep: [1.01, 0.98, 1.0], high: [1.0, 0.99, 0.965] },
  cafe: { rim: ['#ffd9a6', 0.44], air: [1.05, 0.97, 0.90], grade: [1, 1.05, 0.16], deep: [1.02, 0.98, 0.96], high: [1.0, 0.985, 0.95] },
  park: { rim: ['#fffbe0', 0.44], air: [0.96, 1.02, 1.03], grade: [1.0, 1.07, 0.16], deep: [0.97, 1.0, 1.03], high: [1.0, 0.995, 0.97] },
  blossom: { rim: ['#ffe9f2', 0.44], air: [1.03, 0.98, 1.03], grade: [1, 1.05, 0.12], deep: [1.0, 0.97, 1.03], high: [1.0, 0.985, 0.985] },
  beach: { rim: ['#fff6da', 0.50], air: [0.97, 1.02, 1.05], grade: [1.0, 1.08, 0.18], deep: [0.96, 1.0, 1.05], high: [1.0, 0.99, 0.96] },
  street: { rim: ['#ff9fd0', 0.85], air: [0.86, 0.84, 1.10], grade: [0.95, 1.08, 0.24], deep: [0.92, 0.92, 1.12], high: [1.0, 0.96, 0.98] },
  shrine: { rim: ['#fffbe6', 0.40], air: [0.97, 1.02, 0.99], grade: [1, 1.04, 0.14], deep: [0.97, 1.01, 1.01], high: [1.0, 0.99, 0.965] },
  stage: { rim: ['#8fd8ff', 0.95], air: [0.88, 0.80, 1.14], grade: [0.95, 1.10, 0.26], deep: [0.94, 0.90, 1.14], high: [1.0, 0.97, 1.0] },
  court: { rim: ['#fff3d2', 0.44], air: [0.99, 1.0, 1.03], grade: [1, 1.07, 0.17], deep: [0.97, 0.99, 1.04], high: [1.0, 0.99, 0.965] },
  office: { rim: ['#a9c4ff', 0.80], air: [0.88, 0.88, 1.08], grade: [0.96, 1.05, 0.22], deep: [0.93, 0.95, 1.10], high: [1.0, 0.975, 0.97] },
};
export function setAir(name) { const a = AIR[name] || PLAIN; polish.cRim.value.set(a.rim[0]); polish.cAir.value.set(...a.air); polish.uGrade.value.set(...a.grade, a.rim[1]); polish.cDeep.value.set(...a.deep); polish.cHigh.value.set(...a.high); }

// one grade for everything in the picture (linear colour in and out). Bright tones run softly into white instead of being cut off
export const GRADE_GLSL = /* glsl */`
uniform float uPolish; uniform vec4 uGrade; uniform vec3 cDeep, cHigh;
vec3 grade(vec3 c) { vec3 a = max(c, vec3(0.0)); c = sqrt(a * uGrade.x); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(vec3(0.0), mix(vec3(l), c, uGrade.y)); c = mix(c, c * c * (3.0 - 2.0 * min(c, vec3(1.0))), uGrade.z);
  c *= mix(cDeep, cHigh, smoothstep(0.10, 0.85, l)); vec3 o = max(c - 0.90, vec3(0.0)); c = min(c, vec3(0.90)) + o / (1.0 + o * 2.2); return mix(a, c * c, uPolish); }`;
// the same in script, for the plain colour behind everything
export function graded(col) { const g = polish.uGrade.value, p = polish.uPolish.value, a = [col.r, col.g, col.b]; let x = a.map((q) => Math.sqrt(q * g.x)); const l = x[0] * 0.2126 + x[1] * 0.7152 + x[2] * 0.0722, k = Math.min(1, Math.max(0, (l - 0.10) / 0.75)), s = k * k * (3 - 2 * k), D = polish.cDeep.value.toArray(), H = polish.cHigh.value.toArray();
  x = x.map((q, i) => { q = Math.max(0, l + (q - l) * g.y); q += (q * q * (3 - 2 * Math.min(q, 1)) - q) * g.z; q *= D[i] + (H[i] - D[i]) * s; const o = Math.max(q - 0.90, 0); q = Math.min(q, 0.90) + o / (1 + o * 2.2); return a[i] + (q * q - a[i]) * p; }); return new THREE.Color(...x); }

// figure only. Needs gLit and gN from shadeOf()
export const POLISH_GLSL = /* glsl */`
uniform vec3 cRim, cAir;
// fine cloth: height of the thread at a point (metres on the cloth). 1 knit, 2 twill, 3 plain weave
float thread(vec2 q, float t) {
  if (t < 1.5) { float x = q.x * 230.0, f = abs(fract(x) - 0.5); return (0.5 + 0.5 * sin(6.2832 * (q.y * 210.0 + f * 0.9))) * (1.0 - 2.6 * f * f); }
  if (t < 2.5) return 0.5 + 0.5 * sin(6.2832 * (q.x * 0.8 + q.y) * 380.0);
  return 0.5 + 0.5 * sin(q.x * 3300.0) * sin(q.y * 3300.0); }
float cloth(vec3 r, vec3 rn, float arm, float t) {      // light and dark side of each thread, gone before it is finer than the picture
  vec3 a = abs(rn); vec2 q = a.z > a.x ? r.xy : r.zy, l = a.z > a.x ? vec2(uLight.x, uLight.y) : vec2(uLight.z, uLight.y);
  if (arm > 0.5) { vec2 d = vec2(0.423, -0.906); q = vec2(abs(r.x), r.y); q = vec2(q.x * d.y - q.y * d.x, dot(q, d)); a = vec3(0.0, 0.0, 1.0); }
  float fine = t < 1.5 ? 230.0 : t < 2.5 ? 480.0 : 525.0, px = length(fwidth(q)) * fine, near = (1.0 - smoothstep(0.16, 0.30, px)) * smoothstep(0.02, 0.16, abs(a.x - a.z)) * (1.0 - smoothstep(0.75, 0.92, a.y)); if (near <= 0.0) return 0.0;
  return near * (thread(q, t) - thread(q + normalize(l) * 0.28 / fine, t)); }
float glint(vec3 n, vec3 e, float p) { return pow(max(dot(n, normalize(uLight + e)), 0.0), p); }
// c = shaded colour, base = its own colour, n = normal, e = towards the eye
vec3 finish(vec3 c, vec3 base, vec3 n, vec3 e, vec3 raw) {
  float hair = uKind == 1 || uKind == 4 ? 1.0 : 0.0, f = (1.0 - max(dot(n, e), 0.0)) * smoothstep(-0.30, -0.04, dot(n, e))/* not on the inside of an open jacket */, sh = 1.0 - gLit, lum = dot(base, vec3(0.2126, 0.7152, 0.0722)); vec3 was = c;
  bool foot = uKind == 12 && vLock.x > 2.5 && vLock.x < 3.5, own = uKind == 0 || uKind == 6 || uKind == 7 || uKind == 5 || foot; float skin = own ? smoothstep(0.02, 0.10, base.r - base.b) * smoothstep(0.35, 0.60, lum) : 0.0;
  c *= mix(vec3(1.0), cAir, 0.25 + 0.75 * sh);      // the place colours her, most of all where the light does not reach
  if (skin > 0.0) {      // light goes a little way into skin: red where light turns into shade, and thin parts (ears, fingers) glow at their edge
    float edge = 4.0 * gLit * sh, thin = uKind == 6 ? 1.0 : uKind == 7 ? smoothstep(0.066, 0.074, abs(vRest.x)) : 0.35;
    c = mix(c, c * vec3(1.10, 0.80, 0.74), 0.55 * edge * skin); c += vec3(0.20, 0.045, 0.02) * skin * sh * thin * smoothstep(0.35, 0.95, f) * 0.8; }
  float weave = 0.0;
  if (uKind == 11) weave = uStyle == 6 || uStyle == 11 ? 1.0 : uStyle == 8 || uStyle == 2 ? 2.0 : 3.0;
  if (uKind == 10) weave = uBottom == 3 || uBottom == 5 ? 2.0 : 3.0;
  if (uKind == 9 || uKind == 14 || uKind == 15) weave = 3.0;
  if (uKind == 0 && skin < 0.5 && topMask(vRest, vArm, uTop) > 0.5) weave = uTop == 3 ? 1.0 : 3.0;
  if (weave > 0.0) { c *= 1.0 + (1.0 - gBare) * cloth(vRest, vRestN, vArm, weave) * (weave < 1.5 ? 0.17 : 0.13) * (0.55 + 0.45 * gLit); c += base * 0.16 * pow(f, 3.0); }      // threads up close, soft bloom of cloth seen along its surface
  if (hair > 0.5) {      // a soft gleam that runs over the hair as she or the camera turns, on top of the drawn belt of light
    vec3 t = normalize(vec3(0.0, -1.0, 0.0) + n * n.y), h = normalize(uLight + e); float s = dot(t, h), k = pow(sqrt(max(0.0, 1.0 - s * s)), 70.0) * smoothstep(0.0, 0.35, dot(n, h)), a = atan(vRest.x, vRest.z - 0.01); float line = 0.55 + 0.45 * sin(a * 63.0 + sin(a * 23.0) * 2.0);
    c += (base * 0.75 + 0.06) * k * line * gLit * 0.30; }
  if (uKind == 12 && !foot || uKind == 13 || uKind == 5 && skin < 0.5 && uLeg == 0) c += (base * 0.5 + 0.10) * smoothstep(0.35, 0.75, glint(n, e, 34.0)) * (0.25 + 0.75 * gLit) * 0.55;      // leather
  if (uKind == 3 || uKind == 13) { float gold = smoothstep(0.985, 0.996, dot(normalize(base + 1e-4), normalize(cGold))) * smoothstep(0.05, 0.12, base.r - base.b); vec3 r = reflect(-e, n); float sky = smoothstep(-0.10, 0.05, r.y) * (1.0 - smoothstep(0.30, 0.75, r.y)); c = mix(c, c * (0.72 + 0.55 * sky) + vec3(1.0, 0.92, 0.70) * smoothstep(0.45, 0.8, glint(n, e, 40.0)) * 0.7, gold); }      // metal mirrors a bright band above the horizon
  // hair takes the edge of each strand: its light is worked out as one sheet, and along that the rim washed whole strands out
  // loose tops curve so slowly that the edge became a grey belt three fingers wide: a narrower one there, and none in the armpit, where it caught on every crease
  // light from behind: a crisp edge, brighter towards the top and on the side away from the room's light
  vec3 vn = normalize((viewMatrix * vec4(n, 0.0)).xyz), vl = (viewMatrix * vec4(uLight, 0.0)).xyz; float side = clamp(0.45 + 0.45 * vn.y - 0.55 * sign(vl.x) * vn.x, 0.0, 1.0), w = (hair > 0.5 ? smoothstep(0.60, 0.80, 1.0 - abs(dot(raw, e))) * smoothstep(-0.05, 0.20, dot(n, e)) * (uKind == 1 ? 0.8 : 0.45) : uKind == 11 ? smoothstep(0.72, 0.86, f) * smoothstep(0.035, 0.085, length((vec3(abs(vRest.x), vRest.yz) - vec3(0.122, 1.190, 0.02)) * vec3(1.0, 0.6, 0.6))) : smoothstep(0.58, 0.74, f)) * side * uGrade.w * mix(1.0, 0.55, skin);
  c += cRim * (0.35 + 0.65 * sqrt(base)) * w * (1.0 - 0.75 * clamp(c, 0.0, 1.0));
  return mix(was, c, uPolish); }`;
