#!/usr/bin/env python3
"""Blink, talk and smile movements of Google's GNM Head, carried over to Mira's drawn face (Dec 24, a test).

  git clone --depth 1 https://github.com/xrblocks/assets-gnm <dir>       (Apache 2.0; Google's web copy of GNM Head, 35 MB, not kept here)
  python3 tools/model3d/gnm_face.py <dir> tools/model3d/mira/gnm_face.npz [check.jpg]

GNM never lends its shape, only how far each spot of a face moves. Matching features (lid edges, brows, nose, lips, jaw) give
a smooth warp between Mira's front drawing and GNM's front view; a spot of hers is looked up on GNM, moved there by GNM's
expression, and warped back. So GNM's narrow eye closing becomes her tall eye closing, along her own lower lid.
The result is one field (dx right, dr down, dz forward, drawing pixels) per movement, for the front view's rows 140-264 and
columns 318-450 at 2x. The mouth has two fields, one for each side of the lip line.
"""
import json, struct, sys
import numpy as np, numba
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator

def container(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[8:12])[0]; h = json.loads(b[12:12 + n])
    return h['meta'], {s['name']: np.frombuffer(b, s['dtype'], s['byteLength'] // np.dtype(s['dtype']).itemsize, 12 + n + s['offset']) for s in h['sections']}

# ------------------------------------------------------------ Mira's features in her front drawing, as redrawn sharp in hunyuan/front4x.png (column, row)
UP = np.array([(403, 183.5), (406, 180.3), (410, 178.3), (415, 177.2), (420, 177), (425, 177.9), (429, 179.7), (433, 182), (437, 185)])      # under the upper lashes
LOW = np.array([(403, 183.5), (404, 189), (406.5, 194), (410, 196.6), (415, 197.2), (421, 197.2), (426, 196.6), (431, 193.4), (434.5, 188.8), (437, 185)])
LIPS = np.array([(371, 226.8), (374, 228.1), (378, 229.3), (384, 230), (390, 229.3), (394, 228.1), (397, 226.8)])
mirror = lambda p: np.stack([768 - p[:, 0], p[:, 1]], 1)
ROWS, COLS, UPS = (140, 264), (318, 450), 2

if __name__ == '__main__':
    D, OUT = sys.argv[1:3]; M, S = container(D + '/gnm_head_web.bin'); m, s = container(D + '/gnm_samplers_web.bin')
    T, F = S['template'].reshape(-1, 3).astype(float), S['triangles'].reshape(-1, 3).astype(np.int64)
    basis, scale = S['expression_basis'].reshape(383, -1).astype(np.float32), S['expression_scales']
    def codes(name):
        """The sampler's average face for a class, as expression coefficients."""
        x = np.zeros(84, np.float32); x[64 + m['expression']['labels'].index(name)] = 1
        for l in m['expression']['layers']:
            x = x @ s[l['weights']].reshape(l['inputDim'], l['outputDim']) + s[l['bias']]; x = np.maximum(x, 0) if l['activation'] == 'relu' else x
        return x
    EYE_L, EYE_R, MOUTH = slice(0, 100), slice(100, 200), slice(200, 350)
    def move(name, *regions, k=1.0):
        c = np.zeros(383, np.float32); e = codes(name)
        for r in regions: c[r] = e[r]
        return k * ((c * scale) @ basis).reshape(-1, 3).astype(float)
    # ------------------------------------------------------------ GNM seen from the front: which triangle shows at each pixel
    K, x0, y0 = 5000., -0.13, 0.41; SH = (1750, 1300)                 # 0.2 mm per pixel
    @numba.njit
    def zbuffer(p, tri, h, w):
        ids = np.full((h, w), -1, np.int32); z = np.full((h, w), -1e9); bar = np.zeros((h, w, 3))
        for k in range(len(tri)):
            a, b, c = p[tri[k, 0]], p[tri[k, 1]], p[tri[k, 2]]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(d) < 1e-12: continue
            for y in range(max(0, int(min(a[1], b[1], c[1]))), min(h, int(max(a[1], b[1], c[1]) + 2))):
                for x in range(max(0, int(min(a[0], b[0], c[0]))), min(w, int(max(a[0], b[0], c[0]) + 2))):
                    u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / d; v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / d; q = 1 - u - v
                    if min(u, v, q) < -1e-6: continue
                    zz = u * a[2] + v * b[2] + q * c[2]
                    if zz > z[y, x]: z[y, x] = zz; ids[y, x] = k; bar[y, x, 0] = u; bar[y, x, 1] = v; bar[y, x, 2] = q
        return ids, bar
    scr = lambda v: np.stack([(v[:, 0] - x0) * K, (y0 - v[:, 1]) * K, v[:, 2] * K], 1)
    ids, bar = zbuffer(scr(T), F, *SH); comp = np.where(ids >= 0, S['component_id'][F[ids, 0]], 9); region = np.where(ids >= 0, S['region_id'][F[ids, 0]], 255)
    # ------------------------------------------------------------ matching features
    LI, LW = S['landmark_indices'].reshape(68, 3), S['landmark_weights'].reshape(68, 3); L = scr((T[LI] * LW[..., None]).sum(1))[:, :2]
    P, Q = [], []                                                       # Mira, GNM
    for part, sg in ((1, 1), (2, -1)):                                 # her left eye (right in the picture), her right eye
        y, x = np.nonzero(comp == part); a, b = (x.min(), x.max()) if sg > 0 else (x.max(), x.min())
        for edge, side in ((UP, np.min), (LOW, np.max)):
            for i in range(len(edge)):
                f = (edge[i, 0] - 403) / 34; g = a + (b - a) * f; near = np.abs(x - np.clip(g, min(a, b) + 6, max(a, b) - 6)) < 4
                yy = side(y[near]) if 0 < f < 1 else y[near].mean()
                if edge is LOW and f in (0, 1): continue
                P.append(edge[i] if sg > 0 else mirror(edge[[i]])[0]); Q.append((g, yy))
    lip = np.stack([L[60], (L[61] + L[67]) / 2, (L[62] + L[66]) / 2, (L[63] + L[65]) / 2, L[64]])
    pairs = [((371, 226.8), lip[0]), ((378, 229.3), lip[1]), ((384, 230), lip[2]), ((390, 229.3), lip[3]), ((397, 226.8), lip[4]), ((384, 224.8), L[51]), ((384, 235.3), L[57]),
             ((384, 181), L[27]), ((384, 204), L[30]), ((384, 213), L[33]), ((378, 212), L[31]), ((390, 212), L[35]), ((384, 257.5), L[8]), ((366, 250), L[6]), ((402, 250), L[10]),
             ((343, 235), L[4]), ((425, 235), L[12]), ((327, 188), L[0]), ((441, 188), L[16]), ((329, 161), L[17]), ((348, 157.5), L[19]), ((367, 161.5), L[21]), ((401, 161.5), L[22]), ((420, 157.5), L[24]), ((439, 161), L[26])]
    P, Q = np.array(P + [p for p, _ in pairs], float), np.array(Q + [q for _, q in pairs], float)
    there, back = RBFInterpolator(P, Q, smoothing=0.05), RBFInterpolator(Q, P, smoothing=0.05)
    # ------------------------------------------------------------ movements
    R, C = np.meshgrid(np.arange(ROWS[0], ROWS[1], 1 / UPS), np.arange(COLS[0], COLS[1], 1 / UPS), indexing='ij'); at = np.stack([C.ravel(), R.ravel()], 1); g = there(at); g0 = back(g)
    depth = np.median(np.linalg.norm(back(g[::97] + (0, 5)) - back(g[::97]), axis=1)) / 5     # forward has no drawing: the usual size ratio
    skin = comp == 0; under = lambda x: np.interp(x, LIPS[:, 0], LIPS[:, 1])
    def field(d, side=None):
        ok = skin.copy()
        if side == 'upper': ok &= region != 18                          # 17 upper lip, 18 lower lip: do not mix them at the line
        if side == 'lower': ok &= region != 17
        img = (d[F[ids]] * bar[..., None]).sum(2); i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); img = img[tuple(i)]
        q = np.stack([nd.map_coordinates(nd.gaussian_filter(img[..., k], 2.0), [g[:, 1], g[:, 0]], order=1, mode='nearest') for k in range(3)], 1) * K
        e = back(g + q[:, :2] * (1, -1)) - g0; return np.stack([e[:, 0], e[:, 1], q[:, 2] * depth], 1).reshape(*R.shape, 3).astype(np.float32)
    out = {}
    out['BlinkL'], out['BlinkR'] = [np.stack([field(d)] * 2) for d in (move('wink_left', EYE_L), move('wink_right', EYE_R))]
    for n, (cls, k) in dict(BrowUp=('surprise', 1.), BrowDown=('snarl', 1.), Open=('stretch_face', .9), Round=('funneler', 1.), Smile=('happy', 1.), Wide=('platysma', 1.)).items():
        if n[0] == 'B': out[n] = np.stack([field(move(cls, EYE_L, EYE_R, k=k))] * 2); continue
        d = move(cls, MOUTH, k=k); out[n] = np.stack([field(d, 'upper'), field(d, 'lower')])
    np.savez_compressed(OUT, **{k: v.astype(np.float16) for k, v in out.items()}); print('GNM px per drawing px %.2f' % (1 / depth), {k: (round(float(np.abs(v[..., 1]).max()), 1), round(float(np.abs(v[..., 2]).max()), 1)) for k, v in out.items()})
    if len(sys.argv) > 3:
        from PIL import Image, ImageDraw
        im = Image.open(__file__.rsplit('/', 1)[0] + '/mira/front.png').convert('RGB').crop((COLS[0], ROWS[0], COLS[1], ROWS[1])).resize((660, 620), 3); W = Image.new('RGB', (660 * 4, 620 * 2))
        for i, (n, v) in enumerate([('warp', None)] + list(out.items())):
            t = im.copy(); w = ImageDraw.Draw(t); st = 6
            pts = lambda f: np.stack([(C + (f[..., 0] if f is not None else 0) - COLS[0]) * 5, (R + (f[..., 1] if f is not None else 0) - ROWS[0]) * 5], -1)
            for h in range(2 if v is not None else 1):
                q = pts(None if v is None else v[h]); keep = (R < under(C)) if h == 0 else (R >= under(C)); keep |= v is None
                for a in range(0, q.shape[0], st):
                    for b in range(0, q.shape[1] - 1):
                        if keep[a, b] and keep[a, b + 1]: w.line([*q[a, b], *q[a, b + 1]], fill=(255, 0, 80) if h == 0 else (0, 90, 255))
                for b in range(0, q.shape[1], st):
                    for a in range(0, q.shape[0] - 1):
                        if keep[a, b] and keep[a + 1, b]: w.line([*q[a, b], *q[a + 1, b]], fill=(0, 140, 60))
            if v is None:
                for a, b in zip(P, back(Q)): w.ellipse([(a[0] - 318) * 5 - 3, (a[1] - 140) * 5 - 3, (a[0] - 318) * 5 + 3, (a[1] - 140) * 5 + 3], fill=(0, 0, 255))
            else:
                for e in (UP, LOW, mirror(UP), mirror(LOW)):
                    q = np.stack([e[:, 0] + nd.map_coordinates(v[0][..., 0].astype(float), [(e[:, 1] - 140) * 2, (e[:, 0] - 318) * 2], order=1), e[:, 1] + nd.map_coordinates(v[0][..., 1].astype(float), [(e[:, 1] - 140) * 2, (e[:, 0] - 318) * 2], order=1)], 1); w.line([(float((a - 318) * 5), float((b - 140) * 5)) for a, b in q], fill=(255, 160, 0), width=4)
            w.text((8, 8), n, fill=(255, 0, 0)); W.paste(t, (i % 4 * 660, i // 4 * 620))
        W.save(sys.argv[3], quality=88)
