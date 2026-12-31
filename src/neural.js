// Neural cloth (on by default, its switch is remembered): loose clothes are moved by NeDO, a small learned cloth solver, running on the graphics card through three-drape
// (vendor/three-drape, Apache 2.0). Nothing of it is loaded before she stands there and pictures have run for a moment (wake()). The solver only sees a coarse sheet of a few hundred points
// (sheet.js). The drawn garment stays on her skeleton and is shifted by what the sheet does, so folds, seams and outlines are kept, a late or missing answer
// never shows as a jump, and slow devices can use a coarser sheet and fewer steps. Without WebGPU she keeps the normal cloth.
import * as THREE from 'three';
import { STYLES, armT } from './tops.js';
import { shared } from './paint.js';
import { lay, bind } from './sheet.js';

// How a garment hangs. pin(rest height, share of arm, side): what is sewn to her; on: what it lies on; low: how far down that is looked at; rise: how far it may lift (metres); far: how far a point may ever be from where the skeleton has it; with: parts carried along.
// A new garment needs a line here, or the same object in geometry.userData.cloth. `sim` ([from, to] in its index) and `pin` (per vertex) in userData narrow it down, as for the robe's sleeves.
const neck = (y, arm) => y > 1.300 && arm < 0.6, waist = (y) => y > 0.952, LEGS = ['body', 'legL', 'legR'], UNDER = [...LEGS, 'shorts', 'trousers', 'tucked', 'hoops', 'pencil', 'pleats', 'skirt', 'hakama', 'andon'], UPPER = ['shirt-tuck', 'stage'];      // UPPER: what a jacket also lies on
export const CLOTH = { wide: { pin: neck }, loose: { pin: neck }, hoodie: { pin: neck }, shirt: { pin: neck }, knit: { pin: neck }, boxy: { pin: neck }, slouch: { pin: neck }, jersey: { pin: (y) => y > 1.285 }, jacket: { pin: neck, far: 0.07, over: UPPER }, blazer: { pin: neck, far: 0.06, over: UPPER }, cardigan: { pin: neck, far: 0.06, over: UPPER }, robe: { pieces: 2, far: 0.075 }, haori: { pieces: 2, far: 0.075 }, hoops: { pin: (y) => y > 0.93, on: LEGS, low: 0.50, rise: 0.02, far: 0.06 }, pleats: { pin: waist, on: LEGS, low: 0.52, rise: 0.03, far: 0.09, with: ['frill'] }, hakama: { pin: waist, on: LEGS, low: 0.40, rise: 0.04, far: 0.11 }, andon: { pin: waist, on: LEGS, low: 0.40, rise: 0.04, far: 0.11 } };
// quality: distance of the sheet's points, solver rounds, step length, most steps at once, cell of the body it lies on
export const TIERS = [{ name: 'fine', size: 0.024, rounds: 8, dt: 1 / 90, most: 3, cell: 0.014 }, { name: 'medium', size: 0.036, rounds: 6, dt: 1 / 60, most: 2, cell: 0.022 }, { name: 'light', size: 0.052, rounds: 4, dt: 1 / 40, most: 2, cell: 0.032 }];
const V = new THREE.Vector3(), W = new THREE.Vector3(), V2 = new THREE.Vector3(), ROW = 64;
const planOf = (m) => m.geometry.userData.cloth || (m.name === 'loose' /* her loose strands of hair */ || m.name.endsWith('-tuck') ? null : CLOTH[m.name.split('-')[0]]);

export class NeuralCloth {
  constructor(say) { this.say = say; this.on = false; this.runs = []; this.key = ''; this.turn = 0; this.tier = 1; this.fixed = null; this.frames = this.usual = 16; this.device = null; this.time = 0; this.told = 0; }
  // on by itself a moment after loading, so that the first picture never waits for it and the usual speed of the page is known; `ask` = on as soon as it can be
  wake(wait = 2500) { this.ask = true; setTimeout(() => { if (this.ask && !this.on) this.set(true); }, wait); }
  async set(on) {
    this.ask = false;
    this.on = on; if (!on) { this.stop(); this.say(''); return; } if (!await navigator.gpu?.requestAdapter()) return this.fail('This browser has no WebGPU, so she keeps the normal cloth.');
    this.say('Loading the neural cloth…'); this.tier = this.fixed ?? 1; this.settled = false;
    try { this.lib ||= await import('../vendor/three-drape/three-drape.js'); this.weights ||= await weights(); if (this.on && !this.runs.length) this.say('Ready.'); } catch (e) { console.warn(e); this.fail('The neural cloth could not be loaded.'); }
  }
  fail(text) { this.on = this.ask = false; this.stop(); this.say(text, true); }
  stop() { this.turn++; this.key = ''; for (const r of [...this.runs].reverse()) r.end(); this.runs = [];      // last on, first off: each one gives back what it found
   }
  // ---- every frame, after she has been posed
  frame(fig, scene, dt, { flow = 0, wind = 0 } = {}) {
    if (!this.on) this.usual += (Math.min(0.25, dt) * 1000 - this.usual) * 0.05; if (!this.on || !this.lib || !this.weights) return; const parts = Object.values(fig.parts).filter((m) => m.visible && planOf(m)), key = parts.map((m) => m.name).join() + '|' + fig.shapeKey + '|' + this.tier; this.time += dt;
    if (fig.sitting > 0.05) { if (this.key !== 'sits') { this.stop(); this.key = 'sits'; this.say('Rests while she sits, and goes on when she stands up.'); } return; }      // on a stool the solver folded the shirt up over her belly
    if (key !== this.key) { this.stop(); this.key = key; if (!parts.length) { this.say('Nothing loose to move. Try a loose T-shirt, a hoodie, a skirt or the shrine robe.'); return; } this.say('Starting…'); this.start(fig, parts).catch((e) => { console.warn(e); this.fail('The neural cloth stopped with an error, so she keeps the normal cloth.'); }); return; }
    if (!this.runs.length) return; for (const r of this.runs) { try { r.frame(dt, flow, wind); } catch (e) { console.warn(e); this.fail('The neural cloth stopped with an error, so she keeps the normal cloth.'); return; } } this.judge(dt);
  }
  // the sheet gets coarser where answers or pictures come too slowly, and finer where there is plenty of room; decided once, then kept
  judge(dt) {
    const bad = this.runs.find((r) => r.error || r.lost > 3); if (bad) { console.warn(bad.error || 'cloth ran away'); return this.fail('The neural cloth would not settle, so she keeps the normal cloth.'); }
    this.frames += (Math.min(0.25, dt) * 1000 - this.frames) * 0.05; const count = Math.min(...this.runs.map((r) => r.count)), ms = this.runs.reduce((a, r) => a + r.ms, 0); if (count < 3) return;
    if (this.time > this.told) { this.told = this.time + 0.5; const pts = this.runs.reduce((a, r) => a + r.points, 0), rate = this.runs.reduce((a, r) => Math.min(a, r.rate), 999); this.speed = { quality: TIERS[this.tier].name, points: pts, ms: Math.round(ms), rate: Math.round(rate), fps: Math.round(1000 / this.frames) }; this.say(`On: ${TIERS[this.tier].name}, ${pts} points. An answer takes ${Math.round(ms)} ms, ${Math.round(rate)} a second, picture ${Math.round(1000 / this.frames)} a second.`); }
    if (this.fixed !== null || count < 14) return; const slow = ms > 80 || this.frames > Math.max(34, this.usual * 1.35);      // two or three pictures late cannot be seen, a jerky picture can
    if (slow && this.tier < 2 && count % 14 === 0) { this.tier++; this.settled = true; } else if (!slow && !this.settled && count > 40) { this.settled = true; if (ms < 25 && this.frames < Math.max(19, this.usual * 1.1) && this.tier > 0) this.tier--; } else if (this.tier === 2 && count > 24 && ms > 600) this.fail(`Even the lightest cloth needs ${Math.round(ms)} ms for an answer here, so she keeps the normal cloth.`);
  }
  async start(fig, parts) {
    const turn = this.turn, made = []; for (const m of parts) { const r = new Run(this, fig, m, planOf(m), TIERS[this.tier]); await r.start(); if (turn !== this.turn) { r.end(); made.forEach((x) => x.end()); return; } made.push(r); }
    for (const r of made) r.show(); this.runs = made;
  }
  // her normal clothes for a moment: saving a model needs them
  async without(work) { const on = this.on; this.stop(); this.on = false; try { return await work(); } finally { this.on = on; } }
}

class Run {
  constructor(home, fig, part, plan, tier) { Object.assign(this, { home, fig, part, plan, tier, count: 0, ms: 0, rate: 0, busy: 0, owed: 0, lost: 0, back: [], laid: 0, again: 0, cost: 0, t: 0, last: 0, span: 0.05, dead: false }); }
  async start() {
    const { fig, part, plan, tier } = this, g = part.geometry, cut = g.userData, cache = (cut.sheets ||= {}), rest = (cut.sheetRest ||= g.attributes.aRest.array.slice()), n = tier.name;
    if (!cache[n]) { const s = lay(rest, cut.sim ? g.index.array.slice(...cut.sim) : g.index.array, tier.size, plan.pieces || 1), carry = {}; for (const name of [part.name, ...(plan.with || [])]) { const m = fig.parts[name]; if (m) carry[name] = bind(s, rest, m.geometry.attributes.aRest.array, name === part.name && cut.sim ? new Set(g.index.array.slice(...cut.sim)) : new Set(m.geometry.index.array)); } cache[n] = { ...s, carry }; }
    const st = STYLES[part.name.split('-')[0]], cuff = this.cuff = st?.cuff && st.sleeve > 0.9 ? st.sleeve : 0;      // ribbed or buttoned cuffs stay at the wrist
    const s = this.sheet = cache[n], N = s.ids.length, arm = g.attributes.aArm.array, M = part.matrixWorld; this.points = N; this.scale = M.elements[0]; this.pins = []; for (let k = 0; k < N; k++) { const i = s.ids[k]; if (cut.pin ? cut.pin[i] : plan.pin(rest[i * 3 + 1], arm[i]) || arm[i] > 0.6 && cuff && armT(rest[i * 3], rest[i * 3 + 1]) > cuff - 0.16) this.pins.push(k); }
    this.leash = Float32Array.from(s.ids, (i) => { let d = 9; for (const k of this.pins) { const j = s.ids[k]; d = Math.min(d, Math.hypot(rest[i * 3] - rest[j * 3], rest[i * 3 + 1] - rest[j * 3 + 1], rest[i * 3 + 2] - rest[j * 3 + 2])); } return Math.min(plan.far ?? 0.10, 0.012 + d * 0.5); });
    // its shape at rest: as cut; hanging sleeves as they hang now, since they were drawn on a spread arm
    this.pose = new Float32Array(N * 3); const shape = new Float32Array(N * 3), P = g.attributes.position; if (cut.sim) this.base(shape); else s.ids.forEach((i, k) => V.fromBufferAttribute(P, i).applyMatrix4(M).toArray(shape, k * 3)); const G = this.geometry = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(shape, 3)); G.setIndex(s.idx);
    this.from = new Float32Array(N * 6); this.to = new Float32Array(N * 6); const H = Math.ceil(N / ROW) * 2; this.tex = new THREE.DataTexture(new Float32Array(ROW * H * 4), ROW, H, THREE.RGBAFormat, THREE.FloatType); this.rows = H / 2; this.tex.needsUpdate = true;
    const drape = this.drape = await this.home.lib.Drape.create({ weights: this.home.weights, backend: 'webgpu', device: this.home.device, params: { dt: tier.dt, iterations: tier.rounds, selfContact: false, contactRadius: 0.004, damping: 2.5, windDrag: 0.12 } }); this.home.device = drape.device; drape.maxSubsteps = tier.most; drape.maxPending = 2; if (this.dead) return;
    this.shells = [...(plan.on || UNDER), ...(plan.over || [])].filter((x) => x !== part.name && fig.parts[x]?.visible).map((x) => shell(fig.parts[x], tier.cell, plan.low ?? 0.66)); for (const x of this.shells) drape.addMesh(x, { margin: plan.margin ?? 0.006 });
    this.base(this.pose); const pinned = new Set(this.pins); this.cloth = await drape.addCloth(new THREE.Mesh(G), { pin: (v, k) => pinned.has(k), start: { positions: this.pose } }); if (this.dead) drape.dispose();
  }
  // where her skeleton alone would put the sheet's points (world space), the same as the vertex shader does it
  base(out) {
    const { part, sheet } = this, g = part.geometry, P = g.attributes.position, fall = g.userData.sim && g.attributes.aHang, rest = g.attributes.aRest, M = part.matrixWorld, lock = g.attributes.aLock, back = part.material.uniforms.uRobe.value % 1; sheet.ids.forEach((i, k) => { const h = fall ? fall.getX(i) : 0; if (h) { V.fromBufferAttribute(P, i); V.y += h; part.applyBoneTransform(i, V); if (back) { W.fromBufferAttribute(P, i); W.y += h; W.x += Math.sign(rest.getX(i)) * 0.4234; W.y -= 0.9060; part.applyBoneTransform(i, W).sub(V); const k = Math.max(0, Math.min(1, (0.80 - Math.abs(W.y)) / 0.55)); V.addScaledVector(W, back * h * Math.max(0, Math.min(1, 1 - lock.getY(i) / 0.4525)) * k * k * (3 - 2 * k)); } V.addScaledVector(shared.uFall.value[rest.getX(i) > 0 ? 0 : 1], h); } else part.getVertexPosition(i, V); V.applyMatrix4(M).toArray(out, k * 3); });
  }
  show() {
    const { fig, plan, sheet, part } = this, set = (u, v) => { const was = u.value; u.value = v; this.back.push(() => { u.value = was; }); };
    for (const name in sheet.carry) { const m = fig.parts[name], g = m.geometry, b = sheet.carry[name]; g.setAttribute('aSheet', new THREE.BufferAttribute(b.I, 3)); g.setAttribute('aShare', new THREE.BufferAttribute(b.W, 3)); for (const x of [m, ...fig.lines.filter((l) => l.userData.of === m)]) { const u = x.material.uniforms; set(u.tSheet, this.tex); set(u.uSheet, this.rows); set(u.uWide, 0); if (u.uRobe.value) set(u.uRobe, 2 + u.uRobe.value % 1); } }
    // a thigh never shows through the front of a skirt: behind the cloth it is sorted a little deeper
    if (plan.on && !part.name.startsWith('hoops')) { const hem = Math.min(...sheet.ids.map((i) => part.geometry.attributes.aRest.getY(i))); for (const m of [fig.parts.legL, fig.parts.legR, ...fig.lines.filter((l) => /^leg/.test(l.userData.of.name))]) { const c = m.material.uniforms.uClip.value, was = c.clone(); this.back.push(() => c.copy(was)); c.z = hem - 0.03; c.w = 0.035; } }
    // where a loose top lifts, the vest below and the waist of her shorts show: normally both are left out
    const kept = []; if (!plan.on && !part.geometry.userData.sim && !part.name.startsWith('jacket')) for (const m of [...Object.values(fig.parts), ...fig.lines]) { const n = (m.userData.of || m).name, u = m.material.uniforms, keep = (x) => { const v = x.clone(); let mine = null; kept.push(() => { mine = x.clone(); }); this.back.push(() => { if (x.equals(mine)) x.copy(v); }); return x; };      // given back only if nobody dressed her anew meanwhile
      if (n === 'body') { const h = keep(u.uHide.value); const x = this.cuff ? h.x : h.x - 0.08; if (fig.o.jacket) h.x = x; else h.set(x, 9, -9, 0);      /* under a jacket there is a whole shirt */ keep(u.uClip.value).x = -9; } if (!fig.o.jacket && ['shorts', 'trousers', 'tucked', 'hoops', 'pencil', 'midi'].includes(n)) keep(u.uClip.value).y = 9; }
    for (const f of kept) f();
  }
  end() { if (this.dead) return; this.dead = true; for (const b of this.back.reverse()) b(); this.drape?.dispose(); this.geometry?.dispose(); this.tex?.dispose(); for (const x of this.shells || []) x.geometry.dispose(); }
  frame(dt, flow, wind) { const t0 = performance.now(); this.move(dt, flow, wind); this.cost += (performance.now() - t0 - this.cost) * 0.1; }
  move(dt, flow, wind) {
    this.t += dt; this.owed = Math.min(this.owed + dt, 0.12); const { tier, drape } = this;
    if (this.busy < (tier.most > 2 ? 2 : 1) && this.owed >= tier.dt * 0.8) {
      const n = Math.min(tier.most, Math.max(1, Math.round(this.owed / tier.dt))), h = Math.min(0.034, this.owed / n); this.owed = 0; drape.params.dt = h;      // always as much time as has passed: a cloth that falls behind gets torn along
      const base = new Float32Array(this.pose.length); this.base(base); for (const k of this.pins) this.cloth.setPinPosition(k, V.fromArray(base, k * 3)); for (const x of this.shells) x.userData.follow(); drape.params.wind = [0, 0, -flow * 0.35 - wind]; this.busy++; const at = performance.now();
      drape.step(n * h).then(() => { this.busy--; if (!this.dead) this.answer(base, performance.now() - at); }).catch((e) => { this.busy--; if (!this.dead) this.error = e; });
    }
    // glide from the last answer to the newest one
    if (this.count) { const k = Math.min(1, (this.t - this.last) / this.span), D = this.tex.image.data, N = this.points, half = this.rows * ROW * 4; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { D[i * 4 + c] = this.from[i * 6 + c] + (this.to[i * 6 + c] - this.from[i * 6 + c]) * k; D[half + i * 4 + c] = this.from[i * 6 + 3 + c] + (this.to[i * 6 + 3 + c] - this.from[i * 6 + 3 + c]) * k; } this.tex.needsUpdate = true; }
  }
  seat(at) { const c = this.cloth; for (let i = 0; i < this.points; i++) c.initial.set(at.subarray(i * 3, i * 3 + 3), c.vertexMap[i] * 3); c.solverStart = c.compact(c.initial); c.reset(); }      // lays the cloth down at these places, at rest
  answer(base, ms) {
    const { sheet, scale, plan } = this, N = this.points, X = this.geometry.attributes.position.array, k0 = this.count ? Math.min(1, (this.t - this.last) / this.span) : 1; this.count++; this.ms = this.count < 4 ? ms : this.ms + (ms - this.ms) * 0.12; const gone = Math.max(0.012, Math.min(0.2, this.t - this.last)); this.rate = this.count < 3 ? 1 / gone : this.rate + (1 / gone - this.rate) * 0.1; this.span = this.count < 2 ? 0.05 : gone; this.last = this.t;
    let S = new Float32Array(N * 3), wild = 0; for (let i = 0; i < N * 3; i++) { S[i] = (X[i] - base[i]) / scale; if (!Number.isFinite(S[i]) || Math.abs(S[i]) > 0.6) { S[i] = 0; wild++; } } if (wild > N * 0.1) { this.lost++; this.seat(base); return; }
    // neighbours share their shifts: large swings stay, small crumples go
    for (let r = 0; r < 2; r++) { const O = S.slice(); for (let i = 0; i < N; i++) { const L = sheet.link[i]; if (L.length < 2) continue; for (let c = 0; c < 3; c++) { let m = 0; for (const j of L) m += O[j * 3 + c]; S[i * 3 + c] += (m / L.length - O[i * 3 + c]) * 0.5; } } }
    // on a leash: a point that caught on something is kept near, and a cloth with many such points is laid back on her and goes on from there
    let caught = 0; for (let i = 0; i < N; i++) { const x = S[i * 3], y = S[i * 3 + 1], z = S[i * 3 + 2], l = Math.hypot(x, y, z), m = this.leash[i]; if (l < 1e-6) continue; if (l > m * 2 + 0.02) caught++; const k = m * Math.tanh(l / m) / l; S[i * 3] *= k; S[i * 3 + 1] *= k; S[i * 3 + 2] *= k; }
    if (plan.rise) for (let i = 0; i < N; i++) S[i * 3 + 1] = Math.min(S[i * 3 + 1], plan.rise); for (const k of this.pins) S.fill(0, k * 3, k * 3 + 3);
    const Y = base.map((b, i) => b + S[i] * scale); if (caught > N * 0.06 && this.count - this.laid > 8) { this.laid = this.count; this.again++; this.seat(Y); }
    const a = normals(base, sheet.idx), b = normals(Y, sheet.idx); for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { for (const [q, v] of [[c, S[i * 3 + c]], [c + 3, b[i * 3 + c] - a[i * 3 + c]]]) { const j = i * 6 + q; this.from[j] += (this.to[j] - this.from[j]) * k0; this.to[j] = v; } }
  }
}
function normals(P, idx) { const N = new Float32Array(P.length); for (let k = 0; k < idx.length; k += 3) { const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const j of [a, b, c]) for (let q = 0; q < 3; q++) N[j + q] += n[q]; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }

async function weights() {      // in the hosted copy the file is text, since that host may refuse .bin
  const url = new URL('../vendor/three-drape/nedo-48.bin', import.meta.url).href; if (document.documentElement.dataset.model !== 'parts') { const a = await fetch(url); if (!a.ok) throw new Error('weights ' + a.status); return a.arrayBuffer(); }
  const a = await fetch(url + '.json'); if (!a.ok) throw new Error('weights ' + a.status); return Uint8Array.from(atob((await a.json()).join('')), (c) => c.charCodeAt(0)).buffer;
}
// what the cloth hangs on: her body or another garment, thinned to a coarse skin. Its points are posed here once a step, so the solver sees a plain mesh.
function shell(m, cell, low) {
  const g0 = m.geometry, rest = g0.attributes.aRest, P = g0.attributes.position, ix = g0.index.array, cells = new Map(), ids = [], tri = [], of = (i) => { const k = `${Math.round(P.getX(i) / cell)},${Math.round(P.getY(i) / cell)},${Math.round(P.getZ(i) / cell)}`; if (!cells.has(k)) { cells.set(k, ids.length); ids.push(i); } return cells.get(k); };
  for (let k = 0; k < ix.length; k += 3) { const y = rest.getY(ix[k]); if (y < low || y > 1.40) continue; const a = of(ix[k]), b = of(ix[k + 1]), c = of(ix[k + 2]); if (a !== b && b !== c && a !== c) tri.push(a, b, c); }
  const g = new THREE.BufferGeometry(), A = new Float32Array(ids.length * 3); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setIndex(tri); const s = new THREE.Mesh(g); s.userData.follow = () => ids.forEach((i, k) => m.getVertexPosition(i, V2).applyMatrix4(m.matrixWorld).toArray(A, k * 3)); s.userData.follow(); return s;
}
