// VRM 1.0 (vrm.dev): the exported figure with what avatar and VTuber apps need beside the mesh: a named human skeleton standing with her arms out, expressions,
// swinging hair and skirt with bodies they rest on, and toon materials with an outline. Written from the public specification; exporter.js bakes the textures and calls this.
import * as THREE from 'three';
import { fan } from './motion.js';
import { MOODS } from './face.js';

const HUMAN = { hips: 'Hips', spine: 'Spine', chest: 'Chest', neck: 'Neck', head: 'Head' };
for (const [side, s] of [['left', 'L'], ['right', 'R']]) {
  for (const n of ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot']) HUMAN[side + n] = n + s;
  for (const [f, own] of [['Thumb', 'Thumb'], ['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Little', 'Pinky']]) (f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).forEach((j, i) => { HUMAN[side + f + j] = own + (i + 1) + s; });
}
// VRM's expressions as mixes of her nine shapes; a mouth or eyes an expression moves itself are not moved twice
const mood = (n) => Object.entries(MOODS[n]).filter(([k]) => k !== 'blush'), FACES = {
  happy: { mix: mood('happy'), overrideBlink: 'block', overrideMouth: 'blend' }, angry: { mix: mood('cross') }, sad: { mix: mood('sad'), overrideBlink: 'blend' }, relaxed: { mix: mood('smile') }, surprised: { mix: mood('surprised'), overrideMouth: 'blend' }, neutral: { mix: [] },
  blink: { mix: [['BlinkL', 1], ['BlinkR', 1]] }, blinkLeft: { mix: [['BlinkL', 1]] }, blinkRight: { mix: [['BlinkR', 1]] },
  aa: { mix: [['Open', 1]] }, ih: { mix: [['Wide', 0.7], ['Open', 0.15]] }, ou: { mix: [['Round', 1]] }, ee: { mix: [['Wide', 1], ['Open', 0.25]] }, oh: { mix: [['Round', 0.7], ['Open', 0.45]] } };
const PLAIN = /^(eyes|lash|mouth)$/, round = (v) => +v.toFixed(5), arr = (v) => v.toArray().map(round);

// root: the exporter's finished copy, still on the figure's own bones. Returns a figure of its own in metres, and the plugin that writes the extensions
export function toVRM(fig, root) {
  const size = root.scale.x, hips = fig.bones.Hips, out = new THREE.Group(), twin = new Map(), used = new Set(), V = () => new THREE.Vector3(); out.name = root.name;
  const copy = (b) => { const c = new THREE.Bone(); c.name = b.name; c.position.copy(b.position).multiplyScalar(size); twin.set(b, c); for (const k of b.children) if (k.isBone) c.add(copy(k)); return c; }; out.add(copy(hips));
  // plain faces (eyes, lashes, inside of the mouth) get a material without shade and outline
  const mats = new Map(), matOf = (m, plain) => { const key = m.uuid + plain; if (!mats.has(key)) { const c = m.clone(); c.name = m.name + (plain ? ' plain' : ''); c.userData = {}; c.plain = plain; mats.set(key, c); } return mats.get(key); };
  for (const m of root.children.filter((x) => x.isSkinnedMesh)) {
    const g = m.geometry.clone(), P = g.attributes.position, S = m.skeleton, W = g.attributes.skinWeight, I = g.attributes.skinIndex;
    // half-closed lids or parted lips at rest become part of the shape, because apps set every expression back to nothing
    if (g.morphAttributes.position) { const at = m.morphTargetDictionary, rest = Array(g.morphAttributes.position.length).fill(0); rest[at.BlinkL] = rest[at.BlinkR] = fig.o.lids; if (fig.o.shape?.look?.mouth?.[3] === 2) rest[at.Round] = 0.5; g.morphAttributes.position = g.morphAttributes.position.map((a, k) => { const b = a.clone(), r = rest[k] || 0; for (let i = 0; i < b.array.length; i++) { P.array[i] += a.array[i] * r; b.array[i] *= (1 - r) * size; } return b; }); }
    for (let i = 0; i < P.array.length; i++) P.array[i] *= size; for (let i = 0; i < W.array.length; i++) if (W.array[i] > 0) used.add(S.bones[I.array[i]]);
    const bones = S.bones.map((b) => twin.get(b) || twin.get(hips)), inv = S.boneInverses.map((x) => { const c = x.clone(); c.elements[12] *= size; c.elements[13] *= size; c.elements[14] *= size; return c; });
    const s = new THREE.SkinnedMesh(g, matOf(m.material, PLAIN.test(m.name))); s.name = m.name; s.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); if (m.morphTargetDictionary && g.morphAttributes.position) { s.morphTargetDictionary = { ...m.morphTargetDictionary }; s.morphTargetInfluences = g.morphAttributes.position.map(() => 0); } out.add(s);
  }
  // chains that swing; a skirt's chain needs one more joint that marks its end
  const springs = [], chain = (name, list, set) => { if (!list.some((b) => used.has(b))) return; springs.push({ name, bones: list.map((b) => twin.get(b)), ...set }); };
  fig.springs.chains.forEach((c, i) => { const last = c.links[c.links.length - 1].bone, tip = last.children.find((b) => b.isBone); chain((c.tag === 'pendant' ? 'Pendant' : 'Hair') + i, [...c.links.map((l) => l.bone), ...(tip ? [tip] : [])], { stiffness: round(c.stiff / 70), dragForce: 0.45, gravityPower: c.tag === 'pendant' ? 0.4 : 0.12, hitRadius: 0.01, body: c.tag !== 'pendant' }); });
  if (fig.skirt.on) { const n = 4, B = fig.skirt.bones; for (let k = 0; k < B.length / n; k++) { const list = B.slice(k * n, k * n + n), end = new THREE.Bone(), i = k * (n + 1) + n; if (!list.some((b) => used.has(b))) continue; end.name = `Skirt${k}_end`; end.position.subVectors(fig.skirt.rest[i], fig.skirt.rest[i - 1]).multiplyScalar(size); twin.get(list[n - 1]).add(end); springs.push({ name: 'Skirt' + k, bones: [...list.map((b) => twin.get(b)), end], stiffness: fig.skirt.long ? 0.8 : 1.4, dragForce: 0.5, gravityPower: 0.1, hitRadius: 0.012, legs: true }); } }
  // bones nothing hangs on are left out
  const needed = new Set(Object.values(HUMAN).map((n) => fig.bones[n])); for (const b of used) needed.add(b); const keep = (b) => { let any = needed.has(b); for (const k of [...b.children]) if (k.isBone && keep(k)) any = true; const c = twin.get(b), sprung = springs.some((s) => s.bones.includes(c)); if (!any && !sprung) { c.removeFromParent(); c.gone = true; } return any || sprung; }; keep(hips);
  for (const m of out.children) if (m.isSkinnedMesh) m.skeleton.bones = m.skeleton.bones.map((b) => { while (b.gone) b = twin.get(hips); return b; });
  // arms straight out, palms down: the pose every VRM app starts from
  const now = (b) => fig.now[b.name], X = V(), Q = new THREE.Quaternion(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
  for (const [s, m] of [['L', 1], ['R', -1]]) {
    X.set(m, 0, 0); const [U, L, H] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => fig.bones[n + s]), up = new THREE.Quaternion().setFromUnitVectors(V().subVectors(now(L), now(U)).normalize(), X), low = new THREE.Quaternion().setFromUnitVectors(V().subVectors(now(H), now(L)).normalize(), X);
    const mid = fig.bones['Middle2' + s].position.clone().normalize(), F = fan(fig.bones, s).up.clone(), y = V().set(0, 1, 0); A.makeBasis(mid, F, V().crossVectors(mid, F).normalize()); B.makeBasis(X, y, V().crossVectors(X, y)); const hand = new THREE.Quaternion().setFromRotationMatrix(B.multiply(A.transpose()));
    twin.get(U).quaternion.copy(up); twin.get(L).quaternion.copy(Q.copy(up).invert().multiply(low)); twin.get(H).quaternion.copy(Q.copy(low).invert().multiply(hand));
  }
  // on the ground, whatever she wears on her feet
  out.updateMatrixWorld(true); let floor = 9; const p = V(); for (const m of out.children) if (m.isSkinnedMesh) { m.skeleton.update(); const n = m.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) { m.getVertexPosition(i, p); floor = Math.min(floor, p.y); } } twin.get(hips).position.y -= floor; out.updateMatrixWorld(true);

  // what hair and skirt rest on: the head, the torso as bars from side to side, arms and thighs
  const groups = { body: [], legs: [] }, ball = (g, bone, a, r, b) => groups[g].push({ node: twin.get(bone), a: a.clone().multiplyScalar(size), r: r * size, b: b?.clone().multiplyScalar(size) });
  for (const c of fig.springs.colliders) ball('body', c.bone, c.a, c.r); const reach = (y, a) => fig.hull.look(y - fig.hull.dy, a)[0];
  for (const [n, h] of [['Hips', 0.03], ['Spine', 0.02], ['Chest', 0.03], ['Chest', 0.12], ['Chest', 0.18]]) { const o = fig.now[n], y = o.y + h, back = reach(y, Math.PI), wide = reach(y, Math.PI / 2), r = Math.max(0.03, Math.min(back, wide) * 0.92), x = Math.max(0.001, wide * 0.94 - r); ball('body', fig.bones[n], V().set(-x, h, 0.028 - o.z), r, V().set(x, h, 0.028 - o.z)); }
  for (const [i, s] of [[0, 'L'], [1, 'R']]) { ball('body', fig.bones['UpperArm' + s], V(), fig.hull.thick[i] * 0.9, fig.bones['LowerArm' + s].position); ball('body', fig.bones['LowerArm' + s], V(), fig.hull.thick[2 + i] * 0.9, fig.bones['Hand' + s].position); }
  for (const l of fig.skirt.on ? fig.skirt.legs : []) { const from = fig.now[l.n[0]], d = V().subVectors(fig.now[l.n[1]], from); let r = [...l.r].sort((a, b) => a - b)[7]; for (const x of fig.skirt.rest) { p.copy(x).add(fig.skirt.centre).add(fig.now.Hips).sub(from); const t = p.dot(d) / d.lengthSq(); if (t > 0.3 && t < 1) r = Math.min(r, Math.max(0.03, p.addScaledVector(d, -t).length() - 0.008)); } ball('legs', l.from, V(), r, l.to.position); }

  const plugin = (w) => ({
    writeMaterialAsync: async (m, def) => {
      w.extensionsUsed.VRMC_materials_mtoon = true; const tex = def.pbrMetallicRoughness?.baseColorTexture, shade = m.plain ? [1, 1, 1] : [0.66, 0.52, 0.56], base = m.map ? [1, 1, 1] : m.color.toArray(), t = tex && { index: tex.index };
      (def.extensions ||= {}).VRMC_materials_mtoon = { specVersion: '1.0', shadeColorFactor: shade.map((c, i) => round(c * base[i])), ...(t ? { shadeMultiplyTexture: t } : {}), shadingToonyFactor: 0.92, shadingShiftFactor: m.plain ? 1 : -0.05, giEqualizationFactor: 0.9, parametricRimColorFactor: [0, 0, 0], ...(m.plain ? { outlineWidthMode: 'none' } : { outlineWidthMode: 'worldCoordinates', outlineWidthFactor: 0.0011, outlineColorFactor: [0.016, 0.008, 0.014], outlineLightingMixFactor: 0 }) };
    },
    afterParse: () => {
      const node = (o) => w.nodeMap.get(o), faces = out.children.filter((m) => m.morphTargetDictionary), preset = {}, colliders = [], colliderGroups = [];
      for (const [n, { mix, ...how }] of Object.entries(FACES)) preset[n] = { ...how, morphTargetBinds: faces.flatMap((m) => mix.map(([s, v]) => ({ node: node(m), index: m.morphTargetDictionary[s], weight: v })).filter((b) => b.index !== undefined)) };
      for (const [name, list] of Object.entries(groups)) if (list.length) colliderGroups.push({ name, colliders: list.map((c) => colliders.push({ node: node(c.node), shape: c.b ? { capsule: { offset: arr(c.a), radius: round(c.r), tail: arr(c.b) } } : { sphere: { offset: arr(c.a), radius: round(c.r) } } }) - 1) }); const at = (n) => colliderGroups.findIndex((g) => g.name === n);
      const ext = w.json.extensions ||= {}; w.extensionsUsed.VRMC_vrm = w.extensionsUsed.VRMC_springBone = true;
      ext.VRMC_vrm = { specVersion: '1.0', meta: { name: root.name, version: '1', authors: ['Made with Anime Model Builder'], licenseUrl: 'https://vrm.dev/licenses/1.0/', avatarPermission: 'onlyAuthor', commercialUsage: 'personalNonProfit', creditNotation: 'required', allowRedistribution: false, modification: 'prohibited' }, humanoid: { humanBones: Object.fromEntries(Object.entries(HUMAN).map(([k, n]) => [k, { node: node(twin.get(fig.bones[n])) }])) }, firstPerson: { meshAnnotations: [] }, expressions: { preset } };
      ext.VRMC_springBone = { specVersion: '1.0', colliders, colliderGroups, springs: springs.map((s) => ({ name: s.name, joints: s.bones.map((b) => ({ node: node(b), hitRadius: round(s.hitRadius * size), stiffness: s.stiffness, gravityPower: s.gravityPower, gravityDir: [0, -1, 0], dragForce: s.dragForce })), colliderGroups: [s.legs ? at('legs') : s.body ? at('body') : -1].filter((i) => i >= 0) })) };
    },
  });
  return { root: out, plugin };
}
