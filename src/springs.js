// Spring bones, the way VRM does them: each joint's tail is a verlet point pulled by inertia, its rest direction and
// gravity (keep drag near 2 * sqrt(stiff): each link feeds the next, so an under-damped chain whips itself apart), kept at its length and pushed out of spheres/capsules; the bone then turns to point at it.
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), hold = new THREE.Vector3(), seg = new THREE.Vector3(), hit = new THREE.Vector3(), half = new THREE.Vector3(), root = new THREE.Matrix4(), carry = new THREE.Vector3();

const KIN = 60;      // pull towards the neighbours
const STAND = 0.55;      // how far a link may stand off (cosine): the rest is left to the shader, which keeps every point outside her
const CARRY = 0.85, SLOW = 0.9;      // hair goes along with her head for this share of the way, up to so many m/s: sitting down is a slow sinking, the drag of the still air lifted every lock level. A jump is faster and still throws it up
export class Springs {
  constructor() { this.chains = []; this.colliders = []; this.outline = null; this.scale = 1; this.wind = 0; this.softness = 1; }
  clear(tag) { this.chains = this.chains.filter((c) => c.tag !== tag); }
  // bones: root first; the last one only marks the tip
  add(bones, { stiff = 60, drag = 3.2, gravity = 2.5, radius = 0.014, tag = '', collide = true } = {}) {
    this.chains.push({ tag, stiff, drag, gravity, radius, collide, links: bones.slice(0, -1).map((bone, i) => ({ bone, axis: bones[i + 1].position.clone().normalize(), len: bones[i + 1].position.length(), tail: null, vel: new THREE.Vector3() })) });
  }
  reset() { for (const c of this.chains) { c.known = false; for (const l of c.links) { l.tail = null; l.lay = 0; l.vel.set(0, 0, 0); l.bone.quaternion.identity(); } } }
  // locks that start side by side keep together: one that caught on an arm is drawn back to where its neighbours are
  gather() {
    for (const c of this.chains) { if (c.near) continue; const at = (x) => { const b = x.links[0].bone; return b.getWorldPosition(new THREE.Vector3()).divideScalar(this.scale); }; c.near = []; if (!c.collide || !c.tag || !c.links.length) continue; const p = at(c); for (const o of this.chains) if (o !== c && o.tag === c.tag && o.collide && o.links.length && at(o).distanceTo(p) < 0.045) c.near.push(o); }
    for (const c of this.chains) c.links.forEach((l, i) => { if (!c.near.length || !l.tail || !l.off) return; const k = (l.kin ||= new THREE.Vector3()).set(0, 0, 0); let n = 0; for (const o of c.near) if (o.links[i]?.off) { k.add(o.links[i].off); n++; } if (n) k.divideScalar(n); else l.kin = null; });
  }
  step(dt, time) {
    const world = this.colliders.map((c) => { c.bone.updateWorldMatrix(true, false); const s = c.bone.getWorldScale(d).x; const o = { a: c.a.clone().applyMatrix4(c.bone.matrixWorld), r: c.r * s }; if (c.to) { c.to.updateWorldMatrix(true, false); o.b = (c.b || new THREE.Vector3()).clone().applyMatrix4(c.to.matrixWorld); } return o; });
    const n = Math.max(1, Math.min(5, Math.ceil(dt / 0.012))), h = dt / n;
    this.gather(); for (const c of this.chains) {
      c.links[0]?.bone.parent.updateWorldMatrix(true, false);
      let bent = 0; if (c.links[0]) root.copy(c.links[0].bone.parent.matrixWorld);
      const at = (c.at ||= new THREE.Vector3()), go = (c.go ||= new THREE.Vector3()), first = !c.known; d.setFromMatrixPosition(root);
      if (dt > 0) { b.subVectors(d, at).divideScalar(dt); if (first || b.length() > 8 * this.scale) go.set(0, 0, 0); else go.lerp(b, 1 - Math.exp(-dt / 0.07)); at.copy(d); c.known = true; }      // evened out over 0.07 s: the quick bounce of a run still reaches the hair
      carry.copy(go).clampLength(0, SLOW * this.scale).multiplyScalar(CARRY * h);
      for (const l of c.links) {
        l.bone.quaternion.identity(); l.bone.updateWorldMatrix(false, false); const m = l.bone.matrixWorld; a.setFromMatrixPosition(m); const scale = m.getMaxScaleOnAxis(), len = l.len * scale;
        hold.copy(l.axis).transformDirection(m); if (bent > 0.01) hold.lerp(d.copy(l.axis).transformDirection(root), 0.85 * bent).normalize(); if (this.upright && c.tag === 'locks' && l !== c.links[0]) hold.lerp(d.copy(l.axis).transformDirection(this.upright), 0.65).normalize(); hold.multiplyScalar(len).add(a);      // pushed aside by a shoulder it hangs down again below it, a bend must not carry on as a straight rod
        if (!l.tail || l.tail.distanceTo(hold) > len * 4 + 0.4) { l.tail = hold.clone(); l.vel.set(0, 0, 0); }
        for (let i = 0; i < n; i++) {
          l.tail.add(carry); l.vel.addScaledVector(d.subVectors(hold, l.tail), c.stiff / this.softness * h); if (l.kin) l.vel.addScaledVector(d.subVectors(hold, l.tail).add(l.kin), KIN * h); l.vel.y -= c.gravity * h; l.vel.x += this.wind * h * (0.6 + Math.sin(time * 1.7 + a.y * 9) + 0.5 * Math.sin(time * 4.1 + a.x * 7)); l.vel.multiplyScalar(Math.exp(-c.drag * h)); b.copy(l.tail).addScaledVector(l.vel, h);
          d.subVectors(b, a).setLength(len); b.copy(a).add(d);
          if (c.collide) for (const s of world) { let p = s.a; if (s.b) { seg.subVectors(s.b, s.a); const t = Math.max(0, Math.min(1, d.subVectors(b, s.a).dot(seg) / Math.max(1e-9, seg.lengthSq()))); p = seg.multiplyScalar(t).add(s.a); } d.subVectors(b, p); const r = s.r + c.radius * scale, k = d.length(); if (k < r) { b.copy(p).addScaledVector(d.normalize(), r); d.subVectors(b, a).setLength(len); b.copy(a).add(d); } }
          let touch = false; if (c.collide && this.outline) for (let r = 0; r < 3; r++) {      // her outline: the tip, then the middle of the link, back to its length, again
            hit.copy(b).divideScalar(this.scale); let moved = this.outline.push(hit, c.radius); if (moved) b.copy(hit).multiplyScalar(this.scale); hit.addVectors(a, b).multiplyScalar(0.5 / this.scale); half.copy(hit); if (this.outline.push(hit, c.radius)) { b.addScaledVector(hit.sub(half), 1.4 * this.scale); moved = true; } if (!moved) break; touch = true; d.subVectors(b, a).setLength(len); b.copy(a).add(d); }
          if (this.seat && c.collide) { const S = this.seat, u = b.x - S.x, w = b.z - S.z, q = Math.hypot(u, w), r = S.r + (c.radius + 0.01) * scale; if (b.y < S.y + 0.02 * scale && q < r) { const z = Math.sqrt(Math.max(0, r * r - u * u)); b.z = S.z - z; d.subVectors(b, a).setLength(len); b.copy(a).add(d); touch = true; } }      // the stool she sits on: hair falls down behind it
          d.subVectors(b, a).normalize(); seg.subVectors(hold, a).normalize(); const bend = d.dot(seg); if (bend < STAND) { d.addScaledVector(seg, STAND - bend + 1e-3).setLength(len); b.copy(a).add(d); }      // squeezed between arm and side it bends, it does not stand out
          l.vel.subVectors(b, l.tail).divideScalar(h); if (touch) l.vel.multiplyScalar(0.6);      // lying on her it rubs, and being pushed out must not throw it
          const top = touch ? 1.6 : 6; if (l.vel.length() > top) l.vel.setLength(top); l.tail.copy(b); l.lay = (l.lay || 0) + ((touch ? 1 : 0) - (l.lay || 0)) * Math.min(1, h * 10);
        }
        (l.off ||= new THREE.Vector3()).subVectors(l.tail, hold); bent = Math.max(bent, l.lay);
        m.decompose(seg, q, d); pq.copy(q).invert(); d.subVectors(l.tail, a).applyQuaternion(pq).normalize(); l.bone.quaternion.setFromUnitVectors(l.axis, d); l.bone.updateWorldMatrix(false, false);
      }
    }
  }
}
