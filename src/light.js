// The one light in the room. Before every picture the figure is drawn once from the light's side into a depth map; paint.js asks it what lies in another part's shadow.
// So arms, chin, hair and hems throw real shadows that move with her. Nothing dark is painted on.
import * as THREE from 'three';
import { shared, NONE } from './paint.js';

export class RoomLight {
  constructor(renderer, size = 2048) {
    this.r = renderer; this.map = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.map.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 6); this.mid = new THREE.Vector3(); this.on = true; this.every = 1; this.n = 0; this.mean = 16; this.held = 0;
    shared.uShadowPx.value = 1 / size;
  }
  // a slow phone gets a new shadow only every second or third picture: t = time of the picture in ms
  pace(t) {
    const d = t - (this.was || t); this.was = t; if (d <= 0 || d > 1500) return; this.mean += (Math.min(d, 250) - this.mean) * 0.04; this.held += d; if (this.held < 2500) return;
    if (this.mean > 30 && this.every < 3) { this.every++; this.held = 0; } else if (this.mean < 19 && this.every > 1) { this.every--; this.held = -20000; }
  }
  // group = the figure; everything else in the scene stays out of the map
  update(group, bones, tall = 1.75) {
    bones.Head.updateWorldMatrix(true, false); shared.uFace.value.set(0, 0.075, -0.015).applyMatrix4(bones.Head.matrixWorld);
    if (!this.on) { shared.uCast.value = 0; return; }
    if (this.n++ % this.every && shared.uCast.value) return;
    const c = this.cam, r = this.r, h = tall * 0.62; bones.Hips.getWorldPosition(this.mid); this.mid.y = tall * 0.5; c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.position.copy(this.mid).addScaledVector(shared.uLight.value, 3); c.lookAt(this.mid); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const hid = []; group.traverse((m) => { if (m.visible && m.isMesh && (m.userData.of || m.material.transparent)) { m.visible = false; hid.push(m); } });
    const was = r.getRenderTarget(); shared.uPass.value = 1; shared.tCast.value = NONE; r.setRenderTarget(this.map); r.clear(); r.render(group, c); r.setRenderTarget(was); for (const m of hid) m.visible = true;
    shared.uPass.value = 0; shared.tCast.value = this.map.depthTexture; shared.uCast.value = 1; shared.uCastM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
