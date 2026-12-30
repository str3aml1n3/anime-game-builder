// Neural cloth on, one girl after the other through the page's own loop: node tools/check/switch.js <out.jpg> [port]. What a run of cloth gives back must never undo the clothes of the next girl
const { chromium } = require('playwright');
(async () => {
  const [out, port = 8130] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader'] }), p = await b.newPage({ viewport: { width: 300, height: 480 } }); let bad = 0;
  await p.goto(`http://127.0.0.1:${port}/?fresh&neural=0&preset=Dona`); await p.waitForFunction(() => window.app?.ready, null, { timeout: 60000 }); await p.evaluate(() => { app.neural.fixed = 2; app.neural.set(true); });
  const running = () => p.waitForFunction(() => app.neural.runs.length && app.neural.runs.every((r) => r.count > 1) || !app.neural.on, null, { timeout: 60000 }), shots = [];
  const rules = () => p.evaluate(() => Object.fromEntries(Object.entries(app.fig.parts).map(([n, m]) => [n, [...(m.material.uniforms.uHide?.value.toArray() || []), ...(m.material.uniforms.uClip?.value.toArray() || [])].join()])));
  await running();
  for (const o of [{ preset: 'Runner', o: { jacket: true, top: 'crop' } }, { preset: 'Celeste', o: {} }]) {
    await p.evaluate((s) => { app.load(s.preset); Object.assign(app.o, s.o); }, o); await p.waitForTimeout(500); await p.waitForFunction(() => !document.getElementById('busy').classList.contains('on') && !app.dirty, null, { timeout: 60000 }); await running(); await p.waitForTimeout(400);
    await p.evaluate(() => app.r.domElement.scrollIntoView()); shots.push((await p.screenshot({ clip: { x: 0, y: 0, width: 300, height: 270 } })).toString('base64')); const now = await p.evaluate(() => { app.neural.set(false); return 1; }) && await rules(); await p.evaluate(() => { const f = app.fig; f.shapeKey = f.hairKey = null; f.apply(app.o, 'all'); }); const want = await rules(), off = Object.keys(want).filter((n) => want[n] !== now[n]);
    console.log(off.length ? 'BAD ' : 'ok  ', o.preset, off.map((n) => `${n}: ${now[n]} instead of ${want[n]}`).join('; ')); if (off.length) bad = 1; if (o.preset !== 'Celeste') { await p.evaluate(() => app.neural.set(true)); await running(); }
  }
  const s = await b.newPage({ viewport: { width: 600, height: 270 } }); await s.setContent('<style>body{margin:0;display:flex}</style>' + shots.map((x) => `<img src="data:image/png;base64,${x}">`).join('')); await s.waitForTimeout(200); await s.screenshot({ path: out, type: 'jpeg', quality: 90 }); await b.close(); process.exitCode = bad;
})();
