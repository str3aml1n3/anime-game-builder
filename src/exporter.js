// GLB export: the painted look is baked into plain textures, the current proportions become the rest pose, and the movements are
// sampled into ordinary animation clips, so the file works in any engine (Blender, Unity, Godot, three.js) without this code.
import { topOf } from './soles.js';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { bakeMaterial, shared } from './paint.js';
import { armT } from './tops.js';
import { sample, applyPose } from './motion.js';
import { toVRM } from './vrm.js';

function bake(renderer, meshes, size) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }), scene = new THREE.Scene(), cam = new THREE.Camera(), made = [];
  for (const m of meshes) { const g = new THREE.BufferGeometry(); for (const n of ['position', 'uv', 'aRest', 'aRestN', 'aArm', 'aLock']) g.setAttribute(n, m.geometry.attributes[n]); g.setIndex(m.geometry.index); const k = new THREE.Mesh(g, bakeMaterial(m.material)); k.frustumCulled = false; scene.add(k); made.push(k); }
  const old = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear();
  // painted several times, shifted by a pixel, and last in place: triangles too small to hit a pixel centre still get their own colour
  const auto = renderer.autoClear; renderer.autoClear = false; for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5], [0, 0]]) { for (const k of made) k.material.uniforms.uGrow.value.set(x * 2 / size, y * 2 / size); renderer.render(scene, cam); } renderer.autoClear = auto;
  const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(target); renderer.setClearColor(old, alpha); rt.dispose(); for (const k of made) { k.material.dispose(); }
  // grow every island by some pixels, so filtering never picks up the empty background
  const d = new Uint32Array(px.buffer); for (let r = 0; r < 14; r++) { const s = d.slice(); for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const i = y * size + x; if (s[i] >>> 24) continue; d[i] = [s[i - 1], s[i + 1], s[i - size], s[i + size]].find((c) => c >>> 24) || 0; } }
  for (let i = 3; i < px.length; i += 4) px[i] = 255; const row = size * 4, img = new ImageData(size, size); for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
  const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
// only the vertices a part uses, without what its rules hide
function compact(m) {
  const g = m.geometry, clip = m.material.uniforms.uClip?.value, cap = m.name === 'cap' ? m.material.uniforms.uCap?.value : 0, rest = g.attributes.aRest, map = new Map(), idx = [], ix = g.index.array;
  const hide = m.material.uniforms.uHide?.value, arm = g.attributes.aArm;
  const hid = (i) => { const y = rest.getY(i); return hide && (arm.getX(i) > (hide.x > 0 ? 0.12 : 0.5) ? (hide.x > 1.5 ? armT(rest.getX(i), y) > hide.x - 2 : armT(rest.getX(i), y) < hide.x) : y > hide.y && y < hide.z && (hide.w < 0 ? Math.abs(rest.getX(i)) >= -hide.w || rest.getZ(i) < 0 : Math.abs(rest.getX(i)) >= hide.w && (hide.w < 0.1 || rest.getZ(i) < -0.035))) || clip && (y < clip.x && !(arm?.getX(i) >= 0.5) || clip.x === -5 && y < topOf(rest.getZ(i)) || y > clip.y) || cap === 2 && y < 1.405 || cap === 1 && y < 1.424 + 0.022 * Math.min(1, Math.max(0, (Math.abs(rest.getX(i)) - 0.02) / 0.08)) + 0.045 * Math.min(1, Math.max(0, (Math.abs(rest.getX(i)) - 0.070) / 0.035)) * Math.min(1, Math.max(0, (rest.getZ(i) + 0.05) / 0.03)); };
  const foot = clip && clip.x > 0 && clip.x < 0.2 ? clip.x - 0.005 : -9;      // inside a shoe whole triangles go, a half-hidden one would stick out
  for (let k = 0; k < ix.length; k += 3) { if (Math.min(rest.getY(ix[k]), rest.getY(ix[k + 1]), rest.getY(ix[k + 2])) < foot || hid(ix[k]) && hid(ix[k + 1]) && hid(ix[k + 2])) continue; for (let c = 0; c < 3; c++) { const i = ix[k + c]; if (!map.has(i)) map.set(i, map.size); idx.push(map.get(i)); } }
  if (!idx.length) return null; const out = new THREE.BufferGeometry(), keys = [...map.keys()], take = (a) => { const n = a.itemSize, arr = new a.array.constructor(keys.length * n); keys.forEach((i, j) => { for (let c = 0; c < n; c++) arr[j * n + c] = a.array[i * n + c]; }); return new THREE.BufferAttribute(arr, n, a.normalized); };
  for (const n of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) if (g.attributes[n]) out.setAttribute(n, take(g.attributes[n])); out.setIndex(idx);
  if (g.morphAttributes.position?.length) { out.morphAttributes.position = g.morphAttributes.position.map(take); out.morphTargetsRelative = true; } return out;
}
export async function exportGLB(fig, renderer, opts, size = 2048) {
  for (const v of shared.uLevels.value) v.set(0.4234, 0.9060, 0); shared.uLook.value.set(0, 0); shared.uShut.value.set(0, 0, 0);      // the saved eyes look straight ahead
  const bones = Object.values(fig.bones), locks = fig.hair ? fig.hair.bones.slice(1) : [], keep = [...bones, ...locks, ...fig.skirt.bones].map((b) => [b, b.quaternion.clone(), b.position.clone()]);
  // clips: one loop of each movement, 30 keys a second
  const clips = [], loops = opts.vrm ? {} : { idle: 11.424, walk: 0, run: 0, dance: 7.6 };      // a VRM carries no movements, the app moves her
  const tracks = bones.filter((b) => !/^Hair|Side/.test(b.name));
  // hair and skirt swing in the file too: their springs run along, first for a while unseen, so a loop ends the way it starts
  const swing = [...(fig.hair ? locks : []), ...(fig.parts.tail.visible ? bones.filter((b) => /^Hair/.test(b.name)) : []), ...(fig.skirt.on ? fig.skirt.bones : [])];
  const legs = fig.leg.thigh + fig.leg.shin, rate = { walk: opts.speed * 0.98 / Math.sqrt(legs / 0.78), run: opts.speed * 1.42 / Math.sqrt(legs / 0.78) };
  for (const n in loops) { const len = loops[n] || 1 / rate[n], N = Math.max(8, Math.round(len * 30)), times = [], q = tracks.map(() => []), h = [], few = N > 60 ? 3 : 1, pits = { PitL: [], PitR: [] }, slow = [], sq = swing.map(() => []); fig.seat(0); fig.hold(0); fig.springs.reset(); fig.skirt.reset();
    const at = (t) => { const p = sample(n, t, { ...opts, leg: legs }); applyPose(fig, p); if (swing.length) fig.swing(len / N, 0, { soft: opts.soft, flow: p.flow }); }; for (let i = -Math.ceil(2 / len) * N; i < 0; i++) at(((i % N) + N) % N / N * len);
    for (let i = 0; i <= N; i++) { const t = i / N * len; times.push(t); at(t); if (i % few === 0 || i === N) { slow.push(t); swing.forEach((b, k) => sq[k].push(...b.quaternion.toArray())); } tracks.forEach((b, k) => b.quaternion.toArray(q[k], i * 4)); for (const x of ['PitL', 'PitR']) pits[x].push(...fig.bones[x].scale.toArray()); fig.bones.Hips.position.toArray(h, i * 3); }
    if (n === 'idle') { tracks.forEach((b, k) => { const a = new THREE.Quaternion(), b2 = new THREE.Quaternion(); for (let i = 0; i < 20; i++) { a.fromArray(q[k], (N - i) * 4); b2.fromArray(q[k], 0); a.slerp(b2, (1 - i / 20) ** 2).toArray(q[k], (N - i) * 4); } }); for (let c = 0; c < 3; c++) h[N * 3 + c] = h[c]; }
    { const a = new THREE.Quaternion(), b2 = new THREE.Quaternion(), E = slow.length - 1, F = Math.min(8, E >> 1); for (const x of sq) for (let i = 0; i < F; i++) { a.fromArray(x, (E - i) * 4); b2.fromArray(x, 0); a.slerp(b2, (1 - i / F) ** 2).toArray(x, (E - i) * 4); } }
    clips.push(new THREE.AnimationClip(n, len, [...swing.map((b, k) => new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', slow, sq[k])), new THREE.VectorKeyframeTrack('Hips.position', times, h), ...['PitL', 'PitR'].map((x) => new THREE.VectorKeyframeTrack(x + '.scale', times, pits[x])), ...tracks.map((b, k) => new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, q[k]))])); }
  for (const [b] of keep) { b.quaternion.identity(); } fig.bones.PitL.scale.setScalar(1); fig.bones.PitR.scale.setScalar(1); fig.bones.Hips.position.copy(fig.now.Hips);
  const shown = Object.values(fig.parts).filter((m) => m.visible), hair = (fig.hair?.meshes || []).filter((m) => !m.name.endsWith('-line')), own = shown.filter((m) => m.userData.ownAtlas), atlas = bake(renderer, shown.filter((m) => !own.includes(m)), size), ownMaps = own.map((m) => bake(renderer, [m], 1024)), strands = hair.find((m) => m.name === 'locks'), hairMap = strands ? bake(renderer, [strands], 1024) : null;
  const root = new THREE.Group(); root.name = opts.name || 'Character'; root.scale.setScalar(fig.group.scale.x); const hips = fig.bones.Hips, home = hips.parent; root.add(hips);
  const mat = (name, map, color) => { const m = new THREE.MeshBasicMaterial({ name, map, side: THREE.DoubleSide }); if (color) m.color.copy(color); return m; }, body = mat('Character', atlas), lk = hairMap && mat('Hair', hairMap), cloth = ownMaps.map((t, i) => mat(own[i].name, t)), gold = mat('Tie', null, fig.parts.crown.material.uniforms.cGold.value), accent = mat('Accent', null, fig.parts.crown.material.uniforms.cMain.value);
  const extras = {}, extraMat = (c = 'cMain') => c === 'cMain' ? accent : (extras[c] ||= mat(c.slice(1), null, c === 'cBronze' ? fig.parts.crown.material.uniforms.cGold.value.clone().multiplyScalar(0.42) : fig.parts.crown.material.uniforms[c === 'cComb' || c === 'cTassel' ? 'cGold' : c === 'cRope' ? 'cMain' : c].value));
  for (const m of [...shown, ...hair]) { const g = compact(m); if (!g) continue; const s = new THREE.SkinnedMesh(g, own.includes(m) ? cloth[own.indexOf(m)] : m.name === 'locks' ? lk : m.name.startsWith('tie') ? m.userData.color ? extraMat(m.userData.color) : gold : m.name.startsWith('extra') ? extraMat(m.userData.color) : body); s.name = m.name; s.bind(m.skeleton, new THREE.Matrix4()); if (m.morphTargetDictionary && g.morphAttributes.position) { s.morphTargetDictionary = { ...m.morphTargetDictionary }; s.morphTargetInfluences = m.morphTargetInfluences.map((_, i) => (/^Blink/.test(Object.keys(m.morphTargetDictionary).find((k) => m.morphTargetDictionary[k] === i)) ? fig.o.lids : 0)); } root.add(s); }
  root.updateMatrixWorld(true);
  const vrm = opts.vrm ? toVRM(fig, root) : null, writer = new GLTFExporter(); if (vrm) writer.register(vrm.plugin);
  try { return await new Promise((ok, no) => writer.parse(vrm ? vrm.root : root, ok, no, { binary: true, animations: clips, onlyVisible: false })); }
  finally { home.add(hips); for (const [b, q, p] of keep) { b.quaternion.copy(q); b.position.copy(p); } atlas.dispose(); hairMap?.dispose(); for (const t of ownMaps) t.dispose(); fig.springs.reset(); fig.skirt.reset(); }
}
