// A skirt on a ring of bone chains hanging from the hips. Each joint is a sprung point; before it is placed, the legs are
// measured from the skirt's axis outwards at its height, and the cloth is kept outside them, spanned from leg to leg. A leg
// can therefore never pass a joint, however fast it moves, which happens with plain spring bones and colliders.
import * as THREE from 'three';
export const COLS = 20, ROWS = 4; const FINE = COLS * 3, PI2 = Math.PI * 2, TOP = 0.945, GAP = 0.012, BINS = 10;
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), q3 = V(), q = new THREE.Quaternion(), R = new THREE.Quaternion(), inv = new THREE.Quaternion(), C = V(), m = new THREE.Matrix4();

export class Skirt {
  constructor(fig) {
    this.fig = fig; this.meshes = ['skirt', 'pleats', 'frill', 'hakama', 'andon'].map((n) => fig.parts[n]).filter(Boolean); this.bones = []; this.flow = 0;
    for (let k = 0; k < COLS; k++) for (let j = 0; j < ROWS; j++) { const x = new THREE.Bone(); x.name = `Skirt${k}_${j}`; (j ? this.bones[k * ROWS + j - 1] : fig.bones.Hips).add(x); this.bones.push(x); }
    this.skeleton = new THREE.Skeleton([fig.bones.Hips, ...this.bones], [fig.bones.Hips, ...this.bones].map(() => new THREE.Matrix4()));
    for (const x of this.meshes) {
      const g = x.geometry, n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
      x.userData.used = [...new Set(g.index.array)]; for (const y of [x, ...fig.lines.filter((l) => l.userData.of === x)]) y.bind(this.skeleton, y.bindMatrix);
    }
    this.p = Array.from({ length: COLS * (ROWS + 1) }, V); this.vel = this.p.map(V); this.rest = this.p.map(V); this.len = []; this.bias = new Float32Array(COLS * (ROWS + 1)); this.need = new Float32Array(COLS); this.fine = new Float32Array(FINE);
    this.legs = ['L', 'R'].flatMap((s) => [['UpperLeg' + s, 'LowerLeg' + s], ['LowerLeg' + s, 'Foot' + s]].map(([x, y]) => ({ from: fig.bones[x], to: fig.bones[y], n: [x, y], mesh: fig.parts['leg' + s], r: new Float32Array(BINS + 1), a: V(), b: V() })));
  }
  // joints, weights and leg thickness for the current proportions
  fit(long) {
    const { fig } = this, hips = fig.now.Hips, y0 = hips.y + TOP - fig.rest.Hips.y, pts = this.meshes.filter((x) => x.visible).flatMap((x) => { const q = x.geometry.attributes.position; return x.userData.used.map((i) => [q.getX(i), q.getY(i), q.getZ(i)]); }); this.long = long; this.on = pts.length > 0;
    let low = 9, cz = 0, c = 0; for (const [, y, z] of pts) { low = Math.min(low, y); if (Math.abs(y - y0) < 0.03) { cz += z; c++; } } cz = c ? cz / c : hips.z; const drop = (y0 - low) / ROWS; this.centre = new THREE.Vector3(0, y0, cz).sub(hips);
    // mean distance of the cloth from the axis, seen from every joint
    for (let k = 0; k < COLS; k++) for (let j = 0; j <= ROWS; j++) { const t = k / COLS * PI2, y = y0 - j * drop; let s = 0, w = 1e-9; for (const [x, py, pz] of pts) { const dy = (py - y) / (drop * 0.35); if (Math.abs(dy) > 2.5) continue; const z = pz - cz; let e = Math.abs(Math.atan2(x, z) - t); e = Math.min(e, Math.abs(PI2 - e)) / 0.14; if (e > 2.5) continue; const g = Math.exp(-dy * dy - e * e); s += g * Math.hypot(x, z); w += g; } const r = s / w; this.rest[k * (ROWS + 1) + j].set(Math.sin(t) * r, y - y0, Math.cos(t) * r); }
    for (let k = 0; k < COLS; k++) for (let j = 0; j < ROWS; j++) { const i = k * (ROWS + 1) + j, x = this.bones[k * ROWS + j]; x.quaternion.identity(); x.position.copy(this.rest[i]); if (j) x.position.sub(this.rest[i - 1]); else x.position.add(this.centre); this.len[i + 1] = this.rest[i + 1].distanceTo(this.rest[i]); a.copy(hips).add(this.centre).add(this.rest[i]); this.skeleton.boneInverses[1 + k * ROWS + j].makeTranslation(-a.x, -a.y, -a.z); }
    this.skeleton.boneInverses[0].makeTranslation(-hips.x, -hips.y, -hips.z);
    for (const x of this.meshes) {
      const { skinIndex: si, skinWeight: sw } = x.geometry.attributes, P = x.geometry.attributes.position;
      for (const i of x.userData.used) {
        const u = (Math.atan2(P.getX(i), P.getZ(i) - cz) / PI2 + 1) % 1 * COLS, k0 = Math.floor(u) % COLS, fu = u - Math.floor(u), v = (y0 - P.getY(i)) / drop, j = Math.max(0, Math.min(ROWS - 1, Math.floor(v))), f = v - j, side = f < 0.5 ? j - 1 : Math.min(ROWS - 1, j + 1), ws = side === j ? 0 : Math.min(1, Math.abs(f - 0.5)); 
        const at = (k, r) => (r < 0 ? 0 : 1 + k * ROWS + r), k1 = (k0 + 1) % COLS; if (v < 0) { const h = Math.max(0, 0.5 + v); si.setXYZW(i, 0, at(k0, 0), at(k1, 0), 0); sw.setXYZW(i, 1 - h, h * (1 - fu), h * fu, 0); continue; }
        si.setXYZW(i, at(k0, j), at(k1, j), at(k0, side), at(k1, side)); sw.setXYZW(i, (1 - fu) * (1 - ws), fu * (1 - ws), (1 - fu) * ws, fu * ws);
      } si.needsUpdate = sw.needsUpdate = true;
    }
    // how thick each leg is along its bones, boots and cuffs included
    for (const l of this.legs) { l.r.fill(0.03); const A = fig.now[l.n[0]], B = fig.now[l.n[1]], P = l.mesh.geometry.attributes.position; b.subVectors(B, A); const L = b.lengthSq(); for (const i of new Set(l.mesh.geometry.index.array)) { a.fromBufferAttribute(P, i).sub(A); const t = a.dot(b) / L; if (t < -0.03 || t > 1.03) continue; const e = Math.round(Math.min(1, Math.max(0, t)) * BINS); l.r[e] = Math.max(l.r[e], d.copy(a).addScaledVector(b, -t).length()); } l.a.copy(A); l.b.copy(B); }
    // sitting she needs hips and shorts as well: the same measure with the body's skin, and one more piece across from hip to hip
    if (!this.lap) this.lap = [...this.legs.map((l) => ({ from: l.from, to: l.to, n: l.n, leg: l, r: new Float32Array(BINS + 1), a: V(), b: V() })), { from: fig.bones.UpperLegL, to: fig.bones.UpperLegR, n: ['UpperLegL', 'UpperLegR'], r: new Float32Array(BINS + 1), a: V(), b: V() }];
    { const P = fig.parts.body.geometry.attributes.position, used = [...new Set(fig.parts.body.geometry.index.array)], low = fig.now.UpperLegL.y; for (const l of this.lap) { const A = fig.now[l.n[0]], B = fig.now[l.n[1]]; b.subVectors(B, A); const L = b.lengthSq(), all = l.r.length > 0 && Array.from(l.r, () => []); for (const i of used) { a.fromBufferAttribute(P, i); if (l.leg ? a.y > low || a.x * A.x < 0 : Math.abs(a.y - low) > 0.05 || Math.abs(a.x) > 0.17) continue; a.sub(A); const t = Math.min(1, Math.max(0, a.dot(b) / L)); if (l.n[0].startsWith('Lower')) break; all[Math.round(t * BINS)].push(d.copy(a).addScaledVector(b, -t).length()); }
      const top = all.map((x) => (x.length > 3 ? x.sort((x, y) => x - y)[Math.floor(x.length * 0.9)] : 0)); for (let e = 0; e <= BINS; e++) l.r[e] = Math.max(top[e], l.leg ? l.leg.r[e] : 0); if (l.leg && l.n[0].startsWith('Upper')) for (let e = 3; e >= 0; e--) l.r[e] = Math.max(l.r[e], l.r[e + 1]); if (!l.leg) l.r.fill(Math.max(...top));
      l.own = this.rest.map((x) => { a.copy(x).add(this.centre).add(hips).sub(A); const t = Math.min(1, Math.max(0, a.dot(b) / L)); return a.addScaledVector(b, -t).length(); }); } }      // standing, the cloth may already be nearer than that: it is never pushed further off than it hung
    this.scale = 1; this.bias.fill(0); C.copy(hips).add(this.centre); R.identity(); for (let j = 1; j <= ROWS; j++) { this.measure(C, y0 - j * drop, R); for (let k = 0; k < COLS; k++) { const i = k * (ROWS + 1) + j; this.bias[i] = Math.max(0, this.need[k] - Math.hypot(this.rest[i].x, this.rest[i].z)); } } this.reset();
  }
  reset() { this.fresh = true; for (const x of this.bones) x.quaternion.identity(); }
  // how far the cloth has to stay from the axis at height y, for every chain
  measure(c, y, turn) {
    const { fine, need, scale } = this, far = 0.75 * scale;
    for (let f = 0; f < FINE; f++) {
      const t = f / FINE * PI2; d.set(Math.sin(t), 0, Math.cos(t)).applyQuaternion(turn); d.y = 0; d.normalize(); let r = far;
      for (let n = 0; n < 14 && r > 0; n++) { let s = 9; const x = c.x + d.x * r, z = c.z + d.z * r;
        for (const l of this.legs) { const ux = l.b.x - l.a.x, uy = l.b.y - l.a.y, uz = l.b.z - l.a.z, e = Math.max(0, Math.min(1, ((x - l.a.x) * ux + (y - l.a.y) * uy + (z - l.a.z) * uz) / (ux * ux + uy * uy + uz * uz))), g = e * BINS, i = Math.min(BINS - 1, g | 0), w = l.r[i] + (l.r[i + 1] - l.r[i]) * (g - i); s = Math.min(s, Math.hypot(x - l.a.x - ux * e, y - l.a.y - uy * e, z - l.a.z - uz * e) - (w + GAP) * scale); }
        if (s < 0.002) break; r -= s; }
      fine[f] = Math.max(0, r);
    }
    for (let k = 0; k < COLS; k++) { const f = k * 3, at = (n) => fine[(f + n + FINE) % FINE]; need[k] = Math.max(at(0), at(1), at(-1), 0.97 * at(2), 0.97 * at(-2)); }
    const cs = Math.cos(PI2 / COLS); for (let n = 0; n < 8; n++) for (let k = 0; k < COLS; k++) { const x = need[(k + 1) % COLS], z = need[(k + COLS - 1) % COLS]; if (x + z > 0.01) need[k] = Math.max(need[k], 2 * x * z * cs / (x + z)); }      // cloth spans from leg to leg
  }
  step(dt, { wind = 0, soft = 1, time = 0 } = {}) {
    if (!this.on) return; const { p, vel, rest, len, need, bias } = this, H = this.fig.bones.Hips; H.updateWorldMatrix(true, true); const s = this.scale = H.matrixWorld.getMaxScaleOnAxis(); H.matrixWorld.decompose(a, R, b); C.copy(this.centre).applyMatrix4(H.matrixWorld);
    for (const l of this.legs) { l.a.setFromMatrixPosition(l.from.matrixWorld); l.b.setFromMatrixPosition(l.to.matrixWorld); }
    const carry = this.fresh ? 0 : (C.y - this.lastY) * (this.long ? 0.6 : 0.85); this.lastY = C.y;      // most of a hop or a landing the cloth simply rides along with
    const W = ROWS + 1, most = Math.cos((this.long ? 40 : 13) * Math.PI / 180), n = Math.max(1, Math.min(4, Math.ceil(dt / 0.014))), h = dt / n, stiff = (this.long ? 62 : 120) / soft, drag = this.long ? 8.5 : 11;
    for (let i = 0; i < p.length; i++) { a.copy(rest[i]).multiplyScalar(s).applyQuaternion(R).add(C); if (this.fresh) { p[i].copy(a); vel[i].set(0, 0, 0); } if (i % W === 0) p[i].copy(a); else p[i].y += carry; } this.fresh = false;
    if (this.seat) this.lie(s, dt); else for (let r = 0; r < n; r++) for (let j = 1; j <= ROWS; j++) {
      let y = 0; for (let k = 0; k < COLS; k++) {
        const i = k * W + j, x = p[i], u = vel[i]; b.subVectors(rest[i], rest[i - 1]).multiplyScalar(s).applyQuaternion(R).add(p[i - 1]);
        const l = vel[((k + 1) % COLS) * W + j], g = vel[((k + COLS - 1) % COLS) * W + j]; u.addScaledVector(b.sub(x), stiff * h); u.x += ((l.x + g.x) / 2 - u.x) * 0.2; u.y += ((l.y + g.y) / 2 - u.y) * 0.2; u.z += ((l.z + g.z) / 2 - u.z) * 0.2;
        u.y -= 1.2 * h; u.z -= this.flow * (this.long ? 1.5 : 1.1) * j / ROWS * h; u.x += wind * h * 0.8 * (0.6 + Math.sin(time * 1.7 + k) + 0.5 * Math.sin(time * 4.1 + k * 2)); u.multiplyScalar(Math.exp(-drag * h)); (x.was ||= V()).copy(x); x.addScaledVector(u, h); this.hold(i, len[i] * s); this.near(i, most, s); y += x.y / COLS;
      }
      this.measure(C, y, R);
      for (let k = 0; k < COLS; k++) {
        const i = k * W + j, x = p[i], t = k / COLS * PI2; d.set(Math.sin(t), 0, Math.cos(t)).applyQuaternion(R); d.y = 0; d.normalize(); const min = need[k] - bias[i] * s;
        for (let e = 0; e < 4; e++) { const out = (x.x - C.x) * d.x + (x.z - C.z) * d.z; if (out >= min) break; x.addScaledVector(d, min - out); this.hold(i, len[i] * s); }
        vel[i].subVectors(x, x.was).divideScalar(h); if (vel[i].length() > 5) vel[i].setLength(5);
      }
    }
    for (let k = 0; k < COLS; k++) { const parent = R.clone(); for (let j = 0; j < ROWS; j++) { const i = k * W + j; a.subVectors(rest[i + 1], rest[i]).normalize().applyQuaternion(R); b.subVectors(p[i + 1], p[i]).normalize(); q.setFromUnitVectors(a, b).multiply(R); inv.copy(parent).invert(); this.bones[k * ROWS + j].quaternion.copy(inv).multiply(q); parent.copy(q); } }
  }
  // is this point inside a thigh, the hips, the stool or the floor? near = how much closer than usual it may come
  solid(x, i, s, near) {
    const S = this.seat; if (x.y < 0.012 * s || (x.y < S.y + 0.010 * s - near && Math.hypot(x.x - S.x, x.z - S.z) < S.r + 0.012 * s - near)) return true;
    for (const l of this.lap) { b.subVectors(l.b, l.a); const t = Math.max(0, Math.min(1, a.subVectors(x, l.a).dot(b) / b.lengthSq())), g = t * BINS, n = Math.min(BINS - 1, g | 0), r = Math.min(l.own[i] - 0.002, l.r[n] + (l.r[n + 1] - l.r[n]) * (g - n) + GAP) * s - near; if (a.copy(l.a).addScaledVector(b, t).distanceTo(x) < r) return true; }
    return false;
  }
  // sitting: every chain is laid down link by link from the waist, each as steep as thighs, stool and floor let it be, evened out from chain to chain; the joints then follow that shape softly
  lie(s, dt) {
    const { p, vel, len, rest } = this, W = ROWS + 1, to = this.to ||= p.map(V), tilt = this.tilt ||= new Float32Array(COLS), dir = this.dir ||= Array.from({ length: COLS }, V); for (const l of this.lap) { l.a.setFromMatrixPosition(l.from.matrixWorld); l.b.setFromMatrixPosition(l.to.matrixWorld); }
    for (let k = 0; k < COLS; k++) { const t = k / COLS * PI2; d.set(Math.sin(t), 0, Math.cos(t)).applyQuaternion(R); d.y = 0; dir[k].copy(d.normalize()); to[k * W].copy(p[k * W]); }
    const at = (k, i, w, f) => q3.copy(to[i - 1]).addScaledVector(dir[k], Math.sin(w) * len[i] * s * f).setY(to[i - 1].y - Math.cos(w) * len[i] * s * f), hits = (k, i, w) => this.solid(at(k, i, w, 1), i, s, 0) || this.solid(at(k, i, w, 0.5), i, s, 0.006 * s);
    for (let j = 1; j <= ROWS; j++) {
      for (let k = 0; k < COLS; k++) { const i = k * W + j, least = Math.max(0, Math.atan2(Math.hypot(rest[i].x, rest[i].z) - Math.hypot(rest[i - 1].x, rest[i - 1].z), rest[i - 1].y - rest[i].y)) * 0.6; let w = least; while (w < 2 && hits(k, i, w)) w += 0.06; if (w > least) { let lo = Math.max(least, w - 0.06); for (let n = 0; n < 4; n++) { const m = (lo + w) / 2; if (hits(k, i, m)) lo = m; else w = m; } } tilt[k] = w; }
      for (let n = 0; n < 6; n++) for (let k = 0; k < COLS; k++) tilt[k] = Math.max(tilt[k], (tilt[(k + 1) % COLS] + tilt[(k + COLS - 1) % COLS]) / 2 - 0.05);
      for (let k = 0; k < COLS; k++) to[k * W + j].copy(at(k, k * W + j, tilt[k], 1));
    }
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let k = 0; k < COLS; k++) for (let j = 1; j <= ROWS; j++) { const i = k * W + j, x = p[i], u = vel[i]; for (let e = 0; e < n; e++) { u.addScaledVector(d.subVectors(to[i], x), 170 * h).multiplyScalar(Math.exp(-20 * h)); x.addScaledVector(u, h); } this.hold(i, len[i] * s); }
  }
  // a link leaves its rest direction only so far by itself (the legs may push it further): a short skirt never flips up
  near(i, most, s) {
    a.subVectors(this.rest[i], this.rest[i - 1]).normalize().applyQuaternion(R); b.subVectors(this.p[i], this.p[i - 1]).normalize(); const c = a.dot(b); if (c >= most) return;
    b.addScaledVector(a, -c).normalize().multiplyScalar(Math.sqrt(1 - most * most)).addScaledVector(a, most); this.p[i].copy(this.p[i - 1]).addScaledVector(b, this.len[i] * s);
  }
  hold(i, l) { const x = this.p[i], o = this.p[i - 1]; x.sub(o).setLength(l).add(o); }
}
