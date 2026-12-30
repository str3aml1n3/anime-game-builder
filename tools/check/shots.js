// Contact sheet: node tools/check/shots.js <out.jpg> '<json list of {o, live, yaw, still, face, w, h}>' (serve the repo root on 8130 first)
const { chromium } = require('playwright');
(async () => {
  const [out, spec, W = 340, H = 620] = process.argv.slice(2), list = JSON.parse(spec), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +W + 380, height: +H } });
  let bad = 0; p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); p.on('console', (m) => { if (m.type() === 'error' || /THREE\./.test(m.text())) { bad++; console.log(m.text().slice(0, 400)); } });
  await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready, null, { timeout: 25000 });
  await p.addStyleTag({ content: 'h1{display:none}' }); const shots = [];
  for (const s of list) {
    await p.evaluate((s) => { if (s.preset) app.load(s.preset); Object.assign(app.o, s.o || {}); app.dirty = 'shape'; if (s.place) app.goTo(s.place, s.colour); if (s.fx !== undefined) app.fx(s.fx); Object.assign(app.live, { move: 'idle', mood: 'neutral', talk: false, custom: {}, joints: {}, wind: 0 }, s.live || {}); app.still = s.still ?? 1; app.settle = 40; }, s);
    const png = await p.evaluate((s) => new Promise((ok) => { app.step(s); app.r.domElement.toBlob((x) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(x); }, 'image/jpeg', 0.9); }), s); shots.push(png);
  }
  const s = await b.newPage({ viewport: { width: W * Math.min(6, shots.length), height: H * Math.ceil(shots.length / 6) } }); await s.setContent('<style>body{margin:0;display:flex;flex-wrap:wrap}</style>' + shots.map((x) => `<img style="object-fit:contain" width=${W} height=${H} src="${x}">`).join('')); await s.waitForTimeout(300); await s.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close(); if (bad) process.exitCode = 1;
})();
