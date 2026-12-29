// Her clothed outline, for hair to rest on. The torso is a table: how far skin or cloth reaches from the middle, per height and direction, measured after every change of
// body or clothes. Arms and hands are capsules with measured thickness. The spring bones use it on their joints (springs.js), the shader on every point of a strand (CLEAR in paint.js).
import * as THREE from 'three';
import { shared } from './paint.js';

export const AROUND = 48, UP = 60, Y0 = 0.60, Y1 = 1.445, CZ = 0.028; const STEP = (Y1 - Y0) / (UP - 1), GAP = 0.010, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Vector3(), M4 = new THREE.Matrix4(), TORSO = ['Hips', 'Spine', 'Chest'], LIMB = [['UpperArm', 'LowerArm'], ['LowerArm', 'Hand'], ['Hand', 'Middle2']];
const HAIR = /^(cap|fringe|tail|loose|crown|head|eyes|lash|mouth|leg|cuff|glove|charms)/, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export class Outline {
  constructor(fig) { this.fig = fig; this.R = new Float32Array(AROUND * UP); this.thick = new Float32Array(6); this.round = new Float32Array(2); this.tex = new THREE.DataTexture(new Uint16Array(AROUND * UP * 4), AROUND, UP, THREE.RGBAFormat, THREE.HalfFloatType); this.tex.wrapS = THREE.RepeatWrapping; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; shared.uTorso.value = this.tex; this.caps = Array.from({ length: 8 }, () => ({ a: V.clone(), b: V.clone(), r: 0 })); }
  measure() {
    const { fig } = this, dy = this.dy = fig.now.Chest.y - fig.rest.Chest.y; let R = new Float32Array(AROUND * UP); const top = [[], []], far = LIMB.flatMap(() => [[], []]), ends = LIMB.flatMap(([a, b]) => ['L', 'R'].map((s) => [fig.now[a + s], fig.now[b + s]]));
    for (const s of fig.shapes) { const P = s.pos.array, rest = s.aRest.array, g = s.geos[0], lock = g.attributes.aLock, fall = g.attributes.aHang; for (let i = 0; i < s.part.length; i++) { const p = s.part[i]; if (!p || !fig.parts[p]?.visible) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (s.arm[i] > 0.5) { if (fall?.getX(i) > 0.01 || /^(tail|loose)/.test(p)) continue; const k = x > 0 ? 0 : 1; V.set(x, y, z); let best = 9, at = 0, high = 1; for (let l = 0; l < 3; l++) { const [a, b] = ends[l * 2 + k]; W.subVectors(b, a); const t = clamp(Q.subVectors(V, a).dot(W) / W.lengthSq(), 0, 1), d = Q.copy(a).addScaledVector(W, t).distanceTo(V); if (d < best) { best = d; at = l; high = t; } } far[at * 2 + k].push(best); if (!at && high < 0.35) top[k].push(best); continue; }
      if (HAIR.test(p) && !p.startsWith('leg')) continue; const j = Math.round((y - Y0 - dy) / STEP); if (j < 0 || j >= UP) continue; const k = (Math.round((Math.atan2(x, z - CZ) / Math.PI / 2) * AROUND) + AROUND) % AROUND, r = Math.hypot(x, z - CZ); if (r < 0.32) R[j * AROUND + k] = Math.max(R[j * AROUND + k], r); } }
    for (let n = 0; n < 6; n++) R = R.map((r, i) => { if (r) return r; const j = Math.floor(i / AROUND), k = i % AROUND; let s = 0, w = 0; for (const [a, b] of [[j, (k + 1) % AROUND], [j, (k + AROUND - 1) % AROUND], [j - 1, k], [j + 1, k]]) { const v = a < 0 || a >= UP ? 0 : R[a * AROUND + b]; if (v) { s += v; w++; } } return w ? s / w : 0; });
    for (let n = 0; n < 2; n++) R = R.map((r, i) => { const j = Math.floor(i / AROUND), k = i % AROUND, up = R[Math.max(0, j - 1) * AROUND + k], dn = R[Math.min(UP - 1, j + 1) * AROUND + k], l = R[j * AROUND + (k + 1) % AROUND], q = R[j * AROUND + (k + AROUND - 1) % AROUND]; return Math.max(r, (r * 2 + up + dn + l + q) / 6); });
    this.still = R; this.moved = false; this.fill(R);
    top.forEach((d, k) => { d.sort((a, b) => a - b); this.round[k] = d.length ? Math.min(0.095, d[Math.floor(d.length * 0.96)]) + 0.003 : 0.05; });      // the shoulder is rounder than the arm
    far.forEach((d, i) => { d.sort((a, b) => a - b); this.thick[i] = d.length ? Math.min(0.075, d[Math.floor(d.length * 0.88)]) + 0.003 : 0.03; });
  }
  // the table and its slopes go to the shader; from = only the rows below this one
  fill(R, upTo = UP) { this.R = R; const D = this.tex.image.data, H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < upTo * AROUND; i++) { const j = Math.floor(i / AROUND), k = i % AROUND, slope = (R[Math.min(UP - 1, j + 1) * AROUND + k] - R[Math.max(0, j - 1) * AROUND + k]) / (2 * STEP); D[i * 4] = H(R[i]); D[i * 4 + 1] = H(clamp(slope, -6, 6)); } this.tex.needsUpdate = true; }
  // a skirt swings: the rows it covers reach as far as its joints stand off now, so hair on her back rides on the cloth
  sweep(inv) {
    const s = this.fig.skirt, n = 5, rows = Math.min(UP, Math.ceil((0.98 - Y0) / STEP)); if (!s.on || s.fresh) { if (this.moved) { this.moved = false; this.fill(this.still, rows + 1); } return; }
    const cols = s.p.length / n, B = shared.uBack.value[0], hips = this.fig.now.Hips, more = this.more ||= new Float32Array(cols * UP), was = [], now = [], reach = (line, y) => { if (y >= line[0][0]) return line[0][1]; for (let j = 1; j < n; j++) if (y >= line[j][0]) { const t = (line[j - 1][0] - y) / Math.max(1e-4, line[j - 1][0] - line[j][0]); return line[j - 1][1] + (line[j][1] - line[j - 1][1]) * t; } return line[n - 1][1]; };
    for (let k = 0; k < cols; k++) {
      for (let j = 0; j < n; j++) { const i = k * n + j; V.copy(s.rest[i]).add(s.centre).add(hips); was[j] = [V.y - this.dy, Math.hypot(V.x, V.z - CZ)]; V.copy(s.p[i]).applyMatrix4(inv).applyMatrix4(B); now[j] = [V.y, Math.hypot(V.x, V.z - CZ)]; }
      for (let j = 0; j < rows; j++) { const y = Y0 + j * STEP; more[j * cols + k] = clamp(reach(now, y) - reach(was, y), 0, 0.22); }
    }
    const R = this.live ||= new Float32Array(AROUND * UP); R.set(this.still); for (let j = 0; j < rows; j++) for (let k = 0; k < AROUND; k++) { const u = k / AROUND * cols, a = Math.floor(u), f = u - a, x = more[j * cols + a], z = more[j * cols + (a + 1) % cols]; R[j * AROUND + k] += Math.max(x, z) * 0.5 + (x + (z - x) * f) * 0.5; }
    this.moved = true; this.fill(R, rows + 1);
  }
  // once a frame, after she has been posed; everything in the figure's own space
  frame() {
    const { fig } = this, inv = M4.copy(fig.group.matrixWorld).invert(); TORSO.forEach((n, i) => { const f = shared.uFrom.value[i], b = shared.uBack.value[i], p = fig.now[n]; f.multiplyMatrices(inv, fig.bones[n].matrixWorld).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y + this.dy, -p.z)); b.copy(f).invert(); }); this.sweep(inv);
    ['L', 'R'].forEach((s, k) => { const c = this.caps[6 + k]; c.a.setFromMatrixPosition(fig.bones['UpperArm' + s].matrixWorld).applyMatrix4(inv); c.b.setFromMatrixPosition(fig.bones.Neck.matrixWorld).applyMatrix4(inv); c.b.y = Math.min(c.b.y, c.a.y); c.b.lerp(c.a, 0.5); c.r = this.round[k]; c.q = c.r * 0.7; shared.uCapsA.value[6 + k].set(c.a.x, c.a.y, c.a.z, c.r); shared.uCapsB.value[6 + k].set(c.b.x, c.b.y, c.b.z, c.q); });      // the shoulder, which the arms pull up and forward
    LIMB.forEach(([a, b], l) => ['L', 'R'].forEach((s, k) => { const c = this.caps[l * 2 + k]; c.a.setFromMatrixPosition(fig.bones[a + s].matrixWorld).applyMatrix4(inv); c.b.setFromMatrixPosition(fig.bones[b + s].matrixWorld).applyMatrix4(inv); c.q = this.thick[l * 2 + k]; c.r = l ? c.q : Math.max(c.q, this.round[k]); shared.uCapsA.value[l * 2 + k].set(c.a.x, c.a.y, c.a.z, c.r); shared.uCapsB.value[l * 2 + k].set(c.b.x, c.b.y, c.b.z, c.q); }));
  }
  look(y, a) { const v = clamp((y - Y0) / STEP, 0, UP - 1.001), u = ((a / Math.PI / 2) * AROUND + AROUND * 2) % AROUND, j = Math.floor(v), k = Math.floor(u) % AROUND, fv = v - j, fu = u - Math.floor(u), R = this.R, k1 = (k + 1) % AROUND, lo = R[j * AROUND + k] * (1 - fu) + R[j * AROUND + k1] * fu, hi = R[(j + 1) * AROUND + k] * (1 - fu) + R[(j + 1) * AROUND + k1] * fu; return [lo + (hi - lo) * fv, clamp((hi - lo) / STEP, -6, 6)]; }
  // moves p (figure space) out of arms and torso; pad = half the thickness of a lock. Returns whether it had to
  push(p, pad) {
    let hit = false; for (const c of this.caps) { W.subVectors(c.b, c.a); const t = clamp(Q.subVectors(p, c.a).dot(W) / Math.max(1e-9, W.lengthSq()), 0, 1); Q.copy(c.a).addScaledVector(W, t); V.subVectors(p, Q); const d = V.length(), r = c.r + (c.q - c.r) * Math.min(1, t / 0.45) + pad; if (d < r) { p.addScaledVector(V.divideScalar(d || 1), r - d); hit = true; } }
    V.copy(p).applyMatrix4(shared.uBack.value[2]); const w = sm(1.00, 1.12, V.y), i = w > 0.5 ? 2 : V.y > 0.97 ? 1 : 0; if (i < 2) V.copy(p).applyMatrix4(shared.uBack.value[i]); if (V.y < Y0 || V.y > Y1) return hit;
    const x = V.x, z = V.z - CZ, r = Math.hypot(x, z) || 1e-4, [R, s] = this.look(V.y, Math.atan2(x, z)), d = R + pad - r; if (d <= 0) return hit; const q = d / (1 + s * s); V.x += x / r * q; V.z += z / r * q; V.y -= s * q; p.copy(V).applyMatrix4(shared.uFrom.value[i]); return true;
  }
}
