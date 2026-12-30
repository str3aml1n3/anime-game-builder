// From one movement to the next: how far a standing foot slides, how suddenly anything moves, and a film strip.
// node tools/check/change.js <out.jpg> '<settings json>' <from,to,to…> [seconds each] [yaw] [y] [d] (serve the repo root on 8130 first). "all" instead of moves measures every pair, no pictures
const { chromium } = require('playwright');
(async () => {
  const [out, set = '{}', moves = 'idle,walk,idle', each = 1.6, yaw = 1.2, y = 0.85, d = 6] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 300, height: 420 } });
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready); await p.addStyleTag({ content: 'h1{display:none}' });
  const r = await p.evaluate(async ([set, moves, each, yaw, y, d]) => {
    const { preset, ...o } = JSON.parse(set), { applyPose, MOVES } = await import('./src/motion.js'), { Change } = await import('./src/change.js'); app.r.setAnimationLoop(null); if (preset) app.load(preset); Object.assign(app.o, o); app.dirty = 'shape'; app.still = 0; app.settle = 1; app.step({ yaw, y, d });
    const f = app.fig, dt = 1 / 60, V = f.bones.Hips.position.constructor, live = { ...app.live, leg: f.leg.thigh + f.leg.shin }, rows = [], shots = []; let clock = 0;
    const play = (list, film) => {
      const c = new Change(); let was = null, slide = 0, jerk = 0, at = '', way = { L: 0, R: 0 }; const n = Math.round(each * 60);
      list.forEach((move, m) => { for (let i = 0; i < n * (m ? 1 : 0.5); i++) {
        const q = c.step(dt, { ...live, move }); clock += dt; applyPose(f, q); f.seat(q.seat || 0); if (film) f.swing(dt, clock, { flow: q.flow, wind: 0.15 }); f.group.updateMatrixWorld(true);
        const now = { q, ...Object.fromEntries(['FootL', 'FootR', 'HandL', 'HandR', 'Head', 'Hips'].map((k) => [k, f.bones[k].getWorldPosition(new V()).divideScalar(f.group.scale.x)])) };
        if (was && m) for (const k in now) { if (k === 'q') continue; const s = k.slice(-1); let v = now[k].distanceTo(was[k]); if (v > jerk) { jerk = v; at = `${k} ${(i * dt).toFixed(2)} s`; } if (k.startsWith('Foot') && q.feet[s][1] < 0.003 && was.q.feet[s][1] < 0.003 && Math.abs(q.feet[s][3]) < 1 && Math.abs(was.q.feet[s][3]) < 1) { v = Math.hypot(now[k].x - was[k].x, now[k].z - was[k].z + (q.flow || 0) * dt); way[s] += v; slide = Math.max(slide, v); } }
        was = now; if (film && m && i % film === 0) { app.r.render(app.scene, app.cam); shots.push(app.r.domElement.toDataURL('image/jpeg', 0.9)); } } });
      rows.push([list.join(' > '), slide * 1000, (way.L + way.R) * 1000, jerk * 60, at]); };
    if (moves === 'all') for (const a of MOVES) for (const z of MOVES) { if (a !== z) play([a, z]); } else play(moves.split(','), 6); return { rows, shots }; }, [set, moves, +each, +yaw, +y, +d]);
  for (const [n, s, w, j, at] of r.rows) console.log(n.padEnd(18), 'slide', s.toFixed(1).padStart(5), 'mm a frame,', w.toFixed(0).padStart(4), 'mm in all | fastest', j.toFixed(1), 'm/s', at);
  if (r.shots.length) { const c = Math.min(12, r.shots.length), s = await b.newPage({ viewport: { width: 160 * c, height: 270 * Math.ceil(r.shots.length / c) } }); await s.setContent('<style>body{margin:0;display:flex;flex-wrap:wrap}</style>' + r.shots.map((x) => `<img width=160 height=270 style="object-fit:cover" src="${x}">`).join('')); await s.waitForTimeout(300); await s.screenshot({ path: out, type: 'jpeg', quality: 86 }); } await b.close();
})();
