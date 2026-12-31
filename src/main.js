import { RoomLight } from './light.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadFigure } from './model.js';
import { shared } from './paint.js';
import { sample, applyPose, MOVES } from './motion.js';
import { Change } from './change.js';
import { Face } from './face.js';
import { MIRA, PRESETS, preset, surprise } from './presets.js';
import { Panel } from './ui.js';
import { Gaze } from './gaze.js';
import { NeuralCloth } from './neural.js';
import { drain, spend } from './work.js';
import { polish } from './polish.js';
import { Place, PLACES } from './places.js';

const KEY = 'anime-model-builder-v1', $ = (id) => document.getElementById(id), stage = $('stage'), q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }); r.setPixelRatio(Math.min(2, devicePixelRatio)); stage.prepend(r.domElement);
const light = new RoomLight(r, matchMedia('(pointer: coarse)').matches ? 1024 : 2048); const SKY = 0x9fd8e6, scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 6, 13);
const LENS = 10, FAR = Math.tan(13 * Math.PI / 180) / Math.tan(LENS * Math.PI / 360);      // a long lens from further away: from close by, a wide one swells the face and shrinks the skull behind it, unlike the drawings
const cam = new THREE.PerspectiveCamera(LENS, 1, 0.4, 90), ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.minDistance = 0.45 * FAR; ctl.maxDistance = 9 * FAR; ctl.maxPolarAngle = 1.72;
// floor: a tiled path that runs under her feet while she walks
const tile = document.createElement('canvas'); tile.width = tile.height = 128; { const x = tile.getContext('2d'); x.fillStyle = '#79bfd2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#84c8da'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }
const path = new THREE.CanvasTexture(tile); path.colorSpace = THREE.SRGBColorSpace; path.wrapS = path.wrapT = THREE.RepeatWrapping; path.repeat.set(30, 30); path.anisotropy = 8;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: path })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; scene.add(floor); const place = new Place(scene, floor, { map: path, sky: SKY });
const sh = document.createElement('canvas'); sh.width = sh.height = 128; { const x = sh.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(20,50,80,.55)'); g.addColorStop(0.5, 'rgba(20,50,80,.28)'); g.addColorStop(1, 'rgba(20,50,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.001; scene.add(shadow);

let fig = null, panel = null, view = 'body', still = null, bones = null; const face = new Face(), gaze = new Gaze();
const app = window.app = {
  o: { ...MIRA, outline: true }, preset: 'Mira', live: { move: 'idle', mood: 'neutral', talk: false, custom: {}, joints: {}, joint: 'Head', speed: 1, stride: 1, sway: 1, soft: 1, wind: 0.15 },
  change(what, wait) { if (wait) busy(wait); this.dirty = this.dirty === 'shape' ? 'shape' : what; this.preset = ''; this.keep(); },
  load(n) { busy(`Loading ${n}…`); this.o = { ...preset(n), outline: true }; this.preset = n; this.dirty = 'shape'; this.keep(); }, surprise() { busy('Making a new character…'); this.o = { ...surprise(), outline: true }; this.preset = ''; this.dirty = 'shape'; this.keep(); },
  paste(text) { this.o = clean(JSON.parse(text)); busy('Loading…'); this.preset = ''; this.dirty = 'shape'; this.keep(); }, keep() { try { localStorage.setItem(KEY, JSON.stringify(this.o)); } catch { /* private mode: not kept */ } },
  // where she stands is kept apart from her own settings. A place is looked at from lower down than the bare studio, or its sky and walls are above the picture
  // how strongly light plays on cloth, hair and skin (polish.js): 0 = the plain flat look
  fx(v) { polish.uPolish.value = v; app.place.fx = v; app.goTo(app.place.name); }, place: { name: 'studio', fx: 1, colour: '#f2b8c6' }, goTo(name, colour = app.place.colour) { const other = name !== app.place.name; app.place = { name: PLACES[name] ? name : 'studio', colour, fx: app.place.fx }; place.set(app.place.name, colour); document.getElementById('stage').classList.toggle('night', !!PLACES[app.place.name].night); if (other && PLACES[name]?.build) { dir.copy(cam.position).sub(ctl.target); const d = dir.length(), flat = Math.hypot(dir.x, dir.z) || 1; if (dir.y / d > 0.03) { dir.set(dir.x / flat, 0.022, dir.z / flat); cam.position.copy(ctl.target).add(dir.setLength(d)); } } try { localStorage.setItem(KEY + '-place', JSON.stringify(app.place)); } catch { /* not kept */ } },
  strike() { this.keep(); this.move('pose'); panel.refresh(); },
  move(m) { if (m === this.live.move) return; const far = 'jump' === m || 'jump' === this.live.move; this.live.move = m; if (far && !free && view === 'body') { view = ''; setView('body'); } },
  onTab(n) { free = false; setView(n === 'Face' || n === 'Hair' ? 'face' : 'body'); if (bones) bones.visible = n === 'Rig'; },
  neural: new NeuralCloth((text, off) => { app.neuralNote = text; const n = $('neural-note'), t = $('t-neural'); if (n) n.textContent = text; if (off && t) t.checked = false; }), neuralNote: '',
  async exportGLB() { finish(); const { exportGLB } = await import('./exporter.js'); const buf = await this.neural.without(() => exportGLB(fig, r, { ...this.live, name: this.o.name })); await give(this.o.name, 'glb', new Blob([buf], { type: 'model/gltf-binary' })); return `Saved ${(buf.byteLength / 1048576).toFixed(1)} MB with bones, nine face shapes and four movements.`; },
  async exportVRM() { finish(); const { exportGLB } = await import('./exporter.js'); const buf = await this.neural.without(() => exportGLB(fig, r, { ...this.live, name: this.o.name, vrm: true })); await give(this.o.name, 'vrm', new Blob([buf], { type: 'model/gltf-binary' })); return `Saved ${(buf.byteLength / 1048576).toFixed(1)} MB as VRM 1.0, for avatar and VTuber apps: expressions, lip shapes, swinging hair and skirt.`; },
  async savePNG() { r.render(scene, cam); const b = await new Promise((ok) => r.domElement.toBlob(ok, 'image/png')); await give(this.o.name, 'png', b); return 'Picture saved.'; },
  get fig() { return fig; }, cam, ctl, face, light, gaze, springs: () => fig.springs, set still(t) { still = t; }, get ready() { return !!fig; }, get pose() { return pose; }, r, scene,
  // checks: one exact frame, whatever the machine's speed
  tick(ms = 1000 / 60) { finish(); frame(last + ms); },
  get working() { return !!job; },
  step({ yaw = 0.3, face: close = false, y = 0, d = 0, up = 0.05 } = {}) { wait = 0; finish(); light.every = 1; r.setAnimationLoop(null); view = ''; frame(last + 16); setView(close ? 'face' : 'body'); goal.on = 0; if (y) goal.t.y = y; ctl.target.copy(goal.t); const k = d * FAR || goal.d; cam.position.set(Math.sin(yaw) * k, goal.t.y + up * k, Math.cos(yaw) * k); for (let i = 0; i < 3; i++) frame(last + 16); },
};
// A new character is work for one to several seconds. It is done in small steps between the pictures (work.js), with a note that says what is going on and how far it is.
let wait = 0, job = null, shown = 0, stage_ = ''; const NAMES = { cloth: 'Sewing the clothes…', shape: 'Fitting everything…', paint: 'Mixing the colours…' }, SPAN = { load: [0, 0.45], cloth: [0.45, 0.75], shape: [0.75, 0.85], paint: [0.85, 1] };
function busy(text) { const n = $('busy'); n.querySelector('b').textContent = text; if (stage_ && n.classList.contains('on')) return; n.classList.add('on'); tell('load'); wait = 3; }
function tell(v) { const n = $('busy'); if (typeof v === 'string') { stage_ = v; shown = v === 'load' ? 0 : shown; n.querySelector('small').textContent = NAMES[v] || (fig ? '' : 'Fetching the model…'); v = 0; } const [a, b] = SPAN[stage_]; shown = Math.max(shown, a + (b - a) * Math.min(1, v)); n.querySelector('em').style.transform = `scaleX(${shown.toFixed(3)})`; }
// all her clothes and colours, then the shaders: they are handed to the graphics card together, and asked for one by one when they are ready. Drawing right away would wait for all of them at once
function* dress(f) {
  app.neural.stop(); yield* f.applying(app.o, 'all'); yield 'paint'; const old = new Set(r.info.programs); f.group.traverseVisible((m) => { if (m.isMesh) r.compile(m, cam, scene); }); yield;
  const todo = r.info.programs.filter((p) => !old.has(p)); for (const [i, p] of todo.entries()) { while (!p.isReady()) yield 'wait'; p.getUniforms(); p.getAttributes(); yield (i + 1) / todo.length * 0.3; }
  r.initTexture(f.map); yield 0.3; f.group.updateMatrixWorld(true); for (const v of light.warm(f.group, cam, scene.fog)) yield v === 'wait' ? v : 0.3 + 0.7 * v; if (!fig) enter(f); wait = 2;
}
function finish() { if (job) { const j = job; job = null; drain(j.work); j.end?.(); } if (fig && app.dirty) { const d = app.dirty; app.dirty = null; app.neural.stop(); fig.apply(app.o, d === 'color' ? 'color' : 'all'); look(); } }
function look() { if (!free) { const v = view; view = ''; setView(v); } }
function clean(x) { if (!x || typeof x !== 'object') throw new Error('These settings could not be read.'); const o = { ...MIRA, outline: true }; for (const k in MIRA) if (typeof x[k] === typeof MIRA[k] && (typeof x[k] !== 'number' || (Number.isFinite(x[k]) && (k === 'height' ? x[k] >= 150 && x[k] <= 185 : k === 'eyeTilt' || k === 'bustSway' ? Math.abs(x[k]) <= 2 : k === 'bust' ? x[k] >= 0 && x[k] <= 2.5 : k === 'soleHeight' ? x[k] >= 0 && x[k] <= 4 : MIRA[k] === 0 ? x[k] >= 0 && x[k] <= 1 : x[k] >= 0.4 && x[k] <= 2.5))) && (!/^#/.test(MIRA[k]) || /^#[0-9a-f]{6}$/i.test(x[k]))) o[k] = x[k]; o.shape = tables(x.shape); return o; }
// a girl's own outline: only short tables of sane numbers
function tables(s) { if (!s || typeof s !== 'object') return null; const ok = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, t = {}; if (ok(s.skull, 0.5, 1.5)) t.skull = s.skull; if (ok(s.throat, 0.7, 1.4)) t.throat = s.throat; if (ok(s.gap, -0.03, 0.03)) t.gap = s.gap; if (ok(s.high, 0, 0.15)) t.high = s.high; for (const k of ['face', 'cover', 'body', 'skirt', 'hair']) if (Array.isArray(s[k]) && s[k].length > 1 && s[k].length < 40 && s[k].every((r, i) => Array.isArray(r) && r.length < 4 && r.length > 1 && ok(r[0], 0, 2) && (!i || r[0] > s[k][i - 1][0]) && r.slice(1).every((v) => ok(v, 0.4, 2.5)))) t[k] = s[k].map((r) => [...r]); if (Array.isArray(s.rise) && s.rise.length > 1 && s.rise.length < 20 && s.rise.every((r, i) => Array.isArray(r) && r.length === 2 && ok(r[0], 0, 2) && ok(r[1], -0.15, 0.15) && (!i || r[0] > s.rise[i - 1][0]))) t.rise = s.rise.map((r) => [...r]); if (s.look && typeof s.look === 'object') t.look = seen(s.look, ok); return Object.keys(t).length ? t : null; }
// the drawn features of her face: short lists of small numbers and one colour
function seen(l, ok) { const t = {}, near = (a, n, m = n) => Array.isArray(a) && a.length >= n && a.length <= m && a.every((v) => ok(v, -0.12, 0.12)); for (const k of ['brow', 'crease', 'wing', 'lash', 'lidTone', 'ridge']) if (Array.isArray(l[k]) && l[k].length === 3 && l[k].every((q) => near(q, 3))) t[k] = l[k].map((q) => [...q]); for (const [k, n, m] of [['mole', 2, 2], ['lens', 6, 6]]) if (near(l[k], n, m)) t[k] = [...l[k]]; for (const k of ['mouth', 'nose']) if (Array.isArray(l[k]) && l[k].length > 1 && l[k].length < 6 && l[k].every((v) => ok(v, -3, 3))) t[k] = [...l[k]]; if (ok(l.corner, -0.1, 3)) t.corner = l.corner; for (const k of ['mix', 'tone', 'ink', 'thin', 'neck', 'close']) if (ok(l[k], 0, 1)) t[k] = l[k]; if (/^#[0-9a-f]{6}$/i.test(l.low)) t.low = l.low; if (/^#[0-9a-f]{6}$/i.test(l.lidColor)) t.lidColor = l.lidColor; return t; }
async function give(name, ext, blob) { const filename = (name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'character') + '.' + ext, d = await window.claude?.use?.('downloads'); if (d && /^(glb|vrm)$/.test(ext)) { const { zip } = await import('./zip.js'); return d.save({ filename: filename.replace(/\.\w+$/, `-${ext}.zip`), data: zip(filename, new Uint8Array(await blob.arrayBuffer())) }); } if (d) return d.save({ filename, data: blob }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

function size() { const w = stage.clientWidth, h = stage.clientHeight; r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
const goal = { t: new THREE.Vector3(0, 0.86, 0), d: 4.4, on: 0 };
function setView(v) { if (v === view && goal.on === 0) return; view = v; const air = app.live.move === 'jump';      // a jump needs room above her
  const k = fig ? app.o.height / 166 * (fig.now.Head.y + 0.27 * app.o.head) / 1.698 : 1, y = v === 'face' && fig ? (fig.now.Head.y + 0.085) * app.o.height / 166 : (air ? 1.13 : 0.85) * k; goal.t.set(0, y, 0); const tall = v === 'face' ? 0.50 : (air ? 2.46 : 1.86) * k; goal.d = Math.max(tall, (v === 'face' ? 0.42 : 1.0) / cam.aspect) / (2 * Math.tan(LENS * Math.PI / 360)); goal.on = 1; }
new ResizeObserver(() => { size(); const v = view; view = ''; setView(v); }).observe(stage);
let free = false; ctl.addEventListener('start', () => { goal.on = 0; free = true; });

const change = new Change(); let clock = 0, last = 0, pose = null, blushNow = 0; const dir = new THREE.Vector3();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; if (fig) clock += dt;
  if (app.dirty && (job || $('busy').classList.contains('on')) && (fig || job)) { if (wait > 0) wait--; else { const f = job?.f || fig; job = null; f.shapeKey = f.hairKey = null; app.dirty = null; job = { f, work: dress(f), held: false }; } }      // someone else was picked meanwhile: start again with her
  else if (job && wait > 0) wait--;
  else if (job && spend(job.work, 24, (v) => { if (v === 'shape') job.held = true; tell(v); })) { job = null; look(); }
  if (!fig) { ctl.update(); const away = cam.position.distanceTo(ctl.target); scene.fog.near = away + 1.6; scene.fog.far = away + 8.6; place.frame(clock, 0, cam, away); r.render(scene, cam); return; }
  if (job?.held) return;      // half changed: the last picture stays
  if (!job && !app.dirty && wait >= 0 && --wait < 0) $('busy').classList.remove('on');
  if (app.dirty && !job && !$('busy').classList.contains('on')) finish();      // a slider: at once
  const o = { ...app.live, stance: app.o.stance, leg: fig.leg.thigh + fig.leg.shin }, t = still ?? clock; pose = still === null ? change.step(dt, o) : sample(app.live.move, still, o);
  // her head follows her eyes a little (gaze.js); turning it further tips it slightly
  const eyeDt = still === null ? dt : null, turn = gaze.turn(fig, cam, clock, eyeDt, app.live), x = { ...app.live.joints }; for (const [n, k] of [['Neck', 0.35], ['Head', 0.65]]) x[n] = [(x[n]?.[0] || 0) - turn[1] * k, (x[n]?.[1] || 0) + turn[0] * k, (x[n]?.[2] || 0) - (eyeDt === null ? 0 : turn[0] * 0.06)];
  applyPose(fig, pose, x); fig.seat(pose.seat || 0); fig.hold(pose.hold || 0); if (still === null || app.settle) for (let i = 0; i < (app.settle || 1); i++) fig.swing(still === null ? dt : 0.02, clock, { soft: app.live.soft, wind: app.live.wind * 3, flow: pose.flow });
  if (still === null && !job) app.neural.frame(fig, scene, dt, { flow: pose.flow, wind: app.live.wind });
  const eye = gaze.update(fig, eyeDt); shared.uLook.value.set(eye.x, eye.y);
  blushNow = face.update(fig, clock, still === null ? dt : null, { lid: eye.lid, wink: eye.blink, mood: app.live.mood, talk: app.live.talk, custom: app.live.custom, lids: app.o.lids, extra: app.live.mood === 'neutral' ? pose.mood : null }); shared.uBlush.value = blushNow;
  const went = pose.flow && still === null ? pose.flow * dt * (app.o.height / 166) : 0; if (went) path.offset.y = (path.offset.y - pose.flow * dt * (app.o.height / 166)) % 1; const lift = Math.min(pose.feet.L[1], pose.feet.R[1]); shadow.position.x = pose.root[0]; shadow.material.opacity = 1 - Math.min(0.6, lift * 4);
  if (goal.on) { const k = still === null ? 1 - Math.exp(-dt * 6) : 1; dir.copy(cam.position).sub(ctl.target); const d = dir.length() + (goal.d - dir.length()) * k; ctl.target.lerp(goal.t, k); cam.position.copy(ctl.target).add(dir.setLength(d)); if (Math.abs(d - goal.d) < 0.01 && ctl.target.distanceTo(goal.t) < 0.002) goal.on = 0; }
  ctl.update(); const away = cam.position.distanceTo(ctl.target); scene.fog.near = away + 1.6; scene.fog.far = away + 8.6; place.frame(t, went, cam, away); light.pace(t); light.update(fig.group, fig.bones, app.o.height / 100 + 0.12); r.render(scene, cam);
}
try { const s = localStorage.getItem(KEY); if (s && !q.has('fresh')) { app.o = clean(JSON.parse(s)); app.preset = ''; } } catch { /* unreadable: start from Mira */ }
try { const s = JSON.parse(localStorage.getItem(KEY + '-place')); if (q.has('place')) app.goTo(q.get('place')); else if (s && !q.has('fresh')) { if (s.fx >= 0 && s.fx <= 1.5) polish.uPolish.value = app.place.fx = s.fx; app.goTo(String(s.name), /^#[0-9a-f]{6}$/i.test(s.colour) ? s.colour : undefined); } } catch { /* unreadable: the studio */ }
if (q.has('preset') && PRESETS[q.get('preset')]) app.load(q.get('preset')); app.dirty = 'shape';
size(); cam.position.set(1.4, 1.15, 4.2); ctl.target.copy(goal.t); panel = new Panel(app);
busy(`Loading ${app.o.name}…`); r.setAnimationLoop(frame);
function enter(f) {
  fig = f; scene.add(fig.group); bones = new THREE.SkeletonHelper(fig.group); bones.material.depthTest = false; bones.material.vertexColors = false; bones.material.color = new THREE.Color(0xff2f7e); bones.material.linewidth = 2; bones.visible = panel.tab === 'Rig'; scene.add(bones); if (!free) { view = ''; setView(panel.tab === 'Face' || panel.tab === 'Hair' ? 'face' : 'body'); cam.position.copy(goal.t).add(new THREE.Vector3(0.30, PLACES[app.place.name].build ? 0.022 : 0.10, 0.95).setLength(goal.d)); ctl.target.copy(goal.t); goal.on = 0; }
  let off = q.get('neural') === '0'; try { off ||= !q.has('fresh') && localStorage.getItem('model-builder-neural') === '0'; } catch { /* not kept */ } if (!off) { app.neural.wake(); panel.refresh(); }
}
loadFigure('assets/models/mira.glb', (e) => tell(e.total ? e.loaded / e.total : 0)).then((f) => { app.dirty = null; job = { f, work: dress(f), held: true }; })
  .catch((e) => { console.error(e); const n = $('busy'); n.classList.add('bad'); n.querySelector('b').textContent = 'The model could not be loaded'; n.querySelector('small').textContent = 'Reload the page to try again.'; });
