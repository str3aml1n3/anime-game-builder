// The stool she sits on: a round cushion on three legs, in the figure's own space. It stands there only while she sits (pose.seat, 0 to 1) and comes up through the floor.
import * as THREE from 'three';
import { shared, LIGHT_GLSL } from './paint.js';
import { GRADE_GLSL } from './polish.js';

export const SEAT = { r: 0.165, thick: 0.055, ring: 0.17 };
export const paint = (hex) => new THREE.ShaderMaterial({ uniforms: { ...shared, uKind: { value: 10 }, uCol: { value: new THREE.Color(hex) } },
  vertexShader: 'varying vec3 vN, vPos, vRest; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; vRest = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `precision highp float; varying vec3 vN, vPos, vRest; const float vArm = 0.0, uTone = 0.0, gBare = 0.0; uniform vec3 uCol; uniform int uKind; const int uStyle = 0; const vec2 vLock = vec2(0.0);\n${LIGHT_GLSL}\n${GRADE_GLSL}\nvoid main() { if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; } vec3 n = normalize(vN); gl_FragColor = vec4(grade(uCol * shadeOf(uCol, n, vPos, 0.0, 0.0)), 1.0);\n#include <colorspace_fragment>\n}` });
export const ink = () => new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); v.xyz += n * 0.00022 * clamp(-v.z, 1.0, 14.0); gl_Position = projectionMatrix * v; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.055, 0.040, 0.060, 1.0); }' });

export class Stool {
  constructor() { this.group = new THREE.Group(); this.group.visible = false; this.at = new THREE.Vector3(); this.high = 0; this.line = ink(); this.wood = paint('#c9925c'); this.pad = paint('#f3ead9'); }
  // high = the top of the cushion, at = the middle on the floor
  build(high) {
    if (Math.abs(high - this.high) < 1e-4) return; this.high = high; for (const m of [...this.group.children]) { m.removeFromParent(); m.geometry.dispose(); }
    const add = (g, mat) => { const m = new THREE.Mesh(g, mat), l = new THREE.Mesh(g, this.line); l.userData.of = m; m.frustumCulled = l.frustumCulled = false; this.group.add(m, l); }, { r, thick, ring } = SEAT, side = [], V = (x, y) => new THREE.Vector2(x, y);
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; side.push(V(r - thick / 2 + Math.cos(a) * thick / 2, high - thick / 2 + Math.sin(a) * thick / 2)); } add(new THREE.LatheGeometry([V(0, high - thick), ...side, V(0, high)], 48), this.pad);
    const under = high - thick; add(new THREE.LatheGeometry([V(0, under - 0.022), V(r - 0.026, under - 0.022), V(r - 0.020, under - 0.016), V(r - 0.020, under + 0.002), V(0, under + 0.002)], 48), this.wood);
    const foot = (k, y) => { const a = (k * 2 + 1) / 3 * Math.PI, d = 0.105 + 0.075 * (1 - y / under); return new THREE.Vector3(Math.sin(a) * d, y, Math.cos(a) * d); };
    for (let k = 0; k < 3; k++) add(new THREE.TubeGeometry(new THREE.LineCurve3(foot(k, 0), foot(k, under - 0.01)), 1, 0.0135, 12), this.wood);
    const t = new THREE.TorusGeometry(0.105 + 0.075 * (1 - ring / under), 0.009, 10, 48); t.rotateX(Math.PI / 2).translate(0, ring, 0); add(t, this.wood);
  }
  show(k, at, high) { this.group.visible = k > 0.01; if (!this.group.visible) return; this.build(high); this.at.copy(at); this.group.position.copy(at); this.group.position.y -= (1 - k) * (high + 0.02); }
}
