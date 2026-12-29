// Spring bones, the way VRM does them: each joint's tail is a verlet point pulled by inertia, its rest direction and
// gravity (keep drag near 2 * sqrt(stiff): each link feeds the next, so an under-damped chain whips itself apart), kept at its length and pushed out of spheres/capsules; the bone then turns to point at it.
import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), hold = new THREE.Vector3(), seg = new THREE.Vector3();

export class Springs {
  constructor() { this.chains = []; this.colliders = []; this.wind = 0; this.softness = 1; }
  clear(tag) { this.chains = this.chains.filter((c) => c.tag !== tag); }
  // bones: root first; the last one only marks the tip
  add(bones, { stiff = 60, drag = 3.2, gravity = 2.5, radius = 0.014, tag = '', collide = true } = {}) {
    this.chains.push({ tag, stiff, drag, gravity, radius, collide, links: bones.slice(0, -1).map((bone, i) => ({ bone, axis: bones[i + 1].position.clone().normalize(), len: bones[i + 1].position.length(), tail: null, vel: new THREE.Vector3() })) });
  }
  reset() { for (const c of this.chains) for (const l of c.links) { l.tail = null; l.vel.set(0, 0, 0); l.bone.quaternion.identity(); } }
  step(dt, time) {
    const world = this.colliders.map((c) => { c.bone.updateWorldMatrix(true, false); const s = c.bone.getWorldScale(d).x; const o = { a: c.a.clone().applyMatrix4(c.bone.matrixWorld), r: c.r * s }; if (c.to) { c.to.updateWorldMatrix(true, false); o.b = (c.b || new THREE.Vector3()).clone().applyMatrix4(c.to.matrixWorld); } return o; });
    const n = Math.max(1, Math.min(5, Math.ceil(dt / 0.012))), h = dt / n;
    for (const c of this.chains) {
      c.links[0]?.bone.parent.updateWorldMatrix(true, false);
      for (const l of c.links) {
        l.bone.quaternion.identity(); l.bone.updateWorldMatrix(false, false); const m = l.bone.matrixWorld; a.setFromMatrixPosition(m); const scale = m.getMaxScaleOnAxis(), len = l.len * scale;
        hold.copy(l.axis).transformDirection(m).multiplyScalar(len).add(a);
        if (!l.tail || l.tail.distanceTo(hold) > len * 4 + 0.4) { l.tail = hold.clone(); l.vel.set(0, 0, 0); }
        for (let i = 0; i < n; i++) {
          l.vel.addScaledVector(d.subVectors(hold, l.tail), c.stiff / this.softness * h); l.vel.y -= c.gravity * h; l.vel.x += this.wind * h * (0.6 + Math.sin(time * 1.7 + a.y * 9) + 0.5 * Math.sin(time * 4.1 + a.x * 7)); l.vel.multiplyScalar(Math.exp(-c.drag * h)); b.copy(l.tail).addScaledVector(l.vel, h);
          d.subVectors(b, a).setLength(len); b.copy(a).add(d);
          if (c.collide) for (const s of world) { let p = s.a; if (s.b) { seg.subVectors(s.b, s.a); const t = Math.max(0, Math.min(1, d.subVectors(b, s.a).dot(seg) / Math.max(1e-9, seg.lengthSq()))); p = seg.multiplyScalar(t).add(s.a); } d.subVectors(b, p); const r = s.r + c.radius * scale, k = d.length(); if (k < r) { b.copy(p).addScaledVector(d.normalize(), r); d.subVectors(b, a).setLength(len); b.copy(a).add(d); } }
          l.vel.subVectors(b, l.tail).divideScalar(h); if (l.vel.length() > 6) l.vel.setLength(6); l.tail.copy(b);
        }
        m.decompose(seg, q, d); pq.copy(q).invert(); d.subVectors(l.tail, a).applyQuaternion(pq).normalize(); l.bone.quaternion.setFromUnitVectors(l.axis, d); l.bone.updateWorldMatrix(false, false);
      }
    }
  }
}
