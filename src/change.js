// From one movement to the next. A walk begins with the foot that swings and gathers speed, and ends with the feet together: its steps are carried on by phase, never by
// the clock. Whatever the change, a foot that stands on the floor keeps its place until it is lifted; the way to its new place is made in the air.
import { sample, blend, gaitRate } from './motion.js';
const { sin, abs, min, max, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, SIDES = ['L', 'R'], isGait = (m) => m === 'walk' || m === 'run', turnBack = (a) => a - 360 * Math.round(a / 360);
const TOGETHER = 0.3;      // the point of the cycle (and half a cycle on) where one foot stands under her and the other passes it

export class Change {
  constructor() { this.move = this.goal = 'idle'; this.t = 0; this.u = 0; this.rate = 1; this.run = 0; this.end = null; this.out = null; this.from = null; this.k = 1; this.off = null; this.home = 0; }
  go(move) {
    this.goal = move; if (!this.out) { this.enter(move); return; }
    if (isGait(this.move)) { if (isGait(move)) { if (this.end !== null) { this.from = this.out; this.k = 0; this.fresh = true; } this.end = null; this.move = move; } else if (this.end === null) { const least = this.u + (this.run > 0.5 ? 0.62 : 0.28); this.end = Math.ceil((least - TOGETHER) * 2) / 2 + TOGETHER; } return; }
    const h = this.out.heading || 0; if (this.move === move) { this.home = 0; return; } if (this.move === 'turn' && h > 6 && h < 354) { this.home = h > 180 ? 1.7 : -1.7; return; }      // half turned round: she steps on or back, whichever is shorter, until she faces you
    this.home = 0; this.enter(isGait(move) && ((this.out.seat || 0) > 0.05 || min(this.out.feet.L[1], this.out.feet.R[1]) > 0.03) ? 'idle' : move);      // she gets up, or lands, before she walks
  }
  enter(move) {
    this.move = move; this.t = 0; this.end = null; if (isGait(move)) { this.u = 0.72; this.rate = 0.2; this.run = 0; } this.from = this.out; this.k = this.out ? 0 : 1; this.off = null; this.fresh = true; this.home = 0;
  }
  gait(o, dt) {
    const quick = max(o.speed, 0.05), a = { ...o, speed: quick }, wf = gaitRate(a, false), rf = gaitRate(a, true), want = this.end === null && this.move === 'run' ? 1 : 0; this.run += clamp(want - this.run, -dt / 0.45, dt / 0.7);
    const f = wf + (rf - wf) * ease(this.run); let r; if (this.end !== null) { const left = this.end - this.u; r = this.rate = min(this.rate + dt / 0.6, max(0.10, Math.sqrt(left / 0.34)), 1); } else r = this.rate = o.speed ? min(1, this.rate + dt / 0.6) : 0;
    let du = f * r * dt; if (this.end !== null) du = min(this.end - this.u, max(du, dt * 0.08)); this.u += du;
    const p = this.run < 1e-3 ? sample('walk', this.u / wf, a) : this.run > 0.999 ? sample('run', this.u / rf, a) : blend(sample('walk', this.u / wf, a), sample('run', this.u / rf, a), ease(this.run));
    p.flow = dt > 0 ? p.flow / f * du / dt : 0; return p;
  }
  step(dt, o) {      // o = the page's live settings; o.move is what she should be doing
    if (o.move !== this.goal) this.go(o.move); let p; const g = isGait(this.move);
    if (g) {
      p = this.gait(o, this.fresh ? 0 : dt);
      if (this.end !== null) {      // slowing down: arms and hips come to rest, the last foot is set down beside the other
        const left = this.end - this.u, rest = sample('idle', 0, o), feet = p.feet, k = ease(1 - left / 0.5), flow = p.flow, last = abs(this.end % 1 - TOGETHER) < 0.01 ? 'R' : 'L', s = ease(1 - left / 0.2); p = blend(p, rest, k); p.flow = flow; p.feet = feet;
        if (s > 0) feet[last] = feet[last].map((x, i) => x + ((rest.feet[last][i] || 0) - x) * s);
      }
    } else { this.t += this.fresh ? 0 : dt * (this.home || 1); p = sample(this.move, this.t, o); }
    if (this.from) {
      const F = this.from, heavy = F.seat || p.seat, far = abs(turnBack((F.heading || 0) - (p.heading || 0)));
      if (this.fresh) {
        this.off = {}; this.at = {}; const air = min(F.feet.L[1], F.feet.R[1]) > 0.012; let next = 0;
        const way = (q) => hypot(F.feet[q][0] - p.feet[q][0], F.feet[q][2] - p.feet[q][2]) + abs(turnBack((F.feet[q][4] || 0) + (F.feet[q][5] || 0) - (p.feet[q][4] || 0) - (p.feet[q][5] || 0))) * 0.002;
        for (const q of [...SIDES].sort((a, b) => F.feet[b][1] - F.feet[a][1] || way(b) - way(a))) { const d = Array.from({ length: 6 }, (_, i) => (F.feet[q][i] || 0) - (p.feet[q][i] || 0)), w = way(q); d[5] = turnBack(d[5]); this.off[q] = d; const len = air ? 0.24 : (heavy ? 0.32 : 0.24) + min(0.2, w * 0.4); this.at[q] = { t: air ? 0 : next, len, lift: air || w < 0.006 || F.feet[q][1] > 0.02 ? 0 : min(0.05, 0.012 + 0.13 * w) }; if (!air && w >= 0.006) next += len * 0.92; }
        this.since = 0; this.len = max(heavy ? 0.75 : g ? 0.5 : 0.38, g ? 0 : next, far / 240);
      } else this.since += dt;
      const feet = p.feet, flow = p.flow || 0; this.k = min(1, this.since / this.len); if (this.k < 1) { const h = (p.heading || 0) + turnBack((F.heading || 0) - (p.heading || 0)), H = F.e.Hips, near = { ...F, heading: h, e: { ...F.e, Hips: [H[0], H[1] + h - (F.heading || 0), H[2]] } }; p = blend(near, p, ease(this.k)); p.flow = flow; } p.feet = { L: [...feet.L], R: [...feet.R] }; let open = this.k < 1;
      for (const q of SIDES) {
        const d = this.off[q], w = this.at[q], f = p.feet[q]; let up = 0;
        if (g) { const lift = clamp(f[1] / 0.035), quick = Math.exp(-dt * 14), slow = Math.exp(-dt * 13 * lift); if (!this.fresh) { for (const i of [0, 2, 4, 5]) d[i] *= slow; d[1] *= quick; d[3] *= quick; } for (let i = 0; i < 6; i++) f[i] = (f[i] || 0) + d[i]; if (hypot(d[0], d[2]) > 5e-4 || abs(d[1]) > 5e-4) open = true; }
        else { const s = clamp((this.since - w.t) / w.len), keep = 1 - ease(s); for (let i = 0; i < 6; i++) f[i] = (f[i] || 0) + d[i] * keep; up = w.lift * sin(Math.PI * s); f[1] += up; p.root[0] += (q === 'L' ? -1 : 1) * up * 0.35; if (s < 1) open = true; }
        f[1] = max(0, f[1]);
      }
      if (!open) this.from = null;
    }
    this.fresh = false; this.out = p; const there = (a = 0) => a < 0.5 || a > 359.5; if (this.home && there(p.heading) && SIDES.every((q) => there(p.feet[q][5]))) { this.enter(this.goal); }
    if (g && this.end !== null && this.end - this.u < 1e-4) this.enter(this.goal); else if (this.move === 'idle' && isGait(this.goal) && this.k >= 1) this.enter(this.goal);
    return p;
  }
}
