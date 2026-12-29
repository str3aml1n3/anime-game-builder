// The model in its rest pose, seen without perspective, on the same pixel grid as the drawings (768 x 1376, times `k`):
// node tools/check/match.js <out-prefix> [k] [settings json] -> <prefix>_front.png, _side.png, _back.png, _tq.png, on green (serve the repo root on 8130 first)
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [out, k = 2, set = '{}'] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 700, height: 420 } });
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready);
  const r = await p.evaluate(async ([k, set]) => {
    const THREE = await import('three'), { shared } = await import('./src/paint.js'); app.r.setAnimationLoop(null); Object.assign(app.o, { outline: false }, JSON.parse(set)); app.dirty = 'shape'; app.step({}); const f = app.fig; for (const n in f.bones) f.bones[n].quaternion.identity(); f.bones.Hips.position.copy(f.now.Hips); f.springs.reset(); f.skirt.reset(); for (const m of f.faces) m.morphTargetInfluences.fill(0); shared.uBlush.value = 0;
    const s = new THREE.Scene(); s.background = new THREE.Color('#00ff00'); s.add(f.group); f.group.scale.setScalar(1); f.group.updateMatrixWorld(true); const W = 768, H = 1376, M = { m: 1.66 / 1293, y0: 1350 }, r2 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r2.setSize(W * k, H * k); const out = {};
    for (const [n, yaw] of [['front', 0], ['side', Math.PI / 2], ['back', Math.PI], ['tq', 0.7]]) { const w = W * M.m / 2, c = new THREE.OrthographicCamera(-w, w, H * M.m / 2, -H * M.m / 2, 0.01, 20), cy = (M.y0 - H / 2) * M.m; c.position.set(Math.sin(yaw) * 1.8, cy, Math.cos(yaw) * 1.8); c.lookAt(0, cy, 0); r2.render(s, c); out[n] = r2.domElement.toDataURL('image/png'); } return out; }, [+k, set]);
  for (const n in r) fs.writeFileSync(`${out}_${n}.png`, Buffer.from(r[n].split(',')[1], 'base64')); await b.close();
})();
