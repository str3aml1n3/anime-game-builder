// Procedural movement. A move is a function of time -> pose { e: joint angles in degrees, root: hip offset, feet: ankle targets }.
// Poses are numbers, so any two can be cross-faded; the legs are then solved from the feet up (two-bone IK), so soles never slide.
import * as THREE from 'three';
const D = Math.PI / 180, sin = Math.sin, cos = Math.cos, PI2 = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (t) => t * t * (3 - 2 * t);
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], BEND = [[34, 52, 62], [82, 110, 70], [86, 112, 72], [88, 112, 72], [90, 110, 70]], MEET = [0, 3, 0, -5, -10];      // degrees at a full fist; how far the closing fingers lean towards the middle of the palm
// A hand is five curls (thumb to little finger, 0 open to 1 fist) and optionally how far the fingers are spread, and how much the knuckles stay straight while the fingers hook over an edge. At rest the little finger is always the most bent.
const REST = [0.16, 0.13, 0.2, 0.28, 0.36], FIST = [0.94, 0.95, 0.98, 1, 1], LOOSE = [0.45, 0.5, 0.58, 0.67, 0.75], OPEN = [0, 0.02, 0.04, 0.08, 0.12, 1], PEACE = [0.98, 0.02, 0.05, 1, 1, 1.3], HOLD = [0.20, 0.66, 0.72, 0.74, 0.70, 0, 1], ONHIP = [0.1, 0.13, 0.17, 0.21, 0.26];
export const MOVES = ['idle', 'walk', 'run', 'dance', 'wave', 'cheer', 'jump', 'turn', 'sit', 'pose'];

const base = () => ({ e: {}, root: [0, 0, 0], lag: { L: 0, R: 0 }, hand: { L: REST, R: REST }, feet: { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0] } });      // foot: x, lift, z, pitch, yaw
const both = (p, n, f) => { p.e[n + 'L'] = f(1); p.e[n + 'R'] = f(-1); };

function idle(t) {
  const p = base(), b = sin(t * 1.7), s = sin(t * 0.55), slow = sin(t * 0.31 + 1);
  p.root = [0.016 * s, -0.004 - 0.002 * b, 0]; p.e = { Hips: [0, 2 * s, -2.2 * s], Spine: [0.8 * b, -1 * s, 2.0 * s], Chest: [-1.2 * b, -1 * s, 1.1 * s], Neck: [0, 0, 0], Head: [1.5 * slow - 0.5 * b, 4 * slow, 1.6 * sin(t * 0.55 - 0.6)] };
  both(p, 'UpperArm', (m) => [-2 + 1.0 * b, 0, m * (-6 + 0.8 * b)]); both(p, 'LowerArm', (m) => [-9 - 1.5 * b, 0, m * 1]); both(p, 'Hand', (m) => [0, 0, m * 3]);
  p.feet.L = [0.004, 0, -0.012, 0, 6]; p.feet.R = [-0.004, 0, 0.014, 0, -6]; return p;
}
// one foot of a gait: planted for `stance` of the cycle and carried back with the ground, then lifted through
function step(u, stride, stance, lift, toe, heel) {
  u = ((u % 1) + 1) % 1;
  if (u < stance) { const k = u / stance, off = Math.max(0, (k - 0.62) / 0.38), hit = Math.max(0, 1 - k / 0.16); return [stride * (0.5 - k), 0, toe * ease(off) - heel * hit * hit]; }
  const k = (u - stance) / (1 - stance), z = -0.5 + k + 0.10 * sin(k * Math.PI * 2) * -1; return [stride * z, lift * sin(Math.PI * Math.pow(k, 0.85)), k < 0.45 ? toe * (1 - ease(k / 0.45)) : -heel * ease((k - 0.45) / 0.55)];
}
export const gaitRate = (o, run) => o.speed * (run ? 1.42 : 0.98) / Math.sqrt(o.leg / 0.78);      // strides a second
function gait(t, o, run) {
  const p = base(), leg = o.leg / 0.78, stride = (run ? 0.92 : 0.56) * o.stride * leg, f = gaitRate(o, run), u = t * f, st = run ? 0.36 : 0.60, a = u * PI2, s = sin(a + 0.6), c2 = cos(a * 2 + (run ? 2.6 : 0.9));
  for (const [q, ph] of [['L', 0], ['R', 0.5]]) { const [z, y, pitch] = step(u + ph, stride, st, run ? 0.17 : 0.058, run ? 42 : 34, run ? 8 : 15), m = q === 'L' ? 1 : -1; p.feet[q] = [-m * (run ? 0.050 : 0.044), y, z + (run ? -0.03 : 0), pitch, m * 3]; }
  const w = o.sway, hop = run ? 0.026 * c2 : 0.012 * c2; p.root = [0.017 * w * cos(a - 0.5), (run ? -0.060 : -0.026) * leg + hop, run ? 0.03 : 0];
  p.e = { Hips: [run ? 8 : 2, 7 * w * cos(a), 4.2 * w * sin(a + 0.9) * -1], Spine: [run ? 4 : 0.5, -5 * w * cos(a), 3 * w * sin(a + 0.9)], Chest: [run ? 3 : -1.5, -6 * w * cos(a), 1.6 * w * sin(a + 0.9)], Neck: [0, 2 * cos(a), 0], Head: [(run ? -8 : 0) + 1.2 * c2, 3 * cos(a), 0.8 * s] };
  for (const [q, m] of [['L', 1], ['R', -1]]) { const k = cos(a - 0.25) * m; p.e['UpperArm' + q] = run ? [26 * k + 8, 0, m * -5] : [19 * k + 1, 0, m * (-5 - 1.5 * k)]; p.e['LowerArm' + q] = run ? [-88 + 12 * k, 0, m * -14] : [-15 + 8 * cos(a - 0.75) * m, 0, m * 2]; p.e['Hand' + q] = [run ? 0 : 5 * cos(a - 1.3) * m, 0, m * 4]; p.hand[q] = run ? LOOSE : REST.map((x, i) => x + 0.05 + (0.05 + 0.012 * i) * cos(a - 1.5 - 0.12 * i) * m); }
  p.flow = stride / st * f; return p;
}
const raise = (p, q, s, x = 0) => { const m = q === 'R' ? 1 : -1; p.e['UpperArm' + q] = [-18, 0, m * (-34 + x)]; p.e['LowerArm' + q] = [0, m * 70, m * (-104 + 12 * s)]; p.e['Hand' + q] = [0, 0, m * 6 * s]; };
function wave(t) { const p = idle(t), w = sin(t * 6.2); p.e.UpperArmR = [-20, 0, -30]; p.e.LowerArmR = [0, 70, -112 + 15 * w]; p.e.HandR = [0, 0, 9 * sin(t * 6.2 - 0.7)]; p.e.Head = [2, 0, 5]; p.e.Chest = [0, 0, -2]; p.hand.R = OPEN; return p; }
// an idol routine, 16 beats: hips lead, knees bounce on every beat with the feet planted, arms change every 4 beats
function dance(t) {      // the arms are on their way to the next figure for a beat
  const b = t * 2.1, part = Math.floor(b / 4); let p = figure(b, part % 4); const k = ease(clamp((b - part * 4) / 1.1, 0, 1)); if (k < 1) p = blend(figure(b, (part + 3) % 4), p, k); return p;
}
function figure(b, part) {
  const p = base(), s = sin(b * Math.PI / 2), hop = 0.5 - 0.5 * cos(b * PI2);
  p.root = [0.045 * s, -0.012 - 0.026 * hop, 0]; p.e = { Hips: [0, 10 * s, 3.5 * s], Spine: [0, -6 * s, -4 * s], Chest: [0, -8 * s, -3 * s], Neck: [0, 0, 0], Head: [3 * hop, 0, 5 * s] };
  for (const [q, m] of [['L', 1], ['R', -1]]) { const k = clamp(-m * s * 1.3 - 0.35, 0, 1); p.feet[q] = [m * 0.018, 0.0, 0, 24 * k, m * 8]; }
  const hip = (q) => { const m = q === 'R' ? 1 : -1; p.e['UpperArm' + q] = [24, 0, m * -14]; p.e['LowerArm' + q] = [-34, 0, m * 52]; p.hand[q] = ONHIP; p.hip = { L: 0, R: 0, [q]: 1 }; }, sw = (q) => { const m = q === 'R' ? 1 : -1; p.e['UpperArm' + q] = [-16 * m * s - 10, 0, m * -4]; p.e['LowerArm' + q] = [-62 - 14 * m * s, 0, 0]; p.hand[q] = LOOSE.map((x) => x + 0.15); };
  if (part === 0) { sw('L'); sw('R'); } if (part === 1) { raise(p, 'R', s); p.hand.R = PEACE; hip('L'); } if (part === 2) { raise(p, 'L', s); p.hand.L = PEACE; hip('R'); } if (part === 3) { raise(p, 'L', s, -10); raise(p, 'R', s, -10); p.hand.L = p.hand.R = OPEN; }
  p.mood = { Smile: 0.8 }; return p;
}
function cheer(t) {
  const p = base(), u = (t * 1.25) % 1, air = u > 0.42 && u < 0.80 ? sin((u - 0.42) / 0.38 * Math.PI) : 0, dip = u < 0.42 ? sin(u / 0.42 * Math.PI) : u > 0.80 ? 0.7 * sin((u - 0.80) / 0.20 * Math.PI) : 0;
  p.root = [0, -0.085 * dip + 0.11 * air, 0]; p.e = { Hips: [4 * dip, 0, 0], Spine: [5 * dip - 4 * air, 0, 0], Chest: [-4 * air, 0, 0], Neck: [0, 0, 0], Head: [-4 * air + 5 * dip, 0, 0] };
  for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; raise(p, q, air, 12 - 24 * air); p.hand[q] = FIST; p.feet[q] = [m * -0.01, 0.11 * air, -0.05 * air, 36 * air, m * 6]; } p.mood = { Smile: 1, Open: 0.45 * air }; return p;
}
function pose(t, o) { return o?.stance === 'folder' ? folder(t) : peace(t); }
function folder(t) {      // Viv's own: weight on the right leg, that hip out, left hand on the other one, a folder at the shoulder, head tipped
  const p = idle(t), b = sin(t * 1.7), s = sin(t * 0.55); p.root = [-0.064 + 0.004 * s, -0.022 - 0.002 * b, 0]; p.e.Hips = [0, 8, 10]; p.e.Spine = [0, -4, -8]; p.e.Chest = [-2 - b, -3, -6]; p.e.Head = [4 - 0.4 * b, -4 + 2 * s, 15 + s];
  p.e.UpperArmL = [30, 0, 26]; p.e.LowerArmL = [-40, 0, -70]; p.hand.L = ONHIP; p.hip = { L: 1, R: 0 };
  p.e.UpperArmR = [-8, 0, -14]; p.e.LowerArmR = [-12 - b, 66, -128]; p.hand.R = HOLD; p.hold = 1; p.feet.L = [0.030, 0, 0.050, 12, 18]; p.feet.R = [0, 0, -0.012, 0, -8]; return p;
}
function peace(t) {      // hand on the hip, weight on one leg, a peace sign
  const p = idle(t), b = sin(t * 1.7); p.root = [0.034, -0.012 - 0.002 * b, 0]; p.e.Hips = [0, -8, -5]; p.e.Spine = [0, 3, 6]; p.e.Chest = [-1 - b, 3, 3]; p.e.Head = [2, 4, -7]; p.e.UpperArmL = [26, 0, 16]; p.e.LowerArmL = [-36, 0, -54]; p.hand.L = ONHIP; p.hip = { L: 1, R: 0 };
  p.e.UpperArmR = [-34, 0, -8]; p.e.LowerArmR = [-10, 66, -128]; p.e.HandR = [0, 0, -4 + b]; p.hand.R = PEACE; p.feet.R = [-0.03, 0.0, 0.055, 16, -16]; p.feet.L = [0, 0, -0.01, 0, 8]; return p;
}
// a high jump: she sinks and swings her arms back, pushes off through the toes, draws the knees up, reaches for the floor and gives way when it comes. The flight is a true throw
const HOP = { len: 2.7, go: 0.62, air: 0.45, high: 0.25 }, soft = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
function jump(t) {
  const u = t % HOP.len, { go, air, high } = HOP, land = go + air, f = clamp((u - go) / air, 0, 1), fly = 4 * f * (1 - f), up = u > go && u < land, r = u - land;
  const crouch = u < go ? soft(0, 0.40, u) * (1 - soft(0.46, go, u)) : 0, give = r > 0 ? soft(0, 0.13, r) * (1 - soft(0.20, 0.85, r)) : 0, rest = 1 - soft(0, 0.3, u) + soft(land + 0.35, land + 1.1, u), settle = r > 0 ? sin(clamp((r - 0.75) / 0.7, 0, 1) * Math.PI) * 0.012 : 0;
  const rise = soft(0.46, go, u) * (1 - soft(land, land + 0.10, u)), tuck = up ? sin(Math.PI * Math.pow(f, 0.85)) : 0, low = 0.15 * crouch + 0.12 * give, i = idle(t), p = base();
  p.root = [0.016 * sin(t * 0.55) * rest, -low - 0.004 + 0.028 * rise + high * fly + settle * 0.4, -0.035 * crouch - 0.030 * give + 0.012 * rise];
  p.e = { Hips: [17 * crouch + 13 * give - 3 * rise, 0, 0], Spine: [12 * crouch + 9 * give - 5 * rise + 7 * tuck, 0, 0], Chest: [7 * crouch + 6 * give - 5 * rise + 3 * tuck, 0, 0], Neck: [0, 0, 0], Head: [-16 * crouch - 12 * give - 3 * rise, 0, 0] };
  // the arms lead: back in the crouch, up with the push, out to the sides on the way down, and they swing on after the landing
  const back = soft(0, 0.38, u) * (1 - soft(0.42, 0.60, u)), high_ = soft(0.44, go + 0.08, u) * (1 - soft(go + air * 0.45, land + 0.10, u)), out = soft(go + air * 0.35, land, u) * (1 - soft(land + 0.10, land + 0.75, u));
  for (const [q, m] of [['L', 1], ['R', -1]]) {
    p.e['UpperArm' + q] = [-2 + 44 * back - 128 * high_ - 24 * out, 0, m * (-6 + 10 * high_ + 34 * out)]; p.e['LowerArm' + q] = [-9 - 22 * back - 26 * high_ - 34 * out - 10 * crouch, 0, m]; p.e['Hand' + q] = [-10 * out + 6 * back, 0, m * 3];
    p.hand[q] = mix(mix(REST, LOOSE, clamp(back + give, 0, 1)), OPEN.slice(0, 5), clamp(high_ + out * 0.8, 0, 1));
    const lift = up ? high * fly + 0.15 * tuck * (q === 'L' ? 1 : 0.72) : 0, toe = up ? 46 - 40 * soft(0.55, 1, f) : 44 * soft(0.50, go, u) * (u <= go ? 1 : 0) + 6 * (r >= 0 ? 1 - soft(0, 0.06, r) : 0);
    p.feet[q] = [i.feet[q][0], lift, i.feet[q][2] - 0.12 * tuck * (q === 'L' ? 1 : 0.6), toe, m * 6]; }
  p.mood = { Smile: 0.35 + 0.65 * soft(go, go + 0.2, u) * (1 - soft(land + 0.6, land + 1.2, u)), Open: 0.5 * tuck }; return p;
}
// once round on the spot, so the outfit shows from all sides: head first, then the shoulders, the hips, and the feet in small steps; then she stands for a moment
const ROUND = { len: 7.2, from: 0.5, step: 0.40, n: 9 };
function turn(t) {
  const { len, from, step: T, n } = ROUND, u = t % len, k = (u - from) / T, by = 360 / (n - 1), p = idle(t), whole = (x) => 360 * clamp((x - from - 0.35 * T) / (T * n - 0.35 * T), 0, 1), glide = (x) => { const v = whole(x), e = 26; return v < e ? v * v / (2 * e) + 0 : v > 360 - e ? 360 - (360 - v) ** 2 / (2 * e) : v - e / 2 + e * (v - e) / (360 - 2 * e); };
  const on = soft(from - 0.2, from + 0.5, u) * (1 - soft(from + T * n - 0.1, from + T * n + 0.7, u)), yaw = glide(u), chest = glide(u + 0.16) - yaw, head = glide(u + 0.34) - yaw, a = k * Math.PI;
  // the feet take turns: each step carries a foot two parts of the way on, the first and the last carry one
  for (const [q, m, odd] of [['L', 1, 0], ['R', -1, 1]]) { let at = 0, lift = 0; for (let i = odd; i < n; i += 2) { const s = clamp((k - i - 0.04) / 0.92, 0, 1), to = Math.min(360, (i + (i === n - 1 ? 0 : 1)) * by), was = i < 2 ? 0 : (i - 1) * by; if (s > 0) { at = was + (to - was) * ease(s); if (s < 1) lift = sin(Math.PI * Math.pow(s, 0.85)); } }
    const f = p.feet[q]; p.feet[q] = [f[0], 0.042 * lift, f[2], 20 * lift, f[4], at]; }
  const w = on * sin(a); p.root = [p.root[0] * (1 - on) , p.root[1] - 0.016 * on + 0.006 * on * cos(2 * a), 0]; const lean = 0.022 * w, r = yaw * D; p.root[0] += -lean * cos(r); p.root[2] += lean * sin(r);
  p.e.Hips = [p.e.Hips[0], yaw, p.e.Hips[2] * (1 - on) + 2.4 * w]; p.e.Spine = [p.e.Spine[0], chest * 0.5, p.e.Spine[2] * (1 - on) - 2 * w]; p.e.Chest = [p.e.Chest[0], chest * 0.5, p.e.Chest[2] * (1 - on)]; p.e.Head = [p.e.Head[0], p.e.Head[1] * (1 - on) + (head - chest) * 0.9, p.e.Head[2]];
  for (const [q, m] of [['L', 1], ['R', -1]]) { p.e['UpperArm' + q] = [-2 - 7 * m * on * cos(a), 0, m * (-6 - 13 * on)]; p.e['LowerArm' + q] = [-9 - 9 * on, 0, m]; p.hand[q] = mix(REST, OPEN.slice(0, 5), 0.35 * on); }
  p.heading = yaw; return p;
}
// sitting on a stool: hips back and down, feet where they stood, hands on her lap; now and then a foot swings or taps
export const SIT = { drop: 0.27, back: 0.17 };
function sit(t, o) {
  const p = base(), k = o.leg / 0.78, b = sin(t * 1.7), s = sin(t * 0.5), slow = sin(t * 0.31 + 1), u = t % 9, tap = u > 5 && u < 7 ? Math.abs(sin((u - 5) * PI2)) * sin((u - 5) / 2 * Math.PI) : 0;
  p.root = [0, -SIT.drop * k, -SIT.back * k]; p.seat = 1; p.e = { Hips: [-5, 1.2 * s, 0.8 * s], Spine: [3 + 0.8 * b, -s, 0.8 * s], Chest: [1 - 1.2 * b, -s, 0.6 * s], Neck: [0, 0, 0], Head: [2 + 1.5 * slow - 0.5 * b, 4 * slow, 2 * sin(t * 0.5 - 0.6)] };
  for (const [q, m] of [['L', 1], ['R', -1]]) { p.e['UpperArm' + q] = [-22 + b * 0.6, 0, m * -4]; p.e['LowerArm' + q] = [-40, 0, m * -24]; p.e['Hand' + q] = [0, 0, m * 4]; p.hand[q] = LOOSE.map((x) => x * 0.45); }
  p.feet.L = [-0.030, 0, 0.16 * k, 0, 4]; p.feet.R = [0.030, 0, 0.10 * k, 14 * tap, -4]; return p;
}
const MAKE = { idle, wave, dance, cheer, jump, turn, sit, pose, walk: (t, o) => gait(t, o, false), run: (t, o) => gait(t, o, true) };
// Her hands hang turned a little inwards, as drawn. With the elbow bent that turn is taken back, so fists and signs keep facing the way they are posed.
export function sample(name, t, o) {
  const p = MAKE[name](t, o); for (const [q, m] of [['L', 1], ['R', -1]]) { const h = p.e['Hand' + q] ||= [0, 0, 0], k = clamp((Math.max(...(p.e['LowerArm' + q] || [0]).map(Math.abs)) - 25) / 30, 0, 1); h[1] += 35.5 * m * k; }
  // follow through: the wrist, then each finger from the first to the little one, answers what the forearm did a moment ago
  if (o.speed !== 0) { const w = MAKE[name](t - 0.05, o); for (const q of ['L', 'R']) { const a = p.e['LowerArm' + q] || [0, 0, 0], b = w.e['LowerArm' + q] || [0, 0, 0], u = p.e['UpperArm' + q] || [0, 0, 0], v = w.e['UpperArm' + q] || [0, 0, 0], d = clamp(a[2] - b[2], -9, 9), x = clamp(a[0] - b[0] + u[0] - v[0], -9, 9); p.e['Hand' + q][2] -= d * 0.7; p.e['Hand' + q][0] -= x * 0.6; p.lag[q] = d; } }
  return p;
}

const lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => lerp(a[i] ?? 0, b[i] ?? 0, k));
export function blend(a, b, k) {
  const e = {}; for (const n of new Set([...Object.keys(a.e), ...Object.keys(b.e)])) e[n] = mix(a.e[n] || [0, 0, 0], b.e[n] || [0, 0, 0], k);
  const q = (x, y) => ({ L: mix(x.L, y.L, k), R: mix(x.R, y.R, k) }), mood = {}; for (const m of [a.mood, b.mood]) for (const n in m) mood[n] = lerp(a.mood?.[n] || 0, b.mood?.[n] || 0, k); return { e, seat: lerp(a.seat || 0, b.seat || 0, k), hold: lerp(a.hold || 0, b.hold || 0, k), hip: a.hip || b.hip ? { L: lerp(a.hip?.L || 0, b.hip?.L || 0, k), R: lerp(a.hip?.R || 0, b.hip?.R || 0, k) } : undefined, heading: lerp(a.heading || 0, b.heading || 0, k), root: mix(a.root, b.root, k), hand: q(a.hand, b.hand), lag: b.lag, feet: q(a.feet, b.feet), mood, flow: lerp(a.flow || 0, b.flow || 0, k) };
}

const X = new THREE.Vector3(1, 0, 0), DOWN = new THREE.Vector3(0, -1, 0), eul = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qh = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), ax = new THREE.Vector3();
// The fingers of one hand as they lie at rest: the palm's upright, the common axis they close about and how far each one points away from the middle finger.
export function fan(B, s) {
  const k = B['Hand' + s]; if (k.userData.fan) return k.userData.fan; const dir = (f) => B[f + '2' + s].position.clone().normalize(), mid = dir('Middle'), up = mid.clone().cross(ax.fromArray(B['Middle1' + s].userData.curl)).normalize(), across = (d) => d.clone().cross(up).negate().normalize(), close = across(mid), own = FINGERS.map((f) => [2, 3, 3].map((j) => across(B[f + j + s].position.clone()))), splay = FINGERS.map((f, i) => { if (!i) return 0; const d = dir(f); return Math.atan2(v0.copy(mid).cross(d).dot(up), mid.dot(d)); });
  return k.userData.fan = { up, close, own, splay, side: Math.sign(splay[4]) || 1 };
}
// how far a rotation turns about an axis (the rest of it is a swing)
const turned = (q, a) => { const t = 2 * Math.atan2(q.x * a.x + q.y * a.y + q.z * a.z, q.w); return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; };
function forearms(B) {
  for (const s of ['L', 'R']) {      // forearm: the elbow end keeps out of its own turn, the wrist end takes the hand's along, the middle lies halfway
    v0.copy(B['Hand' + s].position).normalize(); const low = turned(B['LowerArm' + s].quaternion, v0), hand = turned(B['Hand' + s].quaternion, v0); for (const [k, a] of [['A', -low], ['M', (hand - low) / 2], ['Z', hand]]) B[`LowerArm${k}${s}`].quaternion.setFromAxisAngle(v0, a); }
}
// sitting: each hand lies on its thigh, whatever her proportions. The arm keeps the bend of the pose and is only led there, elbow and shoulder in turn
const E = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), K = new THREE.Vector3(), N = new THREE.Vector3(), qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
const HIP = { up: 0.048, wrist: 1.75, palm: 1.50, off: 0.030, down: 0.45 };
// brings the wrist to T by turning elbow and shoulder in turn
function lead(B, s, hand, T) {
  for (let i = 0; i < 10; i++) for (const n of ['LowerArm', 'UpperArm']) { const b = B[n + s]; b.updateWorldMatrix(true, true); b.getWorldPosition(E); hand.getWorldPosition(H); H.sub(E).normalize(); K.subVectors(T, E).normalize(); qw.setFromUnitVectors(H, K); b.parent.getWorldQuaternion(qp); qw.premultiply(qp.clone().invert()).multiply(qp); b.quaternion.premultiply(qw); }
}
// lays the hand down: the middle finger `along`, its back towards N
function lay(hand, F, mid, along, k) {
  N.addScaledVector(along, -N.dot(along)).normalize(); const u = F.up.clone(); m4.makeBasis(mid, u, E.crossVectors(mid, u).normalize().clone()); m5.makeBasis(along, N, H.crossVectors(along, N).normalize()); qw.setFromRotationMatrix(m5.multiply(m4.transpose())); hand.parent.getWorldQuaternion(qp); hand.quaternion.slerp(qw.premultiply(qp.invert()), k);
}
function onLap(fig, k) {
  const B = fig.bones; fig.group.updateWorldMatrix(true, true); const size = fig.group.getWorldScale(E).x;
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const hand = B['Hand' + s], up = fig.lapHigh(s); B['UpperLeg' + s].getWorldPosition(T); B['LowerLeg' + s].getWorldPosition(K); N.subVectors(K, T).normalize(); T.lerp(K, 0.52); const along = N.clone(); N.set(0, 1, 0).addScaledVector(along, -along.y).normalize(); T.addScaledVector(N, (up + 0.034) * size); T.x -= m * 0.004 * size; hand.getWorldPosition(H); T.lerpVectors(H, T, k);
    lead(B, s, hand, T);
    hand.updateWorldMatrix(true, false); const F = fan(B, s), mid = B['Middle2' + s].position.clone().normalize(); along.addScaledVector(E.set(-m, 0, 0), 0.30).addScaledVector(N, -0.10).normalize(); lay(hand, F, mid, along, k);
  }
  forearms(B);
}
// a hand on the hip lies on whatever she wears there: the wrist at her side, the fingers forward and down along the cloth
function onHip(fig, hip) {
  const B = fig.bones, now = fig.now; fig.group.updateWorldMatrix(true, true); const size = fig.group.getWorldScale(E).x, hull = fig.hull;
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    const k = hip[s]; if (!(k > 0.01)) continue; const hand = B['Hand' + s], y = now['UpperLeg' + s].y + HIP.up, a = HIP.wrist, c = HIP.palm, R = hull.still ? hull.look(y - hull.dy, m * a)[0] : 0.17;
    const place = (v, ang, r) => v.set(m * Math.sin(ang) * r, y, 0.028 + Math.cos(ang) * r).sub(now.Hips).applyMatrix4(B.Hips.matrixWorld); place(T, a, R + HIP.off);
    hand.getWorldPosition(H); T.lerpVectors(H, T, k); lead(B, s, hand, T);
    hand.updateWorldMatrix(true, false); const F = fan(B, s), mid = B['Middle2' + s].position.clone().normalize(), along = new THREE.Vector3(-m * Math.cos(c), -HIP.down, Math.sin(c)).normalize().transformDirection(B.Hips.matrixWorld); N.set(m * Math.sin(c), 0.42, Math.cos(c)).transformDirection(B.Hips.matrixWorld); lay(hand, F, mid, along, k);
  }
  forearms(B);
}
// the right hand with the folder: at the height of the shoulder and in front of it, back of the hand outwards
const HELD = { at: [-0.120, 0.025, 0.140], along: [0.02, 1, -0.10], back: [-0.93, 0.05, 0.36] };
function onFolder(fig, k) {
  const B = fig.bones, now = fig.now, C = B.Chest.matrixWorld, hand = B.HandR; fig.group.updateWorldMatrix(true, true); T.fromArray(HELD.at).multiplyScalar(now.UpperArmR.distanceTo(now.LowerArmR) / 0.245).add(now.UpperArmR).sub(now.Chest).applyMatrix4(C); hand.getWorldPosition(H); T.lerpVectors(H, T, k); lead(B, 'R', hand, T);
  hand.updateWorldMatrix(true, false); N.fromArray(HELD.back).transformDirection(C); lay(hand, fan(B, 'R'), B.Middle2R.position.clone().normalize(), new THREE.Vector3().fromArray(HELD.along).transformDirection(C), k); forearms(B);
}
export function applyPose(fig, p, extra = {}) {
  const B = fig.bones, now = fig.now, deg = (n, a) => { const x = extra[n]; B[n].quaternion.setFromEuler(eul.set((a[0] + (x?.[0] || 0)) * D, (a[1] + (x?.[1] || 0)) * D, (a[2] + (x?.[2] || 0)) * D)); };
  fig.heading = p.heading || 0; const o = fig.o; B.Hips.position.set(now.Hips.x + p.root[0], now.Hips.y + p.root[1], now.Hips.z + p.root[2]); for (const n of ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR', 'HandL', 'HandR']) deg(n, p.e[n] || [0, 0, 0]);
  forearms(B);
  for (const s of ['L', 'R']) { const F = fan(B, s), hand = p.hand[s], wide = hand[5] || 0, hook = hand[6] || 0; FINGERS.forEach((f, i) => { const c = hand[i], shut = clamp(c * 1.6, 0, 1); for (let j = 0; j < 3; j++) {
    const b = B[f + (j + 1) + s], a = BEND[i][j] * (j === 0 ? Math.pow(Math.max(c, 0), 1.35) * (i ? 1 - 0.93 * hook : 1) : Math.pow(Math.max(c, 0), j === 1 ? 0.9 : 1.1));      // a finger closes from its middle joint first, the knuckle follows
    b.quaternion.setFromAxisAngle(i && !j ? F.close : i ? F.own[i][j] : ax.fromArray(b.userData.curl), a * D);
    if (i && !j) b.quaternion.multiply(q0.setFromAxisAngle(F.up, -(F.splay[i] * shut + -MEET[i] * F.side * D * shut) + F.splay[i] * (wide * 0.35 * (1 - shut) + hook * shut * 0.8) + (p.lag?.[s] || 0) * 0.5 * D * (1 - shut) * (0.6 + 0.2 * i)));
  } }); }
  for (const s of ['L', 'R']) { v0.subVectors(now['LowerArm' + s], now['UpperArm' + s]).normalize(); const y = v0.y, z = v0.z; v0.applyQuaternion(B['UpperArm' + s].quaternion); const up = clamp(Math.max((v0.y - y - 0.06) / 0.22, (v0.z - z - 0.25) / 0.20), 0, 1);      // raised or, on a seated figure, reaching forward: there it stood out behind the arm as a ball
     B['Pit' + s].scale.setScalar(Math.max(0.02, 1 - up * up * (3 - 2 * up))); }
  qh.copy(B.Hips.quaternion).invert();
  for (const s of ['L', 'R']) {
    const [x, y, z, tip, toes, way = 0] = p.feet[s], yaw = toes + way, cw = cos(way * D), sw = sin(way * D), pitch = o.flat && tip > 0 ? tip * clamp((p.flow || 0) / 0.3 + y / 0.03, 0.12, 1) : tip, F = now['Foot' + s], k = o.feet; let ty = F.y + y, tz = F.z + z; const front = 0.10 * k, back = -0.055 * k, h = F.y, a = pitch * D;      // roll over the ball of the foot (pitch > 0) or the heel (< 0)
    const piv = pitch > 0 ? front : back; ty += (h * cos(a) + piv * sin(a)) - h; tz += piv + (h * sin(a) - piv * cos(a));
    v0.set((F.x + x) * cw + tz * sw, ty, tz * cw - (F.x + x) * sw).sub(B.Hips.position).applyQuaternion(qh); v1.copy(now['UpperLeg' + s]).sub(now.Hips); v0.sub(v1); const L = clamp(v0.length(), 0.2, (fig.leg.thigh + fig.leg.shin) * 0.9995), T = fig.leg.thigh, S = fig.leg.shin;
    const knee = Math.PI - Math.acos(clamp((T * T + S * S - L * L) / (2 * T * S), -1, 1)), lead = Math.acos(clamp((T * T + L * L - S * S) / (2 * T * L), -1, 1)); v0.normalize();
    B['UpperLeg' + s].quaternion.setFromUnitVectors(DOWN, v0).multiply(q0.setFromAxisAngle(X, -lead)); B['LowerLeg' + s].quaternion.setFromAxisAngle(X, knee);
    q1.setFromEuler(eul.set(pitch * D, yaw * D, 0, 'YXZ')); eul.order = 'XYZ'; q0.copy(B.Hips.quaternion).multiply(B['UpperLeg' + s].quaternion).multiply(B['LowerLeg' + s].quaternion).invert(); B['Foot' + s].quaternion.copy(q0).multiply(q1);
    for (const n of ['UpperLeg' + s, 'LowerLeg' + s, 'Foot' + s]) if (extra[n]) { const e = extra[n]; B[n].quaternion.multiply(q0.setFromEuler(eul.set(e[0] * D, e[1] * D, e[2] * D))); }
  }
  if (p.hip) onHip(fig, p.hip);
  if (p.hold > 0.01) onFolder(fig, p.hold);
  if (p.seat > 0.01) onLap(fig, p.seat);
}
