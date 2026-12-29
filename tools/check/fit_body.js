// Fits a girl's body widths (shape.body in cast.js) to her drawing by measuring, not by eye: every row is made wider or narrower as long as the posed outline comes closer.
//   node tools/check/fit_body.js <folder> viv [rounds, 2]      prints the table and the score before and after; look at the result from all sides before using it.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); const [, , dir, g, rounds = 2] = process.argv, read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f)));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 200, height: 200 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.text().startsWith('fit') && console.log(m.text()));
  await p.goto(process.env.BASE || 'http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready, null, { timeout: 60000 }); await p.addScriptTag({ path: path.join(__dirname, 'outline_page.js') });
  const r = await p.evaluate(async ([g, L, pose, rounds]) => {
    const S = await LAB(L); app.load(g[0].toUpperCase() + g.slice(1)); S.apply({ outline: true }); S.settle(pose, 30); const shape = JSON.parse(JSON.stringify(app.o.shape)), T = shape.body, W = [1, 0, 0.5, 1, 1.5, 0.6];
    const run = () => { app.o.shape = JSON.parse(JSON.stringify(shape)); app.fig.apply(app.o, 'all'); S.settle(pose, 6); return S.eval(pose, W); }; let best = run(); const first = best; console.log('fit start', JSON.stringify(best));
    let step = 0.06; for (let n = 0; n < rounds; n++, step *= 0.5) { for (let i = 0; i < T.length; i += 2) { const keep = T.map((r) => [...r]); for (const s of [1, -1]) { T.forEach((r, j) => { const w = Math.max(0, 1 - Math.abs(j - i) / 2); r[1] = keep[j][1] * (1 + s * step * w); r[2] = keep[j][2] * (1 + s * step * w); }); const e = run(); if (e.loss < best.loss - 0.0008) { best = e; break; } T.forEach((r, j) => { r[1] = keep[j][1]; r[2] = keep[j][2]; }); } } console.log('fit round', n + 1, JSON.stringify(best)); }
    return { first, best, body: T.map((r) => r.map((v) => +v.toFixed(3))) }; }, [g, read('labels.json')[g], read('poses.json')[g], +rounds]);
  console.log(JSON.stringify(r)); await b.close(); })();
