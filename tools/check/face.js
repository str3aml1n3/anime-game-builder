// Her face (without hair) from the front, lined up with the drawing eye to eye, for face.py.   node tools/check/face.js <folder> <out> viv,petya
// <folder> is the one outline.js uses (project files, not in this repository). The page is served on 8130 (BASE).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [, , folder, out, ids] = process.argv, BASE = process.env.BASE || 'http://127.0.0.1:8130/';
const HAIR = /^(cap|crown|fringe|loose|tail|lock|design|hair|pin|comb|tie|flower|$)/i;
(async () => {
  fs.mkdirSync(out, { recursive: true }); const eyes = JSON.parse(fs.readFileSync(path.join(folder, 'eyes.json')));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 200, height: 200 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(BASE + '?fresh'); await p.waitForFunction(() => window.app?.ready, null, { timeout: 60000 }); await p.addScriptTag({ path: path.join(__dirname, 'outline_page.js') }); await p.evaluate(() => LAB(Array.from({ length: 700 }, () => new Array(700).fill(0))));
  const heads = {};
  for (const g of (ids ? ids.split(',') : Object.keys(eyes))) {
    const r = await p.evaluate(([g, re]) => { const HAIR = new RegExp(re, 'i'); app.load(g[0].toUpperCase() + g.slice(1)); S.apply({ outline: true }); const pose = { s: 3500 / app.o.head, x: 0, y: S.eyeY() - 0.012 * app.o.head, b: {} }; S.settle(pose, 40); S.draw(pose, 1, false); const all = S.r.domElement.toDataURL(), hid = [];
      app.fig.group.traverse((m) => { if (m.isMesh && m.visible && HAIR.test(m.name.replace(/-line$/, ''))) { m.visible = false; hid.push(m); } }); S.draw(pose, 1, false); const bare = S.r.domElement.toDataURL(); for (const m of hid) m.visible = true; return { all, bare, head: app.o.head }; }, [g, HAIR.source]);
    heads[g] = r.head; for (const k of ['all', 'bare']) fs.writeFileSync(path.join(out, `${g}_face_${k}.png`), Buffer.from(r[k].split(',')[1], 'base64'));
  }
  fs.writeFileSync(path.join(out, 'heads.json'), JSON.stringify(heads)); await b.close();
})();
