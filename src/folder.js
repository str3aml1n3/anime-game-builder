// The folder Viv holds in her drawing: a black clipboard case lying in her right palm, along the forearm. It is there only while the pose that holds it is (pose.hold, 0 to 1).
import * as THREE from 'three';
import { paint, ink } from './stool.js';

const LOW = -0.012;      // its upper edge lies in the bend of the fingers
const M = new THREE.Matrix4(), Q = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
export class Folder {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false; const line = ink(), add = (g, mat) => { const m = new THREE.Mesh(g, mat), l = new THREE.Mesh(g, line); l.userData.of = m; m.frustumCulled = l.frustumCulled = false; this.group.add(m, l); }, black = paint('#1b191d');
    add(new THREE.BoxGeometry(0.290, 0.014, 0.205).translate(-0.070, 0, 0.040), black); add(new THREE.CylinderGeometry(0.0105, 0.0105, 0.292, 14).rotateZ(Math.PI / 2).translate(-0.070, 0, -0.0625), paint('#2c2930'));
  }
  // hand: the bone, fan: how its palm lies (motion.js), inside `figure`
  show(k, hand, fan, along, figure) {
    this.group.visible = k > 0.02; if (!this.group.visible) return; hand.updateWorldMatrix(true, false); M.copy(figure.matrixWorld).invert().multiply(hand.matrixWorld);
    A.copy(along).normalize(); B.copy(fan.up).addScaledVector(A, -fan.up.dot(A)).normalize(); C.crossVectors(A, B); Q.copy(A).multiplyScalar(LOW).addScaledVector(B, -0.026);
    this.group.position.copy(Q).applyMatrix4(M); this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(M).multiply(new THREE.Matrix4().makeBasis(A, B, C))); this.group.scale.setScalar(Math.min(1, k));
  }
}
