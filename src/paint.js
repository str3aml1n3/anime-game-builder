// One shader paints every part of a character. The drawn atlas stays the source of the look; colours are swapped by what a
// pixel *is* (violet cloth, white cloth, gold, skin), and garments the drawing does not have are painted by rule in rest-pose
// coordinates, so they follow the body whatever its proportions or pose. The same GLSL bakes a new atlas for the GLB export.
import { SOLE_GLSL } from './soles.js';
import * as THREE from 'three';
import { CAST_GLSL } from './castPaint.js';

import { polish, GRADE_GLSL, POLISH_GLSL } from './polish.js';
export const KIND = { skin: 0, hair: 1, eyes: 2, cloth: 3, lock: 4, leg: 5, glove: 6, head: 7, solid: 8, skirt: 9, pants: 10, top: 11, shoe: 12, belt: 13, hakama: 14, pleat: 15 };
export const PART_KIND = { body: 0, glove: 6, bow: 3, trim: 3, stage: 3, legR: 5, legL: 5, cuffR: 3, cuffL: 3, skirt: 9, tulle: 9, charms: 3, cap: 1, fringe: 1, tail: 1, loose: 1, crown: 3, braces: 3, head: 7, eyes: 2, lash: 8, mouth: 8 };
export const TOPS = ['hers', 'crop', 'tee', 'sweater', 'bodysuit', 'cami', 'vest'];      // vest: plain cloth under a short or sleeveless shirt
export const LEGS = ['boots', 'knee', 'thighsocks', 'kneesocks', 'tights', 'bare', 'tabi'];
export const BOTTOMS = ['skirt', 'long', 'shorts', 'trousers', 'hoops', 'pencil', 'hakama', 'andon'];

const c = (h) => new THREE.Color(h);       // sRGB hex -> linear working colour
export const shared = { ...polish,                      // one set of uniforms for the whole figure
  cHair: { value: c('#7a48b0') }, cHairTip: { value: c('#7a48b0') }, cEye: { value: c('#9a5fc4') }, cSkin: { value: c('#ffe6dc') },
  cMain: { value: c('#4c1f8f') }, cCord: { value: c('#eef1f5') }, cLead: { value: c('#2b2a30') }, cWood: { value: c('#ecc9a0') }, cPencil: { value: c('#f0a030') }, cSteel: { value: c('#c9cbd2') }, cRubber: { value: c('#e88f9d') }, cSecond: { value: c('#ffffff') }, cGold: { value: c('#e8b647') }, cTop: { value: c('#f7f7fb') }, cLeg: { value: c('#4c1f8f') }, cShoe: { value: c('#4c1f8f') }, cBottom: { value: c('#6a38c4') }, cJacket: { value: c('#3a4560') }, cBelt: { value: c('#5a3a28') }, cNail: { value: c('#b3171c') }, uNails: { value: 0 }, cGlass: { value: c('#22232b') }, cLips: { value: c('#d9827f') }, uLips: { value: 0 }, uRosy: { value: 0 }, uMole: { value: 0 }, uPattern: { value: 0 }, uWrist: { value: 0 }, uNet: { value: 0 }, uMesh: { value: 1 }, cNet: { value: c('#1d1922') }, uPlain: { value: 0 }, uTip: { value: new THREE.Vector2(0.85, 1.42) },
  uSeat: { value: 0 }, uHole: { value: Array.from({ length: 24 }, () => new THREE.Vector3(0, 9, 0)) }, uHemY: { value: 0.9 }, uEnd: { value: 1 }, uTop: { value: 0 }, uLeg: { value: 0 }, uBottom: { value: 0 }, uGlove: { value: 1 }, uShoe: { value: 0 }, uSock: { value: 0 }, cStrap: { value: c('#c80f16') }, uSlit: { value: 0 }, uTorso: { value: null }, uFrom: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uBack: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uCapsA: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.01)) }, uCapsB: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.01)) }, uSoft: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uLook: { value: new THREE.Vector2() }, uIris: { value: 1 }, uBlush: { value: 0 }, uKeep: { value: new THREE.Vector4(1, 1, 1, 1) }, uFringe: { value: 0 }, uCap: { value: 0 },
  uSway: { value: new THREE.Vector3() }, uHip: { value: new THREE.Vector3() }, uSwirl: { value: 0 }, uFall: { value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)] }, uLevels: { value: [new THREE.Vector3(0.4234, 0.9060, 0), new THREE.Vector3(0.4234, 0.9060, 0)] },
  uArmA: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uArmB: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uArmN: { value: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)] },      // upper arms: shoulder + radius, elbow, the way hair gives way
  uLight: { value: new THREE.Vector3(0.56, 0.70, 0.56).normalize() }, uShade: { value: 1 }, uPass: { value: 0 }, uCast: { value: 0 }, uShadowPx: { value: 1 / 2048 }, uCastM: { value: new THREE.Matrix4() }, tCast: { value: null }, uFace: { value: new THREE.Vector3(0, 1.5, 0) }, uUnder: { value: 0 }, uBrow: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, uWing: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, uCrease: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, uLash: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, uLidTone: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, uRidge: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 9, 0)) }, cLid: { value: c('#1f6a22') }, uMoleAt: { value: new THREE.Vector2(-0.049, 1.47) }, uNose: { value: 0 }, uTeeth: { value: 0 }, uShut: { value: new THREE.Vector3() }, uInk: { value: 0 }, uOh: { value: 0 }, uStyle0: { value: -1 }, uTone: { value: 0 }, uThin: { value: 0 }, cEyeLow: { value: c('#ffffff') }, uEyeMix: { value: 0 }, uCalm: { value: 1 },
};

const FUNCS = /* glsl */`
uniform vec3 cHair, cHairTip, cEye, cSkin, cMain, cSecond, cGold, cTop, cLeg, cShoe, cBottom, cJacket, cBelt;
uniform float uBlush, uSlit, uIris; uniform vec2 uLook; uniform int uSock; uniform vec3 cStrap; uniform vec4 uKeep; uniform int uFringe, uTop, uLeg, uBottom, uGlove, uShoe;
float gBare = 0.0;      // 1 = skin drawn on a garment (between the open buttons of a collar): lit as skin, no threads
uniform vec3 uLevels[2];
#define uLevel (vRest.x > 0.0 ? uLevels[0] : uLevels[1])
uniform int uStyle0; uniform float uOh; uniform sampler2D map;
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
uniform float uTone; vec3 tint(vec3 m) { return mix(m, dot(m, LUM) * vec3(1.03, 1.0, 0.985), uTone); }      // shadows: Mira's drawing has violet ones, others warm grey
vec3 toS(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toL(vec3 c) { return mix(c / 12.92, pow((max(c, vec3(0.0)) + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 hsv(vec3 c) { vec4 K = vec4(0., -1./3., 2./3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-6)), d / (q.x + 1e-6), q.x); }
// shadows on skin: peach where a girl is painted in warm tones
vec3 flesh(vec3 m) { return mix(tint(m), vec3(0.93, 0.745, 0.665), uTone); }
// keep the drawing's light and dark, change the colour: works on sRGB values, like a painter's colour layer
vec3 swap(vec3 px, vec3 was, vec3 want) {
  float l = dot(px, LUM) / max(dot(was, LUM), 0.02); vec3 dark = want * mix(vec3(0.62, 0.55, 0.74), vec3(1.0), clamp(l, 0.0, 1.0)) * clamp(l, 0.0, 1.0);
  return l < 1.0 ? dark : mix(want, vec3(1.0), clamp((l - 1.0) * 0.55, 0.0, 0.85)); }
vec3 cel(vec3 col, vec3 n, float soft) {          // one flat colour: shade comes from the light alone (shadeOf below)
  return col; }
// thin lines of an irregular net, one mesh about 1 wide
float net(vec2 p) { vec2 g = floor(p); float a = 9.0, b = 9.0; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = g + vec2(float(i), float(j)), h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); float d = length(c + 0.15 + 0.7 * h - p); if (d < a) { b = a; a = d; } else b = min(b, d); } return 1.0 - smoothstep(0.035, 0.085, b - a); }
float band(float v, float a, float b) { return smoothstep(a - 0.0012, a + 0.0012, v) * (1.0 - smoothstep(b - 0.0012, b + 0.0012, v)); }

// 0 where the top leaves skin, 1 where it covers; t = how far along the arm (0 shoulder .. 1 wrist)
float armT(vec3 r) { vec2 a = vec2(0.126, 1.316), d = vec2(0.186, -0.398); return dot(vec2(abs(r.x), r.y) - a, d) / dot(d, d); }
// the dark lines of a ribbed hem (n of them round her) or cuff (round the arm). From the place itself, not from uv: a corner's uv is from before the cloth was evened out, and every rib wobbled
float ribbed(vec3 r, float cuff, float n) {
  vec2 q = cuff > 0.5 ? vec2(dot(vec2(abs(r.x) - 0.126, r.y - 1.316), vec2(0.9060, 0.4234)), r.z + 0.0165) : vec2(r.x / 1.15, r.z - 0.030); float a = atan(q.x, q.y) / 6.2831853, w = clamp(min(fwidth(a), fwidth(fract(a))) * n, 0.02, 0.5);
  return smoothstep(0.33 + w, 0.33 - w, abs(fract(a * n) - 0.5) * 2.0) * (1.0 - smoothstep(0.35, 0.5, w)) + 0.33 * smoothstep(0.35, 0.5, w); }
vec2 topEdges(int top) { return top == 1 ? vec2(1.085, 0.30) : top == 2 ? vec2(0.90, 0.36) : top == 3 ? vec2(0.90, 0.985) : top == 5 ? vec2(0.90, -1.0) : top == 6 ? vec2(1.10, -1.0) : vec2(0.80, -1.0); }
float camiTop(vec3 r) { return 1.2540 + 0.018 * smoothstep(0.020, 0.085, abs(r.x)) + 0.014 * smoothstep(0.02, -0.03, r.z); }
float topMask(vec3 r, float arm, int top) {
  if (top == 0) return 0.0; vec2 e = topEdges(top); float t = armT(r);
  if (top == 6) return (1.0 - step(0.5, arm)) * band(r.y, 1.100, 1.250);
  if (top == 5) return (1.0 - step(0.5, arm)) * step(e.x, r.y) * max(1.0 - smoothstep(-0.0005, 0.0005, r.y - camiTop(r) - 0.0022 * abs(sin(atan(r.x, r.z) * 24.0))), band(abs(r.x), 0.0775, 0.0830));
  float torso = band(r.y, e.x, top == 4 ? 1.385 : top == 3 ? 1.40 : 1.405);
  if (top < 4 && top != 3) torso *= smoothstep(-0.0015, 0.0015, length(vec2(r.x / 0.072, (r.y - 1.372) / 0.052)) - 1.0);     // round neck
  if (top == 4) return torso * (1.0 - smoothstep(0.139, 0.142, abs(r.x) + max(0.0, r.y - 1.235) * 0.50)) * (1.0 - step(0.5, arm));
  return arm > 0.5 ? 1.0 - smoothstep(e.y - 0.004, e.y + 0.004, t) : torso; }
float legMask(float y, int leg) { return leg == 1 ? 1.0 - smoothstep(0.468, 0.470, y) : leg == 2 ? 1.0 - smoothstep(0.700, 0.702, y) : leg == 3 ? 1.0 - smoothstep(0.440, 0.442, y) : leg == 4 ? 1.0 : leg == 6 ? 1.0 - smoothstep(0.199, 0.201, y) : 0.0; }

// embroidered chrysanthemums: rings of petals round scattered centres, 1 = gold
float uFlower(vec2 p) { float g = 0.0; for (int i = 0; i < 9; i++) { float k = float(i); vec2 c = vec2(mod(k * 0.0137, 0.052) - 0.026, mod(k * 0.0291, 0.18) - 0.09); if (i < 3) c = vec2(k * 0.017 - 0.017, 0.016 - k * 0.018); vec2 d = p - c; float l = length(d), a = atan(d.y, d.x), R = 0.0125 + 0.004 * fract(k * 0.37), e = R * (0.88 + 0.12 * cos(a * 8.0)); float in_ = step(l, e); g = mix(g, 1.0 - 0.85 * max(band(l, R * 0.34, R * 0.44), step(R * 0.44, l) * smoothstep(0.80, 0.96, cos(a * 8.0 + 3.14159)) ) * 0.55, in_); g *= 1.0 - 0.45 * band(l, e - 0.0009, e); } return g; }
uniform float uHemY, uEnd; float uGap(float y) { return 0.034 + 0.030 * smoothstep(1.10, 1.34, y); }      // same opening as tops.js
uniform int uWrist, uPlain, uNails; uniform vec3 cNail; uniform vec2 uTip;
${CAST_GLSL}
// an eye, drawn from the rest position alone, so it stays sharp at any distance: white, iris with rays and rim, pupil, the lid's shadow, two highlights
float soft(float e, float v) { float w = max(fwidth(v), 1e-4); return 1.0 - smoothstep(e - w, e + w, v); }
uniform vec3 cEyeLow; uniform float uEyeMix, uCalm;      // uCalm: the iris as in Mira's drawing, a soft run from dark to light with a small pupil
vec3 eyeball(vec3 r) {      // in layers, from the back: white, rim, iris in flat bands with fine rays, pupil, the lid's shade over all of it, lights
  float s = r.x < 0.0 ? -1.0 : 1.0; vec2 p = vec2(abs(r.x), r.y); float lid = 1.5098 - (p.x - 0.0452) * (p.x - 0.0452) * 15.0 - r.y;
  vec3 e = toS(cEye), rim = e * e * vec3(0.30, 0.22, 0.30) + vec3(0.050, 0.018, 0.045), b0 = e * e * vec3(0.62, 0.50, 0.66) + e * vec3(0.12, 0.08, 0.16), b1 = e * vec3(0.80, 0.74, 0.86), b2 = mix(e * 1.30, vec3(1.0, 0.93, 0.95), 0.16), b3 = mix(e * 1.35, vec3(1.0, 0.95, 0.97), 0.52);
  if (uEyeMix > 0.0) { vec3 lo = toS(cEyeLow); b1 = mix(b1, mix(e, lo, 0.30), uEyeMix); b2 = mix(b2, mix(e, lo, 0.72), uEyeMix); b3 = mix(b3, lo * 1.04, uEyeMix); }      // drawn irises run from a dark upper to a light lower colour
  b0 = mix(b0, e * vec3(0.62, 0.56, 0.78), uCalm); b1 = mix(b1, e * vec3(0.95, 0.92, 0.98), uCalm); b2 = mix(b2, mix(e * 1.32, vec3(1.0, 0.94, 1.0), 0.30), uCalm); b3 = mix(b3, mix(e * 1.30, vec3(1.0, 0.95, 1.0), 0.62), uCalm);
  vec3 c = mix(vec3(0.992, 0.988, 0.995), vec3(0.93, 0.88, 0.92), smoothstep(mix(0.018, 0.0115, uTone), mix(0.027, 0.0185, uTone), abs(p.x - 0.0445)));
  vec2 d = (p - vec2(0.0454 - 0.0009 * uCalm, 1.4924) - vec2(uLook.x * s, uLook.y)) / (vec2(0.0143, 0.0160) * uIris), q = vec2(d.x * s, d.y); float l = pow(pow(abs(d.x), 2.2) + pow(abs(d.y), 2.2), 1.0 / 2.2), a = atan(q.x, -q.y);
  // bands: each a rounder pool of light lying lower in the eye, its upper edge ragged by the rays
  float ray = sin(a * 26.0 + 2.2 * sin(a * 5.0)), fine = sin(a * 57.0 + 1.3 * sin(a * 9.0)), rag = (0.035 * ray + 0.018 * fine) * (1.0 - 0.45 * uCalm);
  vec3 i = b0; i = mix(i, b1, soft(1.0, length((q - vec2(0.0, -0.98)) / vec2(1.50, 1.18)) + rag * 0.7)); i = mix(i, b2, soft(1.0, length((q - vec2(0.0, -1.04)) / vec2(1.22, 0.92)) + rag)); i = mix(i, b3, soft(1.0, length((q - vec2(0.0, -1.10)) / vec2(0.92, 0.60)) + rag * 0.8));
  float ring = smoothstep(0.36, 0.50, l) * (1.0 - smoothstep(0.74, 0.90, l)); i = mix(i, i * 1.22 + 0.03, 0.30 * ring * smoothstep(0.35, 0.95, ray)); i = mix(i, i * 0.80, 0.26 * ring * smoothstep(0.45, 1.0, fine));
  float pu = length((q - vec2(0.0, 0.03 - 0.05 * uCalm)) / mix(vec2(0.29, 0.37), vec2(0.21, 0.27), uCalm)); i = mix(i, b0 * 0.85, 0.7 * (1.0 - smoothstep(1.0, 1.42, pu))); i = mix(i, mix(rim * 0.62, rim * 1.15, uCalm), 1.0 - smoothstep(0.86 - 0.2 * uCalm, 1.10 + 0.1 * uCalm, pu)); i = mix(i, e * 0.62, 0.55 * (1.0 - smoothstep(0.75, 1.0, pu)) * smoothstep(0.0, 1.0, -(q.y - 0.03) / 0.43));
  i = mix(i, rim, soft(0.0, 0.885 + 0.03 * uCalm - l + 0.012 * ray)); i = mix(i, b2, 0.50 * soft(0.030, abs(l - 0.835)) * smoothstep(0.10, 0.75, -d.y));      // the rim, thicker above, and light caught inside it below
  i = mix(i, rim, soft(0.0, 0.80 - l) * smoothstep(0.25, 0.75, d.y)); c = mix(c, i, soft(1.0, l));
  c = mix(c, rim, uCalm * soft(1.0, l) * (1.0 - smoothstep(0.0009, 0.0015, p.y - 1.4797 - 6.5 * (p.x - 0.0445) * (p.x - 0.0445))));      // the line under the iris
  float shade = 1.0 - smoothstep(0.0056, 0.0066, lid - 0.0012 * smoothstep(0.010, 0.0, abs(p.x - 0.0454))); c *= mix(vec3(1.0), mix(mix(vec3(0.70, 0.64, 0.82), vec3(0.62, 0.55, 0.74), soft(1.0, l)), vec3(0.34, 0.52, 0.30), uTone), shade);      // one clear curve over white and iris alike
  vec2 hd = q + vec2(uLook.x, uLook.y) * 20.0; float h1 = length((hd - mix(vec2(-0.38, 0.38), vec2(-0.48, 0.34), uCalm)) * mat2(0.95, 0.30, -0.30, 0.95) / mix(vec2(0.29, 0.25), vec2(0.23, 0.20), uCalm)), h2 = length((hd - vec2(0.43, -0.42)) / vec2(0.135, 0.155)), h3 = length((hd - vec2(0.20, -0.68 + 0.10 * uCalm)) / vec2(0.065, 0.070)), h4 = length((hd - vec2(0.36, 0.52)) / vec2(0.075, 0.060));
  vec3 warm = mix(vec3(1.0), b3, 0.16); c = mix(c, warm, soft(1.12, l) * max(max(0.95 * soft(1.0, h2), 0.85 * soft(1.0, h3)), 0.55 * soft(1.0, h4))); return mix(c, vec3(1.0), soft(1.0, h1) * soft(1.12, l));
}
// a gathered lace edge: little scallops of its own below the neckline, short uneven gathers above them
float lace(float a, float d) { if (d < -0.003) return 0.0; float k = a * 24.0 / 3.14159, sc = d - 0.0135 - 0.0020 * abs(sin(a * 24.0)), line = 1.0 - smoothstep(0.0004, 0.0010, abs(sc)), tuck = smoothstep(0.80, 0.95, sin(a * 48.0 + 1.3 * sin(a * 11.0))) * smoothstep(0.0125, 0.0050, d) * step(0.0006, d); return 0.60 * line + 0.38 * tuck + 0.30 * smoothstep(0.0215, 0.0145, d) * step(0.0, sc); }
// fishnet worn under everything (setting net): 1 = on the legs, 2 = all over. Diamonds with a whole number of meshes round each limb, so there is no seam behind. 1 = thread
uniform int uNet; uniform float uMesh; uniform vec3 cNet;
float thread1(float u, float f, float w) { float d = abs(fract(u) - 0.5); w = 0.5 - w; f = clamp(f, 1e-4, 0.5); return smoothstep(w - f * 0.6, w + f * 0.6, d) * min(1.0, 0.45 + (0.5 - w) * 1.6 / f); }
float mesh2(vec2 q, float n, float w) { float a = q.x * n, b = q.y, f = min(fwidth(q.x), fwidth(fract(q.x))) * n + fwidth(b); return max(thread1(a + b, f, w), thread1(a - b, f, w)); }
float fishnet(vec3 r, float arm) {
  if (uNet == 0 || uNet == 1 && (uKind == 0 || uKind == 6)) return 0.0; float k = 1.0 / uMesh;
  if (uKind == 5) { vec2 c = r.xz - vec2(sign(r.x) * 0.086, mix(-0.034, 0.011, smoothstep(0.38, 0.66, r.y))); return mesh2(vec2(atan(c.x, -c.y) / 6.2831853, r.y * 40.0 * k), floor(17.0 * k + 0.5), 0.050); }
  if (uKind == 12) return mesh2(vec2(r.x * 3.0, (r.z - r.y) * 46.0 * k), 24.0 * k, 0.050);
  float t = armT(r), sx = abs(r.x) - 0.120 - 0.13 * (1.340 - r.y); if (r.y > 1.240 ? sx > 0.0 : arm > 0.5) { vec2 c = vec2(dot(vec2(abs(r.x) - 0.126, r.y - 1.316), vec2(0.906, 0.423)) + 0.013 * smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.6, 0.95, t)), r.z + 0.022); return max(mesh2(vec2(atan(c.x, -c.y) / 6.2831853, t * 19.0 * k), floor(9.0 * k + 0.5), 0.055) * step(t, 0.93), max(band(t, 0.925, 0.940), step(1.240, r.y) * (1.0 - smoothstep(1.2, 2.2, sx / max(fwidth(sx), 1e-6))) * step(sx, 0.002))); }
  float e = length(vec2(r.x / 0.078, (r.y - 1.380) / 0.058)) - 1.0; if (r.y > 1.385) return 0.0; vec2 c = vec2(r.x, r.z - 0.030); return max(mesh2(vec2(atan(c.x, -c.y) / 6.2831853, (r.y - 0.35 * max(0.0, abs(r.x) - 0.05) * smoothstep(1.28, 1.35, r.y)) * 40.0 * k), floor(34.0 * k + 0.5), 0.050) * smoothstep(0.0, 0.01, e), band(e, 0.0, 0.05)); }

vec3 paint(vec2 uv, vec3 r, vec3 n, float arm, vec2 lk) {
  vec3 px = toS(texture2D(map, uv).rgb), o = px, h = hsv(px);
  vec3 sHair = mix(toS(cHairTip), toS(cHair), smoothstep(uTip.x, uTip.y, r.y)), sSkin = toS(cSkin), sMain = toS(cMain), sSec = toS(cSecond), sGold = toS(cGold);
  if (uKind == 8) { if (uOh > 0.5 && r.y < 1.46) { vec3 m = texture2D(map, uv).rgb; return mix(m, toL(vec3(0.87, 0.55, 0.55)), smoothstep(0.03, 0.07, m.r)); }      // no teeth in a small o
    float warm = step(1.465, r.y) * (1.0 - smoothstep(0.10, 0.35, h.z)) * smoothstep(0.052, 0.068, abs(r.x)) * (1.0 - smoothstep(1.490, 1.504, r.y)); return mix(texture2D(map, uv).rgb, toL(vec3(0.40, 0.19, 0.18)), 0.85 * warm * (1.0 - uTone)) * (1.0 - 0.85 * uTone * step(1.465, r.y)); }      // lashes turn warm towards the outer corner
  if (uKind == 4) {                              // procedural lock: strands along it, a ring of light, darker roots and sides
    float y0 = 0.0, s = 0.5 + 0.5 * sin(lk.x * 18.0 + sin(lk.x * 7.0) * 2.0), lum = dot(sHair, LUM), az = atan(r.x, r.z + 0.02);
    vec3 deep = sHair * mix(vec3(0.80, 0.70, 0.78), sHair, 0.30), col = mix(mix(sHair, deep, 0.40), sHair, smoothstep(0.10, 0.22, s));
    // light: one belt round the crown at one height for all locks, its lower edge cut into points; a lighter tone of the hair, never grey
    bool fine = uInk > 0.9 || uInk > 0.5 && uInk < 0.8; if (uInk > 0.5 && uInk < 0.8) col = mix(sHair * (sHair.b > sHair.r ? vec3(0.70, 0.80, 0.95) : vec3(0.88, 0.79, 0.70)), sHair, smoothstep(0.02, 0.14, s));
    if (uInk >= 0.8 && uInk < 0.9) col = mix(sHair * 0.58, sHair * mix(1.0, 1.30, smoothstep(1.46, 1.58, r.y)), smoothstep(0.08, 0.42, s));      // dark strands between lighter ones
    if (uInk > 0.9) { float a = az * 26.0 + lk.x * 0.5, c = floor(a), h = fract(sin(c * 12.99) * 43.7); y0 = band(r.y - 0.010 * cos(az * 2.0), 1.588 + 0.010 * h, 1.606 + 0.014 * fract(h * 7.3)) * step(abs(fract(a) - 0.5), 0.10 + 0.10 * fract(h * 3.1)) * step(0.55, fract(h * 5.7)); }
    else if (fine) for (int i = 0; i < 8; i++) {      // a few drops of light in a loose group on each side of the parting, lying along the strands
      float k = float(i), side = az < 0.0 ? 0.0 : 1.0, m = mod(k, 4.0), h = fract(sin(k * 12.99 + side * 5.1) * 43.7), u = 0.34 + 0.095 * m + 0.05 * h + (k > 3.5 ? 0.05 : 0.0), v = 1.601 - 0.005 * m + 0.008 * h - (k > 3.5 ? 0.017 : 0.0), dv = (r.y - v) / mix(0.0050, 0.0085, fract(h * 7.3)), du = (abs(az) - u + 0.034 * dv) / (0.017 + 0.015 * fract(h * 3.7));
      y0 = max(y0, step(0.22, fract(h * 9.1 + 0.3)) * (1.0 - smoothstep(0.75, 1.0, length(vec2(du, dv))))); }
    float jag = 0.010 * abs(fract(az * 5.5 + lk.x * 0.6) * 2.0 - 1.0) + 0.006 * sin(lk.x * 9.0), y = r.y - 0.010 * cos(az * 2.0); vec3 light = mix(min(sHair * 1.45 + 0.05, 1.0), mix(vec3(0.42, 0.50, 0.66), vec3(1.0, 0.97, 0.90), smoothstep(0.10, 0.45, lum)), 0.42);
    if (uInk >= 0.8 && uInk < 0.9) {      // one broad belt over the crown, every strand of it ending in its own slanted tip
      float a = az * 7.0 + lk.x * 0.4, c = floor(a), f = fract(a), h = fract(sin(c * 12.99) * 43.7); y0 = smoothstep(0.0, 0.0012, y - 1.578 - 0.010 * h - 0.012 * abs(f - 0.35)) * smoothstep(0.0, 0.0012, 1.606 + 0.006 * h - y) * smoothstep(0.02, 0.06, f) * smoothstep(0.08, 0.30, s); col = mix(col, light, 0.80 * y0 * smoothstep(1.7, 1.3, abs(az))); }
    else col = mix(col, light, fine ? 0.9 * y0 * step(abs(az), 1.6) : (0.85 - 0.72 * uTone) * band(y, 1.592 + jag, 1.614 - jag * 0.4) * step(0.22, s) * smoothstep(1.9, 1.5, abs(az)));
    if (uTone > 0.0) {      // painted hair: calm colour with fine strands
      vec3 calm = sHair * mix(0.90, 1.0, smoothstep(0.02, 0.22, s)); col = mix(col, calm, uTone * 0.85);
      float fair = uTone * smoothstep(0.22, 0.40, lum), pale = smoothstep(0.50, 0.65, lum), str = 0.5 + 0.5 * sin(lk.x * 31.0 + 2.0 * sin(lk.x * 11.0));      // light hair: fine dark strands, a broad broken belt of light
      col *= mix(vec3(1.0), vec3(0.66, 0.55, 0.45), fair * (1.0 - 0.75 * pale) * 0.38 * smoothstep(0.10, 0.03, str));
      col = mix(col, mix(light, sHair.b > sHair.r ? vec3(0.93, 0.97, 1.0) : vec3(1.0, 0.95, 0.66), pale), fair * 0.58 * band(y, 1.578 + jag, 1.606 - jag * 0.3) * step(0.16, str) * smoothstep(1.3, 0.9, abs(az))); }
    return toL(col); }
  if (uKind == 11) {                             // loose tops: 0 T-shirt, 1 hoodie, 2 open jacket, 3 shirt
    vec3 b = toS(uStyle == 2 ? cJacket : cTop), d = b * vec3(0.66, 0.62, 0.74), ac = sMain; float f = step(0.0, r.z), ax = abs(r.x), line = 0.0, neck = step(1.25, r.y) * step(lk.x, 0.5), e = lk.x > 1.5 || neck > 0.5 ? lk.y : lk.x > 0.5 ? (uEnd - armT(r)) * 0.4393 : uStyle == 2 && f > 0.5 ? min(lk.y, r.y - uHemY) : r.y - uHemY; e = max(e, 0.0);
    if (uStyle == 9 || uStyle == 10) return kimonoTop(uv, r, n, arm, lk);
    if (uStyle >= 5) return castTop(uv, r, n, arm, lk);
    if (uStyle == 4) {                           // shrine robe: sash and bow; sleeves with a red edge and gold flowers; crossed front
      vec3 red = sMain, rd = red * vec3(0.62, 0.55, 0.66), ink = vec3(0.16, 0.07, 0.12), sh = b * vec3(0.72, 0.76, 0.86), c = cel(b, n, 0.30);
      if (lk.x > 1.5) { float slot = floor((uv.y - 0.4645) / 0.047 + 0.001), k = lk.y; vec3 s4 = slot > 0.5 ? red : cel(red * vec3(0.84, 0.80, 0.82), n, 0.40); float ln = slot < 0.5 ? step(0.0, r.z) * band(r.y, 0.9815, 0.9830) : slot < 1.5 ? 1.0 - smoothstep(0.030, 0.045, abs(abs(k - 0.5) - 0.25)) : slot < 2.5 ? 1.0 - smoothstep(0.030, 0.045, min(min(k, 1.0 - k), abs(k - 0.5))) : 1.0 - smoothstep(0.035, 0.050, abs(abs(k - 0.5) - 0.25));
        if (slot > 0.5 && slot < 1.5) { float a = (uv.x - 0.01) / 0.97; s4 = mix(s4, rd, step(a, 0.55 - abs(k - 0.25) * 4.0) * step(k, 0.5) + step(a, 0.55 - abs(k - 0.75) * 4.0) * step(0.5, k)); ln = max(ln, step(0.965, a)); }
        if (slot > 1.5 && slot < 2.5) ln = max(ln, step(0.965, (uv.x - 0.01) / 0.97)); return toL(mix(s4, ink, ln * 0.85)); }
      if (lk.x > 0.5) { float hangs = smoothstep(0.30, 0.42, fract(uv.x * 2.0 - 0.02) * 0.5 / 0.46), around = clamp((uv.x - (uv.x > 0.5 ? 0.51 : 0.01)) / 0.46, 0.0, 1.0) * 36.0, deep = around > 10.0 ? min(around - 10.0, 36.0 - around) / 13.0 : 0.0, along = lk.y;
        float fr = step(23.0, around), hi = around > 23.0 ? 36.0 - around : -around, g = scroll(vec2(along, hi * 0.015 + 0.020)); c = mix(c, sGold, g * 0.95); float tr = fr > 0.5 || around < 10.0 ? 0.0170 : 0.0;
        c = mix(c, cel(red, n, 0.30), 1.0 - step(tr, along)); c = mix(c, ink, band(along, tr, tr + 0.0014)); return toL(mix(c, ink, 1.0 - smoothstep(0.0010, 0.0016, along))); }
      float ne = mix(length(vec2(r.x / 0.074, min(0.0, r.y - 1.374) / 0.030)) - 1.0, (abs(r.x) - max(0.0, r.y - 1.330) * 0.60) / 0.058, smoothstep(-0.030, 0.012, r.z)) * 0.058, y = r.y, fold = r.x - (0.052 - (1.330 - y) * 0.36) * -1.0;      // the left side (hers) lies on top: its edge runs down to her right
      float low = step(y, 1.336), run = r.x + 0.004 + (1.333 - y) * 0.30 - 0.0154 * smoothstep(1.225, 1.330, y), over = f * step(y, 1.330); vec3 lap = c;
      c = mix(c, sh, over * band(run, 0.0385, 0.0400)); c = mix(c, red, over * band(run, -0.0010, 0.0060)); c = mix(c, ink, over * (band(run, -0.0022, -0.0010) + 0.6 * band(run, 0.0060, 0.0068)));
      { float ne2 = (1.330 - y) * 0.60 - r.x, und = over * step(run, -0.0022) * step(1.285, y); c = mix(c, sh, und * band(ne2, 0.0300, 0.0313)); c = mix(c, red, und * band(ne2, 0.0095, 0.0165)); c = mix(c, ink, und * 0.7 * (band(ne2, 0.0086, 0.0095) + band(ne2, 0.0165, 0.0174))); }      // the right side runs on under the left
      float up = (1.0 - over) * step(1.28, y); c = mix(c, sh, up * band(ne, 0.0300, 0.0313)); c = mix(c, red, up * band(ne, 0.0095, 0.0165)); c = mix(c, ink, up * 0.7 * (band(ne, 0.0086, 0.0095) + band(ne, 0.0165, 0.0174)));
      float cx = 0.0880 + (1.33 - y) * 0.26, cw = 0.0190 * clamp(abs(n.z) * 1.35 - 0.15, 0.10, 1.0) * smoothstep(1.172, 1.250, y), cord = band(ax, cx, cx + cw) * step(1.17, y); c = mix(c, cel(red, n, 0.3), cord); c = mix(c, ink, 0.85 * step(1.178, y) * (band(ax, cx - 0.0010, cx) + band(ax, cx + cw, cx + cw + 0.0012)));
      vec2 q = vec2(r.x - 0.085, y - 1.262); float bloom = f * uFlower(q * 1.0) * step(length(vec2(q.x * 0.8 + q.y * 0.6 , (q.y * 0.8 - q.x * 0.6) * 0.62) + vec2(0.004 * sin(y * 200.0), 0.0)), 0.031); c = mix(c, sGold, bloom * (1.0 - cord));
      if (y < 1.0620) c = mix(ink * 0.6, sGold, band(y, 1.0550, 1.0572) * f);      // the dark sash under the red one
      return toL(mix(c, ink, (1.0 - smoothstep(0.0010, 0.0016, lk.y)) * step(1.30, y))); }
    if (uStyle == 1 && uInk > 0.5) d = b * vec3(0.50, 0.52, 0.60);
    if (lk.x > 1.5) { vec3 k = uStyle == 1 && uInk > 0.5 ? b : cel(b, n, 0.35); if (uStyle == 1) { float in_ = step(dot(n.xz, r.xz - vec2(0.0, 0.012)), -0.002); k = mix(k, d, uInk > 0.5 ? 1.0 - in_ : in_); } if (uStyle == 2) k = mix(k, d, band(e, 0.36, 0.40)); if (uStyle == 3) { k = mix(k, d, band(e, 0.500, 0.516)); k = mix(k, b * vec3(0.20, 0.17, 0.26), max(band(e, 0.574, 0.70), band(e, 0.30, 0.66) * (1.0 - step(0.0118, uv.x) * step(uv.x, 0.9782)))); } return toL(k); }
    float hemBand = uStyle == 0 || uStyle == 3 ? 0.0 : (1.0 - step(0.036, e)) * (1.0 - neck) * (uStyle == 2 ? max(step(0.5, lk.x), 1.0 - step(0.036, r.y - uHemY)) : 1.0);
    vec3 col = cel(uStyle == 2 ? mix(b, ac, hemBand) : b, n, 0.42); d = mix(d, col * 0.74, hemBand);
    if (uStyle == 0) line = band(e, 0.0130, 0.0147) * (1.0 - neck);
    else if (uStyle == 3) {                      // placket with buttons, cuffs, yoke and one pleat at the back, chest pocket
      float tor = step(lk.x, 0.5), y = r.y - uHemY; vec2 k = vec2(r.x, mod(r.y - 1.298 + 0.0265, 0.053) - 0.0265); float rad = length(k), on = f * tor * step(uHemY + 0.02, r.y) * step(r.y, 1.31);
      line = max(band(e, 0.0085, 0.0100) * (1.0 - neck) * tor, band(e, 0.0440, 0.0456) * step(0.5, lk.x)); line = max(line, f * tor * band(ax, 0.0135, 0.0149)); line = max(line, (1.0 - f) * tor * max(band(r.y, 1.2940, 1.2956), band(ax, 0.0075, 0.0088) * step(r.y, 1.294)));
      vec2 pk = vec2(r.x - 0.068, r.y - 1.222); float box = max(abs(pk.x) - 0.021, max(pk.y - 0.024, -pk.y - 0.020 + abs(pk.x) * 0.35)); line = max(line, f * tor * max(band(box, -0.0008, 0.0008), band(pk.y, 0.0150, 0.0162) * step(box, 0.0)));
      col = mix(col, d * 0.62, on * (1.0 - smoothstep(0.0050, 0.0056, rad))); col = mix(col, mix(ac, vec3(1.0), 0.12), on * (1.0 - smoothstep(0.0040, 0.0046, rad))); }
    else { line = max(band(e, 0.0360, 0.0380) * (1.0 - neck) * (uStyle == 2 && lk.x < 0.5 ? step(r.y - uHemY, 0.045) : 1.0), hemBand * 0.55 * ribbed(r, lk.x, lk.x > 0.5 ? 25.0 : 79.0)); }
    if (uStyle == 1) {                           // pouch pocket and strings
      float w = 0.082 - 0.034 * smoothstep(0.045, 0.105, r.y - uHemY), top = uHemY + 0.115, side = f * band(ax, w - 0.0011, w + 0.0011) * band(r.y, uHemY + 0.036, top), lid = f * band(r.y, top - 0.0011, top + 0.0011) * step(ax, w);
      line = max(line, max(side, lid) * step(uHemY, 0.95)); col = mix(col, dot(b, LUM) > 0.72 ? ac : mix(b, vec3(1.0), 0.75), f * step(lk.x, 0.5) * (uInk > 0.5 ? band(ax, 0.0237, 0.0350) * band(r.y, 1.185, 1.33) + band(ax, 0.0270, 0.0310) * band(r.y, 1.166, 1.186) : band(ax, 0.0255, 0.0320) * band(r.y, 1.190, 1.33))); col = mix(col, ac, f * step(lk.x, 0.5) * band(ax, uInk > 0.5 ? 0.0228 : 0.0245, uInk > 0.5 ? 0.0358 : 0.0330) * band(r.y, uInk > 0.5 ? 1.183 : 1.176, 1.192)); }
    if (uStyle == 2) {                           // zip along the front edges, slanted pockets
      float q = dot(vec2(ax, r.y) - vec2(0.092, uHemY + 0.105), normalize(vec2(1.0, 0.42))); line = max(line, f * step(lk.x, 0.5) * band(q, -0.0016, 0.0016) * band(r.y, uHemY + 0.062, uHemY + 0.142));
      float zip = step(lk.x, 0.5) * f * (1.0 - smoothstep(0.0062, 0.0068, ax - uGap(r.y))); col = mix(col, sGold * mix(0.72, 1.0, step(0.5, fract(r.y * 160.0))), zip * step(0.0020, e)); }
    col = mix(col, d, clamp(line, 0.0, 1.0)); return toL(mix(col, b * vec3(0.20, 0.17, 0.26), 1.0 - smoothstep(0.0012, 0.0018, e))); }
  if (uKind == 10) {                             // shorts and trousers: waistband, fly, pockets, side seams, hem
    vec3 b = toS(cBottom), d = b * tint(vec3(0.66, 0.62, 0.74)), col = cel(b, n, 0.60); float f = step(0.0, r.z), ax = abs(r.x);
    if (uBottom == 5) { float s5 = max(band(lk.y, 0.0125, 0.0140), max(1.0 - smoothstep(0.004, 0.007, abs(lk.x - 0.5)), (1.0 - f) * step(ax, 0.0009) * step(r.y, 1.0360) + (1.0 - f) * band(ax, 0.0, 0.0022) * step(lk.y, 0.075))); return toL(mix(mix(col, d, s5), b * tint(vec3(0.20, 0.17, 0.26)), max(1.0 - smoothstep(0.0014, 0.0020, lk.y), smoothstep(1.0640, 1.0646, r.y)))); }
    float seam = 1.0 - smoothstep(0.004, 0.007, abs(lk.x - 0.5)), fly = f * step(ax, 0.0010) * band(r.y, 0.862, 0.950), flap = f * band(r.x, 0.0135, 0.0157) * band(r.y, 0.885, 0.950) + f * band(length(vec2(r.x, r.y - 0.885)), 0.0135, 0.0157) * step(r.y, 0.885) * step(0.0, r.x);
    float pd = dot(vec2(ax, r.y) - vec2(0.075, 0.950), normalize(vec2(0.055, 0.050))), pocket = f * (1.0 - smoothstep(0.0009, 0.0017, abs(pd))) * band(r.y, 0.898, 0.950) * step(lk.x, 0.5);
    col = mix(col, d, clamp(max(max(seam * step(r.y, 0.950), max(fly, flap)), max(pocket, max(band(r.y, 0.9485, 0.9505), band(lk.y, 0.0125, 0.0142)))), 0.0, 1.0));
    col = castBottom(col, r, n, lk);
    col = mix(col, b * tint(vec3(0.20, 0.17, 0.26)), max(1.0 - smoothstep(0.0014, 0.0020, lk.y), smoothstep(0.9700, 0.9706, r.y)));      // drawn line along the open edges
    return toL(col); }
  if (uKind == 12 && lk.x > 6.5) {               // sole and heel under heeled shoes and Mira's boots
    vec3 b = uLeg == 0 ? sMain : toS(cShoe), e = uLeg == 0 ? sGold : b * 0.55; if (lk.x > 8.5) return toL(cel(mix(b, b * 0.55, 1.0 - smoothstep(0.05, 0.07, lk.y)), n, 0.25)); if (lk.x > 7.5) return toL(b * 0.55);
    return toL(mix(cel(e, n, 0.25), b * 0.30, smoothstep(0.0096, 0.0102, lk.y))); }
  if (uKind == 12 && lk.x > 2.5) {               // sandals: 3 the foot, 4 straps, 5 side of the sole, 6 its top and underside
    vec3 b = toS(cShoe), st = toS(cStrap); if (lk.x > 5.5) return toL(lk.y > 0.5 ? mix(b, vec3(0.86, 0.74, 0.52), 0.55) : b * 0.5);
    if (lk.x > 4.5) return toL(cel(mix(b, b * 0.45, step(-0.0036, lk.y)), n, 0.30));
    if (lk.x > 3.5) return toL(mix(cel(st, n, 0.35), st * 0.35, 1.0 - smoothstep(0.03, 0.07, min(lk.y, 1.0 - lk.y))));
    if (uSock == 2) { float tx = abs(r.x) - 0.0835; vec3 w = cel(toS(cLeg), n, 0.35); w = mix(w, toS(cLeg) * vec3(0.45, 0.45, 0.52), max((1.0 - smoothstep(0.0005, 0.0011, abs(tx + 0.0118))) * step(0.066, r.z), 0.8 * (1.0 - smoothstep(0.0004, 0.0009, abs(tx + 0.0118 * smoothstep(0.0, 0.066, r.z)))) * step(-0.01, r.z) * step(r.z, 0.066) * step(0.0, n.y))); return toL(w); }      // split-toe socks
    if (uSock == 1) return toL(cel(toS(cLeg), n, 0.35)); vec3 k = cel(mix(sSkin, toS(cNet), fishnet(r, arm)), n, 0.35); float x = abs(r.x) - 0.0835, z = r.z, top = step(0.0, n.y); vec4 g = abs(vec4(x) - vec4(-0.0118, 0.0011, 0.0118, 0.0212));
    k = mix(k, sSkin * vec3(0.52, 0.36, 0.42), (1.0 - smoothstep(0.0004, 0.0010, min(min(g.x, g.y), min(g.z, g.w)))) * smoothstep(0.078, 0.084, z + 0.5 * max(0.0, x)));      // between the toes
    vec3 q = vec3(1.0); q.x = length(vec2((x + 0.0190) / 0.0050, (z - 0.0935) / 0.0050)); for (int i = 0; i < 4; i++) { float t = float(i); q.x = min(q.x, length(vec2((x - (-0.0045 + 0.0113 * t - 0.0004 * t * t)) / 0.0030, (z - (0.0975 - 0.0048 * t - 0.0009 * t * t)) / 0.0034))); }
    return toL(mix(k, k * vec3(1.02, 0.86, 0.86), (1.0 - smoothstep(0.85, 1.0, q.x)) * top)); }
  if (uKind == 12) {                             // sneakers: lk.x 0 upper, 1 edge of the sole, 2 underneath; lk.y = distance from the opening / height
    vec3 b = toS(cShoe), ink = b * vec3(0.20, 0.17, 0.26), rub = vec3(0.965, 0.955, 0.94), d = b * vec3(0.66, 0.62, 0.74), ac = sMain; float ax = abs(r.x) - 0.0835, wx = abs(ax);
    if (lk.x > 1.5) return toL(rub * 0.62);
    if (lk.x > 0.5) { vec3 k = rub; k = mix(k, ac, band(lk.y, 0.0165, 0.0200)); return toL(mix(k, ink, max(smoothstep(0.0268, 0.0272, lk.y), 0.0))); }
    vec3 col = cel(b, n, 0.42); float toe = r.z - (0.090 - 9.0 * ax * ax), front = step(0.0, r.z + 0.03), w = 0.0125 + 0.10 * max(0.0, 0.02 - max(0.0, r.z - 0.02)) * 0.2, throat = front * step(r.z, 0.074) * (1.0 - smoothstep(w - 0.0006, w + 0.0006, wx));
    col = mix(col, cel(rub, n, 0.42), smoothstep(-0.0006, 0.0006, toe)); float line = 1.0 - smoothstep(0.0008, 0.0014, abs(toe));
    col = mix(col, cel(mix(b, vec3(1.0), 0.30), n, 0.42), throat); line = max(line, front * step(r.z, 0.0745) * band(wx, w - 0.0007, w + 0.0007)); line = max(line, step(wx, w) * band(r.z, 0.0735, 0.0750));
    float row = (r.z - 0.012) / 0.0125, bar = front * step(0.0, row) * step(row, 4.9) * step(wx, w + 0.0045) * band(fract(row), 0.22, 0.74); float barIn = front * step(0.0, row) * step(row, 4.9) * step(wx, w + 0.0037) * band(fract(row), 0.29, 0.67);
    col = mix(col, d, line); col = mix(col, d * 0.75, bar); col = mix(col, vec3(0.985, 0.98, 0.97), barIn);
    float s1 = r.z + (r.y - 0.05) * 0.75, side = step(0.021, wx) * band(r.y, 0.030, 0.074); col = mix(col, ac, side * max(band(s1, -0.004, 0.004), band(s1, 0.011, 0.019)));
    col = mix(col, ac, step(r.z, -0.045) * (1.0 - smoothstep(0.0125, 0.0135, wx)) * step(0.050, r.y)); col = mix(col, d, step(r.z, -0.045) * max(band(wx, 0.0125, 0.0140) * step(0.050, r.y), step(wx, 0.0140) * band(r.y, 0.0490, 0.0505)));
    return toL(mix(col, ink, 1.0 - smoothstep(0.0014, 0.0020, lk.y))); }
  if (uKind == 13) {                             // belt: lk.x 1 leather, 2 loops, 3 buckle; uv runs along and across a strip
    if (lk.x > 2.5) return toL(sGold);
    if (lk.x > 1.5) return toL(cel(toS(cBottom), n, 0.60) * 0.92);
    vec3 b = toS(cBelt); float across = (uv.y - 0.02) / 0.24, along = (uv.x - 0.01) / 0.98; vec3 col = cel(b, n, 0.5);
    col = mix(col, mix(b, vec3(1.0), 0.28), (band(across * 0.1, 0.0315, 0.0330) + band(across * 0.1, 0.0670, 0.0685)) * step(0.4, fract(along * 110.0)));
    vec2 q = vec2((fract((along - 0.0420) / 0.0180) - 0.5) * 0.0180 * 0.75, (across - 0.5) * 0.045); col = mix(col, b * 0.35, (1.0 - smoothstep(0.0012, 0.0017, length(q))) * step(0.042, along) * step(along, 0.078));
    return toL(col); }
  if (uKind == 1 && uPlain == 1) {               // the cap under a built hairstyle: calm hair colour; its drawing belongs to Mira's hair
    return toL(sHair * 0.97); }
  if (uKind == 14) {                             // the robe's lower half: lk.x 1 = red box pleats (lk.y across a pleat), 2 = the white robe under them
    vec3 wh = cel(toS(uSlit > 0.5 ? cTop : cSecond), n, 0.45), rd = toS(cBottom); bool fine = lk.x > 1.1 && lk.x < 1.5; if (lk.x > 1.5) return toL(mix(wh, rd * 0.85, band(r.y, 0.6335, 0.6385)));
    vec3 c = cel(rd, n, 0.20); c = mix(c, rd * 0.30, (fine ? 1.0 - smoothstep(0.028, 0.028 + max(0.012, fwidth(lk.y) * 0.9), abs(lk.y - 0.76)) : band(lk.y, 0.850, 0.875)) * smoothstep(0.99, 0.95, r.y));
    float a = abs(atan(r.x, r.z - 0.028)), t = clamp((0.990 - r.y) / 0.195, 0.0, 1.0), w = 0.60 * (1.0 - t * t) , e = abs(a - 1.62); if (fine) { t = clamp((0.990 - r.y) / 0.105, 0.0, 1.0); w = 0.30 * (1.0 - t * t); } if (uSlit > 0.5 && r.y > (fine ? 0.885 : 0.795)) { c = mix(c, rd * 0.30, step(e, w + 0.030)); c = mix(c, wh, step(e, w)); }
    return toL(c); }
  if (uKind == 15) {                             // Mira's skirt under its belt
    vec3 b = mix(min(toS(cBottom) * vec3(1.16, 1.34, 1.06) + 0.02, 1.0), vec3(0.502, 0.318, 0.820), uKeep.w), ink = b * vec3(0.26, 0.22, 0.42);
    if (lk.x > 4.5) { vec3 c = mix(b, vec3(0.62, 0.40, 0.78), 0.45); c *= 1.0 - 0.13 * smoothstep(0.0, 0.5, sin(atan(r.x, r.z - 0.028) * 23.0 + 0.9)); return toL(mix(c, mix(b, vec3(0.93, 0.68, 0.98), 0.70), net(vec2(atan(r.x, r.z - 0.028) * 0.165, r.y) / 0.026))); }
    float up = lk.x - 3.0, down = clamp(1.0 - up / 0.150, 0.0, 1.0), u = (lk.y - 0.2) / 0.8, gap = 0.13 * down * down; vec3 c = b;
    if (uPattern == 2) c = castBottom(c, r, n, vec2(0.0));
    if (uPattern != 2) { c = mix(c, mix(b, vec3(0.93, 0.62, 0.95), 0.72), band(up, 0.0128, 0.0146)); }
    c = mix(c, ink, max(1.0 - smoothstep(0.016, 0.030, u), smoothstep(3.1356, 3.1376, abs(atan(r.x, r.z - 0.028)))));
    return toL(c); }
  if (uKind == 1) return toL(uKeep.x < 0.5 ? swap(px, vec3(0.50, 0.31, 0.70), sHair) : px);
  float gold = smoothstep(0.42, 0.52, h.y) * smoothstep(0.055, 0.075, h.x) * (1.0 - smoothstep(0.16, 0.18, h.x));
  float vio = smoothstep(0.24, 0.34, h.y) * smoothstep(0.62, 0.66, h.x) * (1.0 - smoothstep(0.86, 0.90, h.x));
  float white = (1.0 - smoothstep(0.17, 0.23, h.y)) * smoothstep(-0.015, 0.012, px.b - px.r) * step(0.45, h.z);
  float skin = clamp(1.0 - gold - vio - white, 0.0, 1.0) * smoothstep(0.35, 0.6, h.z);
  vec3 skinRef = vec3(0.996, 0.902, 0.866), skinPx = px * sSkin / skinRef;
  if (uKind == 2) return toL(eyeball(r));
  if (uKind == 7) {                              // head: skin, brows (hair colour), blush
    float up = step(1.505, r.y), line = smoothstep(0.80, 0.68, dot(px, LUM)) * smoothstep(1.545, 1.535, r.y); o = skinPx;
    if (r.z < -0.024 && r.y > 1.432) return toL(toS(cHair) * 0.94);      // scalp under pulled-up hair
    if (uFringe != 0) o = mix(o, sSkin, step(0.0, r.z) * smoothstep(1.512, 1.518, r.y) * (1.0 - line));      // the fringe's drawn shadow goes with the fringe
    o = mix(o, swap(px, vec3(0.45, 0.33, 0.55), toS(cHair)), up * (1.0 - uKeep.x) * (uFringe != 0 ? line : vio));
    if (uBrow[0].z > 0.0) o = mix(o, sSkin, step(0.0, r.z) * smoothstep(1.5060, 1.5085, r.y));      // her own drawn brows instead of Mira's
    { vec2 k = (vec2(abs(r.x), r.y) - vec2(0.045, 1.466)) / vec2(0.026, 0.013); o = mix(o, sSkin, uTone * step(0.0, r.z) * smoothstep(2.2, 1.2, dot(k, k)) * smoothstep(0.60, 0.75, dot(o, LUM))); }      // no pink cheeks
    o = mix(o, sSkin, 0.85 * uTone * step(r.y, 1.505) * smoothstep(0.66, 0.78, dot(o, LUM)));      // nor violet shade along the jaw
    if (r.y < 1.52 && abs(r.x) > 0.055 && r.z < 0.02) o = mix(o, sSkin * mix(vec3(0.90, 0.60, 0.47), vec3(1.0), smoothstep(0.50, 0.76, dot(o, LUM))), max(uTone, 1.0 - uCalm));      // the ear
    vec2 b = (vec2(abs(r.x), r.y) - vec2(0.045, 1.468)) / vec2(0.020, 0.010); o = mix(o, o * vec3(1.0, 0.70, 0.72), uBlush * exp(-dot(b, b)) * step(0.0, r.z)); return toL(castFace(o, r)); }
  vec3 bare = sSkin;
  o = mix(px, skinPx, skin);
  if (uKind == 9) o = mix(o, swap(px, vec3(0.43, 0.23, 0.76), toS(cBottom)), vio * (1.0 - uKeep.w)); if (uKind == 9 && uPattern == 2) o = castBottom(o, r, n, vec2(0.0)); if (uKind != 9) o = mix(o, swap(px, vec3(0.32, 0.14, 0.56), sMain), vio * (1.0 - uKeep.z)); o = mix(o, px * sSec, white); o = mix(o, swap(px, vec3(0.85, 0.65, 0.24), sGold), gold * (1.0 - uKeep.z * step(length(cGold - vec3(0.694, 0.381, 0.047)), 0.02)));
  if (uKind == 6) { if (uGlove == 0) { o = bare; if (uNails == 1 && lk.x > 0.0) { vec2 q = vec2((lk.x - 0.70) / 0.36, (1.0 - lk.y) / 0.62); float e = length(q); o = mix(o, toS(cNail) * mix(0.62, 1.0, 1.0 - smoothstep(0.72, 0.95, e)), 1.0 - smoothstep(0.94, 1.04, e)); o = mix(o, vec3(1.0, 0.75, 0.72), 0.6 * (1.0 - smoothstep(0.10, 0.18, abs(q.y - 0.25))) * step(abs(q.x + 0.1), 0.45)); } } return toL(o); }
  if (uKind == 5) {                              // legs: bare skin first, then what is worn on them
    if (uLeg != 0) {
      vec3 cl = toS(cLeg), sh = toS(cShoe); o = bare; float m = legMask(r.y, uLeg), hem = uLeg == 1 ? 0.469 : uLeg == 2 ? 0.701 : uLeg == 3 ? 0.441 : uLeg == 6 ? 0.200 : 9.0;
      vec3 cloth = cel(uLeg == 1 ? sh : cl, n, 0.10); cloth = mix(cloth, uLeg == 1 ? sGold : mix(cl, vec3(1.0), 0.35), band(r.y, hem - 0.020, hem - 0.008)); if (uLeg == 6) cloth = mix(cel(cl, n, 0.10), cl * vec3(0.45, 0.45, 0.52), max(band(r.y, 0.1980, 0.2000), 0.8 * (band(r.x - sign(r.x) * 0.0835, -0.0005, 0.0005) * step(0.0, r.z)) * step(r.y, 0.190)));
      if (uLeg == 4 && uTone > 0.0) cloth = mix(cloth, mix(cl * 1.3, sSkin, 0.05), 0.85 * uTone);      // sheer tights: the skin shows through where they are stretched
      o = mix(o, toS(cNet), fishnet(r, arm)); o = mix(o, cloth, m); if (uLeg != 1 && uShoe == 0) { float top = 0.085 - 0.035 * smoothstep(0.0, 0.05, r.z); o = mix(o, cel(sh, n, 0.05), 1.0 - smoothstep(top - 0.001, top + 0.001, r.y)); }
      if (uShoe == 0) o = mix(o, sh * 0.42, 1.0 - smoothstep(0.010, 0.012, r.y)); }
    else o = mix(o, toS(cNet), skin * fishnet(r, arm));
    return toL(o); }
  if (uKind == 0) {
    float t = topMask(r, arm, uTop);
    if (uTop != 0) {
      vec2 e = topEdges(uTop); vec3 tc = toS(cTop); o = bare; vec3 cloth = cel(tc, n, 0.50); float at = armT(r); o = mix(o, toS(cNet), fishnet(r, arm));
      vec3 rib = sMain; float hem = arm > 0.5 ? band(at, e.y - 0.05, e.y - 0.02) : (uTop == 4 ? 0.0 : band(r.y, e.x + 0.010, e.x + 0.020));
      if (uTop == 6) hem = 0.0; if (uTop == 5) { hem = 0.0; cloth = mix(cloth, tc * tint(vec3(0.66, 0.62, 0.74)), lace(atan(r.x, r.z), camiTop(r) - r.y)); }
      if (uTop == 5 && uTone > 0.9 && arm < 0.5 && r.z > 0.0) {      // drawn folds: the line under the bust, and cloth pulled in at the waist
        vec2 q = vec2(abs(r.x), r.y), g = vec2(r.x, r.y); float k = stroke(vec3(0.0, 1.1050, 0.0010), vec3(0.070, 1.1125, 0.0022), vec3(0.140, 1.1390, 0.0026), q);
        k = max(k, 0.55 * max(max(stroke(vec3(-0.120, 1.0980, 0.0018), vec3(-0.070, 1.0860, 0.0014), vec3(-0.020, 1.0830, 0.0001), g), stroke(vec3(-0.116, 1.0560, 0.0018), vec3(-0.075, 1.0520, 0.0012), vec3(-0.045, 1.0560, 0.0001), g)), max(stroke(vec3(0.028, 1.0700, 0.0001), vec3(0.075, 1.0760, 0.0014), vec3(0.120, 1.0900, 0.0018), g), stroke(vec3(0.055, 1.0430, 0.0001), vec3(0.090, 1.0460, 0.0012), vec3(0.118, 1.0540, 0.0016), g)))); cloth = mix(cloth, tc * tint(vec3(0.42, 0.38, 0.50)), k); }
      if (uTop == 4) hem = band(r.y, 1.368, 1.40); cloth = mix(cloth, rib, hem); o = mix(o, cloth, t); }
    else o = mix(o, toS(cNet), skin * fishnet(r, arm));
    if (uStyle0 == 7 && arm < 0.5 && r.z > 0.0) o = mix(o, vec3(0.30, 0.13, 0.12), step(length(vec2(r.x, r.y - 1.0132) / vec2(0.0018, 0.0052)), 1.0));      // navel
    if (uWrist > 0 && arm > 0.5) { float w = armT(r); if (uWrist == 1) { vec3 k = cel(sSec, n, 0.45); o = mix(o, mix(k, sSec * vec3(0.66, 0.66, 0.74), band(w, 0.836, 0.842) + band(w, 0.948, 0.954) + 0.5 * band(w, 0.893, 0.897)), band(w, 0.836, 0.954)); } else if (r.x > 0.0) o = mix(o, vec3(0.13, 0.13, 0.16), band(w, 0.895, 0.935)); }
    if (uTop == 0 && uBottom >= 2 && arm < 0.5 && r.y < 1.06) o = mix(o, bare, 1.0 - smoothstep(1.036, 1.056, r.y));      // her skirt's waistband is drawn on the body
    if (r.y < 0.935 && arm < 0.5) { vec3 bc = uTop == 4 ? toS(cTop) : mix(px, swap(px, vec3(0.28, 0.13, 0.55), toS(cBottom)), 1.0 - uKeep.w); o = uTop == 4 ? cel(bc, n, 0.10) : bc; }
  }
  return toL(o);
}`;
export const PAINT_GLSL = FUNCS;

// light and shade on the posed surface, in one hard step each: turned away from the light, or in the shadow another part throws (light.js)
export const LIGHT_GLSL = /* glsl */`
uniform vec3 uLight; uniform float uShade, uPass, uCast, uShadowPx; uniform mat4 uCastM; uniform vec3 uFace; uniform highp sampler2D tCast;
float gLit = 1.0; vec3 gN = vec3(0.0, 0.0, 1.0);      // what shadeOf() found, for polish.js
float clearAt(vec3 p, vec3 n, float face, float far) {      // 1 = nothing between this point and the light
  if (uCast < 0.5) return 1.0; float pit = uKind == 11 ? (uTone > 0.9 ? 0.0 : 0.030) * (1.0 - smoothstep(0.045, 0.080, length((vec3(abs(vRest.x), vRest.yz) - vec3(0.122, 1.190, 0.02)) * vec3(1.0, 0.6, 0.6)))) : 0.0; vec3 e = vec3(0.0); if (uKind == 0 && face == 0.0 && abs(vRest.x) < 0.075) e = vec3(-0.040, 0.034, 0.006) * smoothstep(1.322, 1.346, vRest.y - 0.25 * abs(vRest.x)) * smoothstep(0.072, 0.056, abs(vRest.x));      // the neck lies in the shadow of the whole jaw, as it is drawn; measured where it is, half of it was lit and the chin was lost against it      // where sleeve and side meet, cloth that nearly touches leaves only scraps
  vec3 q = (uCastM * vec4(p + n * 0.006 + e * far + uLight * (mix(0.004, 0.065, min(face, 1.0)) + pit + (uKind == 0 && vArm < 0.5 ? (0.012 + 0.050 * smoothstep(1.400, 1.370, vRest.y)) * smoothstep(1.24, 1.29, vRest.y) : 0.0) + (uKind == 5 || uKind == 12 ? 0.030 * smoothstep(0.90, 0.84, vRest.y) : 0.0)), 1.0)).xyz; if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) return 1.0;
  if ((face > 0.5 && face < 1.5) || (uKind == 0 && vArm < 0.5 && vRest.y > 1.24)) {      // a face, throat and chest: the edge is evened out over 6 mm (13 on neck, throat and chest, where whole locks lie close), so tips of hair throw a few calm shapes there and no scraps
    float px = max(uShadowPx, 1.0 / 1024.0) * (uKind == 0 && face < 0.5 ? 2.2 : 1.0), s = 0.0, m = 0.0; vec2 g = q.xy / px - 0.5, f = fract(g), c = (floor(g) + 0.5) * px;
    for (int y = -2; y < 4; y++) for (int x = -2; x < 4; x++) { vec2 d = vec2(float(x), float(y)) - f; float w = max(0.0, 1.0 - dot(d, d) / 9.0); w *= w; m += w; s += w * step(q.z - 0.0012, texture2D(tCast, c + vec2(float(x), float(y)) * px).r); }
    return uKind == 0 && face < 0.5 ? smoothstep(0.12, 0.30, s / m) : smoothstep(0.26, 0.42, s / m); }
  vec2 g = q.xy / uShadowPx - 0.5, f = fract(g), c = (floor(g) + 0.5) * uShadowPx; float s = 0.0;
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { vec2 w = clamp(vec2(1.5) - abs(vec2(float(x), float(y)) - f) + 0.0, 0.0, 1.0); s += w.x * w.y * step(q.z - 0.0004, texture2D(tCast, c + vec2(float(x), float(y)) * uShadowPx).r); }
  return smoothstep(0.30, 0.70, s / 4.0); }
float clearOf(vec3 p, vec3 n, float face) { float a = clearAt(p, n, face, 1.0); if (uKind == 10) a = max(a, smoothstep(0.03, -0.01, vRest.z) * smoothstep(0.66, 0.74, vRest.y)); /* the elbow's shadow lay on the seat as a round stain */ return uKind == 0 && face == 0.0 && vRest.y > 1.31 && vArm < 0.5 ? min(a, min(clearAt(p, n, face, 0.45), clearAt(p, n, face, 1.5))) : a; }      // the neck asks at three places: from one alone, light specks were left in its shadow
vec3 shadeOf(vec3 c, vec3 n, vec3 p, float hair, float face) {      // a face is lit as one round form, or nose and eye sockets break the shade into scraps
  if (face > 0.0) n = normalize(mix(n, normalize((p - uFace) * vec3(0.9, 0.38, 1.15)), 0.85 * face));
  float sheet = uKind == 1 ? 1.0 : 0.0; if (sheet > 0.0) { vec3 o = p - uFace - vec3(0.0, 0.0, mix(0.03, -0.16, smoothstep(0.05, 0.40, uFace.y - p.y))); o.y = max(o.y, 0.0); n = normalize(mix(n, normalize(o + vec3(0.0, 0.02, 0.0)), 0.88)); }      // her long hair is lit as one sheet round head and back, or every lock gets a dark side of its own
  float lit = min(smoothstep(-0.05, 0.11, dot(n, uLight) + 0.24 * face), clearOf(p, n, max(max(face, uKind == 4 && uTone > 0.9 ? 5.0 : 5.0 * sheet), uKind == 11 && uStyle == 1 && vLock.x < 1.5 ? 1.0 : 0.0))); if (uKind == 0 && uTone > 0.9 && vRest.y < 1.262) lit = max(lit, smoothstep(0.060, 0.042, abs(vRest.x)) * smoothstep(1.10, 1.16, vRest.y) * smoothstep(-0.45, -0.15, dot(n, uLight)))/* the curl over her chest threw a smudge there */; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), skin = smoothstep(0.02, 0.10, c.r - c.b) * smoothstep(0.35, 0.60, l) * (1.0 - hair) * (uKind == 11 ? gBare : uKind == 14 ? 0.0 : 1.0);      // cream cloth is not skin
  gLit = lit; gN = n; vec3 cool = mix(vec3(0.46, 0.42, 0.56), vec3(0.58, 0.58, 0.72), smoothstep(0.30, 0.75, l)), dark = mix(mix(cool, mix(vec3(0.50, 0.47, 0.54), vec3(0.68, 0.53, 0.43), smoothstep(0.02, 0.20, c.r - c.b) * smoothstep(0.15, 0.40, l)), hair), vec3(0.80, 0.53, 0.47), skin); if (uKind == 11) dark = mix(dark, vec3(0.62, 0.54, 0.46), smoothstep(0.10, 0.24, c.r - c.b) * smoothstep(0.45, 0.65, l));      /* cream cloth: warm shade */ return mix(vec3(1.0), dark, (1.0 - lit) * uShade); }
`;
// cloth folds as height (metres), so that the light finds them by itself
const CREASE_GLSL = /* glsl */`
float ridge(vec2 p, vec2 a, vec2 b, float w, float bend) { vec2 d = b - a; float l = length(d), t = dot(p - a, d) / (l * l), o = (d.x * (p.y - a.y) - d.y * (p.x - a.x)) / l - bend * 4.0 * t * (1.0 - t); return smoothstep(-0.10, 0.12, t) * (1.0 - smoothstep(0.35, 1.0, t)) * exp(-o * o / (w * w)); }
float creases(vec3 r, float arm, vec2 lk) {
  float h = 0.0, ax = abs(r.x), y = r.y, f = r.z > 0.0 ? 1.0 : -1.0, side = r.x < 0.0 ? -1.0 : 1.0; vec2 p = vec2(ax, y);
  if (uKind == 10) {
    if (uBottom == 5) return 0.0;      // drawn smooth; two folds at the hip only frayed the edge of the shade
    h = ridge(p, vec2(0.040, 0.520), vec2(0.110, 0.498 + 0.006 * side), 0.007, -0.004) + ridge(p, vec2(0.130, 0.486), vec2(0.056, 0.468), 0.007, 0.004) + ridge(p, vec2(0.126, 0.152), vec2(0.056, 0.168), 0.007, 0.004) + ridge(p, vec2(0.046, 0.120), vec2(0.116, 0.128), 0.007, 0.004);
    if (f > 0.0) h += ridge(p, vec2(0.012, 0.850), vec2(0.100, 0.884), 0.007, 0.004) + ridge(p, vec2(0.150, 0.868), vec2(0.080, 0.850), 0.007, -0.003); return 0.0024 * h; }
  if (uKind == 11 && lk.x > 0.5) { if (uStyle == 4) return 0.0; vec2 d = p - vec2(0.126, 1.316), q = vec2(dot(d, vec2(0.4234, -0.9060)), dot(d, vec2(0.9060, 0.4234)));
    h = ridge(q, vec2(0.205, -0.045), vec2(0.172 - 0.006 * f, 0.026), 0.007, 0.004) + ridge(q, vec2(0.216, -0.045), vec2(0.236, 0.030), 0.008, -0.005 * f) + ridge(q, vec2(0.390, -0.034), vec2(0.335, 0.020), 0.007, 0.004) + ridge(q, vec2(0.050, -0.050), vec2(0.105, 0.016), 0.007, 0.005 * f); return (uStyle == 1 ? 0.0034 : 0.0024) * h; }
  if (f > 0.0) h = 0.4 * ridge(p, vec2(0.136, 1.255), vec2(0.070 + 0.008 * side, 1.250), 0.007, 0.004) + 0.35 * (ridge(p, vec2(0.125, 1.090), vec2(0.036 + 0.010 * side, 1.104 + 0.006 * side), 0.011, -0.005) + ridge(p, vec2(0.128, 1.052), vec2(0.056 - 0.016 * side, 1.030), 0.011, 0.004));
  else h = ridge(p, vec2(0.130, 1.250), vec2(0.036, 1.222), 0.008, -0.006) + ridge(p, vec2(0.122, 1.105), vec2(0.018, 1.080 + 0.006 * side), 0.008, 0.005);
  if (uKind == 11 && uStyle != 8 && uStyle != 5) { float up = y - uHemY, a = atan(r.x, r.z); h += 0.8 * smoothstep(0.12, 0.02, up) * smoothstep(0.0, 0.03, up) * sin(a * 13.0 + 1.7 * sin(a * 3.0 + 1.0)); }      // gathered above the hem
  return (uStyle == 4 && uKind == 11 ? 0.0015 : 0.0026) * h; }
vec3 bumped(vec3 n, vec3 p, float h) { vec3 sx = dFdx(p), sy = dFdy(p), a = cross(sy, n), b = cross(n, sx); float det = dot(sx, a); vec2 d = clamp(vec2(dFdx(h), dFdy(h)), -0.0012, 0.0012); return normalize(abs(det) * n - sign(det) * (d.x * a + d.y * b)); }
`;

const VERT_PAR = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute vec3 aRest, aRestN; attribute float aArm; attribute vec2 aLock;
varying vec3 vRest, vRestN, vN, vView, vPos; varying float vArm; varying vec2 vUv2, vLock; uniform vec4 uClip;
// trousers under a loose top: from height uClip.z up they are sorted uClip.w metres deeper, so the hem wins wherever the two meet; negative: a shirt's collar with a jacket, its points lie over the jacket, its back inside (below -0.03: a jacket without a collar, the shirt's lies over it all the way round); whatever else is worn under the jacket is sorted 3.4 cm deeper between waist and armpits, so it never comes through
vec4 place(vec4 mv) { vec4 p = projectionMatrix * mv; float d = uClip.w < 0.0 ? (aLock.x > 1.5 ? (uClip.w < -0.03 ? uClip.w * 0.7 * step(0.2, aLock.y) * step(aLock.y, 0.70) : uClip.w * mix(-0.8, 1.0, smoothstep(0.048, 0.058, aRest.z))) : 0.034 * smoothstep(1.045, 1.085, aRest.y) * (1.0 - smoothstep(1.245, 1.275, aRest.y))) : uClip.w * smoothstep(uClip.z - 0.02, uClip.z + 0.02, aRest.y); if (d != 0.0) { vec4 q = projectionMatrix * vec4(mv.xy, mv.z - d, 1.0); p.z = q.z / q.w * p.w; } return p; }`;
// Mira's own long hair (the built hairstyles have colliders on their springs) hangs behind the upper arms: where an arm swings back into it, the hair is laid over the back of the arm and falls on from there
const DRAPE = /* glsl */`
uniform vec4 uArmA[2]; uniform vec3 uArmB[2], uArmN[2];
vec3 drape(vec3 p) {
  for (int i = 0; i < 2; i++) {
    vec3 a = uArmA[i].xyz, e = uArmB[i] - a, n = uArmN[i]; float R = uArmA[i].w, L = length(e); if (L < 0.01) continue; e /= L;
    float t = dot(p - a, e), k = clamp(t, 0.0, L); vec3 d = p - a - e * k, s = cross(e, n); float l = abs(dot(d, s)), now = dot(d, n), need = sqrt(max(0.0, R * R - l * l));
    float w = smoothstep(2.4 * R, 1.0 * R, l) * smoothstep(0.05 * L, 0.45 * L, t) * exp(-max(0.0, t - L) / 0.16); p += n * max(0.0, (need + 0.02 - now) * 0.84) * w;      // not all to one depth: the strands keep their order, or their edge lines flicker through
  }
  return p;
}`;
// every point of a strand stays outside her arms and her clothed torso (outline.js). Inside points are not all put on one depth: the deeper one stays the deeper one, or the edge lines flicker through
const CLEAR = /* glsl */`
uniform sampler2D uTorso; uniform mat4 uFrom[3], uBack[3]; uniform vec4 uCapsA[8]; uniform vec4 uCapsB[8];
float outside(float r, float need, float g) { return r < need ? need + g * g / (g + need - r) : r + g * exp((need - r) / 0.030); }
vec3 clear(vec3 p) {
  for (int i = 0; i < 8; i++) { vec3 a = uCapsA[i].xyz, e = uCapsB[i].xyz - a; float t = clamp(dot(p - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0); vec3 c = a + e * t, d = p - c; float l = max(length(d), 1e-4), R = mix(uCapsA[i].w, uCapsB[i].w, min(1.0, t / 0.45)); if (l < R + 0.06) p = c + d / l * outside(l, R, 0.006); }
  vec3 q = (uBack[2] * vec4(p, 1.0)).xyz; float w = smoothstep(1.00, 1.12, q.y); vec3 h = mix((uBack[0] * vec4(p, 1.0)).xyz, (uBack[1] * vec4(p, 1.0)).xyz, smoothstep(0.93, 1.01, q.y)); q = mix(h, q, w); if (q.y > 1.445 || q.y < 0.59) return p;
  vec2 f = q.xz - vec2(0.0, 0.028); float r = max(length(f), 1e-4); vec2 t = texture2D(uTorso, vec2(atan(f.x, f.y) / 6.2831853 + 0.5 / 48.0, (clamp((q.y - 0.60) / 0.845, 0.0, 1.0) * 59.0 + 0.5) / 60.0)).xy; if (r > t.x + 0.09) return p;
  float k = (outside(r, t.x, 0.009) - r) / (1.0 + t.y * t.y) * (1.0 - smoothstep(1.415, 1.445, q.y)) * smoothstep(0.59, 0.63, q.y); vec3 d = vec3(f.x / r, -t.y, f.y / r) * k; mat3 B = mat3(uFrom[0]) * (1.0 - smoothstep(0.93, 1.01, q.y)) + mat3(uFrom[1]) * smoothstep(0.93, 1.01, q.y); return p + (B * (1.0 - w) + mat3(uFrom[2]) * w) * d;
}`;
// a big shirt lags behind her: uSway = how far the hem is left behind (metres), uSwirl = the turn it still has to make. Towards the body it only goes as far as there is room
// small things that hang: tails and wings of Mira's bow, her earrings (uWide = 1 on those two parts)
const DANGLE = `#define DANGLES\nuniform vec3 uSway; uniform float uWide;
float loosely(vec3 r) { return uWide * (r.y > 1.355 && abs(r.x) > 0.055 ? 0.22 * smoothstep(1.47, 1.37, r.y) : 0.15 * max(smoothstep(1.330, 1.290, r.y), 0.7 * smoothstep(0.022, 0.069, abs(r.x)))); }\n`;
const SWAY = /* glsl */`
uniform vec3 uSway, uHip; uniform float uSwirl, uWide;
vec3 sway(vec3 p, vec3 n) {
  float k = uWide * smoothstep(1.24, 0.80, aRest.y) * (1.0 - smoothstep(0.2, 0.5, aArm)), s = uWide * smoothstep(0.5, 0.9, aArm) * smoothstep(0.25, 0.60, dot(vec2(abs(aRest.x), aRest.y) - vec2(0.126, 1.316), vec2(0.186, -0.398)) / 0.193) * 0.35;
  float a = uSwirl * k, c = cos(a), q = sin(a); vec2 r = p.xz - uHip.xz; vec3 d = uSway * (k * k * 0.7 + k * 0.3 + s) + vec3(c * r.x + q * r.y - r.x, 0.0, c * r.y - q * r.x - r.y);
  float fall = abs(uSwirl) * 0.03 + max(0.0, uSway.y) * 0.5; d += n * fall * k; float into = dot(d, n); if (into < -0.016) d -= n * (into + 0.016); return p + d;
}`;
// a robe's sleeves: the part below the arm (aHang metres of it) falls straight down, uFall = that direction for her left and right sleeve, a little late in every movement
const HANG = /* glsl */`
attribute float aHang; uniform vec3 uFall[2]; uniform float uRobe;
// fract(uRobe): how far the cut of an open sleeve runs back towards the elbow for each metre it hangs. Right on a lowered arm; the more level the arm, the more of it is taken out, or the bag ends in a torn point at the elbow
vec3 hang(vec3 p, vec3 was, vec3 along) {
  if (uRobe * aHang <= 0.0) return p; p += (aRest.x > 0.0 ? uFall[0] : uFall[1]) * aHang - was + along * (fract(uRobe) * aHang * clamp(1.0 - aLock.y / 0.4525, 0.0, 1.0) * smoothstep(0.80, 0.25, abs(along.y))); if (uRobe >= 2.0) return p;      // the neural cloth keeps them off the hips itself
  vec2 r = p.xz - uHip.xz; float l = length(r), R = 0.160 + 0.30 * clamp(uHip.y + 0.06 - p.y, 0.0, 0.26); float m = mix(l, R + 0.15 * (l - R), step(l, R) * smoothstep(uHip.y + 0.14, uHip.y + 0.06, p.y)) / max(l, 0.001); return vec3(uHip.x + r.x * m, p.y, uHip.z + r.y * m);      // outside the hips and the skirt; what lay further in stays a little further in, on one common line the two sides of the bag came through each other
}`;
// loose clothes with the neural cloth: a coarse sheet (neural.js) says how far each place is from where the skeleton puts it, and how its surface is turned
const SHEET = /* glsl */`#define SHEET
attribute vec3 aSheet, aShare; uniform highp sampler2D tSheet; uniform float uSheet;
vec3 sheet(float down) { vec3 s = vec3(0.0); for (int k = 0; k < 3; k++) { int i = int(aSheet[k] + 0.5); s += aShare[k] * texelFetch(tSheet, ivec2(i % 64, i / 64 + int(down)), 0).xyz; } return s; }
`;
export const NONE = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); NONE.needsUpdate = true;
const VERT_MAIN = /* glsl */`
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphinstance_vertex>
  #include <morphtarget_vertex>
  #ifdef SINKS
  transformed.z -= 0.005 * smoothstep(0.55, 1.0, transformed.x > 0.0 ? uShut.x : uShut.y);      // behind a closed lid the eyeball draws back
  #endif
  #ifdef SITS
  transformed += aSit * uSeat;      // how far this place of a loose garment moves when she sits (lap() in model.js)
  #endif
  #include <skinning_vertex>
  #ifdef DRAPED
  transformed = drape(transformed);
  #endif
  #ifdef CLEARS
  transformed = clear(transformed);
  #endif
  #ifdef SWAYS
  #ifdef USE_SKINNING
  transformed = hang(transformed, (bindMatrixInverse * (skinMatrix * (bindMatrix * vec4(0.0, -aHang, 0.0, 0.0)))).xyz, (bindMatrixInverse * (skinMatrix * (bindMatrix * vec4(sign(aRest.x) * 0.4234, -0.9060, 0.0, 0.0)))).xyz);
  #endif
  transformed = sway(transformed, normalize(objectNormal));
  #endif
  #ifdef DANGLES
  { vec3 d = uSway * loosely(aRest); float into = dot(d, normalize(objectNormal)); if (into < -0.002) d -= normalize(objectNormal) * (into + 0.002); transformed += d; }
  #endif
  #ifdef SHEET
  if (uSheet > 0.5) { transformed += sheet(0.0); objectNormal = normalize(objectNormal + sheet(uSheet)); }
  #endif
  #ifdef SOFT
  if (aArm < 0.5) { vec3 c = vec3(abs(aRest.x) - 0.062, aRest.y - 1.205, aRest.z - 0.085) / vec3(0.072, 0.074, 0.080); float k = exp(-dot(c, c)) * smoothstep(0.0, 0.06, aRest.z) * (1.0 - smoothstep(1.27, 1.31, aRest.y)); transformed += k * mix(uSoft[1], uSoft[0], smoothstep(-0.03, 0.03, aRest.x)); }
  #endif
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vec3 vn = normalize(normalMatrix * objectNormal);
  vRest = aRest; vRestN = aRestN; vArm = aArm; vUv2 = uv; vLock = aLock; vN = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz); vView = mv.xyz; vPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
const CLIP = /* glsl */`uniform vec4 uClip; uniform vec4 uHide; uniform int uCap; // hide rest heights outside uClip.xy; an "up" hairstyle trims the cap at the nape
  bool worn(vec3 r) { float t = dot(vec2(abs(r.x), r.y) - vec2(0.126, 1.316), vec2(0.186, -0.398)) / 0.193; return vArm > (uHide.x > 0.0 ? 0.12 : 0.5) ? (uHide.x > 1.5 ? t > uHide.x - 2.0 : t < uHide.x) : r.y > uHide.y && r.y < uHide.z && (uHide.w < 0.0 ? abs(r.x) >= -uHide.w || r.z < 0.0 : abs(r.x) >= uHide.w && (uHide.w < 0.1 || r.z < -0.035)); }      // skin inside sleeves and closed tops
  ${SOLE_GLSL}      // uClip.x = -5: the leg ends on the sole of a heeled shoe
  bool cut(vec3 r) { return worn(r) || (r.y < uClip.x && vArm < 0.5) || (uClip.x == -5.0 && r.y < topOf(r.z)) || r.y > uClip.y || (uCap == 2 && r.y < 1.405) || (uCap == 1 && r.y < 1.424 + 0.022 * smoothstep(0.02, 0.10, abs(r.x)) + 0.045 * smoothstep(0.070, 0.105, abs(r.x)) * smoothstep(-0.05, -0.02, r.z)); }`;

const SOFT = `#define SOFT\nuniform vec3 uSoft[2];\n`;      // the chest follows her movement a moment late, clothes and all (soften() in model.js)
const vert = (kind) => (kind === KIND.pants || kind === KIND.top ? '#define SITS\nattribute vec3 aSit; uniform float uSeat;\n' : '') + (kind === PART_KIND.eyes ? '#define SINKS\nuniform vec3 uShut;\n' : '') + (kind === KIND.skin || kind === KIND.cloth || kind === KIND.top ? SOFT : '') + (kind === KIND.cloth ? DANGLE : '') + (kind === KIND.top || kind === KIND.skirt || kind === KIND.pleat || kind === KIND.hakama || kind === KIND.pants ? SHEET : '') + (kind === KIND.hair ? `#define DRAPED\n#define CLEARS\n${VERT_PAR}${DRAPE}${CLEAR}` : kind === KIND.lock ? `#define CLEARS\n${VERT_PAR}${CLEAR}` : kind === KIND.top ? `#define SWAYS\n${VERT_PAR}${SWAY}${HANG}` : VERT_PAR);
const PLAIN = (kind, style) => { const c = { 0: 'cSkin', 1: 'cHair', 4: 'cHair', 5: 'cSkin', 6: 'cSkin', 7: 'cSkin', 10: 'cBottom', 11: style === 2 || style === 8 || style === 10 || style === 11 ? 'cJacket' : 'cTop', 12: 'cShoe', 14: 'cBottom', 15: 'cBottom' }[kind] || 'cMain';
  return `${CLIP}\nuniform vec3 ${c}, uLight; uniform float uPass, uShade;\nvoid main() { if (cut(vRest)) discard; if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; } float lit = smoothstep(-0.05, 0.11, dot(normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), uLight)); gl_FragColor = vec4(${c} * mix(vec3(1.0), vec3(0.50, 0.47, 0.60), (1.0 - lit) * uShade), 1.0);\n#include <colorspace_fragment>\n}`; };
// style: which loose top (STYLES in tops.js), fixed in the shader like the kind. As a uniform every top carried the paint of all the others, and a phone refused it: only the outline was left of her torso.
// plain: the same garment in its colour with light and shade, no drawn detail; taken when a graphics card refuses the full one (warm() in light.js)
export function toonMaterial(map, kind, isCap, style = 0, plain = false) {
  return new THREE.ShaderMaterial({ userData: { style },
    side: THREE.DoubleSide, uniforms: { ...shared, uCap: isCap ? shared.uCap : { value: 0 }, map: { value: map }, uKind: { value: kind }, uWide: { value: 0 }, uRobe: { value: 0 }, tSheet: { value: NONE }, uSheet: { value: 0 }, uClip: { value: new THREE.Vector4(-9, 9, 0, 0) }, uHide: { value: new THREE.Vector4(-9, 9, -9, 0) } },
    vertexShader: `${vert(kind)}\nvoid main() {${VERT_MAIN}\n ${kind === KIND.pleat ? 'vec4 at = place(mv); if (aLock.y < 0.1 && aLock.x < 4.5) { vec4 far = projectionMatrix * vec4(mv.xy, mv.z - 0.02, 1.0); at.z = far.z / far.w * at.w; } gl_Position = at; // the tucked side of a pleat stays behind its neighbour' : kind === KIND.skirt ? 'vec4 at = place(mv); if (dot(aRestN.xz, aRest.xz) < 0.0) { vec4 far = projectionMatrix * vec4(mv.xy, mv.z - 0.05, 1.0); at.z = far.z / far.w * at.w; } gl_Position = at; // the lining is sorted behind the cloth, bent pleats let it through' : 'gl_Position = place(mv);'}\n }`,
    fragmentShader: `precision highp float; const int uKind = ${kind}; const int uStyle = ${style};      // fixed, not a uniform: the graphics card leaves out everything that belongs to other kinds, so it is ready much sooner
varying vec3 vRest, vRestN, vN, vView, vPos; varying float vArm; varying vec2 vUv2, vLock;
${plain ? PLAIN(kind, style) : `${CLIP}\n${FUNCS}\n${LIGHT_GLSL}\n${CREASE_GLSL}\n${GRADE_GLSL}\n${POLISH_GLSL}
void main() { if (cut(vRest)) discard; if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; } if (uKind == 1 && uBrow[0].z > 0.0 && vRest.z > -0.03 && vRest.y > 1.462 && vRest.y < 1.528 && abs(vRest.x) < 0.078) discard;      // no hair cap behind the corner of an eye
  if (uKind == 11 && uStyle == 4 && vLock.x > 0.5 && vLock.x < 1.5 && vLock.y < 0.10 && !gl_FrontFacing) { gl_FragColor = vec4(toL(mix(toS(cTop) * vec3(0.66, 0.71, 0.80), toS(cMain) * 0.7, (1.0 - step(0.013, vLock.y)) * step(0.60, fract(vUv2.x * 2.0)))), 1.0);
  #include <colorspace_fragment>
    return; }      // lining in shadow, red at the edge. Only near the opening: further up the two sides of a bent sleeve may cross, there the inside is painted like the outside
  if (uKind == 7 && !gl_FrontFacing && vRest.y > 1.46 && vRest.y < 1.53) { gl_FragColor = vec4(toL(vRest.y < 1.500 ? vec3(0.93, 0.89, 0.93) : toS(cSkin) * vec3(0.93, 0.84, 0.86)), 1.0);
  #include <colorspace_fragment>
    return; }      // through the corner of an eye one looks into the head: more white of the eye
  vec3 n = normalize(vN), col = paint(vUv2, vRest, normalize(vRestN), vArm, vLock);
  if (uKind == 10 || uKind == 11 && vLock.x < 1.5 || uKind == 0 && topMask(vRest, vArm, uTop) > 0.5) n = bumped(n, vPos, creases(vRest, vArm, vLock));
  if (uKind == 5 && uLeg == 4) col *= mix(0.55, 1.0, smoothstep(0.15, 0.85, abs(dot(n, normalize(cameraPosition - vPos)))));      // sheer tights look darker where one looks along the leg
  if (uKind != 2 && uKind != 8) { vec3 base = col; col *= shadeOf(col, n, vPos, uKind == 1 || uKind == 4 ? 1.0 : 0.0, uKind == 7 ? smoothstep(-0.01, 0.03, vRest.z) : 0.0); col = finish(col, base, gN, normalize(cameraPosition - vPos), n); }
  gl_FragColor = vec4(grade(col), 1.0);
  #include <colorspace_fragment>
}`}` });
}
export const plainPaint = (kind, style) => toonMaterial(null, kind, false, style, true).fragmentShader;
// drawn outline: the same skin, a little fatter, dark, seen only from inside
export function lineMaterial(kind, isCap) {
  const hair = kind === 1 || kind === 4;
  return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...shared, uCap: isCap ? shared.uCap : { value: 0 }, uWide: { value: 0 }, uRobe: { value: 0 }, tSheet: { value: NONE }, uSheet: { value: 0 }, uClip: { value: new THREE.Vector4(-9, 9, 0, 0) }, uHide: { value: new THREE.Vector4(-9, 9, -9, 0) }, uHair: { value: hair ? 1 : 0 } },
    vertexShader: `${vert(kind)}\nuniform float uTone, uThin;\nvoid main() {${VERT_MAIN}
 mv.xyz += vn * clamp(-mv.z * ${hair ? '0.0003' : '0.00046'}, 0.0003, 0.0034) * (1.0 + ${hair ? '0.9' : '0.7'} * uTone) * (1.0 - 0.55 * uThin); mv.xyz *= 1.0 + ${hair ? '(0.002 + 0.012 * uTone)' : kind === 6 ? '0.0002' : kind === 7 ? '(0.018 - 0.014 * smoothstep(0.75, 0.45, vn.z) * max(uTone * (1.0 - step(1.520, aRest.y)) * (1.0 - step(1.450, aRest.y) * step(abs(aRest.x), 0.026)), smoothstep(1.440, 1.425, aRest.y)))' : kind === 11 ? '(uRobe > 0.5 ? 0.004 : 0.018)' : '0.018'} / max(0.1, -mv.z); gl_Position = place(mv); }`,
    fragmentShader: `precision highp float; varying vec3 vRest; varying float vArm; uniform vec3 cHair; uniform float uHair, uTone, uThin, uInk; ${CLIP}
void main() { if (cut(vRest)) discard; gl_FragColor = vec4(mix(mix(vec3(0.047, 0.012, 0.065), mix(vec3(0.012, 0.008, 0.009), vec3(0.075, 0.024, 0.016), uThin), max(uTone, step(0.5, uInk))), cHair * vec3(0.16, 0.12, 0.22), uHair), 1.0);
  #include <colorspace_fragment>
}` });
}
// atlas bake: the mesh is laid out by its UVs and painted once
export function bakeMaterial(src) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { ...src.uniforms, uGrow: { value: new THREE.Vector2() } },
    vertexShader: `attribute vec3 aRest, aRestN; attribute float aArm; attribute vec2 aLock; varying vec3 vRest, vRestN; varying float vArm; varying vec2 vUv2, vLock;
uniform vec2 uGrow; void main() { vRest = aRest; vRestN = aRestN; vArm = aArm; vUv2 = uv; vLock = aLock; gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0); gl_Position.xy += uGrow; }`,
    fragmentShader: `precision highp float; varying vec3 vRest, vRestN; varying float vArm; varying vec2 vUv2, vLock; const int uKind = ${src.uniforms.uKind.value}; const int uStyle = ${src.userData.style || 0}; ${FUNCS}
void main() { gl_FragColor = vec4(toS(paint(vUv2, vRest, normalize(vRestN), vArm, vLock)), 1.0); }` });
}

// the same rules on the CPU: how far the cloth stands off the skin (metres)
export function clothOffset(part, x, y, z, arm, o) {
  const t = ((Math.abs(x) - 0.126) * 0.186 + (y - 1.316) * -0.398) / (0.186 ** 2 + 0.398 ** 2);
  let d = 0; const edge = (v, r = 0.010) => Math.min(1, Math.max(0, v / r));      // cloth rises from its hem over a centimetre: a step would show the mesh's teeth
  if (part === 'body') {
    if (o.top === 'crop' || o.top === 'tee' || o.top === 'sweater') { const [hem, sl, k] = { crop: [1.085, 0.30, 0.005], tee: [0.90, 0.36, 0.005], sweater: [0.90, 0.985, 0.007] }[o.top];
      if (arm > 0.5) { if (t < sl) d = (o.loose ? 0.002 : k + 0.007 * Math.max(0, Math.min(1, t / sl))) * edge((sl - t) * 0.44); } else if (y > hem && y < 1.40) d = k * edge(y - hem) * (o.top === 'sweater' ? edge(1.40 - y) : edge((Math.hypot(x / 0.072, (y - 1.372) / 0.052) - 1) * 0.06)); }
  }
  if (part === 'body' && arm > 0.5 && (o.wrist === 'bands' || o.wrist === 'watch' && x > 0)) { const [a, b, k] = o.wrist === 'bands' ? [0.836, 0.954, 0.0055] : [0.895, 0.935, 0.003]; if (t > a && t < b) d = Math.max(d, k * edge(Math.min(t - a, b - t) * 0.44, 0.004)); }
  if (part === 'body' && o.top === 'cami' && arm < 0.5 && y > 0.90 && y < 1.290) { const s = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }; d = 0.004 * edge(1.254 + 0.018 * s(0.020, 0.085, Math.abs(x)) + 0.014 * s(0.02, -0.03, z) - y); }
  if (part.startsWith('leg')) {
    if (o.legs === 'knee') d = 0.004 * edge(0.469 - y); if (o.legs === 'thighsocks') d = 0.0012 * edge(0.701 - y); if (o.legs === 'kneesocks') d = 0.0012 * edge(0.441 - y);
  }
  return d;
}
