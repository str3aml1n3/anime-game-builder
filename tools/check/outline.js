// Traced-outline check: node tools/check/outline.js <folder> <out> [viv,petya,...] [rounds of pose fitting, 0] (serve the repo root on 8130 first; at most 3 characters at a time)
// The folder (not in this repository, the drawings are private) holds per character <id>.png = the drawing, <id>_L.png = its classes, and labels.json (classes at a quarter size: 0 nothing, 1 hair,
// 2 skin, 3 top, 4 bottom, 5 jacket, 6 not counted) and poses.json (view and joints that stand the model like the drawing). Then: python3 tools/check/outline.py <folder> <out> <ids>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [dir, out, ids = 'viv,petya,sonya', rounds = 0] = process.argv.slice(2), read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f))), labels = read('labels.json'), poses = read('poses.json');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  await Promise.all(ids.split(',').map(async (g) => {
    const p = await b.newPage({ viewport: { width: 200, height: 200 } }); p.on('pageerror', (e) => { console.log(g, 'ERR', e.message); process.exitCode = 1; });
    await p.goto('http://127.0.0.1:8130/?fresh'); await p.waitForFunction(() => window.app?.ready, null, { timeout: 60000 }); await p.addScriptTag({ path: path.join(__dirname, 'outline_page.js') });
    const r = await p.evaluate(async ([g, L, pose, rounds]) => {
      const S = await LAB(L), free = ['x', 'y', 'Hips.2', 'Spine.2', 'Chest.2', 'Neck.2', 'Head.2', 'UpperArmL.2', 'UpperArmR.2', 'LowerArmL.2', 'LowerArmR.2']; if (pose.fit) free.push('s'); app.load(g[0].toUpperCase() + g.slice(1)); S.apply({ outline: true }); S.settle(pose, 60); let best = S.eval(pose);
      const step = {}, at = (k) => { const [a, i] = k.split('.'); return i ? [(pose.b[a] ||= [0, 0, 0]), +i] : [pose, a]; }; for (const k of free) step[k] = k === 's' ? 4 : k.length < 2 ? 0.012 : 0.07;
      for (let n = 0; n < rounds; n++) for (const k of free) { const [o, i] = at(k), v = o[i]; let hit = false; for (const d of [step[k], -step[k]]) { o[i] = v + d; const e = S.eval(pose); if (e.loss < best.loss) { best = e; hit = true; break; } o[i] = v; } step[k] *= hit ? 1.3 : 0.55; }
      if (rounds) { S.settle(pose, 60); best = S.eval(pose); } S.draw(pose, 4, false); const pic = S.r.domElement.toDataURL('image/png'); S.draw(pose); return { best, pose, pic, cls: S.r.domElement.toDataURL('image/png') }; }, [g, labels[g], poses[g], +rounds]);
    fs.writeFileSync(path.join(out, g + '_model.png'), Buffer.from(r.pic.split(',')[1], 'base64')); fs.writeFileSync(path.join(out, g + '_classes.png'), Buffer.from(r.cls.split(',')[1], 'base64')); if (+rounds) fs.writeFileSync(path.join(out, g + '_pose.json'), JSON.stringify(r.pose));
    const N = ['', 'hair', 'skin', 'top', 'bottom', 'jacket']; console.log(g.padEnd(9), 'outline', r.best.out.toFixed(2), Object.entries(r.best.iou).map(([k, v]) => N[k] + ' ' + v.toFixed(2)).join(', '));
  }));
  await b.close();
})();
