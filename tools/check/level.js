// Front views turned level and scaled to the distance of her pupils, to lay beside a drawing: node tools/check/level.js <prefix> Petya Viv ... writes <prefix><name>.png and .json (the two pupils in it). Then level.py.
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 760, height: 480 } });
  await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready); const [o, ...who] = process.argv.slice(2);
  for (const g of who) {
    const [url, eyes] = await p.evaluate(async (g) => {
      const { row } = await import('./src/shape.js'); app.r.setAnimationLoop(null); app.load(g); app.still = 1; app.settle = 20; app.step({ yaw: 0, y: 1.5, d: 0.72 }); app.settle = 1; const f = app.fig, y = f.bones.Head.matrixWorld.elements[13] + 0.04; app.step({ yaw: 0, y, d: 0.72 });
      const k = f.o.head, R = f.rest.Head, s = f.o.shape, D = (0.034 + 0.0112 * f.o.eyes + (s?.gap || 0)) * (s?.face ? row(s.face, 1.4924) : 1), V = f.bones.Head.position.constructor, c = app.r.domElement;
      const at = (x) => { const v = new V(x * k, (1.4924 - R.y) * k, 0.09 * k).applyMatrix4(f.bones.Head.matrixWorld).project(app.cam); return [(v.x + 1) / 2 * c.width, (1 - v.y) / 2 * c.height]; }, eyes = [at(-D), at(D)];
      return [await new Promise((ok) => c.toBlob((x) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(x); })), eyes];
    }, g);
    fs.writeFileSync(`${o}${g}.png`, Buffer.from(url.split(',')[1], 'base64')); fs.writeFileSync(`${o}${g}.json`, JSON.stringify(eyes));
  }
  await b.close();
})();
