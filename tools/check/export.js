// What a saved GLB looks like in a plain viewer: node tools/check/export.js <out.jpg> '<settings json>' [clip] (serve the repo root on 8130 first)
const { chromium } = require('playwright');
(async () => {
  const [out, set = '{}', clip = 'walk'] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 640 } });
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready);
  const png = await p.evaluate(async ([set, clip]) => {
    const { preset, ...o } = JSON.parse(set), THREE = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { exportGLB } = await import('./src/exporter.js'); app.r.setAnimationLoop(null); if (preset) app.load(preset); Object.assign(app.o, o); app.dirty = 'shape'; app.step({});
    const g = await new GLTFLoader().parseAsync(await exportGLB(app.fig, app.r, { ...app.live, name: 'x' }), ''), s = new THREE.Scene(), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), cam = new THREE.PerspectiveCamera(22, 400 / 640, 0.1, 20), mix = new THREE.AnimationMixer(g.scene); s.background = new THREE.Color('#9fd3e0'); s.add(g.scene); g.scene.traverse((m) => { m.frustumCulled = false; }); r.setSize(1600, 640); r.setScissorTest(true);
    [[0.2, 0.9, 4.9, 0], [2.6, 0.9, 4.9, 0], [3.14, 1.15, 2.4, 0], [0.5, 1.0, 3, 1]].forEach(([yaw, y, d, play], i) => { if (play) { mix.clipAction(THREE.AnimationClip.findByName(g.animations, clip)).play(); mix.update(0.3); } cam.position.set(Math.sin(yaw) * d, y, Math.cos(yaw) * d); cam.lookAt(0, y, 0); r.setViewport(i * 400, 0, 400, 640); r.setScissor(i * 400, 0, 400, 640); r.render(s, cam); });
    return r.domElement.toDataURL('image/jpeg', 0.92); }, [set, clip]);
  require('fs').writeFileSync(out, Buffer.from(png.split(',')[1], 'base64')); await b.close();
})();
