// Hair traced lock by lock on the drawing, the way Mira's was: every lock is a table of points [x, y, half width, z] in millimetres on the finished head, x from the middle (+ = her left), y from the eyes.
// bring() takes them back to the base head (the reverse of snug() and of the girl's own shape), so any other face can wear them.
import { CAST } from './cast.js';
import { EYE, faceShape } from './shape.js';
import { snug } from './hair.js';

function bring(V, shape) {
  const on = (p) => faceShape(snug(p), shape, true);
  return ([x, y, w, z]) => { const t = V(x / 1000, EYE + y / 1000, z / 1000), p = t.clone(); for (let i = 0; i < 40; i++) { const q = on(p.clone()); p.add(t.clone().sub(q)); } const a = on(p.clone()), b = on(p.clone().add(V(0.004, 0, 0))); return { p, w: w / 1000 * 0.004 / Math.max(0.001, a.distanceTo(b)) }; };
}
// a lock from its table; n points along it
const traced = (k, own, rows, joints = 0, o = {}) => { const at = bring(k.V, CAST[own].shape), R = rows.map(at), n = o.n || Math.max(12, rows.length * 4); return k.lock(k.curve(R.map((r) => r.p), n), Math.max(...R.map((r) => r.w)), o.h || 0.007, joints, { ...o, ws: R.map((r) => r.w) }); };
// a sheet of n locks between traced edges (each a table with as many rows)
const sheet = (k, own, edges, n, out, o = {}) => { for (let i = 0; i < n; i++) { const u = i / (n - 1) * (edges.length - 1), e = Math.min(edges.length - 2, Math.floor(u)), f = u - e; out.push(traced(k, own, edges[e].map((r, j) => r.map((v, c) => v + (edges[e + 1][j][c] - v) * f)), 0, { ...o, seed: (o.seed || 0) + i * 0.7 })); } };

export function vivFront(k, out, L = 1) {
  const me = 'Viv', down = (y) => (y < -60 ? -60 + (y + 60) * L : y), hang = (rows, j, o) => out.push(traced(k, me, rows.map(([x, y, w, z]) => [x, down(y), w, z]), j, o));
  // the heavy sweep to her right: the edge over her brow, the outer line, and the side turned away
  sheet(k, me, [
    [[37, 88, 6, 98], [8, 69, 12, 113], [-28, 47, 13, 110], [-60, 25, 13, 88], [-78, -4, 13, 66], [-79, -36, 11, 54], [-68, -54, 4, 50]],
    [[36, 118, 9, 82], [-6, 112, 14, 96], [-52, 88, 15, 88], [-92, 56, 15, 60], [-107, 18, 14, 44], [-92, -30, 13, 40], [-62, -50, 5, 34]],
    [[32, 140, 9, 40], [-14, 136, 14, 40], [-64, 120, 17, 30], [-110, 74, 17, 16], [-122, 28, 16, 8], [-97, -24, 13, 14], [-44, -43, 7, -6]],
    [[26, 142, 9, -10], [-22, 134, 14, -20], [-72, 112, 18, -34], [-110, 64, 19, -48], [-112, 16, 18, -52], [-86, -30, 13, -44], [-38, -42, 9, -40]]], 8, out, { h: 0.008, seed: 0.2 });
  hang([[33, 84, 5, 107], [27, 112, 9, 93], [20, 136, 11, 60], [16, 145, 12, 14], [14, 140, 9, -34], [14, 112, 2, -66]], 0, { seed: 9.1, h: 0.006 });      // along the parting, over the roots
  // her left: from the parting back over the ear
  sheet(k, me, [
    [[37, 88, 5, 98], [56, 76, 9, 86], [73, 52, 10, 58], [84, 26, 10, 26], [92, 2, 9, -6], [86, -26, 7, -34]],
    [[38, 116, 8, 80], [66, 102, 12, 62], [90, 74, 13, 30], [98, 38, 13, 2], [96, 6, 11, -22], [82, -30, 8, -44]],
    [[34, 140, 9, 40], [66, 118, 13, 14], [90, 84, 17, -18], [98, 42, 18, -42], [90, 4, 16, -56], [70, -36, 10, -62]]], 6, out, { h: 0.007, seed: 5.3 });
  // to the front on her right: a dark one underneath, three on top that part at the ends
  hang([[-70, -20, 15, 44], [-68, -60, 21, 46], [-66, -105, 21, 52], [-72, -140, 17, 70], [-84, -168, 3, 92]], 3, { seed: 20, dull: true });
  hang([[-78, -14, 10, 44], [-82, -60, 13, 48], [-84, -105, 13, 54], [-98, -145, 15, 70], [-124, -180, 14, 96], [-146, -208, 8, 112], [-132, -236, 1, 124]], 4, { seed: 21 });
  hang([[-68, -16, 11, 52], [-68, -60, 14, 55], [-68, -105, 14, 60], [-80, -145, 16, 78], [-100, -182, 13, 104], [-116, -214, 6, 122], [-104, -238, 1, 130]], 4, { seed: 22.4 });
  hang([[-58, -18, 8, 58], [-53, -60, 12, 60], [-53, -105, 13, 64], [-60, -142, 13, 84], [-66, -168, 9, 102], [-52, -186, 5, 110], [-36, -178, 0.6, 114]], 4, { seed: 23.1 });
  // the thin one before her left ear, opening over the lapel
  hang([[58, 62, 3, 78], [66, 34, 6, 66], [66, 0, 7, 60], [64, -50, 7, 57], [64, -100, 7, 57], [68, -140, 9, 72], [80, -175, 10, 98], [84, -205, 4, 118], [74, -214, 0.6, 124]], 4, { seed: 26 });
  hang([[60, 58, 3, 74], [70, 30, 5, 60], [71, 0, 6, 54], [70, -50, 6, 52], [71, -100, 6, 54], [82, -145, 11, 68], [106, -182, 13, 94], [124, -210, 7, 112], [110, -240, 0.8, 128]], 4, { seed: 27.3 });
  hang([[62, 52, 3, 70], [73, 24, 4, 54], [74, -4, 5, 48], [73, -50, 5, 46], [76, -100, 6, 50], [92, -145, 8, 62], [120, -175, 7, 84], [144, -204, 1, 100]], 4, { seed: 28.6 });
}

// drawn back over the head and down to a knot behind her left ear, one broad band under all of it
function gathered(k, me, out, wide = 1, thick = 1) {
  const { over, lock } = k;
  for (let i = 0; i < 11; i++) { const t = i / 10; out.push(lock(over([[36 + 224 * t, 84, 0.004], [72 + 158 * t, 56, 0.002], [108 + 84 * t, 20, 0.012], [134 + 18 * t, -14, 0.010], [138, -34, 0.006]], 16), 0.0235, 0.008, 0, { seed: i, even: true })); }
  for (let i = 0; i < 8; i++) out.push(lock(over([[300 - i * 3, 62 - i * 11, 0.000], [250, 42 - i * 9, 0.006], [200, 8 - i * 5, 0.010], [148, -26 - i * 1.5, 0.006]], 18), 0.0210, 0.008, 0, { seed: i + 20, even: true }));
  out.push(traced(k, me, [[-74, -26, 5, 40], [-91, -34, 11, 10], [-88, -40, 13, -24], [-64, -46, 13, -62], [-20, -50, 13, -86], [30, -52, 12, -84], [66, -56, 6, -62]].map(([x, y, w, z]) => [x < 0 ? x * wide : x, y, w * thick, z]), 0, { seed: 33, h: 0.005 }));
}
// broad segments from where the hair goes in, round to the lower end
function bun(k, me, out, c, r, n = 10, turn = 0.7) {
  const mid = snug(bring(k.V, CAST[me].shape)([c[0], c[1], 1, c[2]]).p);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rows = []; for (let j = 0; j <= 6; j++) { const t = j / 6, e = (0.06 + 0.88 * t) * Math.PI, s = Math.sin(e), lean = 0.35 * Math.cos(e), x = Math.cos(a + t * turn) * s, z = Math.sin(a + t * turn) * s; rows.push([c[0] + r[0] * (x - lean * 0.6), c[1] + r[1] * Math.cos(e), (3 + 10 * s) * r[1] / 40, c[2] + r[2] * z]); } out.push(traced(k, me, rows, 0, { seed: 40 + i * 1.3, h: 0.007 + 0.002 * (i % 2), around: mid })); }
}
export function vivBack(k, out, ties, L = 1, vol = 1) { const s = 0.6 + 0.4 * vol; gathered(k, 'Viv', out); bun(k, 'Viv', out, [82, -76, -52], [28 * s, 40 * s, 30 * s]); }

export function petyaFront(k, out, L = 1) {
  const me = 'Petya', hang = (rows, j, o) => out.push(traced(k, me, rows.map(([x, y, w, z]) => [x, y < -40 ? -40 + (y + 40) * L : y, w, z]), j, o));
  // her right side, from the parting down to the jaw
  sheet(k, me, [
    [[3, 122, 5, 88], [-30, 108, 10, 82], [-58, 72, 10, 70], [-67, 30, 10, 62], [-68, -5, 10, 58], [-62, -38, 6, 54]],
    [[2, 132, 7, 50], [-42, 124, 13, 42], [-72, 90, 14, 28], [-82, 45, 13, 22], [-82, 0, 12, 24], [-70, -42, 7, 34]],
    [[0, 137, 7, 0], [-46, 128, 14, -20], [-76, 92, 16, -36], [-84, 44, 16, -48], [-80, 0, 15, -48], [-44, -42, 9, -40]]], 7, out, { h: 0.008, seed: 0.4 });
  // the fringe: seven pointed locks from the parting, the last one stands free of the forehead on her left
  for (const [i, b] of [
    [[4, 122, 4, 90], [-22, 104, 9, 92], [-46, 66, 11, 90], [-57, 36, 9, 85], [-60, 12, 2, 80]],
    [[5, 122, 4, 92], [-16, 100, 9, 99], [-36, 62, 11, 103], [-46, 38, 10, 101], [-51, 20, 3, 95]],
    [[6, 122, 4, 93], [-10, 98, 9, 104], [-25, 60, 11, 110], [-33, 32, 9, 108], [-38, 9, 0.8, 102]],
    [[7, 122, 4, 93], [-4, 96, 9, 107], [-13, 58, 11, 114], [-20, 32, 10, 112], [-24, 15, 3, 108]],
    [[8, 122, 4, 93], [2, 96, 8, 108], [-2, 56, 10, 115], [-6, 30, 9, 114], [-11, 9, 0.8, 109]],
    [[9, 122, 4, 93], [8, 96, 8, 108], [10, 58, 9, 115], [7, 32, 8, 114], [2, 13, 2, 110]],
    [[10, 122, 4, 93], [16, 98, 7, 107], [19, 66, 6, 114], [18, 38, 5.5, 113], [9, 14, 0.6, 110]]].entries()) out.push(traced(k, me, b, 0, { seed: 10 + i * 0.8, h: 0.006, n: 18 }));
  // her left: swept back over the ear
  sheet(k, me, [
    [[11, 122, 4, 93], [30, 100, 9, 96], [42, 68, 9, 95], [55, 42, 9, 80], [68, 22, 8, 52], [82, 8, 6, 12], [84, -14, 5, -28]],
    [[8, 133, 6, 56], [44, 117, 12, 54], [66, 84, 13, 44], [77, 48, 13, 22], [84, 22, 12, -8], [84, 0, 10, -30], [76, -28, 6, -46]],
    [[4, 137, 7, 0], [46, 124, 14, -6], [74, 88, 17, -22], [84, 46, 17, -40], [84, 12, 15, -50], [78, -16, 12, -56], [62, -40, 7, -62]]], 7, out, { h: 0.007, seed: 5.1 });
  hang([[5, 120, 4, 98], [2, 131, 9, 66], [0, 139, 11, 20], [-2, 132, 8, -30], [-2, 104, 2, -62]], 0, { seed: 9.4, h: 0.005 });
  // past her right cheek: two that end in one point, a fine one curling to the mouth, a stray one outside
  hang([[-76, 10, 9, 42], [-74, -30, 10, 46], [-67, -65, 10, 52], [-55, -95, 8, 62], [-42, -116, 5, 70], [-25, -130, 0.5, 76]], 3, { seed: 21 });
  hang([[-67, 10, 8, 56], [-63, -30, 9, 57], [-58, -62, 8, 60], [-49, -92, 6, 66], [-38, -114, 0.8, 71]], 3, { seed: 22.3 });
  hang([[-60, 18, 5, 76], [-59, -8, 4, 75], [-53, -32, 3, 76], [-43, -48, 2, 78], [-31, -54, 0.5, 80]], 0, { seed: 23.3, h: 0.004 });
  hang([[-86, 40, 2, 4], [-92, 0, 2.4, 16], [-88, -45, 2.2, 30], [-76, -82, 2, 44], [-60, -112, 0.5, 56]], 2, { seed: 24.3, h: 0.004 });
  hang([[46, 54, 3, 88], [56, 26, 4, 74], [60, -4, 4, 67], [61, -36, 3.2, 63], [58, -62, 0.5, 60]], 0, { seed: 26, h: 0.004 });
  // stray ends that stick out behind her ear
  for (const [i, b] of [[[80, 52, 2, -18], [92, 41, 3.4, -20], [101, 42, 2.6, -20], [105, 52, 0.5, -20]], [[82, 26, 2, -20], [93, 24, 3, -22], [103, 25, 2.4, -22], [104, 12, 0.5, -22]], [[80, -14, 2, -30], [90, -20, 2.6, -32], [100, -23, 2, -32], [109, -20, 0.5, -32]]].entries()) out.push(traced(k, me, b, 0, { seed: 30 + i, h: 0.004 }));
}
export function petyaBack(k, out, ties, L = 1, vol = 1) {
  const me = 'Petya', s = 0.6 + 0.4 * vol; gathered(k, me, out, 0.86, 0.72); bun(k, me, out, [70, -60, -52], [22 * s, 27 * s, 28 * s], 8, 1.3);
  for (const [i, b] of [[[76, -44, 7, -30], [90, -62, 7, -28], [84, -84, 5, -30], [72, -98, 0.6, -32]], [[66, -58, 8, -22], [74, -80, 7, -20], [62, -98, 4, -22], [46, -106, 0.6, -24]], [[74, -60, 8, -66], [86, -80, 7, -62], [80, -98, 4, -58], [66, -112, 0.6, -54]], [[60, -56, 8, -78], [70, -82, 7, -80], [60, -102, 4, -76], [44, -112, 0.6, -72]], [[84, -40, 5, -50], [97, -56, 5, -50], [96, -76, 3, -48], [86, -88, 0.5, -46]]].entries()) out.push(traced(k, me, b.map(([x, y, w, z]) => [x, y < -60 ? -60 + (y + 60) * L : y, w, z]), 2, { seed: 60 + i }));
}

export function yuzuFront(k, out, L = 1) {
  const me = 'Yuzuriha', hang = (rows, j, o) => out.push(traced(k, me, rows.map(([x, y, w, z]) => [x, y < -60 ? -60 + (y + 60) * L / 1.6 : y, w, z]), j, o)), flip = (e) => e.map(([x, y, w, z]) => [-x - 6 * Math.max(0, Math.min(1, (y - 60) / 60)), y, w, z]);
  const E = [
    [[-9, 126, 5, 88], [-26, 112, 10, 88], [-46, 70, 11, 84], [-64, 32, 9, 71], [-71, 0, 8, 62], [-71, -40, 9, 56]],
    [[-8, 135, 7, 50], [-46, 124, 13, 44], [-72, 90, 14, 30], [-84, 48, 13, 21], [-86, 0, 11, 18], [-80, -50, 9, 24]],
    [[-6, 139, 8, 0], [-46, 129, 14, -20], [-76, 94, 17, -38], [-86, 46, 18, -52], [-87, 0, 18, -58], [-82, -64, 16, -58]]];
  sheet(k, me, E, 7, out, { h: 0.008, seed: 0.3 }); sheet(k, me, E.map(flip), 7, out, { h: 0.008, seed: 5.2 });
  hang([[-5, 114, 3, 97], [-6, 126, 8, 84], [-6, 135, 11, 52], [-4, 139, 13, 14], [-4, 134, 10, -30], [-4, 104, 2, -64]], 0, { seed: 9.4, h: 0.005 });      // over the parting
  // the broad lock between her eyes: it ends in two points beside her nose
  hang([[-5, 126, 4, 88], [-12, 106, 10, 99], [-18, 72, 11, 103], [-17, 40, 9, 104], [-8, 10, 7, 105], [3, -8, 4, 104], [14, -20, 0.5, 102]], 0, { seed: 11, n: 26, h: 0.006 });
  hang([[-3, 126, 4, 88], [2, 106, 11, 101], [2, 72, 13, 106], [0, 40, 10, 107], [4, 12, 6, 107], [12, -8, 3.5, 105], [22, -21, 0.5, 103]], 0, { seed: 12.3, n: 26, h: 0.006 });
  // at the cheeks: two points on each side that turn in to her face
  hang([[-60, 34, 5, 78], [-64, 6, 7, 72], [-61, -20, 6, 71], [-51, -42, 3, 74], [-37, -53, 0.5, 78]], 0, { seed: 13 });
  hang([[-66, 14, 7, 68], [-69, -14, 8, 65], [-66, -40, 6, 64], [-58, -60, 3.5, 66], [-45, -72, 0.5, 70]], 0, { seed: 14.3 });
  hang([[60, 36, 5, 78], [65, 10, 7, 71], [63, -12, 6, 70], [55, -32, 3, 73], [42, -45, 0.5, 77]], 0, { seed: 15 });
  hang([[67, 14, 7, 67], [69, -14, 8, 64], [67, -46, 6, 63], [60, -72, 3.5, 64], [50, -92, 0.5, 68]], 0, { seed: 16.3 });
  // the long ones lie on the collar and curl outwards
  hang([[-74, 0, 8, 54], [-73, -60, 11, 54], [-69, -100, 11, 60], [-64, -135, 8, 76], [-66, -156, 6, 94], [-82, -172, 3.6, 106], [-106, -168, 0.5, 110]], 4, { seed: 21, n: 32 });
  hang([[-68, 0, 8, 60], [-64, -60, 9, 60], [-60, -100, 9, 66], [-59, -135, 6, 82], [-61, -160, 0.6, 98]], 3, { seed: 22.3 });
  hang([[74, 0, 8, 52], [72, -60, 11, 52], [71, -100, 11, 58], [66, -138, 8, 76], [71, -163, 6, 96], [92, -180, 3.6, 108], [124, -177, 0.5, 110]], 4, { seed: 23, n: 32 });
  hang([[70, 0, 8, 58], [66, -60, 9, 58], [62, -100, 9, 64], [61, -138, 6, 80], [66, -164, 0.6, 98]], 3, { seed: 24.3 });
  // beside the neck and behind the shoulders
  for (const s of [-1, 1]) for (const [i, b] of [[[82, 20, 11, 24], [83, -50, 13, 20], [81, -100, 10, 20], [82, -132, 0.6, 26]], [[86, 20, 14, 2], [88, -50, 16, -8], [90, -100, 15, -26], [98, -140, 14, -64], [106, -220, 13, -94], [114, -330, 10, -104], [118, -430, 0.8, -100]], [[86, 20, 15, -30], [86, -50, 17, -38], [88, -100, 17, -52], [92, -150, 16, -84], [98, -240, 15, -106], [108, -370, 11, -112], [112, -490, 0.8, -108]]].entries()) hang(b.map(([x, y, w, z]) => [s * x, y, w, z]), i ? 5 : 2, { seed: 30 + i * 1.3 + s, h: 0.009 });
  hang([[-88, 46, 4, -6], [-98, 6, 4.5, -2], [-98, -36, 4, 2], [-85, -73, 0.5, 8]], 2, { seed: 25.3 });      // one stands off on her right
}
// down to the knees: broad locks that spread behind the sleeves and end in points of their own
export function yuzuBack(k, out, ties, L = 1, vol = 1) {
  const { V, over, skull, lock, curve, rnd } = k, end = 1.36 - 0.68 * L, len = 1.45 - end;
  const fan = (n, o) => { for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, az = 180 - t * o.arc, b = Math.cos(t * Math.PI / 2), e = end + o.up + 0.10 * rnd(i + o.seed) * L, s = Math.sin(az * Math.PI / 180), at = (q) => 1.45 - (1.45 - e) * q, sway = 0.012 * (rnd(i * 3 + o.seed) - 0.5), W = o.wide;
    const pts = [...(o.top ? over([[az, 86, 0.004], [az, 60, 0.010 * vol], [az, 30, 0.015 * vol], [az, 0, 0.012 * vol]], 9) : [skull(az, 12, -0.012), skull(az, -4, -0.010)]), ...curve([V(s * 0.112, 1.45, -0.064 - 0.044 * b), V(s * 0.118 * W, at(0.16), -0.082 - 0.050 * b), V(s * 0.135 * W + sway, at(0.42), -0.104 - 0.044 * b), V(s * 0.174 * W - sway * 2, at(0.70), -0.112 - 0.034 * b), V(s * 0.196 * W + sway * 2, at(0.88), -0.110 - 0.032 * b), V(s * (0.196 + 0.02 * rnd(i)) * W - sway, e, -0.104 - 0.030 * b)], 20)], N = 8;
    out.push(lock(pts, o.w * vol, o.h, 5, { seed: i + o.seed, dull: o.dull, ws: Array.from({ length: N + 1 }, (_, j) => { const u = j / N; return o.w * vol * (u < 0.3 ? 0.62 + 0.38 * u / 0.3 : u < 0.72 ? 1 : 1 - ((u - 0.72) / 0.28) ** 1.6 * 0.97); }) })); } };
  fan(11, { arc: 84, w: 0.0300, h: 0.011, seed: 0, up: 0, wide: 1.16, top: true }); fan(8, { arc: 70, w: 0.0340, h: 0.010, seed: 60, up: 0.05, wide: 1.0, dull: true });
  k.tie(V(0, 1.668, -0.030), 0.024, 'gold', ties); ties.push({ bun: V(0, 1.694, -0.032), r: 0.030 * (0.6 + 0.4 * vol) });
}
