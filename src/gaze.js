// Where her eyes go. She looks at you, straight ahead, or at something off to the side, for irregular lengths of time and never on a schedule. The eyes
// jump (a jump takes 25 ms + 2.4 ms per degree), the head follows the larger ones more slowly, and the eyes turn back under it so they keep what they
// look at. Between the jumps they are never quite still. Numbers after "Eyes Alive" (Lee, Badler, Badler 2002), see docs/research.md.
import * as THREE from 'three';
const Q = new THREE.Quaternion(), D = new THREE.Vector3(), H = new THREE.Vector3(), DEG = 180 / Math.PI, R = Math.random, clamp = (x, a) => Math.max(-a, Math.min(a, x)), span = (a, b) => a + (b - a) * R(), exp = (mean) => -mean * Math.log(1 - 0.98 * R());
export const RANGE = { yaw: 30, pitch: 18, x: 0.0080, y: 0.0040 };      // degrees the eyes turn, and how far that moves the iris (metres, rest space)
const REACH = 56;                                                      // further round than this she cannot see you: head and eyes together do not get there
// how likely each is next: you, ahead, aside; and a factor on how long she stays with you
const HABIT = { idle: [0.36, 0.30, 0.34, 1], walk: [0.26, 0.48, 0.26, 0.8], run: [0.16, 0.68, 0.16, 0.6], wave: [0.80, 0.08, 0.12, 1.5], cheer: [0.55, 0.25, 0.20, 1], jump: [0.45, 0.45, 0.10, 1], turn: [0.50, 0.42, 0.08, 1], sit: [0.38, 0.24, 0.38, 1.2], dance: [0.40, 0.30, 0.30, 0.9] };
export class Gaze {
  constructor() { this.kind = 'you'; this.until = 1.6; this.at = [0, 0]; this.from = [0, 0]; this.now = [0, 0]; this.p = 1; this.len = 0.05; this.tiny = [0, 0]; this.next = 0.6; this.share = 0.5; this.head = [0, 0]; this.v = [0, 0]; this.you = [0, 0]; this.seen = true; this.blink = false; }
  jump(size) { this.from = [...this.now]; this.p = 0; this.len = 0.025 + 0.0024 * size; }
  pick(t, live) {
    let [a, b, c, stay] = HABIT[live.move] || HABIT.idle; if (live.talk) { a *= 0.9; c *= 1.5; stay *= 0.75; } if (live.mood === 'shy') { a *= 0.5; c *= 2; stay *= 0.5; } if (live.mood === 'surprised') a *= 3; if (!this.seen) a = 0;
    if (this.kind === 'you') a = 0; else if (this.kind === 'ahead') b = 0; else c *= 0.45;                       // now and then from one thing aside to another
    const x = R() * (a + b + c), was = this.now; this.kind = x < a ? 'you' : x < a + b ? 'ahead' : 'aside'; this.share = span(0.25, 0.6);
    if (this.kind === 'you') this.until = t + Math.min(7, 1.1 + exp(1.7)) * stay; else if (this.kind === 'ahead') { this.at = [span(-3, 3), span(-4, 1)]; this.until = t + Math.min(5, 0.9 + exp(1.3)); } else {
      let side = R() < 0.5 ? -1 : 1; if (Math.abs(was[0]) > 14) side = R() < 0.75 ? -Math.sign(was[0]) : side;
      const q = R(), y = live.mood === 'shy' || q < 0.38 ? span(-16, -7) : q < 0.58 ? span(6, 13) : span(-5, 4); this.at = [side * Math.min(40, 13 + exp(9)), y]; this.until = t + Math.min(3.2, 0.5 + exp(0.8)); }
    this.tiny = [0, 0]; this.next = t + span(0.3, 0.9);
  }
  // where her head wants to be turned, on top of the movement: [yaw, pitch] in degrees; call before the pose is laid on the bones
  turn(fig, cam, t, dt, live) {
    const j = ['Neck', 'Head'].reduce((s, n) => [s[0] + (live.joints[n]?.[1] || 0), s[1] - (live.joints[n]?.[0] || 0)], [0, 0]); this.base = j;
    fig.bones.Head.getWorldPosition(H); H.y += 0.06; D.copy(cam.position).sub(H); this.you = [((Math.atan2(D.x, D.z) * DEG - (fig.heading || 0)) % 360 + 540) % 360 - 180, Math.atan2(D.y, Math.hypot(D.x, D.z)) * DEG]; this.seen = Math.abs(this.you[0] - j[0]) < REACH; this.blink = false;
    if (dt === null) { this.head = [Math.abs(this.you[0]) > 105 ? 0 : clamp(this.you[0] * 0.5, 22), 0]; return this.head; }      // a still picture: at you
    if (t > this.until || (this.kind === 'you' && !this.seen)) { const was = this.goal(); this.pick(t, live); const to = this.goal(), size = Math.hypot(to[0] - was[0], to[1] - was[1]); this.jump(size); this.blink = R() < (size > 28 ? 0.6 : size > 14 ? 0.3 : 0.06); }
    else if (t > this.next) {                                          // the small ones: between your eyes and mouth, or round what she looks at; at times two or three in a row
      const a = this.kind === 'you' ? 1.8 : 3.4, big = R() < 0.2 ? 1.8 : 1, n = [span(-a, a) * big, span(-a, a) * 0.6 * big]; this.jump(Math.hypot(n[0] - this.tiny[0], n[1] - this.tiny[1])); this.tiny = n; this.next = t + (R() < 0.22 ? span(0.10, 0.20) : 0.28 + Math.min(1.8, exp(0.55))); }
    const g = this.kind === 'you' ? [clamp((this.you[0] - j[0]) * 0.5, 22), clamp(this.you[1] * 0.3, 8)] : this.kind === 'ahead' ? [0, 0] : [Math.sign(this.at[0]) * Math.max(0, Math.abs(this.at[0]) - 8) * this.share * 1.2, this.at[1] * this.share * 0.6];
    for (const i of [0, 1]) { this.v[i] += ((g[i] - this.head[i]) * 42 - this.v[i] * 12.5) * dt; this.head[i] += this.v[i] * dt; }
    return this.head;
  }
  goal() { const [x, y] = this.kind === 'you' ? this.you : [this.base[0] + this.at[0], this.base[1] + this.at[1]]; return [x + this.tiny[0], y + this.tiny[1]]; }
  // after the pose: { x, y } iris offset, lid = how far the lids sink, blink = blink now
  update(fig, dt) {
    const to = dt === null ? this.you : this.goal(); if (dt === null) this.now = [...to]; else { this.p = Math.min(1, this.p + dt / this.len); const k = this.p * this.p * (3 - 2 * this.p); this.now = [0, 1].map((i) => this.from[i] + (to[i] - this.from[i]) * k); }
    const [a, b] = [this.now[0] + (fig.heading || 0), this.now[1]].map((x) => x / DEG); D.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).applyQuaternion(fig.bones.Head.getWorldQuaternion(Q).invert()); let yaw = Math.atan2(D.x, D.z) * DEG, pitch = Math.atan2(D.y, Math.hypot(D.x, D.z)) * DEG;
    if (Math.abs(yaw) > 75) yaw = pitch = 0; yaw = clamp(yaw, RANGE.yaw); pitch = clamp(pitch, RANGE.pitch); this.eye = [yaw, pitch];
    return { x: yaw / RANGE.yaw * RANGE.x, y: pitch / RANGE.pitch * RANGE.y, lid: Math.max(0, -pitch / RANGE.pitch) * 0.22, blink: this.blink };
  }
}
