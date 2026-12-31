// A character: Mira's drawn mesh (assets/models/mira.glb) as the base, re-proportioned on its own skeleton, dressed and painted by rule.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPAN, span, straight, skinGrid, settle, hangOpen, overSkirt } from './fit.js';
import { KIND, PART_KIND, TOPS, LEGS, BOTTOMS, shared, toonMaterial, lineMaterial, clothOffset } from './paint.js';
import { build, extra, snug, UP } from './hair.js'; import { row, form, taper, cheek, evenEdge, legShape, trunk, figure, HANGS, TIGHT, faceShape, bodyShape, hung as hungShape, rise, drawn, features, fine } from './shape.js';
import { MIRA } from './presets.js';
import { CUTS, cutOf, cutBottoms } from './garment.js';
import { cutPencil, glasses, PENCIL } from './castWear.js';
import { STYLES, topName, hemOf, cutting } from './tops.js';
import { cutSoles } from './soles.js';
import { SHOE, flatY, cutShoes, onAnkle } from './shoes.js';
import { FOOT, SOLE, STRAPS, cutSandals } from './sandals.js';
import { HAKAMA, cutHakama } from './hakama.js';
import { necklace } from './necklace.js';
import { sm } from './garment.js';
import { Outline } from './outline.js';
import { drain } from './work.js';
import { Springs } from './springs.js';
import { Stool, SEAT } from './stool.js';
import { Folder } from './folder.js';
import { SIT, fan } from './motion.js';
import { Skirt } from './skirt.js';
import { cutPleats, cutFrill, hemAt, BELT } from './pleats.js';

const GLOVE = 0.912;      // way along the arm where a sleeve ends inside the flared rim of her glove (the rim is at 0.887)
const NO_LINE = /^(eyes|lash|mouth|charms|crown|braces|trim|cuff.)$/, HER_HAIR = ['tail', 'loose'], ARM = /Arm|Hand|Thumb|Index|Middle|Ring|Pinky/;
const v = new THREE.Vector3(), w = new THREE.Vector3();

export async function loadFigure(url, onProgress) {
  const keep = window.createImageBitmap; window.createImageBitmap = undefined;      // load the atlas through an <img>: a hosted page may refuse fetch(blob:)
  try {
    const l = new GLTFLoader(), g = document.documentElement.dataset.model === 'parts' ? await l.parseAsync(await fromParts(url, onProgress), '') : await new Promise((ok, no) => l.load(url, ok, onProgress, no)); 
    let map = null; g.scene.traverse((o) => { map ||= o.material?.map; }); if (keep && map?.image) try { map.image = await keep(map.image, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { /* the <img> does as well, but is unpacked while the page waits */ }
    await new Promise((ok) => setTimeout(ok)); return new Figure(g.scene);
  } finally { window.createImageBitmap = keep; }
}
// a hosted artifact may refuse .glb: tools/artifact.py ships it as base64 lines in <url>.0.json, .1.json …
async function fromParts(url, onProgress) {
  let done = 0, n = 0; const nap = () => new Promise((ok) => setTimeout(ok)), part = async (i) => {
    const r = await fetch(`${url}.${i}.json`); if (!r.ok) throw new Error(`model part ${i}: ${r.status}`);
    const [count, ...lines] = await r.json(), out = []; n = count; let t = performance.now();
    for (const line of lines) { const s = atob(line), b = new Uint8Array(s.length); for (let k = 0; k < b.length; k++) b[k] = s.charCodeAt(k); out.push(b); if (performance.now() - t > 12) { await nap(); t = performance.now(); } }
    onProgress?.({ loaded: ++done, total: n }); return out;
  };
  const first = await part(0), rest = await Promise.all(Array.from({ length: n - 1 }, (_, i) => part(i + 1)));      // the first one says how many there are, the others come side by side
  return new Blob([first, ...rest].flat()).arrayBuffer();
}

// The base mesh stands with its shins swept back: knees bent the wrong way from the side. Metres forward at each height, for bones and everything worn on the legs alike
const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SHIN = [[0.10, 0.056], [0.20, 0.054], [0.30, 0.049], [0.40, 0.037], [0.50, 0.018], [0.58, 0.005], [0.66, 0]], shin = (y) => row(SHIN, y);
const knee = (x, y, z) => { const u = (Math.abs(x) - 0.080) / 0.026, f = Math.exp(-u * u), t = (y - 0.518) / 0.027; return f * (z > 0.005 ? 0.0075 * Math.exp(-t * t) : 0.005 * Math.exp(-(((y - 0.535) / 0.04) ** 2)) * ease(0, -0.03, z)); };      // a kneecap in front, a hollow behind
const OVER = ['skirt', 'pleats', 'frill', 'hakama', 'andon'];      // what a long cardigan falls over
const SKIRTS = new Set(['skirt', 'tulle', 'pleats', 'frill', 'hakama', 'andon', 'tail', 'loose']);
class Figure {
  constructor(root) {
    this.group = new THREE.Group(); this.group.add(root); this.root = root; this.bones = {}; this.parts = {}; this.lines = []; this.faces = []; this.springs = new Springs(); this.hair = null;
    const meshes = []; root.traverse((o) => { if (o.isBone) this.bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });
    this.twist(meshes); root.updateMatrixWorld(true); this.rest = {}; for (const n in this.bones) this.rest[n] = this.bones[n].getWorldPosition(new THREE.Vector3()); this.now = {}; for (const n in this.rest) this.now[n] = this.rest[n].clone();
    this.order = Object.keys(this.bones).sort((a, b) => this.depth(a) - this.depth(b)); this.skeletons = [...new Set(meshes.map((m) => m.skeleton))]; this.map = meshes[0].material.map; this.map.anisotropy = 4;
    // parts of one mesh share their vertex arrays: prepare and reshape each array once
    this.shapes = [];
    for (const m of meshes) {
      const name = m.material.name, kind = PART_KIND[name], g = m.geometry; let s = this.shapes.find((x) => x.pos === g.attributes.position);
      if (!s) { const n = g.attributes.position.count; s = { pos: g.attributes.position, nor: g.attributes.normal, p0: g.attributes.position.array.slice(), n0: g.attributes.normal.array.slice(), joints: m.skeleton.bones.map((b) => b.name), si: g.attributes.skinIndex, sw: g.attributes.skinWeight, part: new Array(n), morph: (g.morphAttributes.position || []).map((a) => ({ a, d0: a.array.slice() })), geos: [] };
        const arm = new Float32Array(n), isArm = s.joints.map((j) => ARM.test(j)); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) if (isArm[s.si.getComponent(i, c)]) arm[i] += s.sw.getComponent(i, c);
        s.arm = arm; s.aRest = new THREE.BufferAttribute(s.p0.slice(), 3); s.aRestN = new THREE.BufferAttribute(s.n0.slice(), 3); s.aArm = new THREE.BufferAttribute(arm, 1); s.aLock = new THREE.BufferAttribute(this.nails(s, n), 2); this.shapes.push(s); }
      for (const i of g.index.array) s.part[i] = name; s.geos.push(g);
      g.setAttribute('aRest', s.aRest); g.setAttribute('aRestN', s.aRestN); g.setAttribute('aArm', s.aArm); g.setAttribute('aLock', s.aLock); g.deleteAttribute('tangent');
      m.material = toonMaterial(this.map, kind, name === 'cap'); m.frustumCulled = false; m.name = name; this.parts[name] = m; if (m.morphTargetInfluences) this.faces.push(m);
      const line = NO_LINE.test(name) ? null : this.outline(m, kind); if (name === 'bow' || name === 'charms') for (const x of [m, line]) if (x) x.material.uniforms.uWide.value = 1;
    }
    // the clasps at the ends of the braces were baked with the stars: they belong to the braces and go with them
    { const c = this.parts.charms.geometry, b = this.parts.braces.geometry, s = this.shapes.find((x) => x.geos.includes(c)), I = c.index.array, on = [], off = []; if (s.geos.includes(b)) { for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], clasp = t.every((k) => { const x = Math.abs(s.p0[k * 3]), y = s.p0[k * 3 + 1]; return x > 0.052 && x < 0.073 && y > 1.001 && y < 1.019; }); (clasp ? off : on).push(...t); } for (const k of off) s.part[k] = 'braces'; c.setIndex(on); b.setIndex([...b.index.array, ...off]); } else console.warn('clasps stay with the stars'); }
    this.palm(); this.calm();
    const B = this.bones, C = (x, y, z) => new THREE.Vector3(x, y, z);
    this.baseColliders = [{ bone: B.Head, a: C(0, 0.10, 0.0), r: 0.098, src: 'Head' }, { bone: B.Neck, a: C(0, 0.02, -0.005), r: 0.047, src: 'Neck' }];
    for (const s of ['L', 'R']) this.springs.add([B['HairSide1' + s], B['HairSide2' + s], B['HairSide3' + s]], { stiff: 70, drag: 9, gravity: 0, collide: false, tag: 'hers' });
    this.springs.add([B.Hair1, B.Hair2, B.Hair3], { stiff: 95, drag: 11, gravity: 0, collide: false, tag: 'hers' }); this.o = MIRA; drain(this.tailor('hakama')); drain(this.tailor('andon')); drain(this.tailor('pleats')); drain(this.tailor('frill')); { const g = this.parts.skirt.geometry, s = this.shapes.find((x) => x.geos.includes(g)), I = g.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if ([0, 1, 2].every((k) => s.p0[I[i + k] * 3 + 1] > BELT)) keep.push(I[i], I[i + 1], I[i + 2]); for (const m of [this.parts.skirt, ...this.lines.filter((l) => l.userData.of === this.parts.skirt)]) m.geometry.setIndex(keep); }      // of the baked skirt only the belt is worn
    this.stool = new Stool(); this.group.add(this.stool.group); this.folder = new Folder(); this.group.add(this.folder.group); this.skirt = new Skirt(this); this.hull = this.springs.outline = new Outline(this);
  }
  // A forearm turns from the elbow to the wrist, not at one of them. Three helpers sit on the lower arm's own joint, each turned about the forearm only (applyPose sets how far),
  // and share its weights by the way along it: A at the elbow, M halfway, Z at the wrist.
  twist(meshes) {
    const B = this.bones, on = [['A', 0], ['M', 0.5], ['Z', 1]], add = []; this.root.updateMatrixWorld(true);
    for (const s of ['L', 'R']) for (const [k, at] of on) { const b = new THREE.Bone(); b.name = `LowerArm${k}${s}`; B['LowerArm' + s].add(b); B[b.name] = b; add.push([b, s, at]); }
    const inv0 = B.Chest.matrixWorld.clone().invert(); for (const s of ['L', 'R']) { const b = new THREE.Bone(); b.name = 'Pit' + s; b.position.set(s === 'L' ? 0.078 : -0.078, 1.215, 0.004).applyMatrix4(inv0); B.Chest.add(b); B[b.name] = b; }      // inside the ribs: the pads under a wide sleeve draw back into them when the arm goes up
    const inv = this.root.matrixWorld.clone().invert(), at = (n) => new THREE.Vector3().setFromMatrixPosition(B[n].matrixWorld).applyMatrix4(inv), P = { L: [at('LowerArmL'), at('HandL')], R: [at('LowerArmR'), at('HandR')] }, p = new THREE.Vector3();
    for (const k of new Set(meshes.map((m) => m.skeleton))) { for (const [b, s] of add) { k.boneInverses.push(k.boneInverses[k.bones.indexOf(B['LowerArm' + s])].clone()); k.bones.push(b); } for (const n of ['PitL', 'PitR']) { B[n].updateWorldMatrix(true, false); k.boneInverses.push(B[n].matrixWorld.clone().invert()); k.bones.push(B[n]); } k.init(); }
    for (const w of new Set(meshes.map((m) => m.geometry.attributes.skinWeight))) { const m = meshes.find((x) => x.geometry.attributes.skinWeight === w), { position: pos, skinIndex: si } = m.geometry.attributes, J = m.skeleton.bones;
      for (let i = 0; i < w.count; i++) { const sum = {}; let cut = false; for (let c = 0; c < 4; c++) { const v = w.getComponent(i, c), j = si.getComponent(i, c), n = J[j].name; if (!v) continue; if (n !== 'LowerArmL' && n !== 'LowerArmR') { sum[j] = (sum[j] || 0) + v; continue; }
          const s = n.slice(-1), [a, b] = P[s], d = b.clone().sub(a), t = Math.min(1, Math.max(0, p.fromBufferAttribute(pos, i).sub(a).dot(d) / d.lengthSq())); cut = true; for (const [x, q, u] of add) if (q === s) { const f = Math.max(0, 1 - Math.abs(t - u) * 2); if (f > 0) { const e = J.indexOf(x); sum[e] = (sum[e] || 0) + v * f; } } }
        if (!cut) continue; const top = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((a, x) => a + x[1], 0); for (let c = 0; c < 4; c++) { si.setComponent(i, c, top[c] ? +top[c][0] : 0); w.setComponent(i, c, top[c] ? top[c][1] / all : 0); } } }
  }
  depth(n) { let d = 0, b = this.bones[n]; while (b.parent?.isBone) { b = b.parent; d++; } return d; }
  // where the finger nails are: x runs from 0 (16 mm behind a finger's tip) to 1 at the tip, y = how far the skin there faces the back of the hand
  nails(s, n) {
    const A = new Float32Array(n * 2), id = s.joints.map((j) => /^(Thumb|Index|Middle|Ring|Pinky)3[LR]$/.test(j)), of = {}; for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const j = s.si.getComponent(i, c); if (id[j] && s.sw.getComponent(i, c) > 0.5) (of[j] ??= []).push(i); }
    for (const j in of) { const b = this.bones[s.joints[j]], o = b.getWorldPosition(new THREE.Vector3()), side = s.joints[j].slice(-1), hand = this.bones['Hand' + side].getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3(), v = (i, a) => new THREE.Vector3().fromArray(a, i * 3), dir = v(of[j].reduce((m, i) => (p.copy(v(i, s.p0)).sub(o).length() > v(m, s.p0).sub(o).length() ? i : m), of[j][0]), s.p0).sub(o), L = dir.length(); dir.normalize(); void hand;
      const back = dir.clone().cross(new THREE.Vector3().fromArray(b.userData.curl)).normalize(); if (back.x * (side === 'L' ? 1 : -1) < 0) back.negate(); for (const i of of[j]) { A[i * 2] = Math.max(0, 1 - (L - v(i, s.p0).sub(o).dot(dir)) / 0.016); A[i * 2 + 1] = v(i, s.n0).dot(back); } }
    return A; }
  // bare legs: their directions are evened out over a few centimetres, by the bare triangles the edge of the shade on thigh and calf was ragged
  calm() {
    for (const n of ['legL', 'legR']) { const g = this.parts[n]?.geometry, s = g && this.shapes.find((x) => x.geos.includes(g)); if (!s) continue;
      const I = g.index.array, id = new Map(), at = new Map(), who = []; for (const i of I) if (!at.has(i)) { const k = [0, 1, 2].map((c) => Math.round(s.p0[i * 3 + c] * 1e5)).join(); if (!id.has(k)) { id.set(k, who.length); who.push([]); } at.set(i, id.get(k)); who[id.get(k)].push(i); }
      const near = who.map(() => new Set()); for (let i = 0; i < I.length; i += 3) for (let c = 0; c < 3; c++) { const a = at.get(I[i + c]), b = at.get(I[i + (c + 1) % 3]); if (a !== b) { near[a].add(b); near[b].add(a); } }
      const k = who.map(([i]) => { const y = s.p0[i * 3 + 1]; return Math.max(0, Math.min(1, (y - 0.13) / 0.05, (0.90 - y) / 0.03)); });
      let N = who.map((w) => { const a = [0, 0, 0]; for (const i of w) for (let c = 0; c < 3; c++) a[c] += s.n0[i * 3 + c]; const l = Math.hypot(...a) || 1; return a.map((q) => q / l); });
      for (let r = 0; r < 14; r++) N = N.map((q, i) => { if (k[i] <= 0) return q; const a = [0, 0, 0]; for (const j of near[i]) for (let c = 0; c < 3; c++) a[c] += N[j][c]; let l = Math.hypot(...a) || 1; const b = q.map((x, c) => x + (a[c] / l - x) * 0.6 * k[i]); l = Math.hypot(...b) || 1; return b.map((x) => x / l); });
      who.forEach((w, i) => { if (k[i] > 0) for (const v of w) for (let c = 0; c < 3; c++) s.n0[v * 3 + c] = N[i][c]; }); }
  }
  // palm and wrist: the outer palm and the ball of the thumb end in a ledge at the wrist, their shape is evened out into the forearm
  palm() {
    const g = this.parts.glove.geometry, s = this.shapes.find((x) => x.geos.includes(g)), I = g.index.array, id = new Map(), at = new Map(), who = []; for (const i of I) if (!at.has(i)) { const k = [0, 1, 2].map((c) => Math.round(s.p0[i * 3 + c] * 1e5)).join(); if (!id.has(k)) { id.set(k, who.length); who.push([]); } at.set(i, id.get(k)); who[id.get(k)].push(i); }
    const near = who.map(() => new Set()); for (let i = 0; i < I.length; i += 3) for (let c = 0; c < 3; c++) { const a = at.get(I[i + c]), b = at.get(I[i + (c + 1) % 3]); if (a !== b) { near[a].add(b); near[b].add(a); } }
    const share = who.map(([i]) => { const w = {}; for (let c = 0; c < 4; c++) { const n = s.joints[s.si.getComponent(i, c)].replace(/[LR]$/, ''); w[n] = (w[n] || 0) + s.sw.getComponent(i, c); } return w; });
    const wrist = { L: this.rest.HandL, R: this.rest.HandR }, tip = { L: this.rest.Middle1L, R: this.rest.Middle1R }, k = who.map(([i], q) => { const p = new THREE.Vector3().fromArray(s.p0, i * 3), h = p.x > 0 ? 'L' : 'R', d = tip[h].clone().sub(wrist[h]), t = p.sub(wrist[h]).dot(d) / d.lengthSq(), up = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); }; return up(-0.45, -0.15, t) * (1 - up(0.62, 0.85, t)) * (1 - (share[q].Thumb2 || 0) - (share[q].Thumb3 || 0)); });
    let P = who.map(([i]) => [0, 1, 2].map((c) => s.p0[i * 3 + c])); for (let r = 0; r < 30; r++) P = P.map((p, i) => { if (k[i] <= 0) return p; const m = near[i].size, a = [0, 0, 0]; for (const q of near[i]) for (let c = 0; c < 3; c++) a[c] += P[q][c] / m; return p.map((x, c) => x + (a[c] - x) * 0.5 * k[i]); });
    const N = who.map(() => new THREE.Vector3()), A = new THREE.Vector3(), B = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => at.get(I[i + q])); A.fromArray(P[b]).sub(B.fromArray(P[a])); B.fromArray(P[c]).sub(new THREE.Vector3().fromArray(P[a])); A.cross(B); for (const q of [a, b, c]) N[q].add(A); }
    N.forEach((n, i) => { if (k[i] > 0) { n.normalize(); for (const v of who[i]) { A.fromArray(s.n0, v * 3); if (n.dot(A) < 0) B.copy(n).negate(); else B.copy(n); A.lerp(B, Math.min(1, k[i] * 2)).normalize().toArray(s.n0, v * 3); } } });
    P.forEach((p, i) => { if (k[i] > 0) for (const v of who[i]) for (let c = 0; c < 3; c++) s.p0[v * 3 + c] = p[c]; });
  }
  outline(m, kind) { const l = new THREE.SkinnedMesh(m.geometry, lineMaterial(kind, m.name === 'cap')); l.bind(m.skeleton, m.bindMatrix); l.frustumCulled = false; l.userData.of = m; l.name = m.name + '-line'; if (m.morphTargetInfluences) l.morphTargetInfluences = m.morphTargetInfluences;      // the line moves with the face: without it the chin of an open mouth had none
     this.lines.push(l); m.parent.add(l); if (l.morphTargetInfluences) this.faces.push(l); return l; }

  // ---------------------------------------------------------------- everything the panel sets
  apply(o, changed = 'all') { drain(this.applying(o, changed)); }
  // the same in steps (work.js). Up to the stage 'shape' nothing that is on show has changed, after that she must not be drawn before it is done
  *applying(o, changed = 'all') {
    if (o.jacket && STYLES[o.top] && o.top !== 'shirt' && !(o.top === 'kimono' && o.jacketCut === 'haori')) o = { ...o, top: 'tee' };      // a jacket goes over a fitted top or the shirt
    if (o.jacket && o.top === 'shirt') o = { ...o, tuck: true };
    o = { ...o, loose: !!(o.jacket || STYLES[o.top]) }; const low = o.legs !== 'boots' && o.legs !== 'knee', strap = STRAPS[o.shoes] && low ? o.shoes : ''; const J = ['blazer', 'haori', 'cardigan'].includes(o.jacketCut) ? o.jacketCut : 'jacket', sneakers = o.shoes === 'sneakers' && low; o.flat = sneakers || !!strap; o.drop = strap ? FOOT - SOLE * o.soleHeight : sneakers ? SHOE.drop : 0; const cut = cutOf(o), worn = [cut, robed(o) && o.bottom, (o.bottom === 'skirt' || o.bottom === 'long') && 'pleats', o.bottom === 'skirt' && o.frill && 'frill', STYLES[o.top] && topName(o.top, o), o.jacket && topName(J, o), sneakers && 'sneakers', !o.flat && 'soles', strap, o.belt && cut && cut !== 'pencil' && cut !== 'midi' && (!STYLES[o.top] || o.top === 'shirt' && o.tuck) && 'belt'].filter(Boolean); { const todo = worn.filter((n) => !this.parts[n]); if (todo.length) yield 'cloth'; for (const n of todo) { yield* this.tailor(n); this.parts[n].visible = false; for (const l of this.lines) if (l.userData.of === this.parts[n]) l.visible = false; yield (todo.indexOf(n) + 1) / todo.length; } } if (changed !== 'color') yield 'shape'; this.o = o; const col = (u, h) => shared[u].value.set(h);
    col('cHair', o.hairColor); col('cHairTip', o.hairTip); col('cEye', o.eyeColor); shared.uIris.value = o.iris; col('cSkin', o.skin); col('cMain', o.main); col('cSecond', o.second); col('cGold', o.gold); col('cTop', o.topColor); col('cJacket', o.jacketColor); col('cLeg', o.legColor); col('cShoe', o.shoeColor); col('cBelt', o.beltColor); col('cBottom', o.bottomColor);
    col('cGlass', o.glassColor); col('cNail', o.nailColor); shared.uNails.value = o.nails ? 1 : 0; col('cLips', o.lipColor); shared.uLips.value = o.lips; shared.uRosy.value = o.rosy; shared.uUnder.value = o.under; { const d = drawn(o.shape); for (const [u, k] of [['uBrow', 'brow'], ['uCrease', 'crease'], ['uWing', 'wing'], ['uLash', 'lash'], ['uLidTone', 'lidTone'], ['uRidge', 'ridge']]) for (let i = 0; i < 3; i++) shared[u].value[i].set(...(d?.[k]?.[i] || [0, 9, 0])); col('cLid', d?.lidColor || '#1f6a22'); shared.uMoleAt.value.set(...(d?.mole || [o.mole === 'left' ? 0.0490 : -0.0490, 1.4700])); shared.uNose.value = d?.nose || 0; shared.uTeeth.value = d?.teeth === 1 ? 1 : 0; shared.uOh.value = d?.teeth === 2 ? 1 : 0; col('cEyeLow', d?.low || o.eyeColor); shared.uEyeMix.value = d?.mix || 0; shared.uCalm.value = d ? 0 : 1; shared.uInk.value = d?.ink || 0; shared.uTone.value = d?.tone || 0; shared.uThin.value = d?.thin || 0; } shared.uMole.value = ['none', 'right', 'left'].indexOf(o.mole); shared.uPattern.value = ['plain', 'denim', 'plaid', 'sport'].indexOf(o.pattern); shared.uWrist.value = ['none', 'bands', 'watch'].indexOf(o.wrist); shared.uTip.value.set(0.85 + 0.53 * o.tipRise, 1.42 + 0.09 * o.tipRise);
    shared.uKeep.value.set(o.hairColor === MIRA.hairColor && o.hairTip === MIRA.hairTip, o.eyeColor === MIRA.eyeColor, o.main === MIRA.main, o.bottomColor === MIRA.bottomColor).multiplyScalar(1); shared.uFringe.value = o.fringe === 'hers' ? 0 : 1; shared.uTop.value = TOPS.indexOf(STYLES[o.top] ? (STYLES[o.top].skin ? 'vest' : 'tee') : o.top); shared.uLeg.value = LEGS.indexOf(o.legs); shared.uBottom.value = BOTTOMS.indexOf(o.bottom); shared.uGlove.value = o.gloves ? 1 : 0; shared.uShoe.value = o.flat ? 1 : 0; col('cStrap', o.strapColor); shared.uNet.value = o.plainOnly ? 0 : ['none', 'legs', 'body'].indexOf(o.net); shared.uMesh.value = o.netSize; col('cNet', o.netColor); shared.uSock.value = ['tights', 'thighsocks', 'kneesocks'].includes(o.legs) ? 1 : o.legs === 'tabi' ? 2 : 0; shared.uPlain.value = o.fringe !== 'hers' && o.back !== 'hers' ? 1 : 0; shared.uCap.value = UP.has(o.back) ? 1 : o.back === 'bob' ? 2 : 0;
    const skirt = o.bottom === 'skirt' || o.bottom === 'long', hers = o.top === 'hers', boots = o.legs === 'boots', trousers = o.bottom === 'trousers';
    const cuffs = boots && !trousers && o.bottom !== 'pencil'; const show = { skirt, tulle: false, bow: o.bow, trim: hers, stage: hers, braces: hers && o.braces && skirt, crown: o.crown, cuffL: cuffs, cuffR: cuffs, ...Object.fromEntries(Object.keys(this.parts).filter((n) => this.parts[n].userData.ownAtlas).map((n) => [n, worn.includes(n)])), fringe: o.fringe === 'hers', tail: o.back === 'hers', loose: o.back === 'hers' };
    for (const n in this.parts) this.parts[n].visible = show[n] ?? true;
    const t0 = STYLES[o.top]; shared.uStyle0.value = t0 ? t0.id : -1; shared.uSlit.value = t0?.cross ? 1 : 0;
    // charms = belt stars, boot stars and earrings in one part: keep the heights that belong to what she wears
    const c = this.parts.charms.material.uniforms.uClip.value; c.set(skirt ? (boots ? -9 : 0.8) : 1.2, 9, 0, 0); if (!o.earrings) c.y = 1.2;
    for (const n of ['legL', 'legR']) this.parts[n].material.uniforms.uClip.value.x = o.flat ? SHOE.hide : -5;
    for (const n of ['legL', 'legR']) this.parts[n].material.uniforms.uClip.value.y = cut ? (cut === 'pencil' && o.legs === 'boots' ? PENCIL.hide - 0.02 : CUTS[cut].hide) : o.bottom === 'long' ? 0.60 : robed(o) ? 0.945 - (0.945 - HAKAMA.hide) * o.skirtLength : 9;      // hips and upper thighs stay inside a long skirt
    for (const n of ['legL', 'legR']) { const u = this.parts[n].material.uniforms.uClip.value; const robe = robed(o) && !cut; const pleated = o.bottom === 'skirt' && !cut; u.z = cut === 'pencil' ? PENCIL.hem - 0.030 : cut === 'midi' ? PENCIL.midi - 0.030 : robe ? 0.945 - 0.295 * o.skirtLength - 0.015 : pleated ? 0.777 - 0.122 * (o.skirtLength - 1) : trousers ? 0.075 : 0; u.w = cut === 'pencil' || cut === 'midi' ? 0.075 : trousers ? 0.030 : robe ? 0.090 : pleated ? 0.065 : 0; }      // in a run the hem stays in front of the thigh
    this.parts.body.material.uniforms.uClip.value.x = cut || o.bottom === 'long' || robed(o) ? 0.940 : -9; if (cut) { const h = STYLES[o.top] && !topName(o.top, o).endsWith('tuck') ? STYLES[o.top].hem[0] : 0; const low = h ? STYLES[o.top].long?.[0] || 0 : 0; this.parts[cut].material.uniforms.uClip.value.set(-9, h ? h + (o.top === 'jersey' ? 0.12 : o.top === 'slouch' ? 0.060 : 0.075) : 9, h ? h - low - (o.top === 'jersey' ? 0.05 : 0.02) : 0, h ? (o.top === 'jersey' ? 0.075 : 0.04) + low * 0.5 : 0); }      // hips and thighs are inside the cloth
    { const j = o.jacket && STYLES[J], t = STYLES[o.top], sleeve = Math.max(j ? j.hide || j.sleeve : -9, t ? t.hide || t.sleeve : -9); this.parts.body.material.uniforms.uHide.value.set(sleeve - (o.top === 'shirt' && !o.jacket ? -0.008 : 0.03), t ? hemOf(topName(o.top, o)) + 0.03 : j && hers ? 1.12 : 9, t ? t.skin || 1.27 : j && hers ? 1.36 : -9, t ? 0 : 0.101);
      if (o.top === 'sweater' && o.gloves && !o.jacket) this.parts.body.material.uniforms.uHide.value.x = 2 + GLOVE;
      this.parts.glove.material.uniforms.uHide.value.set(!o.gloves && sleeve > 0.9 ? sleeve - 0.012 : -9, 9, -9, 0);      // the root of a bare hand came through the cuff
      this.parts.stage.material.uniforms.uHide.value.copy(this.parts.body.material.uniforms.uHide.value);
      if (t || !o.jacket) this.parts.charms.material.uniforms.uHide.value.set(-9, t ? 0.9 : 9, t ? 1.1 : -9, 0); else this.parts.charms.material.uniforms.uHide.value.set(-9, 0.9, 1.1, -0.05);      // under a jacket only the big star in front is left, the others came through its hem
      if (!o.jacket || J !== 'cardigan') for (const n of OVER) if (this.parts[n]) this.parts[n].material.uniforms.uHide.value.set(-9, 9, -9, 0);      // what hides inside a long cardigan: covered()
      this.parts.braces.material.uniforms.uHide.value.set(-9, o.jacket ? 0.9 : 9, o.jacket ? 1.5 : -9, -9);
      for (const n in STYLES) for (const q of Object.keys(this.parts).filter((x) => x === n || x.startsWith(n + '-'))) { const outer = o.jacket ? n === J : n === o.top; this.parts[q].material.uniforms.uHide.value.x = outer && o.gloves && STYLES[n].cuff && STYLES[n].sleeve > GLOVE ? 2 + GLOVE : -9; } }      // a cuff ends inside the wide rim of the glove
    for (const n of ['body', 'stage', 'trim']) this.parts[n].material.uniforms.uClip.value.w = o.jacket ? -0.024 : 0;
    this.parts.skirt.material.uniforms.uClip.value.y = t0 ? (t0.cross ? 0.944 : hemOf(topName(o.top, o)) + 0.006 - (o.shape?.high || 0)) : 9;      // the waistband under a loose top
    if (t0) { const u = this.parts[topName(o.top, o)].material.uniforms; u.uClip.value.x = topName(o.top, o).endsWith('tuck') ? 0.966 : -9; u.uClip.value.w = o.jacket ? (J === 'cardigan' ? -0.034 : -0.024) : 0; if (o.jacket) { const t = o.gloves ? 1.6 : (STYLES[J].hide || STYLES[J].sleeve) - 0.03; /* nothing of the shirt's cuff over a glove */ if (J === 'cardigan') u.uHide.value.set(t, 0, 1.315, -0.112); /* it is longer than a shirt */ else u.uHide.value.set(t, 0.9, 1.315, J === 'haori' ? 0.140 : 0.101); } else u.uHide.value.set(o.gloves && t0.cuff && t0.sleeve > GLOVE ? 2 + GLOVE : -9, 9, -9, 0); }
    for (const l of this.lines) { const m = l.userData.of; l.visible = m.visible && o.outline; for (const u of ['uClip', 'uHide']) l.material.uniforms[u].value.copy(m.material.uniforms[u].value); }
    if (changed !== 'color') { yield; yield* this.reshape(); yield 0.6; this.hull.measure(); yield 0.7; this.restyle(); yield 1; }
    this.group.scale.setScalar(o.height / 166);
  }

  // shorts, trousers, loose tops and sneakers: made the first time they are worn, then kept
  *tailor(cut) {
    if (this.parts[cut]) return; const from = this.parts.body, fold = cut === 'pleats' || cut === 'frill', b = this.shapes.find((x) => x.geos.includes((fold ? this.parts.skirt : from).geometry)), top = STYLES[cut.split('-')[0]], shoes = cut === 'soles' || cut === 'sneakers' || !!STRAPS[cut], belt = cut === 'belt', robe = cut === 'hakama' || cut === 'andon', g = cut === 'pleats' ? cutPleats(b) : cut === 'frill' ? cutFrill(b) : robe ? cutHakama(b, cut === 'andon') : STRAPS[cut] ? cutSandals(b, cut) : cut === 'soles' ? cutSoles(b) : shoes ? cutShoes(b) : cut === 'pencil' || cut === 'midi' ? yield* cutPencil(b, cut === 'midi' ? PENCIL.midi : PENCIL.hem) : top ? yield* cutting(b, this.smooth(b), from.geometry.index.array, cut) : cutBottoms({ ...b, p0: this.smooth(b).p }, cut), kind = fold ? KIND.pleat : robe ? KIND.hakama : shoes ? KIND.shoe : belt ? KIND.belt : top ? KIND.top : KIND.pants, n = g.attributes.position.count, A = (k) => g.attributes[k];
    const s = { pos: A('position'), nor: A('normal'), p0: A('position').array.slice(), n0: A('normal').array.slice(), joints: b.joints, si: A('skinIndex'), sw: A('skinWeight'), part: new Array(n).fill(cut), morph: [], geos: [g], core: g.userData.core, tag: g.userData.tag, arm: g.userData.arm || new Float32Array(n) };
    s.aRest = new THREE.BufferAttribute(s.p0.slice(), 3); s.aRestN = new THREE.BufferAttribute(s.n0.slice(), 3); g.setAttribute('aRest', s.aRest); g.setAttribute('aRestN', s.aRestN); g.setAttribute('aArm', new THREE.BufferAttribute(s.arm, 1)); this.shapes.push(s);
    const m = new THREE.SkinnedMesh(g, toonMaterial(this.map, kind, false, top?.id)); m.userData.make = [kind, top?.id]; m.name = cut; if (g.userData.ring) m.material.uniforms.uHole = { value: g.userData.ring }; if (top) m.material.uniforms.uEnd = { value: top.sleeve }; if (top) m.material.uniforms.uHemY = { value: hemOf(cut) - (top.long?.[cut.endsWith('belt') ? 1 : 0] || 0) }; m.frustumCulled = false; m.userData.ownAtlas = true; from.parent.add(m); m.bind(from.skeleton, from.bindMatrix); this.parts[cut] = m; if (cut === 'frill') return; const line = this.outline(m, kind); if (top?.bag) m.material.uniforms.uRobe.value = line.material.uniforms.uRobe.value = top.bag === 'haori' ? 1.46 : 1; if (top?.cone) line.material.uniforms.uRobe.value = top.bag === 'haori' ? 1.46 : 1; if (top?.long || top?.swing) m.material.uniforms.uWide.value = line.material.uniforms.uWide.value = top.swing || 1; this.shapeKey = null;
  }

  // proportions: every bone scales its own segment (length and thickness), children move along; skinning blends the seams
  segment(n) {
    const o = this.o, d = (x, y, z) => ({ dir: null, s: [x, y, z] }), along = (child, len, thick) => ({ dir: w.subVectors(this.rest[child], this.rest[n]).normalize().clone(), len, thick });
    const side = n.slice(-1), hand = /^(Hand|Thumb|Index|Middle|Ring|Pinky)/.test(n);
    if (n === 'Head' || n.startsWith('Hair')) return d(o.head, o.head, o.head); if (n === 'Neck') return d(1, o.neck, 1); if (n === 'Chest') return d(o.shoulders, o.torso, (1 + o.shoulders) / 2);
    if (n === 'Spine') return d(o.waist, o.torso, (1 + o.waist) / 2); if (n === 'Hips') return d(o.hips, 1, (1 + o.hips) / 2);
    if (n.startsWith('UpperArm')) return along('LowerArm' + side, o.arms, o.armWidth); if (n.startsWith('LowerArm')) return along('Hand' + side, o.arms, (1 + o.armWidth) / 2); if (hand) return d(o.hands, o.hands, o.hands);
    if (n.startsWith('UpperLeg')) return along('LowerLeg' + side, o.legs_, o.thighs); if (n.startsWith('LowerLeg')) return along('Foot' + side, o.legs_, o.calves); if (n.startsWith('Foot')) return d(o.feet, o.feet, o.feet); return d(1, 1, 1);
  }
  matrixOf(n) { const g = this.segment(n), m = new THREE.Matrix3(); if (!g.dir) return m.set(g.s[0], 0, 0, 0, g.s[1], 0, 0, 0, g.s[2]); const { x, y, z } = g.dir, k = g.len - g.thick, t = g.thick; return m.set(t + k * x * x, k * x * y, k * x * z, k * y * x, t + k * y * y, k * y * z, k * z * x, k * z * y, t + k * z * z); }
  *reshape() {
    const o = this.o, key = JSON.stringify([o.head, o.neck, o.shoulders, o.torso, o.waist, o.hips, o.seat, o.arms, o.armWidth, o.hands, o.legs_, o.thighs, o.calves, o.feet, o.bust, o.eyes, o.eyeTall, o.eyeTilt, o.chin, o.jaw, o.top, o.jacket, o.jacket && o.jacketCut, o.loose, o.bottom, o.legs, o.gloves, UP.has(o.back), o.fringe === 'hers', o.skirtLength, o.skirtFlare, o.frill, o.flat, o.shoes, o.soleHeight, o.strapWidth, o.shape]); if (key === this.shapeKey) return; this.shapeKey = key;
    const M = {}, P1 = this.now; for (const n of this.order) { M[n] = this.matrixOf(n); const p = this.bones[n].parent; if (p?.isBone) P1[n].subVectors(this.rest[n], this.rest[p.name]).applyMatrix3(M[p.name]).add(P1[p.name]); else P1[n].copy(this.rest[n]); }
    const ahead = {}; for (const n of this.order) { ahead[n] = /^(LowerLeg|Foot|Toe)/.test(n) ? shin(this.rest[n].y) : 0; P1[n].z += ahead[n]; }
    const lift = Math.min(P1.FootL.y - this.rest.FootL.y * o.feet, P1.FootR.y - this.rest.FootR.y * o.feet) + o.drop * o.feet, hung = []; for (const n of this.order) P1[n].y -= lift;      // soles stay on the floor
    for (const n of this.order) { const p = this.bones[n].parent; this.bones[n].position.copy(P1[n]); if (p?.isBone) this.bones[n].position.sub(P1[p.name]); }
    for (const s of this.skeletons) s.bones.forEach((b, i) => s.boneInverses[i].makeTranslation(-P1[b.name].x, -P1[b.name].y, -P1[b.name].z)); this.M = M;
    const eyeC = [0.034, 1.492], fall = (x, y) => { const e = ((Math.abs(x) - eyeC[0]) / 0.030) ** 2 + ((y - eyeC[1]) / 0.026) ** 2; return Math.exp(-e * e); };
    const skirtTop = 0.945, len = o.bottom === 'long' ? 4.2 * o.skirtLength : o.skirtLength, flare = o.skirtFlare * (o.bottom === 'long' ? 0.92 : 1);
    for (const s of this.shapes) {
      yield; const plain = o.top !== 'hers' ? 'all' : 'waist', S0 = plain === 'all' ? this.smooth(s) : this.smoothWaist(s), up = UP.has(o.back); const { si, sw, part, arm } = s, p0 = S0 ? S0.p : s.p0, n0 = S0 ? S0.n : s.n0; if (s.plain !== plain) { s.plain = plain; s.aRest.array.set(p0); s.aRestN.array.set(n0); s.aRest.needsUpdate = s.aRestN.needsUpdate = true; } const pos = s.pos.array, nor = s.nor.array, m9 = s.joints.map((n) => M[n].elements), a0 = s.joints.map((n) => this.rest[n]), a1 = s.joints.map((n) => P1[n]), J = si.array, W = sw.array, wk = sw.normalized ? 1 / (W instanceof Uint8Array ? 255 : 65535) : 1;
      for (let i = 0, k = 0; k < p0.length; i++, k += 3) {
        let x = p0[k], y = p0[k + 1], z = p0[k + 2], nx = n0[k], ny = n0[k + 1], nz = n0[k + 2]; const pt = part[i]; if (!pt) continue;
        if (o.bust !== 1 && (pt === 'body' || pt === 'bow' || pt === 'braces' || pt === 'trim' || pt === 'stage' || pt.includes('-')) && arm[i] < 0.5 && y > 0.96) {
          const z0 = z, ease = pt === 'body' ? 0 : pt === 'stage' || pt === 'trim' || pt === 'braces' ? 0.003 : pt === 'bow' ? 0.016 : 0.012, turn = Math.min(1, (0.85 - o.bust) / 0.15), [bx, by, bz] = bustAt(o.bust, x, y, z, ease);
          if (turn > 0) { const a = V1.set(ny, -nx, 0); if (a.lengthSq() < 0.01) a.set(0, nz, -ny); a.normalize(); const b = V2.set(ny * a.z - nz * a.y, nz * a.x - nx * a.z, nx * a.y - ny * a.x), H = 0.002, A = bustAt(o.bust, x + a.x * H, y + a.y * H, z + a.z * H, ease), B = bustAt(o.bust, x + b.x * H, y + b.y * H, z + b.z * H, ease); a.set(A[0] - bx, A[1] - by, A[2] - bz); b.set(B[0] - bx, B[1] - by, B[2] - bz); a.cross(b).normalize(); if (a.x * nx + a.y * ny + a.z * nz < 0) a.negate(); nx += (a.x - nx) * turn; ny += (a.y - ny) * turn; nz += (a.z - nz) * turn; }      // the light has to see the new form as well
          x = bx; y = by; z = bz; if (pt === 'braces' && o.bust < 0.4 && z0 > 0) { const at = (q) => bustAt(q, x, 1.16, 0.150, 0.003)[2]; z = bustAt(0.4, x, y, z0, ease)[2] + (at(o.bust) - at(0.4)) * Math.min(1, Math.max(0, (y - 0.97) / 0.17)); } }
        if (pt === 'glove' && !o.gloves && y > 0.900) {      // no glove: its flared cuff goes inside the wrist
          const sx = Math.sign(x), t = (1.14 - y) / 0.222, ax = sx * (0.218 + 0.094 * t), az = -0.024 + 0.014 * t, d = Math.hypot(x - ax, z - az), r = 0.0225 - 0.012 * Math.min(1, (y - 0.900) / 0.03); if (d > r) { x = ax + (x - ax) * r / d; z = az + (z - az) * r / d; } }
        if (pt === 'cap' && up && y < 1.52) { const k = Math.min(1, (1.52 - y) / 0.08); x *= 1 - 0.20 * k; if (z < 0) z *= 1 - 0.16 * k; }      // hair pulled up: the nape follows the skull
        if ((pt === 'pleats' || pt === 'frill') && y < skirtTop) { if (o.bottom === 'long') { const a = Math.atan2(x, z - 0.028); y -= (hemAt(a) - hemAt(0)) * Math.min(1, (skirtTop - y) / 0.097); } const t = (skirtTop - y); const r = 1 + (flare - 1) * Math.min(1, t / 0.12) + (len - 1) * t * 0.9 * (o.bottom === 'long' ? 0.30 : 1); const e = Math.min(t, 0.095); y = skirtTop - t - e * (len - 1) * 1.28; x *= r; z *= r; }
        if (o.fringe !== 'hers' && y > 1.40 && (pt === 'cap' || pt === 'crown' || pt === 'tail' || pt === 'loose' || (pt === 'head' && y > 1.54))) { v.set(x, y, z); snug(v, pt === 'head'); x = v.x; y = v.y; z = v.z; }
        if (o.fringe !== 'hers' && (pt === 'head' || pt === 'eyes' || pt === 'lash' || pt === 'mouth')) { form(v.set(x, y, z)); x = v.x; y = v.y; z = v.z; }
        if (pt === 'head' || pt === 'mouth') { taper(v.set(x, y, z), pt === 'mouth'); x = v.x; y = v.y; z = v.z; }
        if (pt === 'head' || pt === 'eyes' || pt === 'lash' || pt === 'mouth') { cheek(v.set(x, y, z)); z = v.z; }
        const own = o.shape, onHead = own && (pt === 'head' || pt === 'eyes' || pt === 'lash' || pt === 'mouth' || pt === 'cap' || pt === 'crown' || pt === 'tail' || pt === 'loose');
        if (pt === 'crown' && o.fringe !== 'hers') { x *= 1.07; z += 0.007; }      // the built fringes are fuller than her own
        if (pt === 'sneakers') y = flatY(y); if (STRAPS[pt]) { if (s.tag[i * 2] === 4) { const q = s.core; x = q[k] + (x - q[k]) * o.strapWidth; y = q[k + 1] + (y - q[k + 1]) * o.strapWidth; z = q[k + 2] + (z - q[k + 2]) * o.strapWidth; } if (y < FOOT) y = FOOT - (FOOT - y) * o.soleHeight; }
        if (pt === 'bow' && o.top === 'shirt') { z += 0.029; y += 0.004; }      // the bow lies on the collar
        if (pt.startsWith('shirt') && arm[i] > 0.5) { const q = 0.0035 * sm(0.84, 0.92, ((Math.abs(x) - 0.126) * 0.186 - (y - 1.316) * 0.398) / 0.193); x += nx * q; y += ny * q; z += nz * q; }      // the cuff stands off the wrist, or skin shows through it
        const c = clothOffset(pt, x, y, z, arm[i], o); if (c) { x += nx * c; y += ny * c; z += nz * c; }
        if (!own?.look && pt === 'lash') y = fine(x, y);      // Mira's lashes are thinner than the ones the others were fitted with
        if (own?.look && (pt === 'head' || pt === 'eyes' || pt === 'lash' || pt === 'mouth')) { features(v.set(x, y, z), own, pt === 'lash'); x = v.x; y = v.y; z = v.z; }
        if (o.eyeTilt && z > 0 && (pt === 'head' || pt === 'eyes' || pt === 'lash')) { const e = pt === 'head' ? ((Math.abs(x) - 0.045) / 0.046) ** 2 + ((y - eyeC[1]) / 0.036) ** 2 : 0; y += (Math.abs(x) - 0.045) * o.eyeTilt * 0.20 * Math.exp(-e * e); }      // outer corners up or down
        if (pt === 'head' || pt === 'eyes' || pt === 'lash' || pt === 'mouth') { if (pt !== 'mouth' && (o.eyes !== 1 || o.eyeTall !== 1) && z > 0) { const f = pt === 'head' ? fall(x, y) : 1, g = (o.eyes - 1) * f, gy = (o.eyes * o.eyeTall - 1) * f, cx = x < 0 ? -eyeC[0] : eyeC[0]; x += (x - cx) * g; y += (y - eyeC[1]) * gy; } if (o.jaw !== 1 && y < 1.475) { const g = (o.jaw - 1) * Math.min(1, (1.475 - y) / 0.05) * Math.min(1, Math.max(0, (z + 0.03) / 0.06)); x *= 1 + g; } if (o.chin !== 1 && y < 1.475) y -= (o.chin - 1) * (1.475 - y) * sm(-0.02, 0.05, z); }
        if (onHead) { if (own.gap && z > 0 && (pt === 'head' || pt === 'eyes' || pt === 'lash')) x += Math.sign(x) * own.gap * (pt === 'head' ? fall(x, y) : 1); faceShape(v.set(x, y, z), own, pt === 'cap' || pt === 'crown' || pt === 'tail' || pt === 'loose'); x = v.x; y = v.y; z = v.z; }
        else if (!own?.body && (o.top !== 'hers' || o.bottom !== 'skirt') && (pt === 'body' || pt.includes('-') || pt === 'trousers' || pt === 'belt' || pt === 'shorts' || pt === 'hoops' || pt === 'pencil' || pt === 'midi' || pt.startsWith('leg'))) { trunk(v.set(x, y, z), arm[i]); const k = o.top === 'hers' ? sm(1.115, 1.065, y) : 1; x += (v.x - x) * k; z += (v.z - z) * k; }
        if (y > 0.55 && y < 1.25 && (pt === 'body' || pt.includes('-') || TIGHT[pt] || pt.startsWith('leg') || pt === 'stage' || pt === 'trim' || pt === 'braces' || pt === 'bow')) { figure(v.set(x, y, z), w.set(nx, ny, nz), o.seat, arm[i], HANGS[pt.split('-')[0]] || 0, TIGHT[pt] || 0); z = v.z; nx = w.x; ny = w.y; nz = w.z; }
        if (pt.startsWith('leg') && o.legs !== 'boots' && o.legs !== 'knee') { legShape(v.set(x, y, z)); x = v.x; z = v.z; }
        if (own && !onHead && (pt === 'body' || pt.includes('-') || pt === 'trousers' || pt === 'belt' || pt === 'shorts' || pt === 'hoops' || pt === 'pencil' || pt === 'midi' || pt.startsWith('leg'))) { bodyShape(v.set(x, y, z), pt.startsWith('blazer') || pt.startsWith('cardigan') ? hungShape(own) : own, arm[i], pt.startsWith('boxy') ? 1.115 : 0, Math.min(1, o.bust / 0.85)); const f = !pt.startsWith('leg') ? 1 : o.bottom === 'trousers' ? sm(0.086, 0.108, y) : sm(0.105, 0.19, y); x += (v.x - x) * f; y += (v.y - y) * f; z += (v.z - z) * f; }      // the ankle keeps the size the shoes were made for
        if (y < 0.30 && pt.startsWith('leg') && o.legs !== 'boots' && o.legs !== 'knee') { v.set(x, y, z); w.set(nx, ny, nz); if (onAnkle(v, w, o.flat)) { x = v.x; z = v.z; nx = w.x; ny = w.y; nz = w.z; } }
        if ((pt === 'hakama' || pt === 'andon') && y < skirtTop) { const t = skirtTop - y, r = 1 + (o.skirtFlare - 1) * Math.min(1, t / 0.25); y = skirtTop - t * o.skirtLength; x *= r; z = 0.028 + (z - 0.028) * r; }
        if (own && (pt === 'skirt' || pt === 'pleats' || pt === 'frill' || pt === 'hakama' || pt === 'andon' || pt === 'andon')) y += rise(own, y, true);
        if (pt === 'skirt' || pt === 'pleats' || pt === 'frill' || pt === 'hakama' || pt === 'andon' || (pt === 'charms' && y > 0.90 && y < 1.04)) hung.push(s, i, x, y, z);
        let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
        for (let c2 = 0; c2 < 4; c2++) { const wt = W[i * 4 + c2] * wk; if (!wt) continue; const j = J[i * 4 + c2], e = m9[j], A = a0[j], B = a1[j], dx = x - A.x, dy = y - A.y, dz = z - A.z;
          px += wt * (B.x + e[0] * dx + e[3] * dy + e[6] * dz); py += wt * (B.y + e[1] * dx + e[4] * dy + e[7] * dz); pz += wt * (B.z + e[2] * dx + e[5] * dy + e[8] * dz); qx += wt * nx / Math.max(0.2, e[0]); qy += wt * ny / Math.max(0.2, e[4]); qz += wt * nz / Math.max(0.2, e[8]); }
        if (y < 0.70 && arm[i] < 0.3 && !SKIRTS.has(pt)) { pz += shin(y) + knee(x, y, z); for (let c2 = 0; c2 < 4; c2++) pz -= W[i * 4 + c2] * wk * ahead[s.joints[J[i * 4 + c2]]]; }      // the bones have carried it part of the way already; added on top of that, the foot went twice as far as the shin and grew a second heel above the shoe
        pos[k] = px; pos[k + 1] = py; pos[k + 2] = pz; const l = Math.hypot(qx, qy, qz) || 1; nor[k] = qx / l; nor[k + 1] = qy / l; nor[k + 2] = qz / l;
      }
      s.pos.needsUpdate = s.nor.needsUpdate = true;
      const oh = o.shape?.look?.mouth?.[3] === 2;
      if (s.morph.length && s.headKey !== o.head + '/' + o.eyes + '/' + o.eyeTall + oh) { s.headKey = o.head + '/' + o.eyes + '/' + o.eyeTall + oh; for (const { a, d0 } of s.morph) { for (let k = 0; k < d0.length; k += 3) { const q = p0[k + 2] > 0 ? fall(p0[k], p0[k + 1]) : 0, f = 1 + (o.eyes - 1) * q; for (let c = 0; c < 3; c++) a.array[k + c] = d0[k + c] * o.head * (c === 1 ? 1 + (o.eyes * o.eyeTall - 1) * q : f); } a.needsUpdate = true; }
        // drawn with her lips a little open: 'Round' makes a small o, narrower and with a raised upper lip
        if (oh) { const a = s.morph[this.parts.head.morphTargetDictionary.Round].a; for (let k = 0; k < p0.length; k += 3) { const x = p0[k], y = p0[k + 1] - 1.4409, e = (x / 0.021) ** 2 + (y / 0.011) ** 2; if (p0[k + 2] < 0.04 || e > 6) continue; const f = Math.exp(-e * e * 0.5); a.array[k] -= x * f * 0.36; if (a.array[k + 1] > -0.001) a.array[k + 1] += 0.0100 * f * Math.max(0, 1 - (x / 0.0165) ** 4); } }
        for (const g of s.geos) g.dispose(); }   // morph textures are rebuilt from the new deltas
    }
    if (SPAN[o.top]) for (const s of this.shapes) if (s.part.includes('body')) span(s, SPAN[o.top], o.top === 'cami' ? 0.85 : 0.6);
    { const g = this.parts.head.geometry, s = this.shapes.find((x) => x.geos.includes(g)), E = this.parts.eyes.geometry.index.array; let a = 9, b = 0; for (const i of E) { const y = s.pos.array[i * 3 + 1]; a = Math.min(a, y); b = Math.max(b, y); } evenEdge(s.pos.array, g.index.array, (a + b) / 2, (i) => s.part[i] === 'head' || s.part[i] === 'mouth'); }
    yield; if (this.parts.skirt.visible || robed(o)) this.follow(hung);
    if (this.parts.skirt.visible && o.bottom !== 'long') straight(hung, ['skirt', 'pleats', 'frill'], this.shapes, { slope: [0.16 * o.skirtFlare, 0.30 * o.skirtFlare], top: 0.024 }); else if (o.bottom === 'hakama') straight(hung, ['hakama'], this.shapes, { slope: [0.14 * o.skirtFlare, 0.26 * o.skirtFlare], top: 0.05 });
    // loose tops and shorts are lifted off the skin where the new proportions pushed it through
    let grid = null; for (const s of this.shapes) { const n = s.part[0], [style, fit] = String(n).split('-'); if (!(STYLES[style] || n === 'shorts') || !this.parts[n]?.visible) continue; yield; grid ||= skinGrid(this.shapes); const y = s.aRest.array; settle(s, grid, STYLES[style]?.open ? () => 0.007 : n === 'shorts' ? (i) => (y[i * 3 + 1] < 0.80 ? 0.0015 : -1) : fit === 'tuck' ? (i) => (y[i * 3 + 1] < 1.0 ? 0.0012 : 0.004) : () => 0.004); if (style === 'blazer' || style === 'cardigan') { hangOpen(s, STYLES[style].gap); if (this.parts[cutOf(o)]?.visible && o.bottom === 'pencil') settle(s, skinGrid(this.shapes, [cutOf(o)]), () => 0.006); else if (style === 'cardigan' && this.skirt.on) { overSkirt(s, this.shapes, OVER.filter((q) => this.parts[q]?.visible)); this.covered(s); } } /* and clear of a skirt that is worn high */ }
    // an untucked top under the short jacket flares at its hem: the jacket goes round it, or it came through the ribs as a white arch
    if (o.jacket && STYLES[o.top] && !topName(o.top, o).endsWith('tuck')) { yield; const under = topName(o.top, o), s = this.shapes.find((q) => String(q.part[0]).startsWith('jacket-') && this.parts[q.part[0]]?.visible); if (s && this.shapes.some((q) => q.part[0] === under)) { const y = s.aRest.array; settle(s, skinGrid(this.shapes, [under]), (i) => (y[i * 3 + 1] < 1.14 ? 0.005 : -1)); } }
    yield; this.springs.colliders = this.baseColliders.map((c) => { const k = c.src === 'Head' ? o.head : c.src === 'Hips' ? o.hips : c.src.startsWith('Upper') ? o.armWidth : c.src === 'Neck' ? 1 : (o.waist + o.shoulders) / 2; return { ...c, a: c.a.clone().multiplyScalar(c.src === 'Head' ? o.head : 1), r: c.r * k }; });
    this.leg = { thigh: P1.UpperLegL.distanceTo(P1.LowerLegL), shin: P1.LowerLegL.distanceTo(P1.FootL) }; this.springs.reset(); this.hairKey = null; this.high_ = null; this.lapped = false; this.skirt.on = false; if (this.parts.skirt.visible || robed(o)) this.skirt.fit(o.bottom !== 'skirt');
  }
  // behind and at the sides the skirt is left out inside a long cardigan, or its folds swing through the cloth in a run. A skirt is drawn longer or shorter than it was cut, so the height is looked up on the finished one
  covered(s) {
    const P = s.pos.array; let hem = 9; for (let i = 0; i < s.part.length; i++) if (s.arm[i] < 0.5) hem = Math.min(hem, P[i * 3 + 1]); const low = {};
    for (const t of this.shapes) for (let i = 0; i < t.part.length; i++) { const n = t.part[i]; if (OVER.includes(n) && t.pos.array[i * 3 + 1] < hem + 0.030) low[n] = Math.max(low[n] ?? -9, t.aRest.array[i * 3 + 1]); }
    for (const m of [...OVER.map((n) => this.parts[n]).filter(Boolean), ...this.lines.filter((l) => OVER.includes(l.userData.of.name))]) m.material.uniforms.uHide.value.set(-9, low[(m.userData.of || m).name] ?? 0.9, 1.1, -0.13);
  }
  // the skirt keeps the distance to her waist and hips it was drawn with, however slim or wide they are: per height and direction, how much further out is she now?
  follow(hung) {
    const A = 40, Y0 = 0.862, DY = 0.014, N = 17, CZ = 0.028, dy = this.now.Hips.y - this.rest.Hips.y, was = new Float32Array(A * N), is = new Float32Array(A * N), put = (R, x, y, z) => { const j = Math.round((y - Y0) / DY); if (j < 0 || j >= N) return; const k = (Math.round((Math.atan2(x, z) / Math.PI / 2) * A) + A) % A, i = j * A + k; R[i] = Math.max(R[i], Math.hypot(x, z)); };
    for (const s of this.shapes) { const P = s.pos.array, Q = s.aRest.array; for (let i = 0, k = 0; i < s.part.length; i++, k += 3) { const p = s.part[i]; if (s.arm[i] > 0.3 || (p !== 'body' && p !== 'legL' && p !== 'legR')) continue; put(was, Q[k], Q[k + 1] + rise(this.o.shape, Q[k + 1], true), Q[k + 2] - CZ); put(is, P[k], P[k + 1] - dy, P[k + 2] - CZ); } }
    const soften = (F) => { for (let r = 0; r < 4; r++) F = F.map((f, i) => { const j = Math.floor(i / A), k = i % A; let s = f * 2, w = f ? 2 : 0; for (const [a, b] of [[j, (k + 1) % A], [j, (k + A - 1) % A], [j - 1, k], [j + 1, k]]) { const g = a < 0 || a >= N ? 0 : F[a * A + b]; if (g) { s += g; w++; } } return w ? s / w : 0; }); return F; };
    // its waistband was drawn standing off her: over another top, or on a slimmer waist, it is taken in until it lies on the body
    const tight = this.o.top === 'hers' ? Math.max(0, Math.min(1, (1 - this.o.waist) * 8)) : 1, band = new Float32Array(A * N); for (let n = 0; n < hung.length; n += 5) { const s = hung[n], i = hung[n + 1], y = hung[n + 3]; if (s.part[i] !== (robed(this.o) ? this.o.bottom : 'skirt') || y < 0.93) continue; const x = hung[n + 2], z = hung[n + 4] - CZ, j = Math.round((y - Y0) / DY); if (j < N) { const q = j * A + (Math.round((Math.atan2(x, z) / Math.PI / 2) * A) + A) % A, r = Math.hypot(x, z); band[q] = band[q] ? Math.min(band[q], r) : r; } }
    const body = soften(is), inner = soften(band), F = soften(was.map((w, i) => (w && is[i] ? (is[i] + 0.012) / (w + 0.012) : 0))).map((f, i) => { const y = Y0 + Math.floor(i / A) * DY, k = tight * Math.max(0, Math.min(1, (y - 0.935) / 0.04)), g = body[i] && inner[i] ? (body[i] + 0.007) / inner[i] : f; if (this.o.shape?.high) f = Math.min(f, 1 + 0.16 * Math.max(0, Math.min(1, (y - 0.925) / 0.04))); return f + (Math.min(f, g) - f) * k; });      // drawn up to the waist it already is as wide as the hips below
    const HIGH = 1.03, LOW = 0.80; for (let n = 0; n < hung.length; n += 5) { const [s, i, x, y, z] = hung.slice(n, n + 5), own = this.o.shape?.skirt ? row(this.o.shape.skirt, y) : 1, u = (Math.atan2(x, z - CZ) / Math.PI / 2 * A + A) % A, k = Math.floor(u) % A, fu = u - Math.floor(u), v = Math.max(0, Math.min(N - 1.001, (y - Y0) / DY)), j = Math.floor(v), fv = v - j, k1 = (k + 1) % A, f = ((F[j * A + k] * (1 - fu) + F[j * A + k1] * fu) * (1 - fv) + (F[(j + 1) * A + k] * (1 - fu) + F[(j + 1) * A + k1] * fu) * fv || 1) * own; const P = s.pos.array; P[i * 3] = x * f; P[i * 3 + 1] = y + dy; P[i * 3 + 2] = CZ + (z - CZ) * f; if (this.o.shape?.skirt && /^(pleats|frill|skirt)$/.test(s.part[i])) { const at = (h) => { const m = Math.round((h - Y0) / DY), q = Math.max(0, Math.min(N - 1, m)); return (F[q * A + k] * (1 - fu) + F[q * A + k1] * fu || 1) * row(this.o.shape.skirt, h); }, t = Math.min(1, Math.max(0, (HIGH - y) / (HIGH - LOW))); P[i * 3 + 2] = CZ + (z - CZ) * (at(HIGH) * (1 - t) + at(LOW) * t); } }      // front and back fall in a straight line from waist to hem
  }
  // the body without the frills and seams that are modelled into it: what another top is worn over
  smooth(s) {
    if (s.soft) return s.soft; const on = s.part.map((p) => p === 'body'), key = new Map(), id = new Int32Array(on.length).fill(-1), P = []; if (!on.includes(true)) return null;
    for (let i = 0; i < on.length; i++) if (on[i]) { const k = [0, 1, 2].map((c) => Math.round(s.p0[i * 3 + c] * 2e4)).join(); if (!key.has(k)) { key.set(k, P.length / 3); P.push(s.p0[i * 3], s.p0[i * 3 + 1], s.p0[i * 3 + 2]); } id[i] = key.get(k); }
    const g = this.parts.body.geometry.index.array, n = P.length / 3, near = Array.from({ length: n }, () => new Set()), tri = []; for (let k = 0; k < g.length; k += 3) { const [a, b, c] = [id[g[k]], id[g[k + 1]], id[g[k + 2]]]; if (a === b || b === c || a === c) continue; tri.push(a, b, c); near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); }
    const adj = near.map((x) => [...x]), wt = new Float32Array(n); for (let i = 0; i < n; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1]; wt[i] = Math.min(1, Math.max(0, (1.375 - y) / 0.03)) * Math.min(1, Math.max(0, (0.15 - x) / 0.03)) * Math.min(1, Math.max(0, (y - 0.86) / 0.02)); }
    let A = Float32Array.from(P), B = A.slice(); for (let r = 0; r < 90; r++) { for (let i = 0; i < n; i++) { if (!wt[i] || !adj[i].length) continue; const L = adj[i]; for (let c = 0; c < 3; c++) { let m = 0; for (const j of L) m += A[j * 3 + c]; B[i * 3 + c] = A[i * 3 + c] + (m / L.length - A[i * 3 + c]) * 0.6 * wt[i]; } } [A, B] = [B, A]; for (let i = 0; i < n * 3; i++) if (!wt[(i / 3) | 0]) B[i] = A[i]; }
    const N = new Float32Array(n * 3); for (let k = 0; k < tri.length; k += 3) { const [a, b, c] = [tri[k] * 3, tri[k + 1] * 3, tri[k + 2] * 3], ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2], m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const j of [a, b, c]) for (let q = 0; q < 3; q++) N[j + q] += m[q]; }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] /= l; }
    for (let r = 0; r < 24; r++) for (let i = 0; i < n; i++) if (wt[i]) for (let c = 0; c < 3; c++) { let m = 0; for (const j of adj[i]) m += N[j * 3 + c]; N[i * 3 + c] += (m / adj[i].length - N[i * 3 + c]) * 0.7; }
    const p = s.p0.slice(), nn = s.n0.slice(); for (let i = 0; i < on.length; i++) { const j = id[i]; if (j < 0 || !wt[j]) continue; const l = Math.hypot(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]) || 1; for (let c = 0; c < 3; c++) { p[i * 3 + c] = A[j * 3 + c]; nn[i * 3 + c] = N[j * 3 + c] / l; } } return (s.soft = { p, n: nn });
  }
  // under her own top only the bare waist: the seams modelled in for her belt were notches above any other one
  smoothWaist(s) {
    if (s.softWaist !== undefined) return s.softWaist; const S = this.smooth(s); if (!S) return (s.softWaist = null); const p = s.p0.slice(), n = s.n0.slice();
    for (let i = 0; i < s.part.length; i++) { if (s.part[i] !== 'body') continue; const k = sm(1.100, 1.050, s.p0[i * 3 + 1]); for (let c = 0; c < 3; c++) { p[i * 3 + c] += (S.p[i * 3 + c] - p[i * 3 + c]) * k; n[i * 3 + c] += (S.n[i * 3 + c] - n[i * 3 + c]) * k; } } return (s.softWaist = { p, n });
  }
  // a point of the head's rest space -> current proportions
  toHead(p, hair = true) { if (hair) faceShape(p, this.o.shape, true); return p.sub(this.rest.Head).multiplyScalar(this.o.head).add(this.now.Head); }
  restyle() {
    const o = this.o, style = { back: o.back, fringe: o.fringe, length: o.hairLength, volume: o.hairVolume, extra: o.hairExtra, glasses: o.glasses, shape: o.shape, neck: o.necklace }, key = JSON.stringify(style); if (key === this.hairKey) return; this.hairKey = key;
    if (this.hair) { for (const m of this.hair.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } for (const b of this.hair.roots) b.removeFromParent(); this.lines = this.lines.filter((l) => !this.hair.meshes.includes(l)); this.hair = null; } this.springs.clear('locks'); this.springs.clear('pendant'); this.springs.reset();
    const H = this.bones.Head, made = build(style) || ((o.hairExtra !== 'none' || o.glasses || o.necklace !== 'none') && { joints: [], chains: [], rings: [] }); if (!made) return; const bones = [H], at = made.joints.map((j) => this.toHead(j.p.clone())), roots = [];
    made.joints.forEach((j, i) => { const b = new THREE.Bone(); b.name = 'Lock' + i; b.position.copy(at[i]).sub(j.parent < 0 ? this.now.Head : at[j.parent]); (j.parent < 0 ? H : bones[j.parent + 1]).add(b); if (j.parent < 0) roots.push(b); bones.push(b); });
    const inv = [this.now.Head, ...at].map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)), sk = new THREE.Skeleton(bones, inv), meshes = [], parent = this.parts.head.parent;
    const finish = (g, kind, name) => { const p = g.attributes.position, n = p.count; g.setAttribute('aRest', p.clone()); g.setAttribute('aRestN', g.attributes.normal.clone()); g.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(n), 1)); if (!g.attributes.aLock) g.setAttribute('aLock', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (!g.attributes.skinIndex) { const w4 = new Float32Array(n * 4); for (let i = 0; i < n; i++) w4[i * 4] = 1; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w4, 4)); }
      for (let i = 0; i < n; i++) { this.toHead(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } const m = new THREE.SkinnedMesh(g, toonMaterial(this.map, kind)); m.name = name; m.frustumCulled = false; m.bind(sk, new THREE.Matrix4()); parent.add(m); meshes.push(m); return m; };
    if (made.geometry) { const l = this.outline(finish(made.geometry, KIND.lock, 'locks'), KIND.lock); l.visible = o.outline; meshes.push(l); }
    made.rings.forEach((g, i) => { const m = finish(g, KIND.solid, 'tie' + i); m.material.dispose(); m.material = tieMaterial(g.userData.color || 'cGold'); if (g.userData.color) { m.userData.color = g.userData.color; const l = this.outline(m, KIND.solid); l.visible = o.outline; meshes.push(l); } });
    [...extra(o.hairExtra, o.back, o.fringe), ...(o.glasses ? glasses(drawn(o.shape)?.lens).map((g) => [g, 'cGlass']) : [])].forEach((e, i) => { const [g, c] = Array.isArray(e) ? e : [e, 'cMain'], m = finish(g, KIND.solid, 'extra' + i); m.material.dispose(); m.material = tieMaterial(c); m.userData.color = c; if (c !== 'cMain') return; const l = this.outline(m, KIND.solid); l.visible = o.outline; meshes.push(l); });
    if (o.necklace !== 'none') this.hang2(meshes, roots, bones, parent);
    this.hair = { meshes, roots, bones };
    for (const c of made.chains) this.springs.add(c.map((i) => bones[i + 1]), { stiff: (c.length > 4 ? 60 : 95) * c.firm, drag: (c.length > 4 ? 8.5 : 11) * Math.sqrt(c.firm), gravity: 1.2, radius: 0.012, tag: 'locks' });
  }
  // the necklace: the rope is bound to her chest, pendant and tassel swing on two spring bones. It goes with the hair's meshes, so it is thrown away and exported with them
  hang2(meshes, roots, bones, parent) {
    const C = this.bones.Chest, N = necklace(this, this.o), chain = N.joints.map((p, i) => { const b = new THREE.Bone(); b.name = 'Pendant' + i; b.position.copy(p).sub(i ? N.joints[i - 1] : this.now.Chest); return b; }); chain.forEach((b, i) => (i ? chain[i - 1] : C).add(b)); roots.push(chain[0]); bones.push(...chain);
    const sk = new THREE.Skeleton([C, ...chain], [this.now.Chest, ...N.joints].map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    N.pieces.forEach(([g, c], i) => { const p = g.attributes.position, n = p.count; g.setAttribute('aRest', p.clone()); g.setAttribute('aRestN', g.attributes.normal.clone()); g.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aLock', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); const m = new THREE.SkinnedMesh(g, tieMaterial(c)); m.name = 'extra-necklace' + i; m.userData.color = c; m.frustumCulled = false; m.bind(sk, new THREE.Matrix4()); parent.add(m); meshes.push(m); if (N.lined.has(g)) { const l = this.outline(m, KIND.solid); l.visible = this.o.outline; meshes.push(l); } });
    this.springs.add(chain, { stiff: 70, drag: 7.5, gravity: 1.5, radius: 0.004, tag: 'pendant', collide: false });
  }
  // everything that swings: hair and skirt
  // Loose cloth on a seated figure, measured once for these clothes. Wide legs of shorts sink onto the thighs in front and are pressed flat behind: a height map of the skin, seen from the front and from behind,
  // with slopes at its sides so that the cloth falls off the thigh. The front hem of a loose top cannot go on down through the lap, it gathers above it.
  lap() {
    this.lapped = true; const { now, parts } = this, NX = 80, NY = 60, W = 0.40, top = now.UpperLegL.y, low = now.LowerLegL.y - 0.02, F = new Float32Array(NX * NY).fill(-9), B = new Float32Array(NX * NY).fill(9), E = new Float32Array(NY), cx = (x) => Math.round((x / W + 0.5) * (NX - 1)), cy = (y) => Math.round((y - low) / (top + 0.02 - low) * (NY - 1)), sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (const n of ['legL', 'legR', 'body']) { const g = parts[n].geometry, P = g.attributes.position, arm = g.attributes.aArm; for (const i of new Set(g.index.array)) { if (arm?.getX(i) > 0.5) continue; const x = cx(P.getX(i)), y = cy(P.getY(i)); if (x < 0 || x >= NX || y < 0 || y >= NY) continue; E[y] = Math.max(E[y], Math.abs(P.getX(i))); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (y + a) * NX + x + b; if (y + a < 0 || y + a >= NY || x + b < 0 || x + b >= NX) continue; F[k] = Math.max(F[k], P.getZ(i)); B[k] = Math.min(B[k], P.getZ(i)); } } }
    const fall = W / (NX - 1) * 0.9; for (let y = 0; y < NY; y++) for (const [M, s] of [[F, 1], [B, -1]]) { for (let x = 1; x < NX; x++) { const k = y * NX + x; M[k] = s * Math.max(s * M[k], s * M[k - 1] - fall); } for (let x = NX - 2; x >= 0; x--) { const k = y * NX + x; M[k] = s * Math.max(s * M[k], s * M[k + 1] - fall); } }
    // evened out and read between the points, or straight stripes on the cloth come out jagged
    const even = (M, w) => { for (let n = 0; n < 6; n++) { const o = M.slice(), h = M.length / w; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = (a, b) => o[Math.max(0, Math.min(h - 1, a)) * w + Math.max(0, Math.min(w - 1, b))]; M[y * w + x] = (o[y * w + x] * 2 + c(y - 1, x) + c(y + 1, x) + c(y, x - 1) + c(y, x + 1)) / 6; } } }; even(F, NX); even(B, NX); even(E, 1);
    const at = (M, x, y, w = NX) => { const u = Math.max(0, Math.min(w - 1.001, (x / W + 0.5) * (w - 1))), v = Math.max(0, Math.min(NY - 1.001, (y - low) / (top + 0.02 - low) * (NY - 1))), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (r, c) => M[r * w + Math.min(w - 1, c)]; return (q(j, i) * (1 - a) + q(j, i + 1) * a) * (1 - b) + (q(j + 1, i) * (1 - a) + q(j + 1, i + 1) * a) * b; }, crease = top + 0.030;
    for (const m of Object.values(parts)) { const kind = m.material.uniforms?.uKind?.value; if (!m.visible || kind !== KIND.pants && kind !== KIND.top || m.name === 'pencil' || m.name === 'midi') continue; const g = m.geometry, P = g.attributes.position, arm = g.attributes.aArm, D = new Float32Array(P.count * 3);
      // over a skirt that swings a top's hem hangs from the hips: carried along by the thighs (turned up by 69 degrees) it crumpled at her sides. So the turn is taken out of each point beforehand
      const hangs = kind === KIND.top && (this.skirt.on || parts.trousers?.visible || parts.shorts?.visible || parts.hoops?.visible), out = this.skirt.on ? 0.055 : 0.022, C = Math.cos(1.204), N = -Math.sin(1.204), thigh = new Set(m.skeleton.bones.map((b, j) => (/^UpperLeg/.test(b.name) ? j : -1)));
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        if (kind === KIND.pants) { if (y < low) continue; const k = 1 - sm(top - 0.07, top, y), side = at(E, 0, y, 1) + 0.016, wide = Math.abs(x) - side, nx = wide > 0 ? Math.sign(x) * (side + 0.25 * wide) : x; let f = at(F, nx, y) + 0.009, b = at(B, nx, y) - 0.009; { const m = (f + b) / 2, h = Math.max(0.022, (f - b) / 2); f = m + h; b = m - h; } D[i * 3] = (nx - x) * k; const over = z > f ? z - f : z < b ? z - b : 0; D[i * 3 + 2] = -over * k * Math.min(1, Math.abs(over) / 0.012 + 0.4); }
        else if (y < crease && !(arm?.getX(i) > 0.5)) { const k = sm(-0.02, 0.07, z - now.UpperLegL.z); D[i * 3 + 1] = (crease - y) * 0.86 * k; D[i * 3 + 2] = Math.min(0.02, (crease - y) * 0.3) * k; }
        if (hangs && !(arm?.getX(i) > 0.5)) { let w = 0; for (let c = 0; c < 4; c++) if (thigh.has(g.attributes.skinIndex.getComponent(i, c))) w += g.attributes.skinWeight.getComponent(i, c); if (w < 0.004) continue; const dy = y - now.UpperLegL.y, dz = z - now.UpperLegL.z, r = Math.hypot(x, z - now.Hips.z) || 1, o = out * sm(0.085, -0.04, dy); D[i * 3] = o * x / r; D[i * 3 + 2] += o * (z - now.Hips.z) / r; const ty = D[i * 3 + 1] - w * (C * dy - N * dz - dy), tz = D[i * 3 + 2] - w * (N * dy + C * dz - dz), a = 1 - w + w * C, b = w * N, q = a * a + b * b; D[i * 3 + 1] = (a * ty + b * tz) / q; D[i * 3 + 2] = (a * tz - b * ty) / q; } }
      g.setAttribute('aSit', new THREE.BufferAttribute(D, 3)); }
  }
  // how high skin and cloth stand on the thigh where the hand lies, measured once for these clothes
  lapHigh(s) {
    if (this.high_?.[s]) return this.high_[s]; if (!this.lapped) this.lap(); const A = this.now['UpperLeg' + s], d = V2.subVectors(this.now['LowerLeg' + s], A).clone(), L = d.lengthSq(), all = [];
    for (const n of ['leg' + s, ...Object.keys(CUTS)]) { const m = this.parts[n]; if (!m?.visible) continue; const P = m.geometry.attributes.position, sit = m.geometry.attributes.aSit; for (const i of new Set(m.geometry.index.array)) { V1.fromBufferAttribute(P, i); if (sit) V1.z += sit.getZ(i); V1.sub(A); if ((V1.x + A.x) * A.x < 0) continue; const t = V1.dot(d) / L; if (t < 0.40 || t > 0.72) continue; V1.addScaledVector(d, -t); if (V1.z > 0.6 * V1.length()) all.push(V1.length()); } }
    all.sort((x, y) => x - y); return (this.high_ ||= {})[s] = (all.length ? all[Math.floor(all.length * 0.95)] : 0.075) + (this.skirt.on ? 0.012 : 0);
  }
  // the stool under her: k = how far she has sat down
  seat(k) {
    const { now, leg } = this, s = (leg.thigh + leg.shin) / 0.78; this.sitting = k; shared.uSeat.value = k; V1.set(0, 0, now.Hips.z - SIT.back * s + 0.035); this.stool.show(Math.min(1, k * 1.8), V1, now.UpperLegL.y - SIT.drop * s - 0.085);
    const on = k > 0.5, S = this.group.scale.x; this.skirt.seat = this.springs.seat = on ? { x: 0, z: V1.z * S, y: this.stool.high * S, r: SEAT.r * S } : null;
  }
  // the folder in her right hand
  hold(k) { this.folder.show(k, this.bones.HandR, fan(this.bones, 'R'), this.bones.Middle2R.position, this.group); }
  swing(dt, time, { soft = 1, wind = 0, flow = 0 } = {}) { this.group.updateWorldMatrix(true, true); this.hull.frame(); this.springs.scale = this.group.scale.x; this.springs.upright = this.group.matrixWorld; this.springs.softness = soft; this.springs.wind = wind; this.springs.step(dt, time); this.skirt.flow = flow; this.skirt.step(dt, { wind, soft, time }); this.sway(dt, { soft, wind, flow, time }); this.soften(dt); this.arms(); this.hang(dt, { soft, wind, flow, time }); }
  // the robe's sleeves: a weight at each wrist, left behind when the arm moves
  hang(dt, { soft, wind, flow, time }) {
    const S = (this.weights ||= [0, 1].map(() => ({ p: null, at: new THREE.Vector3(), v: new THREE.Vector3() }))); ['L', 'R'].forEach((side, i) => { const s = S[i], h = this.group.worldToLocal(this.bones['Hand' + side].getWorldPosition(V1)); if (!s.p || s.p.distanceTo(h) > 0.35) { s.p = h.clone(); s.at.set(0, 0, 0); s.v.set(0, 0, 0); }
      s.at.add(V2.subVectors(s.p, h)); s.p.copy(h); const n = Math.max(1, Math.ceil(dt / 0.008)), q = dt / n, k = 60 / Math.max(0.3, soft); for (let j = 0; j < n; j++) { V2.set(Math.sin(time * 1.9 + i) * 0.3 * wind, 0, -flow * 1.2 - 0.3 * wind); s.v.addScaledVector(s.at, -k * q).addScaledVector(V2, q).multiplyScalar(Math.exp(-6 * q)); s.at.addScaledVector(s.v, q); }
      // how level the forearm is, slowly: the pattern on an open sleeve is laid out for it (sleeved() in castPaint.js)
      const e = this.group.worldToLocal(this.bones['LowerArm' + side].getWorldPosition(V2)), c = Math.max(0.12, Math.min(0.906, (e.y - h.y) / e.distanceTo(h))); if (s.c === undefined) s.c = c; s.c += (c - s.c) * (1 - Math.exp(-dt / 0.6)); shared.uLevels.value[i].set(Math.sqrt(1 - s.c * s.c), s.c, 0.46 * sm(0.80, 0.25, s.c));
      s.at.clampLength(0, 0.22); shared.uFall.value[i].set(s.at.x / 0.24, -1, s.at.z / 0.24).normalize().multiplyScalar(1 - Math.max(-0.05, Math.min(0.12, s.at.y * 0.6))); }); }
  // the chest: one weight a side on a firm, well damped spring. About a centimetre in a run, more on a fuller figure (at 5 mm nobody could see it: user, 2026-12-30), still again within half a second
  soften(dt) {
    const S = (this.chest ||= [1, -1].map((m) => ({ m, p: null, at: new THREE.Vector3(), v: new THREE.Vector3() }))), o = this.o, size = o.bustSway * Math.max(0, o.bust - 0.35) / 0.65; this.bones.Chest.updateWorldMatrix(true, false);
    S.forEach((s, i) => { const h = this.group.worldToLocal(this.bones.Chest.localToWorld(V1.set(s.m * 0.062, 1.205 - this.rest.Chest.y, 0.085))); if (!s.p || s.p.distanceTo(h) > 0.2) { s.p = h.clone(); s.at.set(0, 0, 0); s.v.set(0, 0, 0); }
      s.at.add(V2.subVectors(s.p, h)); s.p.copy(h); const n = Math.max(1, Math.ceil(dt / 0.006)), q = dt / n; for (let j = 0; j < n; j++) { s.v.addScaledVector(s.at, -(330 + i * 14) * q).multiplyScalar(Math.exp(-11 * q)); s.at.addScaledVector(s.v, q); } s.at.clampLength(0, 0.05);
      const most = 0.009 * size, f = (x, k) => most * Math.tanh(x * k * size / Math.max(most, 1e-5)); shared.uSoft.value[i].set(f(s.at.x, 0.45), f(s.at.y, 0.60), f(s.at.z, 0.40)); });
  }
  // the hem of a big shirt: a weight on a spring that hangs from the hips and is left behind by them
  sway(dt, { soft, wind, flow, time }) {
    const s = (this.hem ||= { at: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, w: 0, hip: null, yaw: 0 }), h = this.bones.Hips, yaw = Math.atan2(2 * (h.quaternion.w * h.quaternion.y + h.quaternion.x * h.quaternion.z), 1 - 2 * (h.quaternion.x ** 2 + h.quaternion.y ** 2)); shared.uHip.value.copy(h.position);
    if (!s.hip || s.hip.distanceTo(h.position) > 0.25) { s.hip = h.position.clone(); s.yaw = yaw; s.at.set(0, 0, 0); s.v.set(0, 0, 0); s.a = s.w = 0; }
    s.at.add(V1.subVectors(s.hip, h.position)); s.hip.copy(h.position); let d = s.yaw - yaw; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; s.a += d; s.yaw = yaw;      // the hips go, the hem stays where it was
    const n = Math.max(1, Math.ceil(dt / 0.008)), q = dt / n, k = 95 / Math.max(0.3, soft), c = 7.5; for (let i = 0; i < n; i++) { V2.set(Math.sin(time * 1.7) * 0.25 * wind, 0, -flow * 1.5 - Math.abs(Math.sin(time * 2.3)) * 0.2 * wind); s.v.addScaledVector(s.at, -k * q).addScaledVector(V2, q).multiplyScalar(Math.exp(-c * q)); s.at.addScaledVector(s.v, q); s.w = (s.w - k * s.a * q) * Math.exp(-c * q); s.a += s.w * q; }
    s.at.clampLength(0, 0.07); s.a = Math.max(-0.6, Math.min(0.6, s.a)); shared.uSway.value.copy(s.at); shared.uSwirl.value = s.a; }
  // where the upper arms are, for the hair that hangs behind them
  arms() {
    const { uArmA, uArmB, uArmN } = shared; this.group.updateWorldMatrix(true, true); ['L', 'R'].forEach((s, i) => {
      const a = this.group.worldToLocal(this.bones['UpperArm' + s].getWorldPosition(V1)), b = this.group.worldToLocal(this.bones['LowerArm' + s].getWorldPosition(uArmB.value[i])); uArmA.value[i].set(a.x, a.y, a.z, 0.046 * this.o.armWidth);
      V2.subVectors(b, a).normalize(); uArmN.value[i].set(0, 0, -1).applyQuaternion(this.bones.Chest.getWorldQuaternion(Q1)).addScaledVector(V2, -uArmN.value[i].dot(V2)).normalize(); });
  }
  setFace(name, x) { const S = shared.uShut.value; if (name === 'BlinkL') S.x = x; else if (name === 'BlinkR') S.y = x; else if (name === 'Open') S.z = x; else if (name === 'Round' || name === 'Wide') S.z = Math.max(S.z, x);      // the painted lids and lips know how far they are shut
    for (const m of this.faces) { const i = m.morphTargetDictionary[name]; if (i !== undefined) m.morphTargetInfluences[i] = x; } }
}
const robed = (o) => o.bottom === 'hakama' || o.bottom === 'andon';
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion();
function tieMaterial(color) { const gold = color === 'cComb' || color === 'cBronze'; const matt = color === 'cRope' || color === 'cTassel' || color === 'cCord'; if (gold || color === 'cTassel') color = 'cGold'; if (color === 'cRope') color = 'cMain'; const deep = arguments[0] === 'cBronze' ? 0.42 : 1; return new THREE.ShaderMaterial({ uniforms: { ...shared, cSolid: shared[color], uClip: { value: new THREE.Vector4(-9, 9, 0, 0) }, uHide: { value: new THREE.Vector4(-9, 9, -9, 0) } }, vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vE; void main() {\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vN = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz); vE = normalize(normalMatrix * objectNormal); gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }`, fragmentShader: `uniform vec3 cSolid, uLight; varying vec3 vN, vE; void main() { float l = dot(normalize(vN), uLight); vec3 c = ${gold ? `cSolid * ${deep.toFixed(2)} * mix(vec3(0.30, 0.22, 0.15), vec3(0.80), smoothstep(0.10, 0.22, l)); c = mix(c, vec3(1.0, 0.86, 0.45) * ${deep.toFixed(2)}, 0.75 * step(0.80, l)); c = mix(vec3(0.055, 0.022, 0.008), c, smoothstep(0.28, 0.40, abs(normalize(vE).z)))` : matt ? 'cSolid * mix(vec3(0.46, 0.50, 0.62), vec3(1.0), smoothstep(0.10, 0.18, l)); c *= mix(0.45, 1.0, smoothstep(0.22, 0.42, normalize(vE).z))' : 'cSolid * mix(0.45, 1.0, smoothstep(-0.12, -0.04, l)) + 0.35 * step(0.86, l)'}; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}` }); }
// The size of the chest. 1 = as modelled. Down to 0.4 it is drawn in towards the ribs, below that it goes over into a nearly flat front (`flat`: the line from collarbone to ribs, rounding off to the sides). ease = how far a garment stays off it
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function bustAt(size, x, y, z, ease) {
  const bx = x < 0 ? -0.062 : 0.062, cx = x - bx, cy = y - 1.215, cz = z - 0.085, f = Math.exp(-((cx / 0.072) ** 2 + (cy / 0.078) ** 2 + (cz / 0.095) ** 2)) * Math.min(1, Math.max(0, (z + 0.01) / 0.05)), g = (Math.max(0.4, size) - 1) * f; x += cx * g * 0.55; y += cy * g * 0.5 - g * 0.006; z += (z - 0.02) * g * 0.85;
  if (size < 0.4) { const X = Math.abs(x), flat = 0.100 + (1.34 - y) * 0.11 - 3 * x * x - 180 * x ** 4 + ease, w = ramp(1.365, 1.31, y) * ramp(1.085, 1.13, y) * ramp(0.150, 0.100, X) * ramp(-0.01, 0.05, z); if (z > flat) z -= (z - flat) * w * (1 - size / 0.4) * 0.88; }
  return [x, y, z];
}
