// The heads from several sides, with or without hair: node tools/check/heads.js <out.jpg> <hide hair: 0 or 1> 0,0.6,1.57,-1.2 Mizuha Petya ... (serve the repo root on 8130 first; about 10 s per character)
const { chromium } = require('playwright');
(async () => {
  const [out, hide, turns, ...who] = process.argv.slice(2), yaws = turns.split(',').map(Number), W = 400, H = 440, shots = [];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W + 320, height: H } });
  p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready, null, { timeout: 60000 }); await p.addStyleTag({ content: 'h1{display:none}' });
  for (const g of who) for (const yaw of yaws) shots.push(await p.evaluate(async ([g, yaw, hide]) => {
    app.still = 1; app.settle = 1; app.r.setAnimationLoop(null); if (window.last !== g) { app.load(g); window.last = g; app.settle = 40; } Object.assign(app.live, { move: 'idle', mood: 'neutral' }); app.fig.group.rotation.y = -yaw; app.step({ yaw: 0, y: 1.5, d: 0.72 }); app.settle = 14;      // she is turned, not the camera: a still picture's head looks at the camera, and every side view was 22 degrees off
    const y = app.fig.bones.Head.matrixWorld.elements[13] + 0.06, off = []; if (hide) app.fig.group.traverse((m) => { if (m.isMesh && m.visible && /^(cap|crown|fringe|loose|tail|lock|design|hair|pin|comb|tie|flower|$)/i.test(m.name.replace(/-line$/, ''))) { m.visible = false; off.push(m); } });
    app.step({ yaw: 0, y, d: 0.72 }); const url = await new Promise((ok) => app.r.domElement.toBlob((x) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(x); }, 'image/jpeg', 0.9)); for (const m of off) m.visible = true; return url; }, [g, yaw, hide === '1']));
  const s = await b.newPage({ viewport: { width: W * yaws.length, height: H * who.length } }); await s.setContent('<style>body{margin:0;display:flex;flex-wrap:wrap}</style>' + shots.map((x) => `<img width=${W} height=${H} style="object-fit:cover" src="${x}">`).join('')); await s.waitForTimeout(300); await s.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
})();
