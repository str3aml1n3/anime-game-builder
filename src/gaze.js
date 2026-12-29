// Where her eyes go. They hold what they look at while the head moves under them, jump rather than glide, never rest quite still, and now and then
// leave you for a moment. A big jump often comes with a blink, and the lids sink a little when she looks down.
import * as THREE from 'three';
const Q = new THREE.Quaternion(), D = new THREE.Vector3(), H = new THREE.Vector3(), clamp = (x, a) => Math.max(-a, Math.min(a, x)), DEG = 180 / Math.PI;
export const RANGE = { yaw: 30, pitch: 18, x: 0.0068, y: 0.0036 };      // degrees the eyes turn, and how far that moves the iris (metres, rest space)
export class Gaze {
  constructor() { this.yaw = this.pitch = 0; this.off = [0, 0]; this.tiny = [0, 0]; this.until = 1.5; this.jitter = 0; this.away = false; this.blink = false; }
  // -> { x, y } iris offset, lid = how far the lids sink, blink = blink now
  update(fig, cam, t, dt) {
    const h = fig.bones.Head; h.getWorldQuaternion(Q).invert(); D.copy(cam.position).sub(h.getWorldPosition(H)).applyQuaternion(Q); let yaw = Math.atan2(D.x, D.z) * DEG, pitch = Math.atan2(D.y - 0.06, Math.hypot(D.x, D.z)) * DEG; const seen = Math.abs(yaw) < 62; if (!seen) yaw = pitch = 0; this.blink = false;
    if (dt === null) { this.yaw = clamp(yaw, RANGE.yaw); this.pitch = clamp(pitch, RANGE.pitch); } else {
      if (t > this.until) { const was = this.off; this.away = !this.away && Math.random() < (seen ? 0.6 : 0.7);
        if (this.away) { const side = Math.random() < 0.5 ? -1 : 1; this.off = [side * (9 + 15 * Math.random()), -7 + 13 * Math.random()]; this.until = t + 0.45 + 1.1 * Math.random(); } else { this.off = [0, 0]; this.until = t + 1.3 + 2.4 * Math.random(); }
        this.blink = Math.abs(this.off[0] - was[0]) > 10 && Math.random() < 0.55; }
      if (t > this.jitter) { this.tiny = [(Math.random() - 0.5) * 3.2, (Math.random() - 0.5) * 2.0]; this.jitter = t + 0.25 + 0.9 * Math.random(); }      // from one of your eyes to the other
      const k = 1 - Math.exp(-dt * 42); this.yaw += (clamp(yaw + this.off[0] + this.tiny[0], RANGE.yaw) - this.yaw) * k; this.pitch += (clamp(pitch + this.off[1] + this.tiny[1], RANGE.pitch) - this.pitch) * k; }
    return { x: this.yaw / RANGE.yaw * RANGE.x, y: this.pitch / RANGE.pitch * RANGE.y, lid: Math.max(0, -this.pitch / RANGE.pitch) * 0.22 - Math.max(0, this.pitch / RANGE.pitch) * 0.05, blink: this.blink };
  }
}
