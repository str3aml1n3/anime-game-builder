// The one light in the room. Before every picture the figure is drawn once from the light's side into a depth map; paint.js asks it what lies in another part's shadow.
// So arms, chin, hair and hems throw real shadows that move with her. Nothing dark is painted on.
import * as THREE from 'three';
import { shared, NONE, plainPaint } from './paint.js';

const AHEAD = 2;      // so many shaders at a time: a card with several cores makes them side by side
export class RoomLight {
  constructor(renderer, size = 2048) {
    this.r = renderer; this.map = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.map.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 6); this.mid = new THREE.Vector3(); this.on = true; this.every = 1; this.n = 0; this.mean = 16; this.held = 0;
    this.map.isXRRenderTarget = true; this.map.texture.colorSpace = THREE.SRGBColorSpace;      // three.js builds a second copy of every shader for a target with other colours than the screen; only the depth is read here, so let it take the screen's
    shared.uShadowPx.value = 1 / size;
  }
  // a slow phone gets a new shadow only every second or third picture: t = time of the picture in ms
  pace(t) {
    const d = t - (this.was || t); this.was = t; if (d <= 0 || d > 1500) return; this.mean += (Math.min(d, 250) - this.mean) * 0.04; this.held += d; if (this.held < 2500) return;
    if (this.mean > 30 && this.every < 3) { this.every++; this.held = 0; } else if (this.mean < 19 && this.every > 1) { this.every--; this.held = -20000; }
  }
  // one thing alone, with the scene's fog, or three.js makes a second copy of every shader for want of it
  draw(what, cam, target, fog, pass) {
    const r = this.r, was = r.getRenderTarget(); shared.uPass.value = pass; if (pass) shared.tCast.value = NONE; r.setRenderTarget(target); r.clear(); what.isScene = true; what.overrideMaterial = null; what.fog = fog; r.render(what, cam); delete what.isScene; delete what.fog; r.setRenderTarget(was); shared.uPass.value = 0;
  }
  // The graphics card finishes a shader only when something is drawn with it for the first time. So each new one draws its piece once where nobody sees it, one per step, and the page goes on in between
  *warm(group, cam, fog) {
    const r = this.r, gl = r.getContext(), seen = this.seen ||= new Set(), new_ = [], rt = this.dark ||= Object.assign(new THREE.WebGLRenderTarget(32, 32, { samples: 4, colorSpace: THREE.SRGBColorSpace }), { isXRRenderTarget: true });
    const make = this.refused ||= new Set(); group.traverse((m) => { if (m.userData.make && make.has(String(m.userData.make)) && !m.userData.plain) { m.userData.plain = true; m.material.fragmentShader = plainPaint(...m.userData.make); m.material.needsUpdate = true; } });
    group.traverseVisible((m) => { if (!m.isMesh) return; const a = m.material, k = [r.properties.get(a).currentProgram?.id, a.side, a.transparent, a.depthTest, a.depthWrite].join(); if (!seen.has(k)) { seen.add(k); new_.push(m); } });
    const asked = [], fences = [], done = function* (left) { while (fences.length > left) { while (gl.getSyncParameter(fences[0], gl.SYNC_STATUS) !== gl.SIGNALED) yield 'wait'; gl.deleteSync(fences.shift()); } };
    for (const [i, m] of new_.entries()) { for (const pass of m.userData.of || m.material.transparent ? [0] : [1, 0]) { const ask = !pass && m.userData.make && !m.userData.plain && gl.createQuery(); if (ask) gl.beginQuery(gl.ANY_SAMPLES_PASSED, ask); this.draw(m, cam, pass ? this.map : rt, fog, pass); if (ask) { gl.endQuery(gl.ANY_SAMPLES_PASSED); asked.push([m, ask]); } } fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); yield* done(AHEAD); yield (i + 1) / new_.length; }
    yield* done(0);
    // some cards refuse a large shader without a word and draw nothing: only the outline was left of a girl's torso. A garment of which not one pixel arrived is drawn in its plain version;
    // if that arrives it stays, if not it was only out of the picture and gets its own back
    const seen_ = function* (q) { while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) yield 'wait'; const n = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q); return n > 0; };
    for (const [m, q] of asked) { if (yield* seen_(q)) continue; const a = m.material, full = a.fragmentShader; a.fragmentShader = plainPaint(...m.userData.make); a.needsUpdate = true; const p = gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED, p); this.draw(m, cam, rt, fog, 0); gl.endQuery(gl.ANY_SAMPLES_PASSED); gl.flush();
      if (yield* seen_(p)) { console.warn('this graphics card refuses the full shader of', m.name); make.add(String(m.userData.make)); m.userData.plain = true; } else { a.fragmentShader = full; a.needsUpdate = true; } }
  }
  // group = the figure; everything else in the scene stays out of the map
  update(group, bones, tall = 1.75) {
    bones.Head.updateWorldMatrix(true, false); shared.uFace.value.set(0, 0.075, -0.015).applyMatrix4(bones.Head.matrixWorld);
    if (!this.on) { shared.uCast.value = 0; return; }
    if (this.n++ % this.every && shared.uCast.value) return;
    const c = this.cam, r = this.r, h = tall * 0.62; bones.Hips.getWorldPosition(this.mid); this.mid.y = tall * 0.5; c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.position.copy(this.mid).addScaledVector(shared.uLight.value, 3); c.lookAt(this.mid); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const hid = []; group.traverse((m) => { if (m.visible && m.isMesh && (m.userData.of || m.material.transparent)) { m.visible = false; hid.push(m); } });
    this.draw(group, c, this.map, group.parent?.fog, 1); for (const m of hid) m.visible = true;
    shared.uPass.value = 0; shared.tCast.value = this.map.depthTexture; shared.uCast.value = 1; shared.uCastM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
