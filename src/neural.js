// Neural cloth (an experiment, off by default): the shirt is moved by NeDO, a small learned cloth solver, running on the graphics card through
// three-drape (vendor/three-drape, Apache 2.0). Nothing of it is loaded before the switch is turned on. The neckline stays sewn to her, the rest
// hangs, folds and swings by itself against her body. Without WebGPU, or when the device cannot keep up, the normal cloth comes back.
import * as THREE from 'three';

const DT = 1 / 120, CAN = /^(wide|loose)-/, CELL = 0.012, V = new THREE.Vector3();
export class NeuralCloth {
  constructor(say) { this.say = say; this.on = false; this.run = null; this.turn = 0; this.lost = 0; }
  // ---- switch
  async set(on) {
    this.on = on; this.lost = 0; if (!on) { this.stop(); this.say(''); return; } if (!await navigator.gpu?.requestAdapter()) return this.fail('This browser has no WebGPU, so she keeps the normal cloth.');
    this.say('Loading the neural cloth…');
    try { this.lib ||= await import('../vendor/three-drape/three-drape.js'); this.weights ||= await weights(); if (this.on) this.say(this.run ? 'On.' : 'Ready.'); } catch (e) { console.warn(e); this.fail('The neural cloth could not be loaded.'); }
  }
  fail(text) { this.on = false; this.stop(); this.say(text, true); }
  stop() { const r = this.run; this.turn++; this.run = null; if (!r) return; r.mesh.removeFromParent(); r.edge.removeFromParent(); r.part.visible = r.shown; r.line.visible = r.lined; for (const [u, v] of r.under) u.copy(v); r.drape?.dispose(); r.geometry.dispose(); for (const m of [r.mesh, r.edge]) m.material.dispose(); }
  // ---- every frame, after she has been posed
  frame(fig, scene, dt, { flow = 0, wind = 0 } = {}) {
    if (!this.on || !this.lib || !this.weights) return;
    const part = Object.values(fig.parts).find((m) => CAN.test(m.name) && worn(this.run, m)); if (!part) { if (this.run) this.stop(); this.say('Wear a loose or oversized T-shirt to see it.'); return; }
    if (this.run && (this.run.part !== part || this.run.key !== fig.shapeKey || this.run.size !== fig.group.scale.x)) this.stop(); if (!this.run) { this.start(fig, part, scene).catch((e) => { console.warn(e); this.fail('The neural cloth stopped with an error, so she keeps the normal cloth.'); }); return; }
    const r = this.run; if (!r.cloth) return; const hips = fig.bones.Hips.getWorldPosition(V).clone();
    r.owed = Math.min(r.owed + dt, 0.08); if (r.busy < 2 && r.owed >= DT * 0.9) {
      const n = Math.min(r.most, Math.max(1, Math.round(r.owed / DT))), h = Math.min(0.02, r.owed / n); r.owed = 0; r.drape.params.dt = h;      // always as much time as has passed: a cloth that falls behind gets torn along
      for (const i of r.pins) { part.getVertexPosition(i, V).applyMatrix4(part.matrixWorld); r.cloth.setPinPosition(i, V); }
      r.drape.params.wind = [0, 0, -flow * 0.35 - wind]; r.busy++; const at = performance.now();
      r.drape.step(n * h).then(() => { if (this.run !== r) return; r.busy--; r.home.copy(hips); this.judge(r, performance.now() - at); }).catch((e) => { if (this.run !== r) return; console.warn(e); this.fail('The neural cloth stopped with an error, so she keeps the normal cloth.'); });
    }
    r.mesh.position.subVectors(fig.bones.Hips.getWorldPosition(V), r.home); r.edge.position.copy(r.mesh.position);      // the answer is a frame or two old: carry it along with her
  }
  // slow devices first get fewer steps, then the normal cloth; a cloth that ran away starts again
  judge(r, ms) {
    r.count++; r.ms = r.count < 6 ? ms : r.ms + (ms - r.ms) * 0.1; if (r.count === 6) this.say('On.'); const p = r.geometry.attributes.position.array; let far = false; for (let i = 0; i < p.length; i += 57) { const d = Math.hypot(p[i] - r.home.x, p[i + 1] - r.home.y - 0.2, p[i + 2] - r.home.z); if (!(d < 1.1)) { far = true; break; } }
    if (far) { if (++this.lost > 2) return this.fail('The neural cloth would not settle, so she keeps the normal cloth.'); this.stop(); return; }
    if (this.patient || r.count < 40 && !(r.count > 8 && r.ms > 300)) return; if (r.ms > 70 && r.ms < 300 && r.most > 2) { r.most = 2; r.count = 6; } else if (r.ms > 110) this.fail('This device is too slow for the neural cloth, so she keeps the normal cloth.');
  }
  async start(fig, part, scene) {
    const line = fig.lines.find((l) => l.userData.of === part), turn = ++this.turn, r = this.run = { part, line, key: fig.shapeKey, size: fig.group.scale.x, shown: true, lined: line.visible, pins: [], busy: 0, owed: 0, most: 4, count: 0, ms: 0, home: new THREE.Vector3(), cloth: null, under: [] };
    const geometry = r.geometry = sheet(part); const own = (m) => { const x = m.material.clone(); x.uniforms = { ...m.material.uniforms, uWide: { value: 0 } }; return x; };      // same colours, without the painted-on swing
    r.mesh = new THREE.Mesh(geometry, own(part)); r.edge = new THREE.Mesh(geometry, own(line)); r.mesh.frustumCulled = r.edge.frustumCulled = false; this.say('Starting…');
    const drape = await this.lib.Drape.create({ weights: this.weights, backend: 'webgpu', params: { dt: DT, iterations: 10, selfContact: false, contactRadius: 0.004, damping: 2.5, windDrag: 0.12 } }); if (this.run !== r || turn !== this.turn) return drape.dispose(); r.drape = drape; drape.maxSubsteps = 4; drape.maxPending = 3;
    for (const m of Object.values(fig.parts)) if (m.visible && (m.name === 'body' || ['shorts', 'trousers', 'tucked', 'skirt'].includes(m.name))) drape.addMesh(shell(m), { margin: 0.004 });
    // sewn on: a band round the neck and over the shoulders
    const rest = part.geometry.attributes.aRest, arm = part.geometry.attributes.aArm; const sim = new THREE.Mesh(geometry), pose = geometry.attributes.position.array, bind = pose.slice(); for (let i = 0; i < pose.length / 3; i++) part.getVertexPosition(i, V).applyMatrix4(part.matrixWorld).toArray(pose, i * 3);
    const start = pose.slice(), M = part.matrixWorld; for (let i = 0; i < pose.length / 3; i++) V.fromArray(bind, i * 3).applyMatrix4(M).toArray(pose, i * 3);      // cut to the resting shape, put on in the pose she has now
    const cloth = await drape.addCloth(sim, { pin: (v, i) => { const y = rest.getY(i), a = arm.getX(i); return y > 1.322 && a < 0.6 && (r.pins.push(i), true); }, start: { positions: start } }); if (this.run !== r || turn !== this.turn) return drape.dispose();
    r.cloth = cloth; fig.bones.Hips.getWorldPosition(r.home); r.shown = part.visible; r.lined = line.visible; part.visible = line.visible = false; scene.add(r.mesh);
    // where the shirt lifts, the vest below and the waist of her shorts show: normally both are left out
    for (const m of [...Object.values(fig.parts), ...fig.lines]) { const n = (m.userData.of || m).name, u = m.material.uniforms, keep = (x) => { r.under.push([x, x.clone()]); return x; }; if (n === 'body') { { const h = keep(u.uHide.value); h.set(h.x - 0.08, 9, -9, 0); } keep(u.uClip.value).x = -9; } if (['shorts', 'trousers', 'tucked'].includes(n)) keep(u.uClip.value).set(-9, 9, 0, 0); } if (r.lined) scene.add(r.edge); r.edge.visible = r.lined;
  }
  // her normal clothes for a moment: saving a model needs the skinned shirt
  async without(work) { const on = this.on; this.stop(); this.on = false; try { return await work(); } finally { this.on = on; } }
}
const worn = (run, m) => (run && run.part === m ? true : m.visible);

async function weights() {      // in the hosted copy the file is text, since that host may refuse .bin
  const url = new URL('../vendor/three-drape/nedo-48.bin', import.meta.url).href; if (document.documentElement.dataset.model !== 'parts') { const a = await fetch(url); if (!a.ok) throw new Error('weights ' + a.status); return a.arrayBuffer(); }
  const a = await fetch(url + '.json'); if (!a.ok) throw new Error('weights ' + a.status); return Uint8Array.from(atob((await a.json()).join('')), (c) => c.charCodeAt(0)).buffer;
}
// the garment without its skin weights; the solver wants at most two triangles at an edge
function sheet(part) {
  const g0 = part.geometry, P = g0.attributes.position.array, ix = g0.index.array, key = new Map(), of = (i) => { const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`; if (!key.has(k)) key.set(k, key.size); return key.get(k); }, use = new Map(), seen = new Set(), tri = [];
  for (let k = 0; k < ix.length; k += 3) { const t = [ix[k], ix[k + 1], ix[k + 2]], w = t.map(of), e = [0, 1, 2].map((c) => { const a = w[c], b = w[(c + 1) % 3]; return a < b ? `${a}/${b}` : `${b}/${a}`; }), s = [...w].sort((a, b) => a - b).join(); if (new Set(w).size < 3 || seen.has(s) || e.some((x) => (use.get(x) || 0) > 1)) continue; seen.add(s); for (const x of e) use.set(x, (use.get(x) || 0) + 1); tri.push(...t); }
  const g = new THREE.BufferGeometry(); for (const n in g0.attributes) if (!n.startsWith('skin')) g.setAttribute(n, n === 'position' || n === 'normal' ? g0.attributes[n].clone() : g0.attributes[n]); g.setIndex(tri); return g;
}
// what the cloth hangs on: her body or shorts, thinned to a coarse skin that still follows the bones
function shell(m) {
  const g0 = m.geometry, rest = g0.attributes.aRest, P = g0.attributes.position, low = m.name === 'skirt' ? 0.90 : 0.66, ix = g0.index.array, cell = new Map(), ids = [], tri = [], of = (i) => { const k = `${Math.round(P.getX(i) / CELL)},${Math.round(P.getY(i) / CELL)},${Math.round(P.getZ(i) / CELL)}`; if (!cell.has(k)) { cell.set(k, ids.length); ids.push(i); } return cell.get(k); };
  for (let k = 0; k < ix.length; k += 3) { const y = rest.getY(ix[k]); if (y < low || y > 1.40) continue; const a = of(ix[k]), b = of(ix[k + 1]), c = of(ix[k + 2]); if (a !== b && b !== c && a !== c) tri.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'skinIndex', 'skinWeight']) { const a = g0.attributes[n], out = new a.array.constructor(ids.length * a.itemSize); ids.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) out[j * a.itemSize + c] = a.array[i * a.itemSize + c]; }); g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); } g.setIndex(tri);
  const s = new THREE.SkinnedMesh(g); s.bind(m.skeleton, m.bindMatrix); s.matrixAutoUpdate = false; s.matrix.copy(m.matrixWorld); s.matrixWorld.copy(m.matrixWorld); return s;
}
