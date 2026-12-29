// After every change of proportions: cloth that ended up in the skin, or too close to it, is lifted off again. The push of single points is
// spread over their neighbours, so the cloth swells there instead of getting dents. Sleeves are only fitted to arms and the torso to the torso.
const CELL = 0.02, at = (x) => Math.floor(x / CELL), id = (i, j, k) => (i + 200) * 1e6 + (j + 200) * 1e3 + k + 200;

export function skinGrid(shapes) {
  const G = new Map(); for (const s of shapes) { const p = s.pos.array, n = s.nor.array; for (let i = 0; i < s.part.length; i++) { const q = s.part[i]; if (q !== 'body' && q !== 'legL' && q !== 'legR') continue; const k = id(at(p[i * 3]), at(p[i * 3 + 1]), at(p[i * 3 + 2])); let a = G.get(k); if (!a) G.set(k, a = []); a.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2], s.arm[i] > 0.5 ? 1 : 0); } } return G;
}
// points of one garment welded by place, with their neighbours: made once
function weld(s) {
  const key = new Map(), of = new Int32Array(s.part.length), rep = [], p = s.p0; for (let i = 0; i < of.length; i++) { const k = `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`; if (!key.has(k)) { key.set(k, rep.length); rep.push(i); } of[i] = key.get(k); }
  const near = rep.map(() => new Set()), x = s.geos[0].index.array; for (let k = 0; k < x.length; k += 3) for (let c = 0; c < 3; c++) { const a = of[x[k + c]], b = of[x[k + (c + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } } return { of, rep, near: near.map((a) => [...a]) };
}
export function settle(s, G, gap) {
  const w = (s.weld ||= weld(s)), n = w.rep.length, P = s.pos.array, lock = s.geos[0].attributes.aLock?.array, M = new Float32Array(n * 3); let most = 0;
  const push = () => { let hits = 0; for (let v = 0; v < n; v++) { const i = w.rep[v]; if (lock?.[i * 2] === 2) continue; const x = P[i * 3] + M[v * 3], y = P[i * 3 + 1] + M[v * 3 + 1], z = P[i * 3 + 2] + M[v * 3 + 2], arm = s.arm[i] > 0.5 ? 1 : 0; let best = CELL * CELL, h = null, o = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const l = G.get(id(at(x) + a, at(y) + b, at(z) + c)); if (l) for (let q = 0; q < l.length; q += 7) { if (l[q + 6] !== arm) continue; const d = (l[q] - x) ** 2 + (l[q + 1] - y) ** 2 + (l[q + 2] - z) ** 2; if (d < best) { best = d; h = l; o = q; } } }
    if (!h) continue; const g = gap(i) - ((x - h[o]) * h[o + 3] + (y - h[o + 1]) * h[o + 4] + (z - h[o + 2]) * h[o + 5]); if (g > 1e-5) { hits++; most = Math.max(most, g); for (let c = 0; c < 3; c++) M[v * 3 + c] += h[o + 3 + c] * g; } } return hits; };
  for (let r = 0; r < 3; r++) { if (!push()) break; for (let k = 0; k < 3; k++) { const old = M.slice(); for (let v = 0; v < n; v++) { const L = w.near[v]; if (!L.length) continue; for (let c = 0; c < 3; c++) { let m = 0; for (const j of L) m += old[j * 3 + c]; M[v * 3 + c] += (m / L.length - M[v * 3 + c]) * 0.5; } } } } push();
  if (most) for (let i = 0; i < w.of.length; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] += M[w.of[i] * 3 + c]; return most;
}
