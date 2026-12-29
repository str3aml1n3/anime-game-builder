// Frames of a real, running movement (springs in time, not settled): node tools/check/motion.js <out.jpg> '<settings json>' <move> [yaw] [fps] [y] [d] (serve the repo root on 8130 first)
const { chromium } = require('playwright');
(async () => {
  const [out, set = '{}', move = 'run', yaw = 0.9, fps = 60, y = 0.75, d = 2.9] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 680, height: 420 } });
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready); await p.addStyleTag({ content: 'h1{display:none}' });
  const r = await p.evaluate(async ([set, move, yaw, fps, y, d]) => {
    const { preset, ...o } = JSON.parse(set), { sample, applyPose } = await import('./src/motion.js'); app.r.setAnimationLoop(null); if (preset) app.load(preset); Object.assign(app.o, o); app.dirty = 'shape'; app.still = 0; app.settle = 1; app.step({ yaw, y, d }); const f = app.fig, shots = []; let ms = 0, n = 0;
    for (let i = 0; i < fps * 2.6; i++) { const t = i / fps, q = sample(move, t, { ...app.live, leg: f.leg.thigh + f.leg.shin }); applyPose(f, q); const t0 = performance.now(); f.swing(1 / fps, t, { flow: q.flow, wind: 0.45 }); ms += performance.now() - t0; n++; if (i > fps * 1.4 && shots.length < 12 && i % Math.max(1, Math.round(fps / 15)) === 0) { app.r.render(app.scene, app.cam); shots.push(app.r.domElement.toDataURL('image/jpeg', 0.9)); } }
    return { shots, ms: ms / n }; }, [set, move, +yaw, +fps, +y, +d]);
  console.log(move, 'springs', r.ms.toFixed(2), 'ms a frame'); const s = await b.newPage({ viewport: { width: 1800, height: 840 } }); await s.setContent('<style>body{margin:0;display:flex;flex-wrap:wrap}</style>' + r.shots.map((x) => `<img width=300 height=420 src="${x}">`).join('')); await s.waitForTimeout(300); await s.screenshot({ path: out, type: 'jpeg', quality: 86 }); await b.close();
})();
