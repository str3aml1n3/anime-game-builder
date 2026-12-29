#!/usr/bin/env python3
"""Mira as a 3D model measured from her Nano Banana drawings, normal maps and depth maps (Dec 24, a test: the game is 2D).

  python3 tools/model3d/maps_body.py tools/model3d/mira assets/models/mira_v6.glb      (pip: numpy scipy pillow numba fast-simplification)

The method of the Medieval Arena hero (front + back height fields that follow the normal maps, stay near the depth map,
meet on the outline and are as deep as the side view says), but part by part: her long hair fills the gaps between arms and
body in every drawing, so one field for the whole figure fuses into a blob. Parts: body (torso + arms, one skin; the hands
are the front view's line times the side view's outline, so the fingers are separate), head with ears, skirt, tulle, legs
with boots, crown, braces. Hair is not a height field: a cap on the skull plus locks swept along lines traced from the
drawings (fringe) or spread between the outlines of the side and back view (tail), each its own strip of the atlas.
Colours: a part's own pixels in the drawings; what is a pattern (hair, pleats, belt, tulle, boot cuffs, collar) is painted by
rule in the part's own coordinates, because pasted drawings smear wherever the surface turns away from the view.

Space while building: pixels of the 768x1376 drawings. x right in the front view (her left), y up from the soles, z toward
the way she faces; r = row, ZC - side view column = z. PX metres per pixel. Exported Y up, facing +Z.
Knees: hinge on x, thigh pitch NEGATIVE = forward, shin pitch POSITIVE = back (the VRoid base faces -Z: opposite signs).
"""
import json, os, struct, sys, time
import numpy as np
from PIL import Image
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import cg, spsolve
import fast_simplification, numba

D, OUT = sys.argv[1:3]
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
H, W, CX, ZC, SOLE = 1376, 768, 384, 385, 1350
PX = 1.66 / (SOLE - 57)
R, C = np.mgrid[0:H, 0:W].astype(np.float32); X = C - CX
rd = lambda n, m='RGB': np.asarray(Image.open(os.path.join(D, n + '.png')).convert(m), np.float32)

# ------------------------------------------------------------ the drawings
front, side, back = rd('front'), rd('side_a'), rd('back')      # _a: rows aligned with the front view (align_views.py)
nrm = lambda a: (lambda n: n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6))(a / 127.5 - 1)
NF, NB = nrm(rd('front_normal')), nrm(rd('back_normal'))
DF, DB = rd('front_depth', 'L'), rd('back_depth', 'L')
PAL = dict(bg=(255, 255, 255), hair=(255, 0, 0), face=(255, 255, 0), crown=(255, 128, 0), torso=(0, 255, 0), skirt=(0, 255, 255),
           armR=(0, 0, 255), armL=(255, 0, 255), legR=(0, 128, 0), legL=(0, 0, 128))
def parts(view, fg):
    """The flat part map as one mask per part; stray specks go to the part around them."""
    a = rd('seg_' + view + ('_a' if view == 'side' else '')); k = np.argmin([((a - np.array(c)) ** 2).sum(-1) for c in PAL.values()], 0); out = {}
    lab = np.zeros(k.shape, int)
    for i, n in enumerate(PAL):
        if not i: continue
        m = nd.binary_opening(k == i); l, q = nd.label(m)
        if q:
            s = nd.sum(m, l, range(1, q + 1)); m = np.isin(l, 1 + np.flatnonzero(s > 60))
        lab[m] = i
    near = nd.distance_transform_edt(lab == 0, return_distances=False, return_indices=True); lab = np.where(fg, lab[tuple(near)], 0)
    return {n: lab == i for i, n in enumerate(PAL)}
fgF = nd.binary_fill_holes(DF > 28) & (DF > 28); fgB = DB > 28
fgS = nd.binary_opening(side.min(-1) < 238) | (np.abs(rd('seg_side_a') - 255).max(-1) > 60)
F, S, B = parts('front', fgF), parts('side', fgS), parts('back', fgB)
# the back view turned to the front view's columns (her middle is column 394 there)
flip = lambda a, o=1, cv=0: nd.map_coordinates(a, [R, 394 - (C - CX)], order=o, cval=cv)
mir = lambda a: np.stack([flip(a[..., i], 1, 255) for i in range(3)], -1)
backM, BM = mir(back), {k: flip(v.astype(np.float32)) > 0.5 for k, v in B.items()}
NBM = mir((NB + 1) * 127.5) / 127.5 - 1; NBM[..., 0] *= -1     # x turned with it
DBM = flip(DB)

# ------------------------------------------------------------ small tools
def keys(k):
    """Row profile through hand-measured points {row: value}, smoothed."""
    r = sorted(k); return nd.gaussian_filter1d(np.interp(np.arange(H), r, [k[i] for i in r]), 3)
def runs(m, lo, hi, sm=2.5):
    """Left/right edge of a mask per row, rows lo..hi, smoothed and held beyond."""
    a, b = np.full(H, np.nan), np.full(H, np.nan)
    for r in range(lo, hi):
        x = np.flatnonzero(m[r])
        if len(x): a[r], b[r] = x[0], x[-1] + 1
    ok = np.isfinite(a); i = np.arange(H)
    return tuple(nd.gaussian_filter1d(np.interp(i, i[ok], nd.median_filter(v[ok], 5)), sm) for v in (a, b))
def dome(u, p):
    return np.clip(1 - np.abs(np.clip(u, -1, 1)) ** p, 0, 1) ** (1 / p)
def inflate(m):
    """Round thickness for a mask: z² solves a Poisson equation, so a strip gets a circular section."""
    ids = -np.ones(m.shape, int); n = int(m.sum()); ids[m] = np.arange(n); I, J = [], []
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
        q = np.roll(ids, d, ax)[m]; ok = q >= 0; I.append(np.flatnonzero(ok)); J.append(q[ok])
    A = sp.diags(np.full(n, 4.0)) - sp.csr_matrix((np.ones(sum(map(len, I))), (np.concatenate(I), np.concatenate(J))), shape=(n, n))
    h = np.zeros(m.shape, np.float32); h[m] = np.sqrt(np.maximum(spsolve(A.tocsc(), np.full(n, 2.0)), 0)); return h
def relief(m, z0, n, w=0.06, gain=1.0, clip=2.0):
    """The surface near z0 whose slopes follow the normal map n (z toward the viewer of that map)."""
    ids = -np.ones(m.shape, int); N = int(m.sum()); ids[m] = np.arange(N); nz = np.maximum(n[..., 2], 0.25)
    gx, gy = np.clip(-n[..., 0] / nz, -clip, clip), np.clip(n[..., 1] / nz, -clip, clip); I, J, V, rhs, k0 = [], [], [], [], 0
    for ax, g in ((1, gx), (0, gy)):
        a = (slice(None), slice(0, -1)) if ax else (slice(0, -1), slice(None)); b = (slice(None), slice(1, None)) if ax else (slice(1, None), slice(None))
        k = m[a] & m[b]; q = int(k.sum()); e = (g[a] + g[b])[k] / 2; dz = (z0[b] - z0[a])[k]
        # only the detail of the drawn slopes: their large-scale part is less sure than the measured form
        d = np.zeros(m.shape, np.float32); d[a][k] = e * gain - dz; low = nd.gaussian_filter(d, 14) / np.maximum(nd.gaussian_filter(np.pad(k, ((0, m.shape[0] - k.shape[0]), (0, m.shape[1] - k.shape[1]))).astype(np.float32), 14), 1e-3)
        t = np.where(np.abs(dz) > 4, 0, (d - low)[a][k]); i = np.arange(k0, k0 + q); k0 += q
        I += [i, i]; J += [ids[b][k], ids[a][k]]; V += [np.ones(q), -np.ones(q)]; rhs.append(t)
    I.append(np.arange(k0, k0 + N)); J.append(np.arange(N)); V.append(np.full(N, w)); rhs.append(np.zeros(N))
    A = sp.csr_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(k0 + N, N)); K = (A.T @ A).tocsr()
    s, _ = cg(K, A.T @ np.concatenate(rhs), rtol=1e-4, maxiter=600, M=sp.diags(1 / K.diagonal())); z = z0.copy(); z[m] += np.clip(s, -14, 14); return z
def sd(m):
    return nd.gaussian_filter(nd.distance_transform_edt(~m) - nd.distance_transform_edt(m), 0.8)

class Grid:
    """A box of space: rows r0..r1, columns c0..c1 of the front view, z z0..z1, one sample every s pixels."""
    def __init__(g, r0, r1, c0, c1, z0, z1, s):
        g.s, g.r, g.c, g.z = s, np.arange(r1, r0, -s, dtype=np.float32), np.arange(c0, c1, s, dtype=np.float32), np.arange(z0, z1, s, dtype=np.float32)
        g.at = np.meshgrid(g.r, g.c, indexing='ij')
    def look(g, a, o=1, m='nearest'): return nd.map_coordinates(np.asarray(a, np.float32), g.at, order=o, mode=m)
    def slab(g, m, zf, zb):
        """Distance-like field (negative inside) of what lies between two height fields within a mask."""
        near = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
        a, b, d = g.look(zf[tuple(near)]), g.look(zb[tuple(near)]), g.look(sd(m))
        st = lambda q: np.sqrt(1 + np.minimum(sum(k ** 2 for k in np.gradient(q, g.s)), 9))
        return np.maximum(np.maximum((g.z - a[..., None]) / st(a)[..., None], (b[..., None] - g.z) / st(b)[..., None]), d[..., None]).astype(np.float32)
    def sideways(g, m):
        """Field of a side-view mask, the same for every column."""
        rr, zz = np.meshgrid(g.r, ZC - g.z, indexing='ij'); return nd.map_coordinates(sd(m).astype(np.float32), [rr, zz], order=1, mode='nearest')[:, None, :]
def smin(a, b, k): 
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def nets(f, lo, step):
    """Zero surface of a field as triangles (naive surface nets; from medieval-arena tools/hero_maps.py)."""
    n = f.shape; s = f < 0; corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    at = lambda g, c: g[c[0]:n[0] - 1 + c[0], c[1]:n[1] - 1 + c[1], c[2]:n[2] - 1 + c[2]]
    cnt = sum(at(s, c).astype(np.int8) for c in corner); cells = np.argwhere((cnt > 0) & (cnt < 8))
    ids = np.full([m - 1 for m in n], -1, np.int32); ids[tuple(cells.T)] = np.arange(len(cells))
    tot = np.zeros((len(cells), 3), np.float32); num = np.zeros(len(cells), np.float32)
    for c in corner:
        for d in range(3):
            if not c[d]:
                e = list(c); e[d] = 1; fa = f[tuple((cells + c).T)]; fb = f[tuple((cells + e).T)]; m = (fa < 0) != (fb < 0)
                q = np.tile(np.array(c, np.float32), (len(cells), 1)); q[:, d] = np.where(m, fa / np.where(m, fa - fb, 1), 0); tot += q * m[:, None]; num += m
    faces = []
    for d in range(3):
        U, V = np.eye(3, dtype=int)[(d + 1) % 3], np.eye(3, dtype=int)[(d + 2) % 3]
        a = [slice(1, -1)] * 3; a[d] = slice(0, n[d] - 1); b = list(a); b[d] = slice(1, n[d])
        o = np.ones(3, int); o[d] = 0; e = np.argwhere(s[tuple(a)] != s[tuple(b)]) + o; ins = s[tuple(e.T)]
        q = np.stack([ids[tuple((e - U - V).T)], ids[tuple((e - V).T)], ids[tuple(e.T)], ids[tuple((e - U).T)]], 1)
        q[~ins] = q[~ins][:, ::-1]; faces.append(q)
    q = np.concatenate(faces); return (cells + tot / num[:, None]) * step + np.array(lo), np.concatenate([q[:, :3], q[:, [0, 2, 3]]])

def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros((len(v), 3))
    for k in range(3):
        for a in range(3): n[:, a] += np.bincount(f[:, k], fn[:, a], len(v))
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def weld(v, n):
    """One normal for vertices in the same place (the two sides of the lip line)."""
    _, i = np.unique(np.round(v, 3), axis=0, return_inverse=True); i = i.ravel(); s = np.stack([np.bincount(i, n[:, k]) for k in range(3)], 1)[i]; return s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)

def thin(v, t, tris):
    v, t = v.astype(np.float32), t.astype(np.int32)
    for _ in range(6):                    # it stops short of the target on such even meshes: go on until it is there
        if len(t) <= tris * 1.05: break
        v, t = fast_simplification.simplify(v, t, target_reduction=float(1 - tris / len(t)), agg=7); t = t.astype(np.int32)
    return v, t

def surface(g, f, tris, smooth=8, keep=400):
    """Field → smoothed, thinned mesh in (x, y, z) pixels. `keep`: drop loose crumbs under so many vertices."""
    f = nd.gaussian_filter(np.clip(f, -4 * g.s, 4 * g.s), 0.6)
    v, t = nets(np.pad(f.transpose(1, 0, 2), 1, constant_values=g.s), (g.c[0] - CX - g.s, SOLE - g.r[0] - g.s, g.z[0] - g.s), g.s)
    A = sp.coo_matrix((np.ones(len(t) * 3), (t.ravel(), np.roll(t, 1, 1).ravel())), shape=(len(v),) * 2); A = ((A + A.T) > 0).astype(np.float32).tocsr()
    k, lab = sp.csgraph.connected_components(A); big = np.bincount(lab) >= keep; ok = big[lab]
    ren = np.cumsum(ok) - 1; t = ren[t[ok[t[:, 0]]]]; v = v[ok]; A = A[ok][:, ok]; A = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
    for _ in range(smooth):
        v = v + 0.5 * (A @ v - v); v = v - 0.52 * (A @ v - v)
    if len(t) > tris: v, t = thin(v, t, tris)
    return v.astype(np.float64), t

def fill(img, ok, shrink=3, rowwise=1.0):
    """An image where every pixel outside `ok` has the colour of the nearest one inside; rowwise > 1 prefers the same row."""
    m = nd.binary_erosion(ok, iterations=shrink) if shrink else ok
    if not m.any(): m = ok
    q = nd.distance_transform_edt(~m, sampling=(rowwise, 1), return_distances=False, return_indices=True); out = img[tuple(q)]
    far = nd.distance_transform_edt(~m)[..., None]
    for sg, d0 in ((2.0, 0), (6.0, 7)):
        k = (3.0 / rowwise * sg / 2, sg) if rowwise > 1 else sg; a = np.clip((far - d0) / 5, 0, 1); out = out * (1 - a) + a * np.stack([nd.gaussian_filter(out[..., i], k) for i in range(3)], -1)
    return out
def soft(img, ok, shrink=2):
    """Like fill, but what is missing melts together from all sides (for skin and gloves: no blocks, no streaks)."""
    ok = nd.binary_erosion(ok, iterations=shrink).astype(np.float32); out = None; q = 8     # wide blurs on an eighth of the size
    small = np.concatenate([img * ok[..., None], ok[..., None]], -1); small = small.reshape(H // q, q, W // q, q, 4).mean((1, 3)); at_ = np.array([(R - 3.5) / q, (C - 3.5) / q])
    for sg in (90, 40, 18, 8, 3.5, 1.5):
        if sg > 8: l = np.stack([nd.map_coordinates(nd.gaussian_filter(small[..., i], sg / q), at_, order=1, mode='nearest') for i in range(4)], -1)
        else: l = np.stack([nd.gaussian_filter(a, sg) for a in (*np.moveaxis(img * ok[..., None], -1, 0), ok)], -1)
        val = l[..., :3] / np.maximum(l[..., 3:], 1e-5); w = np.clip(l[..., 3:] * 5, 0, 1); out = val if out is None else out * (1 - w) + val * w
    k = nd.gaussian_filter(ok, 1.0)[..., None]; k = np.clip(k * 2 - 1, 0, 1); return out * (1 - k) + img * k
SKIN = np.array([252, 229, 218.])
pick = lambda im, r, c: np.stack([nd.map_coordinates(im[..., i], [r, c], order=1, mode='nearest') for i in range(3)], 1)
def blend(p, n, looks, sharp=4):
    """looks: (weight per point, image, row, column)"""
    w = np.stack([np.maximum(q[0], 1e-4) ** sharp for q in looks], 1); w /= w.sum(1, keepdims=True)
    return sum(w[:, [i]] * pick(im, r, c) for i, (_, im, r, c) in enumerate(looks))
PARTS = []
def part(name, make):
    if ONLY and name not in ONLY: return
    t0 = time.time(); v, t, colour, weights, *at = make(); PARTS.append((name, v, t, colour, weights, *(at + [None, None])[:2])); print(f'{name:9s} {len(v):6d} verts {len(t):6d} tris {time.time() - t0:.0f} s', flush=True)

GOLD = np.array([[112, 72, 30], [150, 104, 38], [194, 148, 62], [234, 198, 110], [255, 242, 200.]])
def gold(k):
    """Cel-painted gold: k 0 (dark rim) .. 4 (glint), in steps with narrow soft edges."""
    k = np.clip(np.asarray(k, float), 0, 4); i = np.floor(k); f = np.clip((k - i - 0.5) / 0.12 + 0.5, 0, 1); q = i + f; a = np.clip(np.floor(q), 0, 3).astype(int); f = (q - a)[:, None]; return GOLD[a] * (1 - f) + GOLD[a + 1] * f
class Bits:
    """Small ornaments collected into one part: faceted charms and tubes, each carried by one bone."""
    def __init__(s): s.v, s.t, s.a, s.w, s.n = [], [], [], [], 0
    def put(s, v, t, a, bone): w = np.zeros((len(v), len(BN))); w[:, BN.index(bone)] = 1; s.v.append(v); s.t.append(t + s.n); s.a.append(a); s.w.append(w); s.n += len(v)
    def charm(s, P, at, face, h, bone, up=(0, 1, 0), base=0.0, rim=0.9):
        """A star or drop: outline P (x right, y up, seen from the front) raised to a peak of height h, facing `face`."""
        f = np.array(face, float); f /= np.linalg.norm(f); ex = np.cross(up, f); ex /= np.linalg.norm(ex); ey = np.cross(f, ex); P = np.array(P, float); n = len(P); at = np.array(at, float); area = ((P * np.roll(P, -1, 0)[:, ::-1]) @ [1, -1]).sum(); P = P if area > 0 else P[::-1]
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; q = np.array([[*a, base], [*b, base], [0, 0, base + h]]); m = (a + b) / 2; L = np.linalg.norm(b - a); d = abs(a[0] * b[1] - a[1] * b[0]) / L; tone = 2.0 + 1.0 * np.sign(m[1] * 0.8 - m[0] * 0.55) * (abs(m[1] * 0.8 - m[0] * 0.55) > 0.12 * np.linalg.norm(m)) + 0.5 * (m[0] < 0) + 0.3
            q = at + q @ np.stack([ex, ey, f]); s.put(q, np.array([[0, 1, 2]]), np.array([[tone, 0, rim], [tone, 0, rim], [tone, d, rim]]), bone); r_ = at + np.array([[*a, base], [*b, base], [*b, base - 3], [*a, base - 3]]) @ np.stack([ex, ey, f]); s.put(r_, np.array([[1, 0, 3], [1, 3, 2]]), np.array([[0.4, 9, rim]] * 4), bone)
    def tube(s, pts, r, bone, n=None, nr=8, closed=False, smooth=0.0):
        pts = np.array(pts, float); r = np.broadcast_to(np.asarray(r, float), len(pts)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; n = n or max(2, int(d[-1] / 2.2)); q = np.linspace(0, d[-1], n); P = np.stack([np.interp(q, d, pts[:, i]) for i in range(3)], 1); rr = np.interp(q, d, r)
        if smooth: e = P[[0, -1]].copy(); P = nd.gaussian_filter1d(P, smooth, axis=0, mode='nearest'); P[[0, -1]] = e
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); A = np.cross(T, [0, 0, 1.0]); A /= np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-6); B = np.cross(T, A); ph = np.arange(nr) / nr * 2 * np.pi
        V = P[:, None] + (A[:, None] * np.cos(ph)[None, :, None] + B[:, None] * np.sin(ph)[None, :, None]) * rr[:, None, None]; i, j = np.meshgrid(np.arange(n - 1), np.arange(nr), indexing='ij'); a, b, c, e = i * nr + j, i * nr + (j + 1) % nr, (i + 1) * nr + j, (i + 1) * nr + (j + 1) % nr
        t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, e, c], -1).reshape(-1, 3)]); v = V.reshape(-1, 3)
        if ((v - np.repeat(P, nr, 0)) * normals(v, t)).sum() < 0: t = t[:, ::-1]
        v = np.concatenate([v, P[[0]] - T[[0]] * rr[0] * 0.6, P[[-1]] + T[[-1]] * rr[-1] * 0.6]); k = np.arange(nr); m = n * nr; caps_ = np.concatenate([np.stack([k * 0 + m, k, (k + 1) % nr], 1), np.stack([k * 0 + m + 1, (n - 1) * nr + (k + 1) % nr, (n - 1) * nr + k], 1)]); nn = normals(v, caps_)
        if (nn[m] * T[0]).sum() > 0: caps_ = caps_[:, ::-1]
        s.put(v, np.concatenate([t, caps_]), np.tile([-1.0, 9, 0], (len(v), 1)), bone)
    def part(s):
        from scipy.spatial import cKDTree
        v, w = np.concatenate(s.v), np.concatenate(s.w); tree = cKDTree(v)
        def colour(p, n, a):
            l = n @ np.array([-0.36, 0.78, 0.51]); k = np.where(a[:, 0] < 0, 1.9 + 1.9 * l, a[:, 0]); return gold(np.where(a[:, 1] < a[:, 2], 0.0, np.clip(k, 0.6, 4)))
        return v, np.concatenate(s.t), colour, lambda p: w[tree.query(p)[1]], np.concatenate(s.a)
star4 = lambda w, h, k=0.24: [(0, h), (w * k, h * k), (w, 0), (w * k, -h * k), (0, -h), (-w * k, -h * k), (-w, 0), (-w * k, h * k)]
star5 = lambda r, k=0.46: [((r if i % 2 == 0 else r * k) * np.sin(i * np.pi / 5), (r if i % 2 == 0 else r * k) * np.cos(i * np.pi / 5)) for i in range(10)]
def seat(v, t, x, r, up=0.2):
    """Where a front point (x, row) lies on a mesh, and the way it faces there."""
    n = normals(v, t); k = n[:, 2] > up; d = np.hypot(v[k, 0] - x, v[k, 1] - (SOLE - r)); i = np.argsort(d)[:8]; m = n[k][i].mean(0); return np.array([x, SOLE - r, np.average(v[k][i, 2], weights=1 / (d[i] + 0.5))]), m / np.linalg.norm(m)
PURPLE, DARK, INK = np.array([82, 35, 146.]), np.array([58, 21, 112.]), np.array([34, 12, 62.])
# ------------------------------------------------------------ joints (row, column in the front view, side column)
J = {'Hips': (None, 610, 384, 362), 'Spine': ('Hips', 540, 384, 355), 'Chest': ('Spine', 440, 384, 360), 'Neck': ('Chest', 285, 384, 385), 'Head': ('Neck', 238, 384, 385)}
for sg, n in ((-1, 'R'), (1, 'L')):
    J.update({'UpperArm' + n: ('Chest', 325, 384 + sg * 98, 402), 'LowerArm' + n: ('UpperArm' + n, 462, 384 + sg * 170, 404), 'Hand' + n: ('LowerArm' + n, 635, 384 + sg * 243, 393)})
    lx = {-1: (318, 322, 318), 1: (450, 446, 450)}[sg]
    J.update({'UpperLeg' + n: ('Hips', 655, lx[0], 376), 'LowerLeg' + n: ('UpperLeg' + n, 945, lx[1], 382), 'Foot' + n: ('LowerLeg' + n, 1262, lx[2], 405)})
J.update({'Hair1': ('Head', 260, 384, 455), 'Hair2': ('Hair1', 420, 384, 495), 'Hair3': ('Hair2', 570, 384, 560)})
# fingers: (side view column, row) of knuckle, two joints and tip, the radii there (they taper), and how far each point lies towards the palm:
# a hand at rest is an arch, not a board, and the thumb grows out of the wrist side in front of the palm. x comes from the hand's line in the front view
FING = dict(Thumb=([(380, 638.5), (364.5, 653), (350.5, 667.5), (341, 677)], [8.2, 6.4, 5.5, 3.9], [3.5, 6, 7, 5.6]), Index=([(377, 667), (375.5, 686), (373.8, 700), (372.6, 709.2)], [6.9, 6.1, 5.1, 3.9], [0.6, 0.2, 1.0, 2.4]),
            Middle=([(391, 666.5), (391.8, 688), (393.2, 705), (394.2, 716)], [7, 6.2, 5.2, 4], [-1.2, -0.9, 0.7, 3.0]), Ring=([(404, 667.5), (407.6, 687), (411.4, 703), (413.8, 713.4)], [6.6, 5.8, 4.9, 3.8], [-0.6, 0.2, 2.6, 5.4]), Pinky=([(414.5, 666), (420, 681), (425.5, 694.5), (429, 703.6)], [5.7, 5.0, 4.3, 3.4], [1.6, 2.6, 4.8, 7.4]))
handX = lambda r: np.interp(r, [600, 635, 680, 725], [231, 243, 265, 297.0]); CURL = {}
for sg, n in ((-1, 'R'), (1, 'L')):
    inn = np.array([-sg * 0.86, -0.51, 0]); pt = lambda c, r, k=0: np.array([sg * handX(r), SOLE - r, ZC - c]) + inn * k
    for f, (P_, _, K_) in FING.items():
        for i in range(3):
            q = pt(*P_[i], K_[i]); J[f'{f}{i + 1}{n}'] = (f'{f}{i}{n}' if i else 'Hand' + n, SOLE - q[1], CX + q[0], ZC - q[2]); d = pt(*P_[i + 1], K_[i + 1]) - q; to = inn if f != 'Thumb' else inn * 0.75 + np.array([0, -0.25, -0.6]); a = np.cross(d, to); CURL[f'{f}{i + 1}{n}'] = (a / np.linalg.norm(a)).round(4).tolist()      # turning about it closes the finger
    J.update({'HairSide1' + n: ('Hair1', 335, 384 + sg * 110, 462), 'HairSide2' + n: ('HairSide1' + n, 455, 384 + sg * 185, 492), 'HairSide3' + n: ('HairSide2' + n, 575, 384 + sg * 235, 522)})
BN = list(J); JP = np.array([(c - CX, SOLE - r, ZC - z) for _, r, c, z in J.values()], float)
ramp = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
def W_(p, **kw):
    w = np.zeros((len(p), len(BN)))
    for k, a in kw.items(): w[:, BN.index(k)] += a
    return w
def chain(p, names, stops):
    """Weights down a chain by row: names[0] above stops[0], each (row, half width) hands over to the next name."""
    r = SOLE - p[:, 1]; w = np.zeros((len(p), len(BN))); left = np.ones(len(p))
    for n, (row, h) in zip(names, stops): t = ramp(r, row - h, row + h); w[:, BN.index(n)] += left * (1 - t); left = left * t
    w[:, BN.index(names[-1])] += left; return w

# ------------------------------------------------------------ legs and boots
near = S['legL'].copy(); near[:780] = False
sl, sr = runs(near, 790, 1351, 1.5)
thighF, thighB = keys({560: 296, 640: 304, 700: 310, 740: 313, 786: 315}), keys({560: 440, 640: 447, 700: 444, 740: 441, 786: 441})
t = ramp(np.arange(H), 782, 792); legF, legB = thighF * (1 - t) + sl * t, thighB * (1 - t) + sr * t
LEG = {}
DIAMOND = np.array([(0, 804.5), (15, 822), (0, 846), (-15, 822.0)]); NOTCH = np.array([(-14, 740), (14, 740), (11, 781), (0, 804), (-11, 781.0)])
def poly_far(P, x, r):
    """Signed distance (negative inside) of points to a polygon."""
    d = np.full(len(x), 1e9); ins = np.zeros(len(x), bool); q = np.stack([x, r], 1)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; h = np.clip((q - a) @ e / (e @ e), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - h[:, None] * e, axis=1)); c = (a[1] > r) != (b[1] > r); ins ^= c & (x < (b[0] - a[0]) * (r - a[1]) / np.where(b[1] == a[1], 1, b[1] - a[1]) + a[0])
    return np.where(ins, -d, d)
ARCH = [350, 364, 374, 386, 398, 409], [1351, 1349, 1342, 1329, 1317, 1310]      # side view: the sole's lower edge up to the heel
CUT = lambda r: np.interp(r, [778, 834], [13.5, 28.5])       # half the opening of the folded cuff, front view
def cuff(sg):
    """The folded cuff of the boot: a sleeve open in front, its gold edge slightly raised."""
    n = 'L' if sg > 0 else 'R'; q = LEG[n]; ns, nv = 150, 18; k = np.arange(H); V = []; at_ = []
    for wall in (0, 1):
        for i in range(ns):
            f = i / (ns - 1)
            for j in range(nv):
                w = j / (nv - 1); back = 0.5 - 0.5 * np.cos(2 * np.pi * f); r0, r1 = 778.5 - 2.5 * back, 834 - 9 * back; r = r0 + (r1 - r0) * w; g_ = lambda a: np.interp(r, k, a); hx, cx, zf, zb, mid = (g_(q[m]) for m in ('hx', 'cx', 'zf', 'zb', 'mid'))
                s0 = np.arcsin(np.clip(CUT(r) / hx, 0, 0.95)); an = s0 + (2 * np.pi - 2 * s0) * f; bottom = (r1 - r); side_ = min(f, 1 - f) * 2 * np.pi * hx * 0.9; e = min(bottom, side_); off = 2.6 + 4.6 * w ** 1.3 + (1.1 if e < 8.0 else 0) - 1.4 * max(0, 1 - (r - r0) / 5) ** 2
                off = off if wall == 0 else off - 2.2 - 0.8 * (e < 8.0); u, c = np.sin(an), np.cos(an); z = mid + (zf - mid if c > 0 else mid - zb) * np.sign(c) * abs(c) ** (2 / 2.1); nx = np.array([u / hx, 0, c / max((zf - zb) / 2, 1)]); nx /= np.linalg.norm(nx); V.append(np.array([cx + hx * u, SOLE - r, z]) + nx * off); at_.append([bottom, side_, wall, f])
    V, at_ = np.array(V), np.array(at_); i, j = np.meshgrid(np.arange(ns - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); quad = lambda a, b, c, d: np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)]); N_ = ns * nv
    t = np.concatenate([quad(a, a + 1, a + nv, a + nv + 1), quad(N_ + a, N_ + a + nv, N_ + a + 1, N_ + a + nv + 1)]); i = np.arange(ns - 1); j = np.arange(nv - 1)
    for e, st, fl in ((i * nv + nv - 1, nv, 0), (i * nv, nv, 1), (j, 1, 1), ((ns - 1) * nv + j, 1, 0)): x = quad(e, e + N_, e + st, e + st + N_); t = np.concatenate([t, x[:, ::-1] if fl else x])
    out = V[:N_] - V[N_:]
    if (normals(V, t[:2 * len(a)])[:N_] * out).sum() < 0: t = t[:, ::-1]
    def colour(p, nn, a):
        e = np.minimum(a[:, 0], a[:, 1]); f = a[:, 3]; c = np.tile(PURPLE, (len(p), 1)); fold = (np.abs(np.sin(f * np.pi * 3 + 0.35 * np.sin(a[:, 0] / 9))) < 0.13) * ramp(a[:, 0], 12, 30); c = c * (1 - 0.7 * fold[:, None]) + DARK * 0.7 * fold[:, None]; k = (ramp(np.abs(f - 0.5), 0.12, 0.05) if False else 1 - ramp(np.abs(f - 0.5), 0.05, 0.10))[:, None]; c = c * (1 - 0.6 * k) + DARK * 0.6 * k
        glint = 2.1 + 1.3 * (np.sin(f * 2 * np.pi * 3 + 0.6) > 0.55) + 0.9 * (np.sin(f * 2 * np.pi * 3 + 0.6) > 0.9) - 0.8 * (np.sin(f * 2 * np.pi * 3 + 0.6) < -0.8); g_ = gold(np.where((e < 0.7) | (e > 6.5), 0, glint)); k = (1 - ramp(e, 7.1, 7.7))[:, None]; c = c * (1 - k) + k * g_; k = (ramp(e, 7.3, 7.7) * (1 - ramp(e, 8.4, 9.0)))[:, None]; c = c * (1 - k) + k * INK; return np.where((a[:, 2] > 0.5)[:, None], DARK, c)
    return V, t, colour, lambda p: chain(p, ['Hips', 'UpperLeg' + n], [(640, 40)]), at_
belt_back = lambda x: SK[2] * np.sqrt(1 - (x / SK[0]) ** 2) - SK[1]      # how far behind the middle the belt lies there
def charms():
    B_ = Bits(); k = np.arange(H)
    for sg, n in ((-1, 'R'), (1, 'L')):
        q = LEG[n]; cx = np.interp(822, k, q['cx']); at, f = seat(q['v'], q['t'], cx, 861); B_.charm(star4(12.5, 13.5), at, f, 3.4, 'UpperLeg' + n, base=1.6)
        # gold edge of the notch, laid on the skin's rim
        P = []
        for x, r in [(-13, 779.5), (-8.5, 784), (-4.5, 793), (0, 803.5), (4.5, 793), (8.5, 784), (13, 779.5)]: a, f = seat(q['v'], q['t'], cx + x, r); P.append(a + f * 1.2)
        B_.tube(P[:4], 1.9, 'UpperLeg' + n); B_.tube(P[3:], 1.9, 'UpperLeg' + n)
        fx = np.interp(1290, k, q['cx']); at, f = seat(q['v'], q['t'], fx, 1282.5); f = f + [0, 0.15, 0]; B_.charm(star5(12.5), at, f, 4, 'Foot' + n, base=2.2)
        # earring: a pin and a long drop
        B_.tube([(sg * 58, SOLE - 208, ZC - 373.5), (sg * 57.5, SOLE - 214, ZC - 372)], 0.9, 'Head')
        B_.tube([(sg * 57.2, SOLE - q, ZC - 372) for q in (213.5, 217, 221, 226, 230, 234, 238)], [0.5, 1.5, 2.4, 3.1, 2.8, 1.6, 0.3], 'Head', n=14, nr=10)
        # the clasp at the end of each strap
        x, y, z = sg * 48.5, SOLE - 563, ZC - 274; B_.tube([(x - 5, y + 3, z + 2), (x + 5, y + 3, z + 2), (x, y - 4.5, z + 3), (x - 5, y + 3, z + 2)], 1.1, 'Hips')
        z = -belt_back(48); B_.tube([(x - 5, y + 3, z - 2), (x + 5, y + 3, z - 2), (x, y - 4.5, z - 3), (x - 5, y + 3, z - 2)], 1.1, 'Hips')
    hx, zm, hz = SK
    for i in range(8):
        an = np.pi / 2 + i * np.pi / 4; big = i == 0; f = np.array([np.cos(an) / hx, 0, np.sin(an) / hz]); f /= np.linalg.norm(f); at = np.array([hx * np.cos(an), SOLE - 578, zm + hz * np.sin(an)]) + f * 1.6; f[1] = 0.12; B_.charm(star4(23, 24, 0.27) if big else star5(17) if i in (3, 4, 5) else star4(15, 19, 0.27), at, f, 6 if big else 5, 'Hips', base=2.0)
    return B_.part()
def leg(sg):
    n = 'L' if sg > 0 else 'R'; half = (X > 0) if sg > 0 else (X < 0)
    m = fgF & half & ~F['skirt'] & ~F['armL'] & ~F['armR'] & ~F['hair'] & (R > 742) & (np.abs(X) < 132); a, b = runs(m, 744, SOLE + 1, 1.2)
    top = np.arange(H) < 744; ko = keys({600: 104, 660: 122, 744: 126}); ki = keys({600: 2, 660: 6, 744: 11})  # hidden by the skirt
    if sg > 0: a, b = np.where(top, CX + ki, a), np.where(top, CX + ko, b)
    else: a, b = np.where(top, CX - ko, a), np.where(top, CX - ki, b)
    a, b = nd.gaussian_filter1d(a, 1.5), nd.gaussian_filter1d(b, 1.5); k_ = np.arange(H); bare = lambda q: np.where((k_ > 768) & (k_ < 846), np.interp(k_, [768, 846], [q[768], q[846]]), q); a, b, lf, lb = map(bare, (a, b, legF, legB)); m = (C >= a[:, None]) & (C <= b[:, None]) & (R > 640) & (R <= SOLE)
    u = (C - (a + b)[:, None] / 2) / ((b - a)[:, None] / 2); zf, zb = ZC - lf, ZC - lb; cx = (a + b) / 2 - CX; hx = (b - a) / 2
    # calf and shin: the widest place of the section sits behind the middle
    mid = (0.45 * zf + 0.55 * zb)[:, None]; e = np.interp(np.arange(H), [1240, 1290], [2.1, 2.8])[:, None]; d = dome(u, e)
    zf0, zb0 = mid + (zf[:, None] - mid) * d, mid + (zb[:, None] - mid) * d; up = (R < 1255) & ~((R > 760) & (R < 880))
    g = Grid(636, 1356, *((CX, 520) if sg > 0 else (250, CX)), -90, 124, 2.0)
    f = g.slab(m, np.where(up, relief(m, zf0.astype(np.float32), NF, 0.09, 0.7), zf0), zb0)
    cv = np.interp(C, *ARCH); boot = ((near | ((C > 340) & (C < 436) & (R > 1285))) & ~((C < 409) & (R > cv))) | (R < 1240); f = np.maximum(f, np.where(g.r[:, None, None] > 1236, g.sideways(boot), -9))
    # the heel: a slim block, as in the back view
    zz = ZC - g.z[None, None, :]; rr = g.r[:, None, None]; wide = np.interp(rr, [1288, 1300, 1314, 1350], [34, 26, 13.5, 11.5]); xm = np.interp(g.r, np.arange(H), cx)[:, None, None]; f = np.where((zz > 396) & (rr > 1284), np.maximum(f, np.abs(g.c[None, :, None] - CX - xm) - wide - np.clip(408 - zz, 0, 12) * 1.2), f).astype(np.float32)
    v, t = surface(g, f, 10000, 5); at_, _ = seat(v, t, float(np.interp(1286, np.arange(H), cx)), 1286); ZS = at_[2]; LEG[n] = dict(v=v, t=t, cx=cx, hx=hx, zf=zf, zb=zb, mid=mid[:, 0])
    # the back view stands wider: bring each of its rows onto this leg's width
    bm = (B['legR' if sg < 0 else 'legL'] | (fgB & (R > 744) & ~B['hair'] & ~B['armL'] & ~B['armR'] & ~B['skirt'])) & ((C > 394) if sg < 0 else (C < 394)) & (R > 744) & (np.abs(C - 394) < 160)
    ba, bb = runs(bm, 752, 1322, 1.5); q = np.clip(R + np.interp(R, [744, 780, 832, 880, 1350], [8, -10, -14, -8, 0]), 754, 1318); uu = (np.clip(u, -1, 1) + 1) / 2
    ia, ib = np.interp(q, np.arange(H), ba), np.interp(q, np.arange(H), bb); bc = ib - uu * (ib - ia)
    backL = np.stack([nd.map_coordinates(back[..., i], [q, bc], order=1) for i in range(3)], -1); inner = np.abs(u) < 0.86
    imF, imB = fill(front4, m & (R > 748) & (np.abs(u) < 0.93), 2, 3.0), fill(backL, m & inner & (R > 752), 1, 3.0)
    sideL = fill(side, near & (C < (np.where(np.arange(H) > 780, legB, 0) - 4)[:, None]) & (C > legF[:, None] + 3), 3, 3.0)
    imF = np.where((R < 776)[..., None], soft(front4, m & (R > 748) & (np.abs(u) < 0.9)), imF)
    def colour(p, n):
        r, c = SOLE - p[:, 1], p[:, 0] + CX; foot = ramp(r, 1262, 1290)
        out = blend(p, n, [(np.maximum(n[:, 2], 0) + 0.02, imF, r, c), (np.maximum(-n[:, 2] - 0.45 * (1 - ramp(r, 790, 800)), 0), imB, r, c), (np.maximum(np.abs(n[:, 0]) * ramp(r, 774, 780), (np.abs(n[:, 0]) * 0.9 + 0.3) * foot), sideL, r, ZC - p[:, 2])])
        # sides and back of thigh and cuff are painted: three drawings with the cuff at three heights only blurred it
        rl = r - np.interp(ZC - p[:, 2], [310, 440], [11.5, 3]) * (r > 800)     # the gold edge rises to the back
        def lay(c_, a, b, col): k = (ramp(rl, a - .7, a + .7) * (1 - ramp(rl, b - .7, b + .7)))[:, None]; return c_ * (1 - k) + k * np.array(col, float)
        cuff = SKIN - (1 - ramp(r, 716, 730))[:, None] * [26, 46, 44]; cuff = lay(cuff, 780, 900, [79, 33, 143]); cuff = lay(cuff, 780, 782, [40, 14, 74]); cuff = lay(cuff, 817, 829, [70, 34, 50]); cuff = lay(cuff, 818.5, 827.5, [206, 160, 74]); cuff = lay(cuff, 820, 823.5, [246, 218, 142]); cuff = lay(cuff, 829, 836, [58, 22, 112])
        k = (np.maximum(1 - ramp(n[:, 2], 0.42, 0.62), 1 - ramp(r, 774, 778)) * (1 - ramp(r, 848, 864)))[:, None]; out = out * (1 - k) + cuff * k
        # boot top by rule: under the folded cuff, with the notch and the diamond of bare skin
        put = lambda c_, k, d: c_ * (1 - np.clip(k, 0, 1)[:, None]) + np.clip(k, 0, 1)[:, None] * np.array(d, float); x = p[:, 0] - np.interp(822, np.arange(H), cx); top_ = put(np.tile(SKIN, (len(p), 1)), ramp(r, 778, 780), PURPLE); low_ = 833 - 8 * ramp(-n[:, 2], -0.5, 0.9); shade_ = ramp(r, 779, 780) * (1 - ramp(r - low_, 6, 7.5)); top_ = put(top_, shade_, DARK)
        fr = n[:, 2] > 0.25; dn = np.where(fr, poly_far(DIAMOND, x, r), 9); dv = np.where(fr, poly_far(NOTCH, x, r), 9); top_ = put(top_, (1 - ramp(np.minimum(dn, dv), 0.5, 1.3)) * (r > 779), INK); top_ = put(top_, 1 - ramp(np.minimum(dn, dv), -0.8, 0), SKIN); k = (ramp(r, 766, 772) * (1 - ramp(r, 884, 900)))[:, None]; out = out * (1 - k) + top_ * k
        # the shoe by rule; its sole and heel are a part of their own (src/soles.js)
        z = p[:, 2]; h = ZC - z; x = p[:, 0] - np.interp(np.clip(r, 1262, 1345), np.arange(H), cx); sh = np.tile(PURPLE, (len(p), 1)); put_ = put; sole = np.full(len(h), 9999.); fs = h < 402; q = (z - ZS) + (r - 1286) * 0.62; ed = np.abs(q) - 7.5
        sh = put(sh, (1 - ramp(ed, -.4, .4)) * (r < sole), [132, 80, 208]); sh = put(sh, (1 - ramp(np.abs(ed), 0.5, 1.1)) * (r < sole), INK); e = r - sole; sh = put(sh, ramp(e, -.4, .4) * fs, GOLD[2]); sh = put(sh, ramp(e, -.4, .4) * fs * ramp(np.sin(x / 9 + z / 14), 0.7, 0.78), GOLD[3]); sh = put(sh, (1 - ramp(np.abs(e), 0.5, 1.0)) * fs, INK); sh = put(sh, np.maximum(ramp(-n[:, 1], 0.86, 0.95), ramp(-n[:, 1], 0.3, 0.45) * ramp(h, 362, 367)), DARK); k = ramp(r, 1256, 1272)[:, None]; return out * (1 - k) + sh * k
    def weights(p): return chain(p, ['Hips', 'UpperLeg' + n, 'LowerLeg' + n, 'Foot' + n], [(640, 40), (945, 34), (1258, 20)])
    return v, t, colour, weights

# ------------------------------------------------------------ torso + arms: one skin
f4 = np.asarray(Image.open(os.path.join(D, 'hunyuan/front4x.png')).convert('RGBA'))   # the front view again, face redrawn sharp
def x4(r, c): return 184 + (r - 32) * 2.823, 1152 + (c - 67) * 2.824
_r, _c = x4(R, C); front4 = np.stack([nd.map_coordinates(nd.gaussian_filter(f4[..., i].astype(np.float32), 0.9), [_r, _c], order=1) for i in range(3)], -1)
front4 = np.where(fgF[..., None], front4, 255)
torsoF = keys({212: 368, 235: 358, 250: 350, 262: 346, 275: 338, 290: 320, 305: 312, 320: 302, 340: 284, 360: 262, 380: 245, 395: 242, 410: 244, 430: 250, 445: 262, 458: 281, 480: 288, 520: 286, 545: 284, 600: 284, 660: 296, 700: 300})
torsoB = keys({250: 414, 262: 412, 280: 418, 300: 436, 360: 440, 430: 432, 480: 422, 520: 420, 545: 425, 565: 429, 600: 438, 660: 446, 700: 442})
FACE = {}
# the bow, drawn clean from the front view (half of it, mirrored), as a picture at 8x and its outline
LOOP = [(389, 289), (395, 287), (410, 280.4), (426, 278), (434.5, 278.5), (437.3, 282), (436.4, 294), (434.4, 300), (435, 311), (433.2, 320), (430, 320.8), (419, 316.5), (404, 312.6), (389, 306)]
TAIL = [(388, 303), (398, 312.8), (408, 318), (421, 325), (435.6, 337.6), (428, 336.6), (420, 337), (411.6, 340.4), (402.4, 346.8), (399, 337), (393, 322.4), (387, 308)]
STAR = [(384, 276.4), (389.6, 288.4), (403, 289.6), (394, 298.6), (397.4, 312.6), (384, 306), (370.6, 312.6), (374, 298.6), (365, 289.6), (378.4, 288.4)]
def bow_art():
    from PIL import ImageDraw
    s, x0, y0 = 8, 320, 268; im = Image.new('RGB', (128 * s, 88 * s), (86, 36, 142)); d = ImageDraw.Draw(im); q = lambda P, m=False: [(((768 - x if m else x) - x0) * s, (y - y0) * s) for x, y in P]
    def soft_line(P, m, w, c): d.line(q(P, m), fill=c, width=int(w * s), joint='curve')
    for m in (False, True):
        d.polygon(q(TAIL, m), fill=(92, 40, 150)); d.polygon(q([(390, 306), (398, 313), (408, 318), (404, 322), (398, 320)], m), fill=(58, 20, 104)); soft_line([(396, 316), (402, 326), (405, 333)], m, .5, (62, 24, 110)); soft_line([(403, 316), (412, 325), (420, 331)], m, .5, (62, 24, 110)); soft_line(TAIL + TAIL[:1], m, 1.3, (40, 16, 66))
        d.polygon(q(LOOP, m), fill=(92, 40, 150)); d.polygon(q([(389, 299), (400, 306), (414, 310), (434.8, 312), (433.2, 320), (430, 320.8), (419, 316.5), (404, 312.6), (389, 306)], m), fill=(62, 22, 110)); d.polygon(q([(395, 293), (404, 290.6), (414, 292.6), (404, 296.4)], m), fill=(62, 22, 110)); d.polygon(q([(400, 286.5), (412, 281.6), (428, 279.6), (416, 283.6)], m), fill=(122, 66, 186)); soft_line(LOOP + LOOP[:1], m, 1.3, (40, 16, 66))
    c = (384, 296.5)
    for i in range(10):
        a, b = STAR[i], STAR[(i + 1) % 10]; mx = (a[0] + b[0]) / 2 - c[0]; my = (a[1] + b[1]) / 2 - c[1]; out_ = (i % 2 == 0); l = -0.55 * my - 0.45 * mx + (3 if out_ else -3); d.polygon(q([a, b, c]), fill=(246, 214, 130) if l > 5 else (226, 180, 88) if l > 0 else (196, 146, 60) if l > -5 else (160, 112, 42))
    soft_line(STAR + STAR[:1], False, 1.0, (92, 58, 24)); im = np.asarray(im, np.float32); return np.stack([nd.gaussian_filter(im[..., i], 1.6) for i in range(3)], -1)
def shape(P, sym=True):
    from PIL import ImageDraw
    im = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(im); d.polygon([(x * 2, y * 2) for x, y in P], fill=255)
    if sym: d.polygon([((768 - x) * 2, y * 2) for x, y in P], fill=255)
    m = np.asarray(im) > 0; return m[::2, ::2]
MLOOP, MTAIL, MSTAR = shape(LOOP), shape(TAIL), shape(STAR, False); BSD = sd(MLOOP | MTAIL | MSTAR); at8b = lambda a, x, r: nd.map_coordinates(a, [r, x + CX], order=1, mode='nearest')
def bow():
    zb = nd.gaussian_filter(FACE['chest'], 5); m = MLOOP | MTAIL | MSTAR; h = np.where(MTAIL, 2 + np.minimum(inflate(MTAIL), 2.5), 0); h = np.maximum(h, np.where(MLOOP, 3 + np.minimum(inflate(MLOOP) * 0.8, 8.5), 0)); h = nd.gaussian_filter(h.astype(np.float32), 0.8); h = np.maximum(h, np.where(MSTAR, 10 + np.minimum(inflate(MSTAR) * 0.75, 5), 0))
    g = Grid(270, 354, 322, 446, float(zb[m].min()) - 6, float((zb + h)[m].max()) + 4, 0.9); v, t = surface(g, g.slab(m, (zb + h).astype(np.float32), zb - 2), 12000, 2, 60); im = bow_art()
    near = nd.distance_transform_edt(BSD > -0.9, return_distances=False, return_indices=True)
    def colour(p, n):
        r, c = SOLE - p[:, 1], p[:, 0] + CX; i, j = np.clip(np.round(r).astype(int), 0, H - 1), np.clip(np.round(c).astype(int), 0, W - 1); o = at8b(BSD, p[:, 0], r) > 0.2; r, c = np.where(o, near[0][i, j], r), np.where(o, near[1][i, j], c); a = np.stack([nd.map_coordinates(im[..., k], [(r - 268) * 8, (c - 320) * 8], order=1, mode='nearest') for k in range(3)], 1); return a
    return v, t, colour, lambda p: W_(p, Chest=1.0)
def trim_line():
    from scipy.spatial import cKDTree
    K = np.array([(42, 306, 66), (47, 316, 70), (52, 319.5, 71), (60, 326, 70), (70, 332, 67), (78, 341, 63), (84, 352, 56), (88.5, 362, 44), (91, 370, 31), (94, 381, 24), (96, 390, 14), (95, 397, 4), (93, 405, -12), (82, 415, -30), (58, 423, -42), (28, 427, -48), (0, 428, -50), (-14, 428, -49.0)]); n = 96; q = np.linspace(0, len(K) - 1, n); P = np.stack([nd.gaussian_filter1d(np.interp(q, np.arange(len(K)), K[:, i]), 3, mode='nearest') for i in range(3)], 1); P[:, 1] = SOLE - P[:, 1]
    tr = FACE['trunk']; tr = tr[tr[:, 0] > -20]; tree = cKDTree(tr); ax = np.array([0, 0, 5.0])
    def snap(p, sm=5):
        d, i = tree.query(p, 6); w = 1 / (d + 0.5); s = (tr[i] * w[..., None]).sum(1) / w.sum(1)[:, None]; o = np.stack([p[:, 0], 0 * p[:, 0], p[:, 2] - 5], 1); o /= np.linalg.norm(o, axis=1, keepdims=True); k = ((s - p) * o).sum(1); return p + o * nd.gaussian_filter1d(nd.maximum_filter1d(nd.median_filter(k, 5, mode='nearest'), 9, mode='nearest'), sm, mode='nearest')[:, None], o
    P, o = snap(P); P = nd.gaussian_filter1d(P, 2, axis=0, mode='nearest'); T_ = np.gradient(P, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); B = np.cross(T_, o); B /= np.linalg.norm(B, axis=1, keepdims=True); return P, o, T_, B, snap
def folded():
    """The collar of her top: two halves folded down round the neck, their points under the bow. Rows of (point, painted edge)."""
    nv = FACE['neck']; zr = lambda r: np.interp(r, ZR[0], ZR[1]); q = np.arange(250, 304, 4.0); mid = []
    for a in q: k = (np.abs(SOLE - nv[:, 1] - a) < 4) & (np.abs(nv[:, 0]) < 10); mid.append((nv[k, 2].min() + nv[k, 2].max()) / 2)
    ZR = (q, nd.gaussian_filter1d(np.array(mid), 2)); r_ = SOLE - nv[:, 1]; ph_ = np.arctan2(np.abs(nv[:, 0]), nv[:, 2] - zr(r_)); tree = FACE['tree'](np.stack([ph_ * 30, r_], 1)); rad = np.hypot(nv[:, 0], nv[:, 2] - zr(r_)); n, m = 44, 9
    s = np.linspace(0, 1, n); rows = []
    for j in range(m):
        k = j / (m - 1); ph = 0.03 + 0.30 * k ** 1.2 * (1 - s) ** 2 + s * (np.pi - 0.03); top = np.interp(s, [0, .2, .5, 1], [272, 265, 261, 257]); low = np.interp(s, [0, .12, .3, .6, 1], [292, 285, 281, 281, 281]); r = nd.gaussian_filter1d(top + (low - top) * k, 2, mode='nearest')
        d, i = tree.query(np.stack([ph * 30, r], 1), 10); R_ = nd.gaussian_filter1d(rad[i].max(1), 2.5, mode='nearest'); rows.append((ph, r, R_))
    out = np.maximum.accumulate(np.array([q[2] for q in rows]), 0) + (np.linspace(1.6, 3.0, m)[:, None]); V = []
    for j in list(range(m)) + list(range(m - 1, -1, -1)):
        inner = len(V) >= m; ph, r, _ = rows[j]; R_ = out[j] - 1.6 * inner; V.append(np.stack([np.sin(ph) * R_, SOLE - r, np.cos(ph) * R_ + zr(r)], 1))
    V = np.stack(V, 1); M = 2 * m; i, j = np.meshgrid(np.arange(n - 1), np.arange(M), indexing='ij'); a, b, c, e = i * M + j, i * M + (j + 1) % M, (i + 1) * M + j, (i + 1) * M + (j + 1) % M; t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, e, c], -1).reshape(-1, 3)])
    j = np.arange(m - 1); t = np.concatenate([t, np.stack([j, j + 1, M - 1 - j], 1), np.stack([j + 1, M - 2 - j, M - 1 - j], 1)]); v = V.reshape(-1, 3)
    if (normals(v, t) * (v * [1, 0, 1] - [0, 0, 1] * zr(SOLE - v[:, 1])[:, None])).reshape(n, M, 3)[:, 1:m - 1].sum() < 0: t = t[:, ::-1]
    d = np.abs(np.linspace(0, 1, m)); d = np.r_[d, d[::-1]]; return v, t, np.stack([np.tile(d, n), np.repeat(s, M), np.ones(n * M), np.tile(np.r_[np.zeros(m), np.ones(m)], n)], 1)
def ribbon():
    """The gold trim: a band laid on the top, along the line the front, side and back view give it."""
    P, o, T_, B, snap = trim_line(); n = len(P); hw = np.interp(np.arange(n), [0, 30, 60, 89], [4.6, 5.0, 4.6, 3.0]); rows = []; lift = 1 - ramp(SOLE - P[:, 1], 338, 362)      # over the soft fold where chest and shoulder meet
    for a in (-1, -0.6, 0, 0.6, 1): e, o2 = snap(P + B * (hw * a)[:, None]); rows.append(e + o2 * (1.9 - 1.2 * abs(a) ** 4 + 0.8 * lift)[:, None])
    for a in (1, -1): e, o2 = snap(P + B * (hw * a)[:, None]); rows.append(e - o2 * 1.5)
    V = np.stack(rows, 1); m = V.shape[1]; i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij'); a, b, c, e = i * m + j, i * m + (j + 1) % m, (i + 1) * m + j, (i + 1) * m + (j + 1) % m; t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, e, c], -1).reshape(-1, 3)]); v = V.reshape(-1, 3); fn = normals(v, t)
    if ((v - np.repeat(P - o * 0.5, m, 0)) * fn).sum() < 0: t = t[:, ::-1]
    u = np.tile([-1, -0.6, 0, 0.6, 1, 1.15, -1.15], n); at_ = np.stack([u, np.repeat(np.linspace(0, 1, n), m)], 1); at_ = np.concatenate([at_, 0 * at_], 1); v2, t2, a2 = folded(); t = np.concatenate([t, t2 + len(v)]); v = np.concatenate([v, v2]); at_ = np.concatenate([at_, a2]); t = np.concatenate([t, t[:, ::-1] + len(v)]); v = np.concatenate([v, v * [-1, 1, 1]]); at_ = np.concatenate([at_, at_])
    def colour(p, n, a):
        x = np.abs(a[:, 0]); c = np.array([206, 158, 66.]) + ramp(a[:, 0], -0.2, 0.5)[:, None] * np.array([-36, -34, -20.]); sh = (np.exp(-((a[:, 1] - 0.13) / 0.05) ** 2) + 0.7 * np.exp(-((a[:, 1] - 0.62) / 0.05) ** 2))[:, None]; c = c + sh * np.array([44, 66, 90.]); k = ramp(x, 0.74, 0.9)[:, None]; c = c * (1 - k) + k * np.array([92, 58, 26.])
        e = np.maximum(np.maximum(ramp(a[:, 0], .93, .97), 1 - ramp(a[:, 0], .03, .07)), 1 - ramp(a[:, 1], .012, .022)) * (a[:, 3] < 0.5); q = np.array([214, 219, 234.]) - 22 * (ramp(a[:, 1], .3, .5) * (1 - ramp(a[:, 0], .3, .8)))[:, None]; q = q * (1 - e[:, None]) + e[:, None] * np.array([92, 82, 122.]); return np.where(a[:, 2:3] > 0.5, q, c)
    def hung(p):      # the band moves with the cloth it is sewn to, the collar with the neck
        w = BODY['sewn'](p); c = chain(p, ['Head', 'Neck', 'Chest', 'Spine'], [(246, 8), (286, 14), (478, 45)]); k = ramp(SOLE - p[:, 1], 303, 312)[:, None]; return w * k + c * (1 - k)
    return v, t, colour, hung, at_
def caps(p, P, rad):
    """Distance to a chain of round cones."""
    out = None
    for a, b, ra, rb in zip(P[:-1], P[1:], rad[:-1], rad[1:]): d = b - a; h = np.clip(((p - a) @ d) / (d @ d), 0, 1); q = np.linalg.norm(p - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h); out = q if out is None else np.minimum(out, q)
    return out
def glove():
    """One glove from scratch (her left, then mirrored): flared cuff open at the top, palm, five separate fingers."""
    s = 1.15; r_ = np.arange(740, 588, -s); x_ = np.arange(196, 326, s); z_ = np.arange(-58, 60, s); p = np.stack(np.meshgrid(x_, SOLE - r_, z_, indexing='ij'), -1); inn = np.array([-0.86, -0.51, 0]); pt = lambda c, r, k=0: np.array([handX(r), SOLE - r, ZC - c]) + inn * k; line = {f: [pt(*q, k) for q, k in zip(P, K)] for f, (P, _, K) in FING.items()}
    wr = pt(392, 632); palm = None
    for f, c0, r0 in (('Index', 383, 7.5), ('Middle', 389, 8), ('Ring', 395, 8), ('Pinky', 401, 7.5)): q = caps(p, [pt(c0, 630), line[f][0]], [r0, FING[f][1][0]]); palm = q if palm is None else smin(palm, q, 5.0)
    palm = smin(palm, caps(p, [pt(388, 634, 2), line['Thumb'][0], line['Thumb'][0] * 0.35 + line['Thumb'][1] * 0.65], [7.5, 8.2, 6.6]), 7.0); F_ = [caps(p, line[f], FING[f][1]) for f in FING]; f = palm
    hand = None
    for q in F_: k = smin(palm, q, 4.5); hand = k if hand is None else np.minimum(hand, k)
    top = np.array([232.5, SOLE - 601.5, ZC - 394]); d = top - wr; L_ = np.linalg.norm(d); d = d / L_; e1 = np.cross(d, [0, 0, 1.]); e1 /= np.linalg.norm(e1); e2 = np.cross(e1, d); q = p - wr; h = q @ d; a, b = q @ e1, q @ e2; k = np.clip(h / L_, -0.3, 1.1); fl = np.maximum(k, 0) ** 1.35
    dn = ramp(-h, 0, 20); ra, rb = 13.2 + 9.5 * fl - 5.6 * dn, 19.2 + 7.6 * fl - 3 * dn; rho = np.sqrt((a / ra) ** 2 + (b / rb) ** 2); g_ = (rho - 1) * ra; cone = np.maximum(np.maximum(g_, h - L_), -h - 21); hollow = np.maximum(g_ + 3.0, L_ - 12 - h); cone = np.maximum(cone, -hollow); roll = np.sqrt(g_ ** 2 + np.maximum(np.abs(h - L_ + 4) - 3, 0) ** 2) - 1.6; cone = np.minimum(cone, roll)
    f = smin(hand, cone, 6.0).astype(np.float32); f = nd.gaussian_filter(np.pad(np.clip(f, -4, 4), 1, constant_values=4), 0.5); v, t = nets(f, (x_[0] - s, SOLE - r_[0] - s, z_[0] - s), s)
    A = sp.coo_matrix((np.ones(len(t) * 3), (t.ravel(), np.roll(t, 1, 1).ravel())), shape=(len(v),) * 2); A = ((A + A.T) > 0).astype(np.float32).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for _ in range(4): v = v + 0.5 * (A @ v - v); v = v - 0.52 * (A @ v - v)
    v, t = thin(v, t, 11000); v = v.astype(float)
    if ((v - v.mean(0)) * normals(v, t)).sum() < 0: t = t[:, ::-1]
    D_ = np.stack([caps(v, line[k], FING[k][1]) for k in FING], 1); who = D_.argmin(1); own = D_.min(1); w = np.zeros((len(v), len(BN), 2), np.float32); soft = np.zeros(len(v))
    for si, n in ((0, 'L'), (1, 'R')):
        hd = ramp(-((v - pt(393, 635)) @ d), -8, 7); w[:, BN.index('LowerArm' + n), si] = 1 - hd; left = hd.copy()
        for i, k in enumerate(FING):
            P = line[k]; me = who == i; d0 = P[1] - P[0]; soft = np.where(me, 1 - ramp((v - P[0]) @ d0 / np.linalg.norm(d0), *((4, 13) if i == 0 else (1, 9))), soft)
            for j in range(3): dd = P[j + 1] - P[j]; dd = dd / np.linalg.norm(dd); q = ramp((v - P[j]) @ dd, -4.5 if j == 0 else -3.2, 5 if j == 0 else 3.2) * me; nm = BN.index((f'{k}{j}' if j else 'Hand') + n); w[:, nm, si] += left * (1 - q) * me; left = np.where(me, left * q, left)
            w[:, BN.index(f'{k}3{n}'), si] += left * me
    A = sp.coo_matrix((np.ones(len(t) * 3), (t.ravel(), np.roll(t, 1, 1).ravel())), shape=(len(v),) * 2); A = ((A + A.T) > 0).astype(np.float32).tocsr(); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    for si in (0, 1):      # the palm gives way softly between thumb and fingers: without this each finger drags its own hard-edged patch of palm
        for _ in range(14): w[..., si] += soft[:, None] * 0.7 * (A @ w[..., si] - w[..., si])
    h, a, b = (v - wr) @ d, (v - wr) @ e1, (v - wr) @ e2; at_ = np.stack([L_ - h, a, b, own], 1); W2 = np.concatenate([w[..., 0], w[..., 1]]); tree = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(np.concatenate([v, v * [-1, 1, 1]]))
    def colour(p, n, a):
        sg = np.sign(p[:, 0]); q = p * [1, 1, 1]; q[:, 0] *= sg; nn = n.copy(); nn[:, 0] *= sg; ax_, r, z = a[:, 0], SOLE - p[:, 1], p[:, 2]; pin = nn @ inn; put = lambda c, m, k: c * (1 - np.clip(m, 0, 1)[:, None]) + np.clip(m, 0, 1)[:, None] * np.array(k, float)
        c = np.tile([249., 249, 252], (len(p), 1)); c = put(c, ramp(pin + 0.35 * nn[:, 2] * -np.where(r > 662, 0.75 / 0.35, 1), 0.38, 0.58), [196, 203, 226]); col = ZC - z
        for e in (31.5, 36.5): c = put(c, np.exp(-((ax_ - e - 1.5 * np.sin(z / 7 + e)) / 0.9) ** 2) * ramp(np.abs(z + 8), 22, 6) * 0.9, [186, 194, 220])
        c = put(c, (ax_ > -9) * (1 - ramp(np.abs(ax_ - 3.0), 4.2, 4.9)), [88, 38, 146]); c = put(c, (1 - ramp(np.abs(ax_ - 8.0), 0.5, 1.0)), [40, 18, 66])
        out = -pin > 0.2; l = np.sqrt(((col - 399) / 10.5) ** 2 + ((ax_ - 8) / 9.5) ** 2); ring = (1 - ramp(np.abs(l - 0.8), 0.17, 0.24)) * out * (ax_ > 5); c = put(c, ring, [88, 38, 146]); c = put(c, (1 - ramp(np.abs(np.abs(l - 0.8) - 0.22), 0.03, 0.08)) * out * (ax_ > 8.5) * (l > 0.8), [40, 18, 66]); return c
    v2 = np.concatenate([v, v * [-1, 1, 1]]); return v2, np.concatenate([t, t[:, ::-1] + len(v)]), colour, lambda p: W2[tree.query(p)[1]].astype(float), np.concatenate([at_, at_])
HEM = lambda z: np.interp(z, [-50, 0, 50], [452, 449, 445.0])      # the lower edge of her top: all round over the ribs
def armhole(ax, z):
    """Row where her top begins, along the gold trim: by |x| in the middle, by depth from the side of the bust round to the back (by |x| there, the fullest part of the side would count as bare)."""
    a = np.interp(ax, [0, 36, 40, 47, 52, 60, 70, 78, 84, 88, 92], [282, 290, 300, 316, 319.5, 326, 332, 341, 352, 362, 366]); b = np.interp(z, [-50, -48, -42, -30, -12, 4, 14, 24, 31, 38, 43, 46, 49, 52], [428, 427, 423, 415, 405, 397, 390, 381, 370, 358, 346, 335, 326, 318])
    return a + np.maximum(ramp(ax, 46, 60), ramp(-z, -26, -6)) * np.maximum(0, b - a)
def top_art():
    """The front of her top as clean line art (one half, mirrored) at 8x: placket, buttons, ruffles down to the hem, one shade under the bust."""
    from PIL import ImageDraw
    s, x0, y0 = 8, 274, 280; im = Image.new('RGB', (220 * s, 180 * s), (248, 249, 253)); d = ImageDraw.Draw(im); S_, G_, K_, V_ = (206, 212, 231), (110, 112, 140), (38, 16, 66), (86, 36, 150)
    for m in (False, True):
        q = lambda P: [(((768 - x if m else x) - x0) * s, (y - y0) * s) for x, y in P]
        def spline(P): P = np.array(P, float); n = np.linspace(0, len(P) - 1, 90); return np.stack([nd.gaussian_filter1d(np.interp(n, np.arange(len(P)), P[:, i]), 90 / len(P) * 0.5, mode='nearest') for i in (0, 1)], 1)
        def ink(P, w, c):      # a pen stroke, thick in the middle
            P = spline(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N_ = np.stack([-T[:, 1], T[:, 0]], 1); h = (w / 2 * np.sin(np.pi * np.linspace(0.02, 0.98, len(P))) ** 0.6)[:, None]; d.polygon(q(np.concatenate([P + N_ * h, (P - N_ * h)[::-1]])), fill=c)
        d.polygon(q(np.concatenate([spline([(394, 412), (420, 417), (446, 416), (466, 407), (479, 391), (486, 372), (489, 352)]), [(500, 352), (500, 460), (394, 460)]])), fill=S_)
        ink([(428, 330), (437, 346), (448, 360)], 0.8, S_); ink([(436, 326), (448, 342), (462, 354)], 1.0, S_); ink([(456, 380), (460, 398), (458, 418), (452, 438)], 0.6, G_)
        for i, y in enumerate(np.arange(312, 446, 16.5)):      # one ruffle: a flounce that opens downwards, its fold shaded
            w = 1.6 * np.sin(i * 2.3); P = [(394, y - 2), (403, y - 2.5), (409.5 + w, y - 1), (408 + w, y + 5), (411 + w, y + 10), (409 + w, y + 14.5), (402, y + 16), (394, y + 15.5)]
            d.polygon(q([(a + 2.2 * (a > 400), b + 1.6) for a, b in P]), fill=S_); d.polygon(q(P), fill=(252, 252, 255) if y < 402 else (228, 232, 244)); d.polygon(q([(394, y + 1), (405 + w, y), (400, y + 3.5), (394, y + 6)]), fill=S_); ink([(395, y + 9), (401, y + 8), (406 + w, y + 11)], 0.8, S_); ink([(394, y - 2), (403, y - 2.5), (409.5 + w, y - 1)], 0.9, G_)
            ink([(409.5 + w, y - 1.5), (408 + w, y + 5), (411 + w, y + 10), (409 + w, y + 15)], 1.1, (84, 80, 112))
    q = lambda P: [((x - x0) * s, (y - y0) * s) for x, y in P]; d.rectangle([*q([(374, 280)])[0], *q([(394, 412)])[0]], fill=(253, 253, 255)); d.rectangle([*q([(374, 412)])[0], *q([(394, 460)])[0]], fill=(222, 227, 241))
    for x in (374, 394): d.line(q([(x, 280), (x, 460)]), fill=(120, 122, 148), width=int(0.9 * s))
    for y in (324.5, 345, 366, 387, 408, 428): d.ellipse(q([(379.6, y - 4.4), (388.4, y + 4.4)]), fill=K_); d.ellipse(q([(380.4, y - 3.6), (387.6, y + 3.6)]), fill=V_); d.ellipse(q([(381.4, y - 2.8), (384.2, y - 0.8)]), fill=(140, 92, 206))
    im = np.asarray(im, np.float32); return np.stack([nd.gaussian_filter(im[..., i], 1.8) for i in range(3)], -1)
BODY = {}
def stage():
    """Her top as a garment of its own: cloth over the torso, cut along the trim and the hem. It falls straight from the bust to the ribs."""
    g, m, zF, zB, weights = (BODY[k] for k in ('g', 'm', 'zF', 'zB', 'weights')); m2 = nd.binary_dilation(m, iterations=2); far = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); a, b = zF[tuple(far)], zB[tuple(far)]
    z = nd.gaussian_filter1d(nd.grey_closing(a, (1, 61)), 5, axis=1); z = np.maximum(a, z * 0.75 + a * 0.25); 
    for i in range(393, 470): z[i] = np.maximum(z[i], z[i - 1] - 0.42)
    z = np.maximum(a, nd.gaussian_filter(z, 2)); BODY['cloth'] = z; fs = np.minimum(BODY['fT'] - 2.6, g.slab(m2, (z + 2.6).astype(np.float32), (b - 2.4).astype(np.float32)))
    fs = np.minimum(fs, np.maximum(BODY['f'] - 2.6, np.abs(g.c - CX)[None, :, None] - 101))      # where shoulder and chest flow together the cloth lies on both
    r_, x_, z_ = g.r[:, None, None], np.abs(g.c - CX)[None, :, None], g.z[None, None, :]; f = np.maximum(np.maximum(fs, (armhole(x_, z_) - r_) * 0.8), r_ - HEM(z_)).astype(np.float32)
    v, t = surface(g, f, 16000, 3); tr = BODY['v']; FACE['trunk'] = np.concatenate([v[SOLE - v[:, 1] < HEM(v[:, 2]) - 4], tr[SOLE - tr[:, 1] < armhole(np.abs(tr[:, 0]), tr[:, 2]) + 1]]); art = top_art()
    def colour(p, n):
        r, ax, z = SOLE - p[:, 1], np.abs(p[:, 0]), p[:, 2]; put = lambda c, k, q: c * (1 - np.clip(k, 0, 1)[:, None]) + np.clip(k, 0, 1)[:, None] * np.array(q, float)
        edge = np.interp(z, [-50, -20, 10, 40, 80], [447, 440, 414, 386, 380]) + 2.5 * np.sin(z / 8.5) + 1.2 * np.sin(z / 4.1 + 1); c = put(np.tile([247., 248, 252], (len(p), 1)), ramp(r - edge, -0.6, 0.6), [206, 212, 231])      # side and back: white, one clean shaded step
        q = np.stack([nd.map_coordinates(art[..., i], [(r - 280) * 8, (p[:, 0] + CX - 274) * 8], order=1, mode='nearest') for i in range(3)], 1); k = (ramp(n[:, 2], 0.1, 0.3) * (1 - ramp(ax, 90, 98)))[:, None]; c = c * (1 - k) + k * q
        k = ((1 - ramp(at8b(BSD, p[:, 0], r), 1.5, 4)) * (n[:, 2] > 0) * (ax < 62))[:, None]; c = c * (1 - k) + k * [206, 211, 232.]      # the bow's shadow
        e = HEM(z) - r; c = put(c, 1 - ramp(e, 9.2, 9.8), [40, 18, 80]); c = put(c, 1 - ramp(e, 7.8, 8.4), [86, 36, 150]); c = put(c, 1 - ramp(e, 0.9, 1.5), [40, 18, 80]); return put(c, ramp(-n[:, 1], 0.75, 0.85) * (e < 1.5), [40, 18, 80])
    def sewn(p):      # below the armpit the cloth stays with the ribs when the arm goes up
        w = weights(p); arm = [BN.index(k + s_) for k in ('UpperArm', 'LowerArm', 'Hand') for s_ in 'LR']; q = ramp(SOLE - p[:, 1], 345, 372)[:, None]; off = w[:, arm] * q; w[:, arm] -= off; w[:, BN.index('Chest')] += off.sum(1); return w
    BODY['sewn'] = sewn
    return v, t, colour, sewn
def body():
    # outline of the torso, with what the bow, locks and skirt hide drawn on
    a, b = runs(F['torso'] & (np.abs(X) < 130), 345, 556); r = np.arange(H)
    neck = keys({212: 21, 236: 22, 262: 23, 272: 27, 284: 40, 296: 66, 312: 88, 330: 97, 345: 99}); hip = keys({548: 86, 565: 91, 600: 102, 640: 111, 700: 114})
    k = ramp(r, 338, 352); k2 = ramp(r, 546, 560)
    a = ((CX - neck) * (1 - k) + a * k) * (1 - k2) + (CX - hip) * k2; b = ((CX + neck) * (1 - k) + b * k) * (1 - k2) + (CX + hip) * k2
    m = (C >= a[:, None]) & (C <= b[:, None]) & (R > 214) & (R < 694); u = (C - (a + b)[:, None] / 2) / ((b - a)[:, None] / 2)
    zf, zb = ZC - torsoF, ZC - torsoB; mid = (0.42 * zf + 0.58 * zb)[:, None]
    loft = mid + (zf[:, None] - mid) * dome(u, 2.2)
    # chest and belly from the depth map (0..255 → side view column measured on the drawings), rounded off to the outline
    seen = F['torso'] & (R > 312) & (R < 556); far = nd.distance_transform_edt(~seen, return_distances=False, return_indices=True)
    dep = nd.gaussian_filter(ZC - (243 + 1.36 * (254 - DF))[tuple(far)], 5); w = ramp(R, 305, 335) * (1 - ramp(R, 424, 452))      # below the bust the depth map holds the straps (two sharp ridges down the belly): the side profile, rounded off, instead
    z0 = loft * (1 - w) + w * (mid + (np.maximum(dep, mid) - mid) * dome(u, 5.0))
    bust = np.maximum(np.exp(-((X - 52) / 40) ** 2), np.exp(-((X + 52) / 40) ** 2)) * np.exp(-((R - 392) / 40) ** 2)
    zF = relief(m, z0.astype(np.float32), np.where((R < 312)[..., None], NF, [0, 0, 1]), 0.05, 0.8)
    zF = nd.gaussian_filter(zF, 1.0); zB = mid + (zb[:, None] - mid) * dome(u, np.where(R > 545, 2.1, 2.5))
    zB = zB + 5 * np.exp(-(X / 7) ** 2) * ramp(R, 320, 350) * (1 - ramp(R, 545, 600))    # the hollow of the spine
    g = Grid(210, 740, 62, 708, -72, 150, 1.8); f = g.slab(m, zF, zB) + 5 * ramp(g.r, 568, 578)[:, None, None].astype(np.float32); fT = f; fA = np.full_like(f, 99); arms = {}
    armZ = ZC - keys({290: 400, 330: 402, 460: 404, 600: 402, 740: 400}); hand = np.interp(R, [596, 640, 740], [1.0, 0.8, 0.8])
    for n, sg in (('armR', -1), ('armL', 1)):
        am = nd.binary_closing(F[n] & fgF, iterations=2) & ~(m & (R < 330) & (np.abs(X) < 74))
        am |= ((X - sg * 92) ** 2 + (R - 332) ** 2 < 31 ** 2); l, q = nd.label(am); am = l == 1 + np.argmax(nd.sum(am, l, range(1, q + 1)))
        h = inflate(am) * hand; zc = armZ[:, None]; arms[n] = am
        arm_ = am & (R < 577); fa = g.slab(arm_, relief(arm_, (zc + h).astype(np.float32), NF, 0.12, 0.6), zc - h); q = np.array([((k.min() + k.max()) / 2, np.ptp(k) / 2) for k in (np.flatnonzero(am[i]) - CX for i in (520, 566))])      # from there on the bare wrist, hidden in the glove's cuff
        box = np.stack(np.meshgrid(SOLE - g.r, g.c - CX, g.z, indexing='ij'), -1)[..., [1, 0, 2]].astype(np.float32); fa = smin(fa, caps(box, np.array([[q[0, 0], SOLE - 520, armZ[520]], [q[1, 0], SOLE - 566, armZ[566]], [sg * 234, SOLE - 604, ZC - 396], [sg * 242, SOLE - 630, ZC - 392]]), [q[0, 1] - 2, q[1, 1] - 1, 12.5, 10]).astype(np.float32), 5.0)
        fA = np.minimum(fA, fa); f = smin(f, fa, np.where(g.r[:, None, None] < 400, 7.0, 0.01))
    v, t = surface(g, f, 34000, 4); FACE['neck'] = v[(np.abs(v[:, 0]) < 75) & (v[:, 1] < SOLE - 246) & (v[:, 1] > SOLE - 306)]; FACE['chest'], FACE['trunk'] = zF, v[(np.abs(v[:, 0]) < 112) & (v[:, 1] > SOLE - 470) & (v[:, 1] < SOLE - 300)]
    from scipy.spatial import cKDTree; FACE['tree'] = cKDTree; BODY.update(g=g, m=m, zF=zF, zB=zB, fT=fT, f=f, v=v)
    strap = nd.binary_dilation((np.abs(np.abs(X) - 50) < 9) & (R > 415) & (R < 566))
    skin = np.array([253, 229, 218.]); ok = fgF & (F['torso'] | F['armL'] | F['armR'] | (F['face'] & (R > 262) & (np.abs(X) < 24))) & ~F['hair']
    dark = nd.binary_dilation(F['hair'] | F['skirt'], iterations=2)
    arm = arms['armL'] | arms['armR']; tor = ok & ~arm & ~dark & (R < 562) & ~(strap & (front4[..., 0] < 215))
    imT = soft(front4, tor & (R > 440) & (np.abs(X) < 84), 3); imA = soft(front4, arm & fgF & ~dark, 3)
    gl = S['armL'] & (C > 326) & (C < 440) & ~((R > 612) & (side.sum(-1) < 560)); imG = soft(side, gl & (R > 300), 1)
    nskin = np.median(front4[(R > 250) & (R < 262) & (np.abs(X) < 14)], 0)
    def colour(p, n):
        r, c = SOLE - p[:, 1], p[:, 0] + CX; q = [(g.r[0] - r) / g.s, (c - g.c[0]) / g.s, (p[:, 2] - g.z[0]) / g.s]
        isarm = (nd.map_coordinates(fA, q, order=1, mode='nearest') < nd.map_coordinates(fT, q, order=1, mode='nearest')) & (np.abs(p[:, 0]) > 62)
        col = ZC - p[:, 2]; nx = np.abs(n[:, 0]); ax = np.abs(p[:, 0]); t = np.tile(SKIN * 1.0, (len(p), 1))      # clean skin; what is drawn on it is painted here, nothing is pasted from the pictures but the navel
        k = (ramp(-ax, -16, -9) * ramp(r, 482, 490) * (1 - ramp(r, 526, 534)) * (n[:, 2] > 0.5))[:, None]; t = t * (1 - k) + k * np.stack([nd.map_coordinates(imT[..., i], [r, c], order=1) for i in range(3)], 1)
        k = ((p[:, 2] < -20) * (1 - ramp(ax, 1.0, 2.6)) * ramp(r, 462, 480) * (1 - ramp(r, 540, 556)) * 0.55)[:, None]; t = t * (1 - k) + k * [226, 176, 168.]      # the spine
        e = r - HEM(p[:, 2]); k = (ramp(e, -2, 0) * (1 - ramp(e, 6.5, 7.5)))[:, None]; t = t * (1 - k) + k * [232, 190, 186.]      # the shadow her top throws
        k = (ramp(r - armhole(ax, p[:, 2]), 3, 4) * (e < -4))[:, None]; t = t * (1 - k) + k * [214, 219, 236.]      # and under it a plain vest
        # neck, collar and what lies behind the bow, painted
        r_ = r; r = r - 11 * (1 - ramp(np.abs(p[:, 0]), 6, 24)) * (n[:, 2] > 0); nk = np.where((r < 264)[:, None], nskin, np.where((r < 286)[:, None], [188, 201, 222.], SKIN)); nk = np.where((np.abs(r - 264) < 1.1)[:, None], [84, 74, 110.], nk); nk = np.where((np.abs(r - 286) < 1.0)[:, None], [120, 110, 150.], nk); r = r_
        k = np.maximum(ramp(col, 336, 346), (np.abs(p[:, 0]) > 17) * ramp(-n[:, 2], -0.72, -0.6) * (r < 280)) * (1 - ramp(r, 306, 316)); t = t * (1 - k[:, None]) + nk * k[:, None]
        arm_ = SKIN * (1 - 0.05 * ramp(-n[:, 0] * np.sign(p[:, 0]), 0.55, 0.75)[:, None] * [0.3, 1, 1]) * (1 - 0.1 * ramp(r, 590, 598)[:, None] * [0.7, 1.2, 1.1])
        out = np.where(isarm[:, None], arm_, t); k = ((SOLE - p[:, 1] > 318) & (r < 404) & isarm & (np.abs(p[:, 0]) < 126) & (n[:, 2] > -0.5))[:, None] * ramp(128 - np.abs(p[:, 0]), 0, 8)[:, None]; out = out * (1 - k) + k * SKIN; low = ramp(r, 566, 574)[:, None]     # under the skirt: plain shorts
        return np.where((np.abs(p[:, 0]) < 122)[:, None] & (r > 560)[:, None], out * (1 - low) + low * np.array([74, 34, 140.]), out)
    def weights(p):
        r = SOLE - p[:, 1]; w = chain(p, ['Head', 'Neck', 'Chest', 'Spine', 'Hips'], [(246, 8), (286, 14), (478, 45), (575, 35)])
        for sg, n in ((-1, 'R'), (1, 'L')):
            s, e, h = (JP[BN.index(k + n)] for k in ('UpperArm', 'LowerArm', 'Hand')); ax = (e - s) / np.linalg.norm(e - s); x = p[:, 0] * sg
            line = (p - s) @ ax; a = ramp(line, -26, 26) * ramp(x, 86, 100 + 0 * x); a = np.maximum(a, (x > 122) & (r > 380)); a = np.where((r > 520) & (x < 126), 0, a); q = [(g.r[0] - r) / g.s, (p[:, 0] + CX - g.c[0]) / g.s, (p[:, 2] - g.z[0]) / g.s]; a = a * np.maximum(1 - ramp(r, 335, 362), ramp(nd.map_coordinates(fT, q, order=1, mode='nearest') - nd.map_coordinates(fA, q, order=1, mode='nearest'), -4, 7))
            ax2 = (h - e) / np.linalg.norm(h - e); lo = ramp((p - e) @ ((ax + ax2) / np.linalg.norm(ax + ax2)), -20, 20); ha = ramp((p - h) @ ax2, -10, 10)
            w *= (1 - a)[:, None]; w += W_(p, **{'UpperArm' + n: a * (1 - lo), 'LowerArm' + n: a * lo * (1 - ha), 'Hand' + n: a * lo * ha})
        return w
    BODY['weights'] = weights; return v, t, colour, weights

# ------------------------------------------------------------ head
# ------------------------------------------------------------ face that moves: lids, lashes, eyes behind them, mouth (movements: gnm_face.py)
from gnm_face import UP, LOW, LIPS, ROWS, COLS, UPS
GNM = {k: v.astype(np.float32) for k, v in np.load(os.path.join(D, 'gnm_face.npz')).items()}; MOUTH = ['Open', 'Round', 'Wide', 'Smile']; BROW = ['BrowUp', 'BrowDown']; TARGETS = ['BlinkL', 'BlinkR'] + MOUTH + BROW; MORPH = {}
for k in MOUTH + BROW:                           # the scans are a little lopsided: both halves alike; the lip line's two fields meet beyond the corners
    a = GNM[k]; b = a[:, :, ::-1] * np.array([-1, 1, 1], np.float32); b = np.roll(b, 1, 2); a = nd.gaussian_filter((a + b) / 2, (0, 3, 7, 0)); GNM[k] = a
MOUTH = MOUTH + ['Frown']; TARGETS.append('Frown')      # by rule: the corners sink, the middle lifts a little
lipline = lambda x: np.interp(x + CX, LIPS[:, 0], LIPS[:, 1])
def field(a, x, r): return np.stack([nd.map_coordinates(a[..., i], [(r - ROWS[0]) * UPS, (x + CX - COLS[0]) * UPS], order=1, mode='nearest') for i in range(3)], 1)
def lid(k, sg):
    """How far the upper and the lower lid edge travel when this eye shuts, per |x|: GNM's movement at her lid edges."""
    q = np.linspace(UP[0, 0], UP[-1, 0], 60); u, l = np.interp(q, *UP.T), np.interp(q, *LOW.T); a, b = field(GNM[k][0], sg * (q - CX), u - 0.3), field(GNM[k][0], sg * (q - CX), l + 0.3)
    f = np.linspace(0, 1, 60); arc = 187.2 + 1.2 * f + 6.8 * np.sin(np.pi * f) ** 0.9     # GNM's line, drawn half way to the even arc of closed anime eyes
    meet = nd.gaussian_filter1d(0.4 * np.maximum(u + a[:, 1], l + np.minimum(b[:, 1], 0) - 1) + 0.6 * arc, 4, mode='nearest'); return q - CX, meet - u + 0.5, meet - l
LID = {'BlinkL': (1, *lid('BlinkL', 1)), 'BlinkR': (-1, *lid('BlinkR', -1))}
def poly_sd(p, s=8):
    """Signed distance (negative inside) of a polygon in drawing pixels, as a picture of the face window at scale s."""
    from PIL import ImageDraw
    im = Image.new('L', ((COLS[1] - COLS[0]) * s, (ROWS[1] - ROWS[0]) * s)); ImageDraw.Draw(im).polygon([((x - COLS[0]) * s, (y - ROWS[0]) * s) for x, y in p], fill=255); m = np.asarray(im) > 0
    return nd.gaussian_filter((nd.distance_transform_edt(~m) - nd.distance_transform_edt(m)) / s, 2)
at8 = lambda a, x, r: nd.map_coordinates(a, [(r - ROWS[0]) * 8, (x + CX - COLS[0]) * 8], order=1, mode='nearest')
EYE = poly_sd(np.concatenate([UP, LOW[::-1]]))      # her left eye; the other one is looked up at -x
def refine(v, t, long):
    """Split edges longer than long(midpoint), neighbours alike, so no gaps open."""
    for _ in range(4):
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); mid = (v[u[:, 0]] + v[u[:, 1]]) / 2
        cut = np.linalg.norm(v[u[:, 0]] - v[u[:, 1]], axis=1) > long(mid); 
        if not cut.any(): break
        v, t = split(v, t, u, inv, cut, mid)
    return v, t
def split(v, t, u, inv, cut, new):
    """Put a new vertex on every cut edge and divide the triangles round it."""
    ids = np.full(len(u), -1); ids[cut] = len(v) + np.arange(cut.sum()); v = np.concatenate([v, new[cut]]); m = ids[inv].reshape(3, -1).T; k = (m >= 0).sum(1); out = [t[k == 0]]
    for q in range(3):
        a, b, c = t[:, q], t[:, (q + 1) % 3], t[:, (q + 2) % 3]; ab, bc, ca = m[:, q], m[:, (q + 1) % 3], m[:, (q + 2) % 3]
        w = (k == 1) & (ab >= 0); out += [np.stack([a, ab, c], 1)[w], np.stack([ab, b, c], 1)[w]]; w = (k == 2) & (ca < 0); out += [np.stack([ab, b, bc], 1)[w], np.stack([a, ab, bc], 1)[w], np.stack([a, bc, c], 1)[w]]
        if q == 0: w = k == 3; out += [np.stack([a, ab, ca], 1)[w], np.stack([ab, b, bc], 1)[w], np.stack([ca, bc, c], 1)[w], np.stack([ab, bc, ca], 1)[w]]
    return v, np.concatenate(out)
def slice_(v, t, f):
    """Cut the triangles where f changes sign; returns the mesh and f with exact zeros along the cut."""
    f = np.where(np.abs(f) < 0.12, 0, f); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); a, b = f[u[:, 0]], f[u[:, 1]]; cut = a * b < 0
    w = np.where(cut, a / np.where(cut, a - b, 1), 0)[:, None]; v, t = split(v, t, u, inv.ravel(), cut, v[u[:, 0]] * (1 - w) + v[u[:, 1]] * w); return v, t, np.concatenate([f, np.zeros(cut.sum())])
def blink(x, r, z, grip):
    """Blink movement of points near the eyes; grip(sign, |x|, row, upper, lower) says how much each follows the upper and lower lid."""
    out = {}
    for k, (sg, q, a, b) in LID.items():
        ax = x * sg; wu, wl = grip(ax, r); d = np.zeros((len(x), 3)); d[:, 1] = np.interp(ax, q, a) * wu + np.interp(ax, q, b) * wl; hit = np.abs(d[:, 1]) > 0.01
        d[hit, 2] = FACE['h'](x[hit], (r + d[:, 1])[hit]) - FACE['h'](x[hit], r[hit]); d[:, 1] *= -1; out[k] = d
    return out
def mouth_move(k, v, side):
    """GNM's mouth movement at her points; side -1 above the lip line, 1 below; both alike beyond the corners."""
    x, r = v[:, 0], SOLE - v[:, 1]
    if k == 'Frown': d = np.zeros((len(v), 3)); d[:, 1] = -(np.minimum((x / 12.8) ** 2, 1.2) * 6.2 - 2.4) * np.exp(-((r - lipline(x)) / 9) ** 2) * (1 - ramp(np.abs(x), 14, 26)) * ramp(v[:, 2], 10, 30); d[:, 0] = -0.06 * x * np.exp(-((r - lipline(x)) / 9) ** 2) * (1 - ramp(np.abs(x), 14, 26)); return d
    a, b = field(GNM[k][0], x, r), field(GNM[k][1], x, r); m = (a + b) / 2; near = np.exp(-((r - lipline(x)) / 7) ** 2); q = np.linspace(0, 12.6, 40); gap = lambda q: np.maximum((field(GNM[k][1], q, lipline(q)) - field(GNM[k][0], q, lipline(q)))[:, 1], 0.05)
    g = np.clip((0.45 * gap(q) + 0.55 * gap(q)[0] * (1 - (q / 13.0) ** 2) ** 0.72) / gap(q), 1, 4) if k in ('Open', 'Round') else np.ones(40); g = 1 + (np.interp(np.abs(x), q, g) - 1) * near; a, b = m + (a - m) * g[:, None], m + (b - m) * g[:, None]; w = (ramp(np.abs(x), *((11.6, 13.0) if k in ('Open', 'Round') else (8, 13.0))) * near)[:, None]
    d = np.where((side < 0)[:, None], a, b); d = d * (1 - w) + m * w; chin = field(GNM[k][1], np.zeros(1), np.array([250.0]))[0] * [0, 0.55, 0.4]; j = (ramp(r, 233, 247) * (side > 0))[:, None]; d = d * (1 - j) + j * chin * (1 - ramp(np.abs(x), 4, 52))[:, None]; d = d * (ramp(v[:, 2], -15, 25) * (1 - ramp(np.abs(x), *((18, 44) if k == 'Smile' else (46, 56)))))[:, None]; d[:, 1] *= -1; d[:, 2] *= 0.3 if k == 'Smile' else 0.7; return d
def brow_move(k, v):
    """The brows ride on the skin: GNM's movement along the painted brow, a little larger, easing out to the lashes and up under the bangs."""
    ax, r = np.abs(v[:, 0]), SOLE - v[:, 1]; q = np.linspace(8, 62, 40); a = nd.gaussian_filter1d(field(GNM[k][0], q, np.full(40, 159.0)), 3, axis=0, mode='nearest'); w = ramp(r, 122, 148) * (1 - ramp(r, 164, 174)) * ramp(ax, 5, 14) * (1 - ramp(ax, 54, 62)) * ramp(v[:, 2], 0, 14); d = np.zeros((len(v), 3))
    if k == 'BrowUp': dy = np.interp(ax, q, a[:, 1]) * 2.5
    else: dy = np.interp(ax, q, a[:, 1]) * np.interp(ax, [14, 34, 54], [2.0, 0.7, -0.9]); d[:, 0] = -np.sign(v[:, 0]) * 2.2 * (1 - ramp(ax, 20, 52)) * w
    d[:, 1] = -dy * w; hit = w > 0.01; d[hit, 2] = FACE['h']((v[:, 0] + d[:, 0])[hit], r[hit] + (dy * w)[hit]) - FACE['h'](v[hit, 0], r[hit]); return d
def head():
    hw = keys({62: 4, 66: 20, 74: 34, 90: 47, 110: 54, 140: 58, 175: 58.5, 200: 57, 215: 52.5, 228: 44, 238: 34.2, 246: 23.6, 252: 12.8, 257: 4.5, 260: 2})
    # her profile, read off the side drawing (the bangs hide it above the nose), and the plane of the eyes beside it
    line_ = {62: 385, 66: 362, 74: 344, 90: 326, 110: 314, 135: 308.5, 155: 306.5, 175: 305.5, 190: 304.5}
    for q in range(199, 257): line_[q] = np.flatnonzero(side[q].min(-1) < 200)[0] + 0.8
    line_.update({258: 322, 260: 330}); q = sorted(line_); prof = ZC - nd.gaussian_filter1d(np.interp(np.arange(H), q, [line_[i] for i in q]), 0.9)
    zf = np.minimum(prof, ZC - keys({62: 385, 66: 362, 74: 344, 90: 326, 110: 314, 135: 310, 155: 313, 172: 317, 190: 317, 203: 313, 213: 309, 222: 306.5, 230: 306.5, 240: 311, 250: 315, 256: 318, 260: 330}))
    zb = ZC - keys({62: 385, 66: 408, 74: 426, 90: 443, 110: 453, 150: 459, 180: 456, 200: 442, 211: 412, 221: 386, 232: 366, 244: 353, 252: 343, 257: 337, 260: 331})
    m = (np.abs(X) <= hw[:, None]) & (R >= 63) & (R <= 259); u = X / np.maximum(hw[:, None], 1); mid = (0.38 * zf + 0.62 * zb)[:, None]; full = keys({62: 2.25, 110: 2.4, 150: 3.3, 170: 3.9, 200: 3.7, 225: 2.8, 250: 2.2, 260: 2.1})[:, None]
    z0 = mid + (zf[:, None] - mid) * dome(u, full); ridge = keys({62: 14, 150: 12, 190: 8, 204: 5.6, 212: 5, 220: 6, 232: 10, 245: 14, 260: 14})[:, None]
    z0 = z0 + (prof - zf)[:, None] * np.exp(-(X / ridge) ** 2) - 1.2 * np.exp(-((np.abs(X) - 33) / 15) ** 2) * np.exp(-((R - 186) / 12.) ** 2)      # nose and lips, eye hollows
    g = Grid(58, 264, 300, 468, -80, 98, 1.5); f = g.slab(m, z0, mid + (zb[:, None] - mid) * dome(u, 2.2))
    em = S['face'] & (C > 366) & (C < 397) & (R > 173) & (R < 213); out = np.abs(g.c - CX)[None, :, None] - (57 + 0.66 * np.clip(ZC - g.z - 367, 0, 40))[None, None, :]     # ears from the side view, standing out to the back
    f = smin(f, np.maximum(g.sideways(em), np.maximum(out, -out - 9)).astype(np.float32), 2.5); v, t = surface(g, f, 16000, 5)
    from scipy.interpolate import griddata
    fr = (normals(v, t)[:, 2] > 0.1) & (v[:, 2] > 5); gx, gr = np.arange(-60, 61.0), np.arange(145, 262.0); hh = griddata((v[fr, 0], SOLE - v[fr, 1]), v[fr, 2], tuple(np.meshgrid(gx, gr)), 'linear'); bad = np.isnan(hh); hh = hh[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    FACE['h'] = lambda x, r: nd.map_coordinates(hh, [np.asarray(r) - 145, np.asarray(x) + 60], order=1, mode='nearest')
    def long(p):
        r = SOLE - p[:, 1]; ax = np.abs(p[:, 0]); e = (ax > 8) & (ax < 60) & (r > 146) & (r < 206); m = (ax < 18) & (r > 220) & (r < 242); return np.where(p[:, 2] < 12, 99, np.where(e | m, 1.7, np.where(((r > 195) & (ax < 52)) | ((r > 122) & (r < 200)), 4.5, 99)))
    v, t = refine(v, t, long); front_ = v[:, 2] > 12; e = np.where(front_, at8(EYE, np.abs(v[:, 0]), SOLE - v[:, 1]), 9.0); v, t, e = slice_(v, t, e); t = t[~((e[t] <= 0).all(1) & (e[t] < 0).any(1))]
    r = SOLE - v[:, 1]; f_ = np.where((np.abs(v[:, 0]) < 16) & (v[:, 2] > 12), r - lipline(v[:, 0]), 50.0); f_ = np.where((f_ == 50) & (r < 230), -50, f_); v, t, f_ = slice_(v, t, np.where(np.abs(f_) > 6, np.sign(f_) * 6, f_))
    line_ = np.flatnonzero((f_ == 0) & (np.abs(v[:, 0]) < 12.8) & (v[:, 2] > 12)); low = f_[t].mean(1) > 0; dup = np.arange(len(v)); dup[line_] = len(v) + np.arange(len(line_)); t = np.where(low[:, None], dup[t], t)
    v = np.concatenate([v, v[line_]]); f_ = np.concatenate([np.where(f_ >= 0, 1, -1), np.ones(len(line_))]); f_[line_] = -1; used = np.unique(t); ren = np.full(len(v), -1); ren[used] = np.arange(len(used)); v, t, f_ = v[used], ren[t], f_[used]
    def grip(ax, r):
        u, l = np.interp(ax, UP[:, 0] - CX, UP[:, 1]), np.interp(ax, LOW[:, 0] - CX, LOW[:, 1]); s_ = ramp(ax, 14.5, 19) * (1 - ramp(ax, 53, 57)); up = r < (u + l) / 2; return s_ * up * np.clip((r - u + 5.5) / 5.5, 0, 1), s_ * ~up * ramp(l + 11 - r, 0, 11)
    MORPH['head'] = blink(v[:, 0], SOLE - v[:, 1], v[:, 2], lambda ax, r: tuple(w * (v[:, 2] > 12) for w in grip(ax, r))); MORPH['head'].update({k: mouth_move(k, v, f_) for k in MOUTH}); MORPH['head'].update({k: brow_move(k, v) for k in BROW})
    # the skin behind the fringe; the strands that cross her eyes stay painted
    face = F['face'] & (np.abs(X) < hw[:, None] - 5) & (R < 258) & ~((R > 203) & (np.abs(X) > 37)) & ~((R > 236) & (np.abs(X) > hw[:, None] - 4)); eyes = (R > 168) & (R < 200) & (np.abs(X) > 8) & (np.abs(X) < 55) & ~((X > -20) & (X < 0) & (R < 197))
    eyes |= (R > 148) & (R < 172) & (X > 17) & (X < 48)                    # her open brow
    ok = nd.binary_erosion(face, iterations=3) | (eyes & fgF & ~F['hair']); lum = front4.sum(-1); violet = (front4[..., 2] - front4[..., 1] > 45) & ~eyes & (R < 172)
    ok &= ~nd.binary_dilation(violet, iterations=2); im = fill(front4, ok, 0); plain = soft(front4, ok & ~nd.binary_dilation((R > 144) & (R < 204) & (np.abs(X) > 6), iterations=2), 1)
    r4 = f4[..., :3].astype(np.float32); ear = fill(side, S['face'] & (C > 312) & (R > 168) & (R < 246) & ((R < 213) | (C < 388)) & ((side.sum(-1) > 560) | (C > 362)) & ((side[..., 0] - side[..., 2] > 14) | (side.sum(-1) < 500)), 2)
    okf = nd.gaussian_filter(ok.astype(np.float32), 0.8)
    def colour(p, n):
        r, c = SOLE - p[:, 1], p[:, 0] + CX; a = pick(im, r, c); rr, cc = x4(r, c); sharp = np.stack([nd.map_coordinates(r4[..., i], [rr, cc], order=1) for i in range(3)], 1)
        k = np.clip(nd.map_coordinates(okf, [r, c], order=1) * 3 - 2, 0, 1)[:, None] * (n[:, 2] > 0.15)[:, None]; a = a * (1 - k) + sharp * k
        brow = p[:, 0] < -12; mr, mc = x4(r, CX - p[:, 0]); mk = (ramp(r, 146, 149) * (1 - ramp(r, 176, 179)) * brow * ramp(-p[:, 0], 13, 17) * (n[:, 2] > 0.1))[:, None]     # her other brow is behind the bangs: the open one, mirrored
        a = a * (1 - mk) + mk * np.stack([nd.map_coordinates(r4[..., i], [mr, mc], order=1) for i in range(3)], 1); col = ZC - p[:, 2]; b = np.maximum(ramp(col, 334, 340), ramp(p[:, 0], -20.5, -18.5) * (1 - ramp(p[:, 0], 15, 17)) * ramp(r, 144, 148) * (1 - ramp(r, 194, 199)))[:, None]; a = a * (1 - b) + b * pick(plain, r, c)
        e = (ramp(ZC - p[:, 2], 367, 370) * np.maximum(ramp(np.abs(n[:, 0]), 0.4, 0.6), np.abs(p[:, 0]) > 57.5) * ramp(r, 176, 179) * (r < 240))[:, None]; return a * (1 - e) + e * pick(ear, r, ZC - p[:, 2])
    rimS = nd.gaussian_filter((em & ~nd.binary_erosion(em, iterations=2) & (C > 374)).astype(np.float32), 0.6)      # the ear's drawn edge, behind and above
    emS = nd.gaussian_filter(nd.binary_erosion(em, iterations=1).astype(np.float32), 1.2)
    cheek = pick(plain, np.full(9, 216.), CX + np.linspace(-14, 14, 9)).mean(0)
    def painted(p, n):
        """The lashes, the eyes and the lip line are parts of their own: only skin here."""
        # skin is one clean tone; only the brows, the nose and the ear come from the drawings, each inside a soft mask
        ax, r = np.abs(p[:, 0]), SOLE - p[:, 1]; h = ZC - p[:, 2]; on = (n[:, 2] > 0.1) * (p[:, 2] > 5); keep = np.maximum(ramp(ax, 8, 12) * (1 - ramp(ax, 50, 54)) * ramp(r, 149, 152) * (1 - ramp(r, 162, 166)), (1 - ramp(ax, 5, 8)) * ramp(r, 196, 200) * (1 - ramp(r, 209.5, 211))) * on
        lids = ramp(ax, 9, 12) * (1 - ramp(ax, 53, 57)) * ramp(r, 164, 168) * (1 - ramp(r, 196, 200)) * on; e_ = np.clip(nd.map_coordinates(emS, [r, h], order=1) * 2.4 - 1.0, 0, 1) * (np.maximum(ramp(np.abs(n[:, 0]), 0.3, 0.5), ax > 57.5)) * (ax > 50); keep = np.maximum(np.maximum(keep, lids), e_)[:, None]; raw = colour; clean = lambda q, m_: np.where(keep > 0, raw(q, m_), 0) * keep + (1 - keep) * cheek
        k = (np.maximum(1 - ramp(at8(LSD, ax, r), 1.2, 2.4), np.maximum(1 - ramp(at8(EYE, ax, r), -0.2, 0.5), 1 - ramp(np.hypot(ax - 17, r - 181), 3.5, 4.5))) * (n[:, 2] > 0.05) * (p[:, 2] > 5))[:, None]; a = clean(p, n) * (1 - k) + k * cheek
        k = ((ax > 40) * (ax < 52) * ramp(r, 190, 191.5) * (1 - ramp(r, 199, 202)) * (p[:, 2] > 5) * (n[:, 2] > 0.05))[:, None]; a = a * (1 - k) + k * cheek
        k = (np.clip(nd.map_coordinates(rimS, [r, h], order=1) * 2 - 0.6, 0, 1) * (ax > 52) * (p[:, 2] < 25))[:, None]; a = a * (1 - k) + k * np.array([96, 52, 84.])
        # cheeks by rule: the drawn blush ends in hair tips and hard edges
        k = (ramp(ax, 14, 26) * (1 - ramp(ax, 55, 58.5)) * ramp(r, 196.5, 199.5) * (1 - ramp(r, 224, 238)) * (n[:, 2] > 0.02) * (p[:, 2] > 0))[:, None]; red = (0.62 * np.exp(-((ax - 39) / 11) ** 2 - ((r - 206) / 7.5) ** 2))[:, None]; a = a * (1 - k) + k * (cheek * (1 - red) + red * np.array([247, 196, 196.]))
        k = (ramp(r - 217 - 1.06 * np.maximum(370 - h, 0), 0, 1.5) * ramp(ZC - p[:, 2], 324, 328))[:, None] * (1 - e_[:, None]); a = a * (1 - k) + k * (SKIN - np.array([26, 50, 48]))      # under the jaw
        q = r - lipline(p[:, 0]); k = ((1 - ramp(np.abs(q), 2.6, 4)) * (1 - ramp(np.abs(p[:, 0]), 15.5, 17.5)) * (p[:, 2] > 5))[:, None]; f = np.clip(q / 9 + 0.5, 0, 1)[:, None]; lip = cheek; return a * (1 - k) + k * lip
    return v, t, painted, lambda p: W_(p, Head=1.0)

def patch(x0, x1, r0, r1, s, dz):
    x, r = np.meshgrid(np.arange(x0, x1, s), np.arange(r0, r1, s)); n, m = x.shape; k = np.arange(n * m).reshape(n, m); a, b, c, d = k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel()
    x, r = x.ravel(), r.ravel(); return np.stack([x, SOLE - r, FACE['h'](x, r) + dz], 1), np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
def both(v, t):
    """The same for her other eye, mirrored."""
    return np.concatenate([v, v * [-1, 1, 1]]), np.concatenate([t, t[:, ::-1] + len(v)])
def eyes():
    """The drawn eyes on their own sheet just behind the lids; under the lashes the iris simply goes on."""
    v, t = patch(14, 58, 172, 204, 1.6, 0); e = at8(EYE, v[:, 0], SOLE - v[:, 1]); t = t[(e[t] < np.where(v[t, 0] > 48, 0.6, 2.5)).any(1)]; v, t = both(v, t); ax, r = np.abs(v[:, 0]), SOLE - v[:, 1]; v[:, 2] = FACE['h'](v[:, 0], r) - 1.1 * np.sqrt(1 + np.clip(FACE['h'](ax - 1, r) - FACE['h'](ax, r), 0, 3) ** 2)
    r4 = f4[..., :3].astype(np.float32)
    def colour(p, n):
        r, x = SOLE - p[:, 1], p[:, 0]; ax = np.abs(x); r = np.maximum(r, np.interp(ax, UP[:, 0] - CX, UP[:, 1]) + 1.0); rr, cc = x4(r, np.where(ax > 45, ax, x) + CX); a = np.stack([nd.map_coordinates(r4[..., i], [rr, cc], order=1) for i in range(3)], 1)
        hi, lo_ = a.max(1), a.min(1); k = (ramp((hi - lo_) / np.maximum(hi, 1), 0.12, 0.26) * (a[:, 2] > a[:, 1] + 8))[:, None]; q = ramp(r, 183.5, 191.5)[:, None]; a = a * (1 - k) + k * a * (np.array([.60, .56, .80]) * (1 - q) + q * np.array([.80, .87, .96]))      # the sharp face came out pinker than the drawing
        k = np.maximum(ramp(ax, 41.7, 42.5) * ramp(r, 189, 191), np.maximum(ramp(ax, 46.0, 47.5) * ramp(r, 184, 186), 1 - ramp(ax, 21.5, 22.5)))[:, None]; white = np.array([250, 247, 250.]) * (1 - ramp(r, 193.5, 197)[:, None]) + ramp(r, 193.5, 197)[:, None] * [250, 226, 218.]; return a * (1 - k) + k * white       # no loose lower lashes: they read as dirt
    MORPH['eyes'] = {}; return v, t, colour, lambda p: W_(p, Head=1.0)
LASH = np.array([(400.4, 183.6), (402.2, 180), (404, 177.2), (406.5, 175), (410, 173.6), (414, 172.9), (418, 172.7), (422, 172.9), (426, 173.4), (429, 172), (432, 170.6), (430.6, 172.8), (429.6, 174.2), (432, 174.8), (435, 175.7), (437.5, 176.2), (440, 175.6), (438, 177.1), (436, 177.8), (438, 179.2), (440.5, 180.8),
    (443.5, 181), (441.5, 182.9), (438, 184), (436.6, 186), (434.4, 189.6), (431, 193), (432.2, 189.4), (433.4, 186), (434.2, 183.6), (433, 182.4), (429, 180.1), (425, 178.3), (420, 177.4), (415, 177.6), (410, 178.8), (407, 180.6), (404, 183), (400, 185.8)])     # her open eye's upper lashes, traced
LASH = np.where(LASH[:, :1] > 434, np.stack([434 + (LASH[:, 0] - 434) * 0.48, LASH[:, 1]], 1), LASH); LSD = poly_sd(LASH)
def lash():
    v, t = patch(13, 59, 168, 195, 0.7, 0); v, t, e = slice_(v, t, at8(LSD, v[:, 0], SOLE - v[:, 1])); t = t[(e[t] <= 0).all(1)]; used = np.unique(t); ren = np.full(len(v), 0); ren[used] = np.arange(len(used)); v, t = both(v[used], ren[t]); ax, r = np.abs(v[:, 0]), SOLE - v[:, 1]; slope = np.clip(FACE['h'](ax - 1, r) - FACE['h'](ax, r), 0, 3); v[:, 2] = FACE['h'](v[:, 0], r) + 0.5 * np.sqrt(1 + slope ** 2)
    MORPH['lash'] = blink(v[:, 0], r, v[:, 2], lambda ax, r: ((ax > 0) * 1.0, ax * 0)); tail = np.maximum(r - np.interp(ax, UP[:, 0] - CX, UP[:, 1]) - 0.4, 0) * 0.7 * (ax > 40)
    for k, (sg, *_) in LID.items(): MORPH['lash'][k][:, 1] += tail * (v[:, 0] * sg > 0)     # the outer tail folds up under the shut lid
    def colour(p, n):
        ax, r = np.abs(p[:, 0]), SOLE - p[:, 1]; k = np.maximum(1 - ramp(ax, 16, 24), np.maximum(ramp(r, 184, 191), ramp(ax, 50, 55)))[:, None]; hi = (0.35 * np.exp(-((r - np.interp(ax, UP[:, 0] - CX, UP[:, 1]) + 2.6) / 0.5) ** 2) * np.exp(-((ax - 31) / 8) ** 2))[:, None]
        c = np.array([32, 22, 36.]) * (1 - k) + k * np.array([88, 60, 78.]); return c * (1 - hi) + hi * np.array([120, 88, 128.])
    return v, t, colour, lambda p: W_(p, Head=1.0)
def mouth():
    """Behind the lip line: an upper and a lower sheet that meet at the back, and a row of teeth. Shut, they lie flat in the line."""
    x = np.linspace(-12.8, 12.8, 33); r = lipline(x); z = FACE['h'](x, r); D_ = [0, 1.5, 5, 9, 15]; P_, T_, tag, mv = [], [], [], {k: [] for k in MOUTH}; n = len(x)
    def sheet(rows):
        k = sum(map(len, P_)); T_.extend([(k + i * n + j, k + (i + 1) * n + j, k + (i + 1) * n + j + 1) for i in range(rows - 1) for j in range(n - 1)] + [(k + i * n + j, k + (i + 1) * n + j + 1, k + i * n + j + 1) for i in range(rows - 1) for j in range(n - 1)])
    edge = np.stack([x, SOLE - r, z], 1); mvs = {k: [mouth_move(k, edge, np.full(n, s_)) for s_ in (-1, 1)] for k in MOUTH}
    for s_ in (0, 1):
        sheet(len(D_))
        for i, d in enumerate(D_):
            P_.append(np.stack([x * (1 - 0.015 * d), SOLE - r, z - d - 0.02], 1)); tag.append(np.full(n, i / 4 + 2 * s_))
            for k in MOUTH: a, b = mvs[k][s_], mvs[k][1 - s_]; w = 0.55 * (d / 15) ** 1.5; mv[k].append(a * (1 - w) + b * w)
    sheet(2); xt = x * 0.9; rt = lipline(xt); up = {k: mouth_move(k, np.stack([xt, SOLE - rt, FACE['h'](xt, rt)], 1), np.full(n, -1)) for k in MOUTH}
    for i in (0, 1):
        hang = 3.3 * (1 - (x / 12.8) ** 4); P_.append(np.stack([xt, SOLE - (rt - 0.6 + i * (hang + 0.6)), FACE['h'](xt, rt) - 1.6 - i * .4], 1)); tag.append(np.full(n, 5.0))
        for k in MOUTH: mv[k].append(up[k] + (i * hang * dict(Round=0.7, Wide=0.45).get(k, 0))[:, None] * [0, 1, 0])
    sheet(2); xl = x * 1.03; rl = lipline(xl); up = {k: mouth_move(k, np.stack([xl, SOLE - rl, FACE['h'](xl, rl)], 1), np.full(n, -1)) for k in MOUTH}      # the drawn lip line, on the upper lip's edge
    for i in (0, 1):
        w = (0.28 + 0.5 * np.abs(x / 12.8) ** 1.5) * (1 - 0.8 * np.abs(x / 12.8) ** 16); P_.append(np.stack([xl, SOLE - (rl + (2 * i - 1) * w), FACE['h'](xl, rl) + 0.35], 1)); tag.append(np.full(n, 6.0))
        for k in MOUTH: mv[k].append(up[k])
    v = np.concatenate(P_); MORPH['mouth'] = {k: np.concatenate(m) for k, m in mv.items()}
    def colour(p, n, g):
        g = g[:, 0]; q = np.where(g > 1.5, g - 2, g); c = np.array([150, 62, 84.]) * (1 - ramp(q, 0.1, .8))[:, None] + np.array([96, 30, 56.]) * ramp(q, 0.1, .8)[:, None]; tongue = ((g > 1.5) & (g < 4) & ((p[:, 0] / 8.5) ** 2 + ((q - 0.42) / 0.36) ** 2 < 1))[:, None]; line = np.array([92, 62, 74.]) + (1 - ramp(np.abs(p[:, 0]), 2, 7))[:, None] * [60, 48, 48.]; return np.where((g > 5.5)[:, None], line, np.where((g > 4)[:, None], [252, 248, 250.], np.where(tongue, [226, 118, 132.], c)))
    tris = np.array(T_); k = len(D_) * n; uvd = np.stack([np.tile(x, 2 * len(D_) + 4) + 14, np.concatenate([np.full(n, d * 1.2 + (i >= 5) * 22 + (i >= 10) * 22 + (i >= 12) * 8) for i, d in enumerate(D_ + D_ + [0, 5, 0, 3])])], 1); return v, tris, colour, lambda p: W_(p, Head=1.0), np.concatenate(tag)[:, None], (np.arange(len(v)), tris, uvd, np.zeros(len(v), int), np.array([[28., 58]]))

# ------------------------------------------------------------ hair: a cap on the skull and locks swept along lines traced from the drawings
sideHair = S['hair'] | S['face'] | S['crown']; hf, hb = runs(sideHair, 60, 757, 3)
hairW = keys({56: 4, 60: 24, 66: 38, 76: 53, 88: 64.5, 100: 74, 120: 84.5, 140: 88.5, 170: 89.5, 210: 90.5, 312: 92})
hairF = keys({56: 385, 60: 352, 68: 334, 80: 316, 100: 299, 120: 291, 140: 288, 160: 290, 180: 296, 200: 304, 230: 312, 312: 312})
hairB = keys({56: 385, 58: 410, 66: 432, 80: 447, 100: 458, 130: 466, 160: 467, 200: 463, 250: 461, 312: 466})
BASE, SHADE, DEEP, LINE, SHINE = np.array([[147, 96, 187], [101, 53, 155], [78, 34, 128], [58, 26, 96], [184, 139, 221.]])
def strands(u, t, seed, p, n, inside, band=None):
    """Cel-painted hair: flat tone, a few tapering lines along the lock, the shine ring round the head. No shade: the light does that."""
    r = SOLE - p[:, 1]; w = lambda a, b: 0.5 + 0.5 * np.sin(a + seed * b); mix = lambda c, k, d: c * (1 - k[:, None]) + d * k[:, None]
    c = np.tile(BASE, (len(u), 1)); side_ = np.where(w(0, 9.7) > 0.5, 1, -1)
    ring = 115 + 4 * (w(0, 3.7) - 0.5) - 3 * u * side_; low_ = ring + 6.5 + 4.5 * np.sin(u * 2.4 + seed * 5) + 1.8 * np.sin(u * 7 + seed * 11); top_ = ring - 8 + 1.6 * np.cos(u * 3.5 + seed * 3); gap = np.abs(u - 0.9 * (w(0, 7.3) - 0.5)) - 0.10 * np.clip((r - top_ - 2) / 9, 0, 1)
    h = ramp(r, top_, top_ + 1.4) * (1 - ramp(r, low_, low_ + 1.8)) * np.clip(gap * 30, 0, 1)      # one block of light to a lock, its lower edge in waves, one thin notch that opens downwards
    if band is not None: h = band
    low = 335 + 25 * w(0, 5.1) + 16 * np.sin(u * 6 + seed); h = np.maximum(h, 0.6 * ramp(r, low - 16, low - 10) * (1 - ramp(r, low + 3, low + 18)) * (p[:, 2] < 0) * (np.abs(u) < 0.62))
    c = mix(c, h * ((np.abs(u) < 0.8) | (band is not None)), SHINE)
    for k in range(1):
        u0 = -0.25 + 0.7 * k + 0.25 * (w(k, 13.1 + k) - 0.5); lo = 0.05 + 0.5 * w(k * 2, 5.3); width = 0.075 * np.clip(np.minimum(t - lo, lo + 0.42 - t) * 6, 0, 1); c = mix(c, (1 - ramp(np.abs(u - u0), width * 0.6, width + 0.05)) * np.clip(width * 40, 0, 1) * 0.7, DEEP)
    return mix(c, ramp(np.abs(u), 0.90, 0.97) * 0.55, LINE)
def cap():
    a, b = CX - hairW, CX + hairW; m = (C >= a[:, None]) & (C <= b[:, None]) & (R > 57) & (R < 300); u = X / hairW[:, None]; zf, zb = ZC - hairF[:, None] - 3, ZC - hairB[:, None] + 3; mid = 0.45 * zf + 0.55 * zb
    g = Grid(52, 304, 288, 480, -96, 104, 1.8); f = g.slab(m, mid + (zf - mid) * dome(u, 2.3), mid + (zb - mid) * dome(u, 2.4))
    # the hairline as a line in the side view: forehead, temple, round the ear, down behind it
    line = keys({56: 280, 90: 296, 104: 322, 120: 334, 145: 344, 156: 354, 162: 366, 167: 388, 172: 403, 215: 404, 250: 418, 304: 428}); rr, zz = np.meshgrid(g.r, ZC - g.z, indexing='ij')
    f = -smin(-f, (zz - np.interp(rr, np.arange(H), line))[:, None, :], 9.0)
    lim = np.interp(g.r, np.arange(H), hairW)[:, None] - 15 * ramp(g.r, 112, 165)[:, None] * (1 - ramp(ZC - g.z, 362, 408))[None]; f = -smin(-f, lim[:, None, :] - np.abs(g.c - CX)[None, :, None], 8.0); v, t = surface(g, f, 9000, 8)      # narrower at the temples, where the locks hang
    def colour(p, n):
        an = np.arctan2(p[:, 0], -(p[:, 2] + 5)); r = SOLE - p[:, 1]; q = an * 15 / (2 * np.pi) + 0.35 * np.sin(an * 3) + 0.25 * np.sin(r / 30); i = np.floor(q); u = (q - i) * 2 - 1; near_ = np.hypot(p[:, 0], p[:, 2] + 5); fine = np.clip((near_ - 14) / 40, 0, 1)
        # the light on the cap runs on over all its strands: a belt whose lower edge ends in long points, the upper one in short ones
        s = an * 95; hs = lambda k, a: (np.sin((k + 3.7) * a) * 43758.5453) % 1; mid_ = 112 + 1.8 * np.sin(s / 34); up_ = mid_ - 8 + 1.5 * np.sin(s / 6.3 + 1) + 1.2 * np.sin(s / 15); dn_ = mid_ + 4 + 2.2 * np.sin(s / 7.7) + 2 * np.sin(s / 19 + 2)
        for w_, a, deep, high in ((13.0, 12.9898, 11, 0), (17.0, 78.233, 8, 0), (15.0, 39.346, 0, 7)):      # points of uneven width and length, most places have none
            q_ = s / w_ + 0.4 * np.sin(s / 29); k_ = np.floor(q_); e = np.clip(1 - np.abs(q_ - k_ - 0.5) * w_ / (2.2 + 3.2 * hs(k_, a * 1.7)), 0, 1) ** 0.8 * (0.35 + 0.65 * hs(k_, a)) * (hs(k_, a * 2.3) > 0.3); dn_ = dn_ + deep * e; up_ = up_ - high * e
        q_ = s / 14 + 0.5 * np.sin(s / 23); k_ = np.floor(q_); cut_ = np.clip((np.abs(q_ - k_ - 0.2 - 0.6 * hs(k_, 5.17)) * 14 - (0.5 + 1.6 * hs(k_, 9.1)) * np.clip((r - up_) / 14, 0, 1) - 0.1) * 2, 0, 1)      # thin gaps between the strands, wider below
        belt = ramp(r, up_, up_ + 1.4) * (1 - ramp(r, dn_, dn_ + 1.6)) * np.where(hs(k_, 3.3) > 0.35, cut_, 1)
        kz = ramp(p[:, 2], 8, 30); c = strands(u * (0.55 + 0.45 * fine) * (1 - 0.8 * kz) + 0.3 * kz, np.clip((r - 57) / 190, 0, 1), np.round((i * 0.618) % 1 * 10, 3), p, n, ramp(r, 215, 245), belt); k = np.maximum(1 - ramp(near_, 10, 30), np.maximum(ramp(-n[:, 1], -0.05, 0.2), ramp(n[:, 2], 0.45, 0.7) * ramp(r, 104, 150)))[:, None] * 0.9; return c * (1 - k) + k * BASE
    return v, t, colour, lambda p: chain(p, ['Head', 'Hair1'], [(262, 34)])
def on_cap(x, r, off=2.0):
    """z of the hair's front on the head at x, row r."""
    k = np.arange(H); hw, a, b = (np.interp(r, k, q) for q in (hairW, hairF, hairB)); mid = ZC - (0.45 * a + 0.55 * b); return mid + (ZC - a - mid) * dome(x / (hw + 1), 2.3) + off
class Locks:
    def __init__(s): s.v, s.t, s.a, s.uv, s.n = [], [], [], [], 0
    def add(s, pts, w, thick=0.45, axis=None, rise=0.0, tip=0.55, root=0.55, nr=12, n=26, wave=0.0, ws=None, calm=0.0):
        """One lock: pts = (x, row, z) down its middle, w = half width; the flat side faces away from `axis` (x, z)."""
        pts = np.array(pts, float); pts[:, 1] = SOLE - pts[:, 1]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; d /= d[-1]; q = np.linspace(0, 1, n)
        P = np.stack([nd.gaussian_filter1d(np.interp(np.linspace(0, 1, 8 * n), d, pts[:, k]), (0.45 if ws is None else 0.16) * n, mode='nearest') for k in range(3)], 1); P[0], P[-1] = pts[0], pts[-1]; P = P[np.round(q * (8 * n - 1)).astype(int)]; s.n += 1; seed = s.n * 0.618 % 1 * 10
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); o = np.stack([P[:, 0] - axis[0], 0 * q, P[:, 2] - axis[1]], 1) if axis is not None else np.tile([0, 0, -1.], (n, 1))
        N = o - (o * T).sum(1, keepdims=True) * T; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); B = np.cross(T, N)
        ww = w * np.minimum(root + (1 - root) * np.clip(q / 0.25, 0, 1), 1) * np.clip((1 - q) / tip, 0, 1) ** 0.62 + 0.15
        if ws is not None: ww = np.maximum(nd.gaussian_filter1d(np.interp(q, d, ws), 1.2, mode='nearest') * np.clip((1 - q) / 0.05, 0, 1) ** 0.5, 0.15); w = max(ws)      # traced half widths
        th = thick * np.minimum(ww, w * 0.8); P = P + N * (rise * ramp(q, 0, 0.2) - 2 - (0 if ws is None else 8 * (1 - ramp(q, 0.0, 0.07))))[:, None] + B * (wave * np.sin(q * 6 + seed) * q)[:, None]
        ph = np.arange(nr) / nr * 2 * np.pi; cu, sn = np.cos(ph), np.sin(ph); sn = np.where(sn < 0, 0.55 * sn, sn)
        V = P[:, None] + B[:, None] * (cu[None] * ww[:, None])[..., None] + N[:, None] * (sn[None] * th[:, None])[..., None]; k0 = sum(map(len, s.v)); i, j = np.meshgrid(np.arange(n - 1), np.arange(nr), indexing='ij'); a, b, c, e = i * nr + j, i * nr + (j + 1) % nr, (i + 1) * nr + j, (i + 1) * nr + (j + 1) % nr
        t = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([b, e, c], -1).reshape(-1, 3)])
        v = V.reshape(-1, 3); fn = normals(v, t); t = t[:, ::-1] if ((v - np.repeat(P, nr, 0)) * fn).sum() < 0 else t
        i, j = np.meshgrid(np.arange(n), np.arange(nr + 1), indexing='ij'); turn = ((v - np.repeat(P, nr, 0)) * fn).sum() < 0; x = i * (nr + 1) + j; a, b, c, e = x[:-1, :-1].ravel(), x[:-1, 1:].ravel(), x[1:, :-1].ravel(), x[1:, 1:].ravel(); tt = np.concatenate([np.stack([a, b, c], 1), np.stack([b, e, c], 1)]); tt = tt[:, ::-1] if turn else tt
        size = np.array([2.3 * w + 2, np.linalg.norm(np.diff(P, axis=0), axis=1).sum()]); s.uv.append(((i * nr + j % nr).ravel() + k0, tt, np.stack([j.ravel() / nr, i.ravel() / (n - 1)], 1) * size, size))
        s.v.append(v); s.t.append(t + k0); s.a.append(np.stack([np.tile(cu, n), np.repeat(q, nr), np.full(n * nr, seed), np.tile((sn < -0.05) * float(thick < 0.6), n)], 1))
    def part(s, dark=0.0):
        def colour(p, n, a): return strands(np.clip(a[:, 0], -1, 1), a[:, 1], np.round(a[:, 2], 3), p, n, np.maximum(a[:, 3], dark))
        return np.concatenate(s.v), np.concatenate(s.t), colour, lambda p: chain(p, ['Head', 'Hair1', 'Hair2', 'Hair3'], [(262, 40), (400, 50), (560, 50)]), np.concatenate(s.a), s.strips()
    def strips(s):
        """Each lock unrolled to one strip of the atlas, in the form charts() returns."""
        off = np.cumsum([0] + [len(q[0]) for q in s.uv]); return np.concatenate([q[0] for q in s.uv]), np.concatenate([q[1] + o for q, o in zip(s.uv, off)]), np.concatenate([q[2] for q in s.uv]), np.repeat(np.arange(len(s.uv)), np.diff(off)), np.array([q[3] for q in s.uv])
def fringe():
    """Bangs and side locks, traced on the front view (column, row[, side view column]); without a side column they lie on the head."""
    L = Locks()
    def lay(pts, w, off=3.0, **k):
        if len(pts[0]) == 2 and pts[0][1] < 95 and pts[0][0] > 340: (x0, r0), *_ = pts; pts = [(384 + (x0 - 384) * 0.5, 62), (384 + (x0 - 384) * 0.8, 69)] + list(pts); k = dict(dict(root=0.25), **k)      # the roots meet inside the crown, not in a row of blunt ends under it
        L.add([(q[0] - CX, q[1], ZC - q[2] if len(q) > 2 else on_cap(q[0] - CX, q[1], off)) for q in pts], w, **dict(dict(axis=(0, -30)), **k))
    # her right side, from the outside in: three sweeping locks whose tips turn under the cheek and the jaw
    lay([(345, 90), (311, 112), (296, 150), (296, 184, 384), (304, 220, 366), (320, 249, 342), (350, 264, 318)], 13, 2, tip=.45)
    lay([(352, 86), (322, 108), (308, 142), (306, 170, 362), (310, 196, 351), (319, 217, 337), (337, 234, 321)], 11, 4, tip=.45)
    lay([(362, 82), (334, 104), (321, 142), (317, 172, 341), (322, 194, 333), (330, 210, 325), (345, 223, 316)], 10.5, 4.5, tip=.45)
    # bangs: full down to the brow, then single hairs over the open eye, one broad lock beside the parting
    for q, w in (([(372, 79), (350, 104), (337, 132), (330, 163)], 8), ([(378, 78), (360, 104), (348, 130), (341, 162)], 7.5), ([(384, 78), (369, 104), (358, 130), (351, 158)], 7), ([(389, 78), (379, 106), (370, 132), (363, 160)], 7)): lay(q, w, 3.6, tip=.42, thick=.28)
    for q in ([(352, 128), (345, 150), (340, 172)], [(357, 126), (353, 150), (347, 174)], [(362, 126), (357, 150), (354, 170)], [(368, 126), (363, 152), (358, 172)], [(373, 126), (370, 152), (365, 176)]): lay(q, 2.3, 4.8, tip=.95, thick=.5)
    lay([(393, 77), (389, 106), (380, 140), (373, 164), (367, 186)], 6, 4.2, tip=.6, thick=.3)
    lay([(398, 77), (396, 106), (392, 140), (385, 168), (373, 191)], 11.5, 4.4, tip=.62, thick=.28)
    for q in ([(378, 78), (354, 102), (342, 126), (337, 146)], [(384, 78), (372, 104), (364, 126), (359, 146)], [(394, 78), (386, 104), (380, 126), (375, 146)]): lay(q, 12, 2.6, tip=.3, thick=.35)      # closes the gaps between them
    lay([(396, 84, 326), (396, 104, 303), (392, 138, 296), (385, 166, 296), (375, 190, 301)], 9.5, axis=(-300, 0), tip=.6, thick=.2)      # the edge of the bangs is as deep as the side view shows it, no gap to the forehead
    # her left side: the lock along the face, the temple in front of the ear, then the locks behind the ear
    lay([(399, 84, 330), (422, 100, 330), (441, 130, 344), (448, 158, 348), (447, 180, 348), (443, 202, 344), (433, 217, 334), (416, 228, 319)], 11, 4, tip=.5)
    lay([(398, 84), (436, 102, 346), (452, 130, 354), (455, 158, 361), (449, 195, 368)], 11, 3, tip=.55)
    # over the temple: one broad lock down to the top of the ear and back over it, a small one ends in a point before the ear
    lay([(424, 92, 334), (450, 118, 344), (460, 142, 354), (464, 160, 370), (466, 168, 390), (468, 182, 408), (467, 215, 416)], 14, tip=.45, thick=.24)
    lay([(440, 104, 344), (457, 132, 352), (462, 158, 360), (464, 178, 365), (464, 196, 367)], 7.5, tip=.5, thick=.3)
    lay([(434, 92, 368), (458, 122, 386), (466, 160, 402), (465, 202, 401), (457, 232, 382), (445, 251, 360), (425, 260, 340)], 11, tip=.5)
    lay([(434, 90, 384), (460, 122, 400), (468, 160, 413), (464, 215, 416), (463, 256, 396), (454, 283, 358), (424, 295, 322)], 16, tip=.5, thick=.32)
    lay([(434, 88, 398), (461, 122, 412), (466, 170, 422), (466, 222, 422), (470, 268, 402), (470, 296, 376), (452, 312, 350)], 15, tip=.5, thick=.32)
    lay([(316, 104), (297, 138, 362), (280, 180, 374), (271, 215, 378), (274, 243, 374), (291, 263, 368)], 3.2, thick=.8, tip=.4)
    return L.part()
BX = {k: keys(q) for k, q in dict(env={60: 60, 120: 80, 230: 94, 300: 118, 360: 146, 420: 176, 480: 200, 540: 216, 600: 220, 650: 206, 700: 178, 760: 146}, gap={240: 0, 290: 3, 340: 20, 390: 46, 440: 64, 490: 78, 540: 90, 580: 92, 630: 80, 690: 54, 760: 36},
      bulge={100: -3, 160: -11, 220: -17, 290: -16, 340: -11, 400: 6, 480: 22, 600: 36, 670: 22, 760: 0}, front={100: 400, 290: 440, 430: 452, 560: 458, 640: 494, 700: 512, 757: 520}).items()}
def tail():
    """The long hair down her back: three layers between the front and back edge of the hair in the side view, parted as in the back view."""
    L = Locks(); k = np.arange(H); at = lambda q, r: np.interp(r, k, q); L.dark = []
    def z_(x, r, dep):
        back_, fr = at(hb, r) - 5 + at(BX['bulge'], r), at(BX['front'], r); e = np.clip(np.abs(x) / at(BX['env'], r), 0, 1.35); col = back_ + (fr - back_) * np.clip(dep + (1 - dep) * 0.42 * e ** 2.2, 0, 1); an = np.clip(e, 0, 1); hd = ZC - (0.55 * hairB[int(min(r, 310))] + 0.45 * hairF[int(min(r, 310))])
        cap_z = hd + (ZC - hairB[int(min(r, 310))] - hd) * float(dome(np.array(x / (hairW[int(min(r, 311))] + 2)), 2.4)) + 3 - 7 * min(1, abs(x) / hairW[int(min(r, 311))]) ** 2 - 5 * (r < 76) + 14 * dep; q = float(ramp(r, 215, 330)); return cap_z * (1 - q) + q * (ZC - col) - 6.5 * (1 - dep) * float(ramp(r, 165, 200) * (1 - ramp(r, 300, 380)))      # as far back at the nape as the side view
    # traced on the back view (left half, mirrored): distance from the middle, row, half width; from the middle outwards, each lies under the one before
    lock = [[(4, 60, 3), (17, 95, 16), (17, 138, 20), (22, 200, 23), (26, 250, 30), (40, 295, 45), (52, 351, 36), (76, 421, 31), (92, 470, 25), (101, 533, 17), (96, 575, 13), (76, 610, 8.5), (51, 631, 4.5), (24, 642, 0)],
            [(12, 62, 3), (40, 95, 16), (45, 140, 20), (54, 200, 22), (66, 250, 23), (82, 295, 22), (109, 400, 23), (133, 487, 20), (140, 540, 18), (136, 596, 16), (119, 645, 11), (94, 677, 5.5), (60, 694, 0)],
            [(20, 66, 3), (58, 96, 16), (67, 140, 18), (75, 200, 18), (84, 250, 18), (100, 295, 18), (130, 400, 21), (155, 470, 17), (168, 540, 14), (168, 603, 11), (155, 659, 6), (131, 701, 0)],
            [(28, 74, 3), (72, 104, 13), (80, 150, 13), (86, 210, 13), (98, 262, 13), (116, 310, 15), (148, 400, 17), (181, 487, 15), (193, 540, 12.5), (190, 610, 10), (173, 662, 6), (141, 697, 0)],
            [(30, 86, 3), (76, 116, 10), (85, 160, 10), (92, 215, 10), (110, 270, 11), (137, 351, 14), (172, 400, 16), (195, 442, 17), (216, 487, 17), (239, 540, 16.5), (245, 585, 16), (234, 627, 10), (213, 648, 4), (188, 654, 0)],
            [(78, 170, 7), (88, 225, 8), (108, 285, 9), (138, 345, 10), (155, 365, 10), (197, 417, 10), (232, 452, 9), (260, 480, 8), (279, 515, 6), (282, 540, 5), (280, 568, 3.6), (272, 592, 1.6), (262, 603, 0)]]
    # column, row, half width on the side view, from the front to the back
    side = [[(430, 205, 4), (436, 270, 13), (441, 350, 18), (447, 430, 20), (456, 500, 19), (469, 570, 15), (487, 625, 8), (503, 662, 0)],
            [(438, 205, 4), (452, 270, 15), (465, 350, 20), (479, 430, 22), (496, 510, 21), (513, 590, 17), (520, 650, 10), (513, 703, 4), (503, 731, 0)],
            [(445, 205, 4), (462, 270, 15), (484, 350, 20), (507, 430, 22), (534, 510, 22), (552, 590, 19), (554, 650, 13), (543, 700, 6), (524, 737, 0)],
            [(452, 210, 4), (468, 280, 12), (495, 350, 16), (530, 430, 18), (566, 510, 19), (592, 580, 17), (599, 640, 13), (588, 690, 7), (567, 714, 0)],
            [(458, 220, 3), (478, 300, 8), (514, 380, 9), (558, 450, 11), (595, 520, 12), (619, 590, 12), (623, 640, 9), (610, 685, 5), (590, 705, 0)]]
    for sg in (-1, 1):
        for i, P in enumerate(lock):
            if sg > 0: P = [(x + (2.5 * np.sin(r / 47 + i) if r > 320 else 0), r + (6 * np.sin(i * 2.1) if r > 500 else 0), w) for x, r, w in P]
            P = [(x - float(ramp(x, 50, 90)) * (7 * float(ramp(r, 165, 215) * (1 - ramp(r, 300, 360))) if sg > 0 else 5 * float(ramp(r, 235, 252) * (1 - ramp(r, 290, 340)))), r, w) for x, r, w in P]      # beside the jaw as narrow as in the front view
            L.add([(sg * x, r, z_(sg * x, r, 0.07 * i)) for x, r, w in P], 1, 0.28, axis=(0, 85), rise=2.5, nr=14, n=46, ws=[w for *_, w in P])
        for i, P in enumerate(side):      # what one sees between them from the side: five long locks traced on the side view, facing sideways
            P = [(np.interp(r, [190, 270, 350, 430, 510, 600, 740], [56, 74, 94, 112, 122, 114, 88]) + 3.5 * i, r, c, w) for c, r, w in P]; L.dark.append(L.n + 1)
            L.add([(sg * x, r, ZC - c) for x, r, c, w in P], 1, 0.16, axis=(-sg * 900, 0), rise=1, n=40, ws=[w for *_, w in P])
    for sg in (-1, 1):      # beside the neck, over the cap's lower edge
        for q, w in (([(52, 96, 394), (68, 132, 406), (84, 190, 416), (88, 250, 414), (90, 300, 412), (84, 335, 414)], 14), ([(48, 94, 414), (66, 130, 420), (85, 190, 428), (92, 260, 428), (98, 330, 430), (94, 372, 436)], 15)): L.add([(sg * (x - (9 if sg > 0 else 6) * float(ramp(r, 160, 215) * (1 - ramp(r, 300, 350)))), r, ZC - c) for x, r, c in q], w, axis=(0, -30), tip=.4)
    v, t, colour, *rest = L.part()
    def quiet(p, n, a):      # between the two rings of shine, as drawn
        r = SOLE - p[:, 1]; calm = ((1 - ramp(r, 250, 340)) * ramp(r, 135, 150))[:, None]; return colour(p, n, a) * (1 - 0.6 * calm) + 0.6 * calm * BASE
    return v, t, quiet, *rest

def loose():
    """The free strands beside her: they swing out from the shoulders and hook back in at the tips, as in the front and back views."""
    L = Locks(); r_ = [205, 250, 300, 370, 450, 530, 590, 640, 672, 690]; c_ = [432, 440, 450, 464, 482, 504, 518, 526, 522, 512]
    for sg in (-1, 1):      # traced on the back view: distance from the middle, row, half width, depth behind the other hair
        for P in ([(80, 200, 5, 0), (95, 242, 8, 0), (114, 275, 10, 0), (137, 309, 10, 3), (172, 345, 8, 8), (204, 378, 6.5, 14), (227, 408, 5.5, 20), (240, 435, 6, 24), (243, 460, 6.5, 25), (237, 480, 3.5, 22), (228, 492, 0, 18)],
                  [(76, 190, 4, 6), (90, 245, 6, 6), (106, 290, 6, 8), (128, 345, 6, 12), (158, 405, 6, 18), (196, 470, 6, 24), (226, 530, 6, 28), (240, 580, 5.5, 28), (238, 620, 4, 24), (222, 652, 2, 16), (204, 668, 0, 10)]):
            L.add([(sg * (x + 2 * sg * np.sin(r / 40)), r + 6 * sg * ramp(r, 400, 500), ZC - np.interp(r, r_, c_) - dz) for x, r, w, dz in P], 1, 0.45, axis=(0, 20), n=46, ws=[q[2] for q in P])
    v, t, colour, _, *rest = L.part()
    def weights(p):
        r = SOLE - p[:, 1]; out = 0
        for sg, n in ((-1, 'R'), (1, 'L')): out = out + chain(p, ['Head', 'HairSide1' + n, 'HairSide2' + n, 'HairSide3' + n], [(300, 60), (450, 80), (575, 70)]) * (p[:, 0] * sg > 0)[:, None]
        return out
    return v, t, colour, weights, *rest

# ------------------------------------------------------------ skirt, tulle, crown, braces
def skirt(kind='skirt'):
    if kind == 'skirt':
        r0, r1 = 556, 708; cut = 690; m0 = nd.binary_fill_holes(F['skirt'] | ((R > 566) & (R < 690) & (np.abs(X) < 100))); a, b = runs(m0, 560, 690, 2); hw = (b - a) / 2 + 1; cx = (a + b) / 2
        f_, b_ = keys({556: 279, 577: 276, 600: 271, 640: 262, 690: 253, 710: 250}), keys({556: 440, 577: 446, 600: 456, 640: 472, 690: 497, 710: 503})
        zig = nd.gaussian_filter1d(np.array([np.flatnonzero(F['skirt'][:712, c]).max() if F['skirt'][600:712, c].any() else 0 for c in range(W)], float), 1.0); zig = np.where(zig < 640, 690, zig)
    else:
        r0, r1 = 666, 738; hw = keys({660: 142, 700: 160, 738: 170}); cx = np.full(H, 384.); f_, b_ = keys({640: 290, 738: 276}), keys({660: 456, 700: 482, 738: 503}); zig = 728 + 7 * np.sign(np.sin(np.arange(W) / 7.0)); zig = nd.gaussian_filter1d(zig, 1.5)
    if kind == 'skirt': global SK; SK = (float(hw[579]) + 1.5, float(ZC - (f_[579] + b_[579]) / 2), float((b_[579] - f_[579]) / 2) + 1.5)
    g = Grid(r0 - 6, r1 + 16, 190, 580, -130, 146, 1.9); rr, cc = g.at; i = lambda q: np.interp(rr, np.arange(H), q)
    zm = ZC - (i(f_) * 0.5 + i(b_) * 0.5); hz = (i(b_) - i(f_)) / 2; hx = i(hw); x = (cc - i(cx))[..., None]; z = g.z - zm[..., None]
    ang = np.arctan2(z / hz[..., None], x / hx[..., None]); pleat = 0
    if kind == 'skirt':
        k = 22; s = (ang * k / (2 * np.pi)) % 1; pleat = (np.where(s < 0.8, s / 0.8, (1 - s) / 0.2) - 0.5) * (6 * ramp(rr, 592, 690))[..., None] - (2.4 * ramp(rr, 565, 568) * (1 - ramp(rr, 591, 594)))[..., None]        # knife pleats all round
    else: pleat = 4 * np.sin(ang * 26)
    q = np.sqrt((x / hx[..., None]) ** 2 + (z / hz[..., None]) ** 2); d = (q - 1) * np.minimum(hx, hz)[..., None] + pleat
    # hem: the drawn zigzag of the front, carried round by angle
    zigx = np.interp(CX + np.cos(ang) * 165 * np.where(np.abs(np.cos(ang)) > 0.98, 0.98, 1), np.arange(W), zig); f = np.maximum(np.maximum(d, -(d + 5.5)), np.maximum(rr[..., None] - zigx, r0 - rr[..., None])).astype(np.float32)
    if kind == 'tulle': f = np.maximum(f, (g.z - (ZC - 330))[None, None, :])
    v, t = surface(g, f, 16000 if kind == 'skirt' else 9000, 3)
    def colour(p, n):
        r, k = SOLE - p[:, 1], np.arange(H); hx, hz, zm = np.interp(r, k, hw), (np.interp(r, k, b_) - np.interp(r, k, f_)) / 2, ZC - (np.interp(r, k, b_) + np.interp(r, k, f_)) / 2
        an = np.arctan2((p[:, 2] - zm) / hz, p[:, 0] / hx); out = np.sin(an) * n[:, 2] + np.cos(an) * n[:, 0]; put = lambda c, m, d: c * (1 - np.clip(m, 0, 1)[:, None]) + np.clip(m, 0, 1)[:, None] * np.array(d, float)
        if kind != 'skirt':     # folds with the drawn net of light lines
            fold = np.sin(an * 26); c = put(np.tile([128., 70, 194], (len(p), 1)), 0.8 * ramp(fold, -0.2, 0.3), [98, 46, 164]); net = np.minimum(np.abs((r + 7 * np.sin(an * 13)) % 24 - 12), np.abs((an * 26 / np.pi + r * 0.02) % 1 - 0.5) * 22); return put(put(c, 0.75 * (1 - ramp(net, 0.7, 1.7)), [190, 128, 224]), (out < 0) * 0.35, [60, 26, 110])
        # painted with the pleats of the mesh: crease, shaded edge, pink piping and dark band at the hem as drawn
        s_ = (an * 22 / (2 * np.pi)) % 1; up = np.interp(CX + np.clip(np.cos(an), -0.98, 0.98) * 165, np.arange(W), zig) - r; c = np.tile([130., 82, 210], (len(p), 1)); c = put(c, ramp(s_, 0.60 - 0.12 * ramp(r, 600, 690), 0.63 - 0.12 * ramp(r, 600, 690)) * 0.45, [98, 56, 178]); c = put(c, ramp(up, 14, 15) * 0, [0, 0, 0])
        c = put(c, 1 - ramp(up, 12.5, 14), [80, 38, 148]); c = put(c, ramp(up, 12.2, 13) * (1 - ramp(up, 14.6, 15.4)), [196, 122, 226]); c = put(c, np.maximum(ramp(s_, 0.79, 0.82), 1 - ramp(s_, 0.0, 0.02)) * ramp(r, 594, 604), [54, 24, 104]); c = put(c, out < -0.1, [58, 26, 112])
        glint = np.sin(an * 8 + 1.1) + 0.45 * np.sin(an * 13 + 2); belt = gold(2.0 + 1.0 * (glint > 0.35) + 1.0 * (glint > 0.95) - 1.0 * (glint < -0.85)); belt = np.where(((np.abs(r - 567.6) < 0.8) | (np.abs(r - 591.4) < 0.9))[:, None], GOLD[0] * 0.8, belt); belt = np.where((np.abs(r - 588.2) < 0.5)[:, None], GOLD[1], belt); c = np.where(((r > 566.8) & (r < 592.3) & (out > -0.3))[:, None], belt, c); return np.where((r < 566.8)[:, None], np.where((np.abs(r - 565.6) < 0.9)[:, None], INK, [112, 68, 176.]), c)
    def weights(p):
        r = SOLE - p[:, 1]; k = ramp(r, 610, 735) * 0.75 * ramp(p[:, 2], -60, 60); l = ramp(p[:, 0], -45, 45); return W_(p, Hips=1 - k, UpperLegL=k * l, UpperLegR=k * (1 - l))
    return v, t, colour, weights

def crown():
    """The tiara as bent gold wire along the drawn lines (right half, mirrored)."""
    B_ = Bits(); at = lambda P, dz=0: [(sg * (x - 384), SOLE - r, ZC - 380 + 59.5 * np.sqrt(np.clip(1 - ((x - 384) / 62) ** 2, 0.02, 1)) + 3.5 - 0.24 * max(0, 73 - r) + dz) for x, r in P]; on = lambda P: [(x * (1 + 0.04 * float(ramp(SOLE - y, 78, 96))), y, z + 6 * float(ramp(SOLE - y, 72, 84))) for x, y, z in at(P)]
    for sg in (-1, 1):
        B_.tube(on([(384, 72.5), (398, 73.4), (412, 77), (425, 83), (435, 90), (441, 95.5), (443, 98)]), [4.4, 4.3, 4.2, 4.1, 3.9, 3.0, 1.2], 'Head', smooth=0.4)
        for P, w in (([(384, 42), (389, 49), (395, 54.5), (401, 54.3), (407, 48.5)], 1.7), ([(407, 48.5), (411, 61), (416, 76)], 1.9), ([(411, 61.5), (418, 62), (427, 57.5)], 1.6), ([(427, 57.5), (429.5, 68), (433, 84)], 1.7), ([(430, 72), (434, 75.5), (439.5, 74.5)], 1.4), ([(439.5, 74.5), (441.5, 93)], 2.0), ([(384, 69), (393, 66), (401, 61.5), (408, 59)], 1.7), ([(393, 55), (401, 58), (408, 59)], 1.2), ([(417, 76), (421, 70), (426, 66)], 1.1)): B_.tube(on(P), w * 1.4, 'Head', smooth=0.8)      # the posts stand on the band
        for x, r, k in ((407, 47, 2.6), (427, 56, 2.3), (439.5, 73.5, 2.0)): B_.charm(star4(k, k * 1.5, 0.5), at([(x, r)], 1.6)[0], (sg * (x - 384) / 60, 0.1, 1), 1.5, 'Head', rim=0.3)
        B_.charm(star4(4.4, 4.4, 0.45), at([(422.5, 73.5)], 1)[0], (sg * 0.7, 0.1, 1), 2, 'Head', rim=0.4)
    for f in (1, -1): B_.charm([(0, 6.2), (3, 1.8), (6, 0), (3, -1.8), (0, -6), (-3, -1.8), (-6, 0), (-3, 1.8)], at([(384, 36.8)], 0.3 * f)[0], (0, 0, f), 2.4, 'Head', rim=0.5); B_.charm([(0, 8), (3.6, 4.6), (7.5, 1), (3.6, -4), (0, -9), (-3.6, -4), (-7.5, 1), (-3.6, 4.6)], at([(384, 59.5)], 0.5 * f)[0], (0, 0, f), 3, 'Head', rim=0.6)
    return B_.part()
def braces():
    """Two straps in front and two behind, from the hem of the top down to the belt."""
    P = []; at = lambda a, r, c: nd.map_coordinates(a, [r, c + CX], order=1)
    for back in (0, 1):
        for sg in (-1, 1):
            r = np.linspace(444 if back else 437, 566, 26); x = np.interp(r, [444, 566], [41, 48] if back else [50, 48]) * sg; hw = 4.6; near = [at(BODY['zB' if back else 'zF'], r, x + d) for d in (-5, 5)]
            if back: z = -np.minimum(*near) + 1.5; z = -np.maximum(np.interp(r, [444, 456, 548, 566], [z[0] + 3.5, z[3] + 1, 0, belt_back(48) - 1.5]), nd.gaussian_filter1d(z, 1.5, mode='nearest')); d = -1
            else: z = np.maximum(np.interp(r, [437, 540, 566], [float(at(BODY['cloth'], [440.], x[:1])[0]) - 1, ZC - 270, ZC - 275]), nd.gaussian_filter1d(np.maximum(*near) + 1.5, 1.5, mode='nearest')); d = 1
            rows = np.stack([np.stack([x + a, SOLE - r, z + b * d], 1) for a, b in ((-hw, -1), (hw, -1), (hw, 1.2), (-hw, 1.2))], 1); n = len(r); q = []
            for i in range(n - 1):
                for k in range(4): a, b = i * 4 + k, i * 4 + (k + 1) % 4; q += [(a, a + 4, b), (b, a + 4, b + 4)]
            v = rows.reshape(-1, 3); q = np.array(q); q = q[:, ::-1] if (normals(v, q) * (v - np.repeat(rows.mean(1), 4, 0))).sum() < 0 else q; P.append((v, q))
    v = np.concatenate([p[0] for p in P]); t = np.concatenate([q + i * len(P[0][0]) for i, (_, q) in enumerate(P)])
    def colour(p, n): x = np.where(p[:, 2] > 0, np.interp(SOLE - p[:, 1], [444, 566], [50, 48]), np.interp(SOLE - p[:, 1], [444, 566], [41, 48])); c = np.where(np.abs(np.abs(p[:, 0]) - x)[:, None] > 3.7, [58, 24, 118], [98, 60, 178]).astype(float); d = np.hypot(np.abs(p[:, 0]) - 41, SOLE - p[:, 1] - 448.5); c = np.where(((d < 2.9) & (p[:, 2] < 0))[:, None], [92, 58, 26.], c); return np.where(((d < 2.1) & (p[:, 2] < 0))[:, None], [214, 168, 76.], c)
    return v, t, colour, lambda p: chain(p, ['Chest', 'Spine', 'Hips'], [(478, 45), (575, 35)])

part('body', body); part('stage', stage); part('glove', glove); part('bow', lambda: (lambda v, *q: (v + [0, 0, 2.5], *q))(*bow())); part('trim', ribbon); part('head', head); part('eyes', eyes); part('lash', lash); part('mouth', mouth); part('legR', lambda: leg(-1)); part('legL', lambda: leg(1)); part('cuffR', lambda: cuff(-1)); part('cuffL', lambda: cuff(1)); part('skirt', skirt); part('tulle', lambda: skirt('tulle')); part('charms', charms)
part('cap', cap); part('fringe', fringe); part('tail', tail); part('loose', loose); part('crown', crown); part('braces', braces)

TURN = 0.62
def turn(p, vec=False, sg=None):
    """The hands are built with the fingers side by side as seen from the side; below the wrist they turn about the upright, thumb inwards."""
    q = p.copy(); r = SOLE - p[:, 1]; sg = np.sign(p[:, 0]) if sg is None else sg; a = TURN * (np.ones(len(p)) if vec is True else ramp(r if vec is False else vec, 622, 652)); c, s_ = np.cos(a), np.sin(a); x0, z0 = (0, 0) if vec is not False else (sg * handX(r), ZC - 393.0)
    dx, dz = (p[:, 0] - x0) * sg, p[:, 2] - z0; q[:, 0] = x0 + sg * (dx * c - dz * s_ + (0 if vec is not False else 9 * ramp(r, 625, 715))); q[:, 2] = z0 + dx * s_ + dz * c; return q
fg_ = np.array([b.startswith(tuple(FING)) for b in BN])
for k_, a_ in list(CURL.items()):      # an axis is turned like the finger it closes; mirrored axes keep their sign rule
    sg = 1 if k_.endswith('L') else -1; t_ = TURN * float(ramp(SOLE - JP[BN.index(k_), 1], 622, 652)); a_ = np.array(a_); c_, s_ = np.cos(t_), np.sin(t_) * sg; CURL[k_] = [round(float(x), 4) for x in (a_[0] * c_ - a_[2] * s_, a_[1], a_[0] * s_ + a_[2] * c_)]
JP[fg_] = turn(JP[fg_])
# ------------------------------------------------------------ one mesh, atlas, bake
@numba.njit
def raster(uv, tri, size):
    ids = np.full((size, size), -1, np.int32); bar = np.zeros((size, size, 3), np.float32)
    for k in range(len(tri)):
        a, b, c = uv[tri[k, 0]], uv[tri[k, 1]], uv[tri[k, 2]]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(min(a[1], b[1], c[1]) - 1)), min(size, int(max(a[1], b[1], c[1]) + 2))):
            for x in range(max(0, int(min(a[0], b[0], c[0]) - 1)), min(size, int(max(a[0], b[0], c[0]) + 2))):
                px, py = x + 0.5, y + 0.5; u = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / d; v = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / d; w = 1 - u - v
                if min(u, v, w) >= -0.02 or (ids[y, x] < 0 and min(u, v, w) > -0.6): ids[y, x] = k; bar[y, x, 0] = u; bar[y, x, 1] = v; bar[y, x, 2] = w
    return ids, bar
SIZE = 4096; GAIN = {'cap': 1.9, 'head': 2.4, 'glove': 1.5, 'bow': 2.6, 'trim': 1.6, 'eyes': 3.2, 'lash': 2.4, 'mouth': 1.6, 'crown': 2.2, 'charms': 2.2, 'cuffR': 1.8, 'cuffL': 1.8, 'legR': 1.2, 'legL': 1.2, 'body': 1.5}
def charts(v, t):
    """Flat charts seen along the axis each face looks along most (xatlas took minutes): vertex map, triangles, uv, chart per vertex."""
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); f = np.tile(np.arange(len(t)), 3)
    o = np.lexsort((e[:, 1], e[:, 0])); e, f = e[o], f[o]; k = np.flatnonzero((e[1:] == e[:-1]).all(1)); a, b = f[k], f[k + 1]
    A = sp.csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), shape=(len(t),) * 2)
    fn = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9); axes = np.array([[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0.]]); vote = np.maximum(fn @ axes.T, 0) ** 2 * [1.15, 1.15, 1, 1, .9, .9]
    for _ in range(12): vote = 0.5 * vote + 0.5 * (A @ vote) / 3
    vote[fn @ axes.T < 0.12] = -1; d = vote.argmax(1); same = d[a] == d[b]
    n, lab = sp.csgraph.connected_components(sp.csr_matrix((np.ones(same.sum()), (a[same], b[same])), shape=(len(t),) * 2), directed=False)
    key = t.astype(np.int64) + lab[:, None].astype(np.int64) * len(v); u, inv = np.unique(key.ravel(), return_inverse=True); vm, ch = u % len(v), u // len(v); dv = np.zeros(n, int); dv[lab] = d
    P = v[vm]; q = dv[ch]; uv = np.where((q < 2)[:, None], P[:, [0, 1]], np.where((q < 4)[:, None], P[:, [2, 1]], P[:, [0, 2]])); lo = np.full((n, 2), 1e9); np.minimum.at(lo, ch, uv); hi = np.full((n, 2), -1e9); np.maximum.at(hi, ch, uv)
    return vm, inv.reshape(-1, 3), uv - lo[ch], ch, hi - lo
def shelves(size, scale, pad=6):
    """Charts on shelves, tallest first; None when they do not fit."""
    wh = np.ceil(size * scale).astype(int) + pad; pos = np.zeros_like(wh); x = y = h = 0
    for i in np.argsort(-wh[:, 1]):
        if x + wh[i, 0] > SIZE: x, y, h = 0, y + h, 0
        if y + wh[i, 1] > SIZE or wh[i, 0] > SIZE: return None
        pos[i] = x + pad // 2, y + pad // 2; x += wh[i, 0]; h = max(h, wh[i, 1])
    return pos
CH = [p[6] or charts(p[1], p[2]) for p in PARTS]; gain = [GAIN.get(p[0], 1) for p in PARTS]; sizes = np.concatenate([c[4] * k for c, k in zip(CH, gain)]); lo, hi = 0.5, 8.0
for _ in range(14): lo, hi = (lo, (lo + hi) / 2) if shelves(sizes, (lo + hi) / 2) is None else ((lo + hi) / 2, hi)
pos = shelves(sizes, lo); at = []; k0 = 0; print('%d charts, %.2f texels per drawing pixel' % (len(sizes), lo))
for (vm, tri, uv, ch, wh), k in zip(CH, gain): at.append((vm, tri, (uv * k * lo + pos[k0 + ch]) / SIZE)); k0 += len(wh)
MM = []; tex = np.zeros((SIZE, SIZE, 3), np.uint8); seen = np.zeros((SIZE, SIZE), bool); VV, NN, UV, TT, WW, off = [], [], [], [], [], 0; ranges = []
for i, (name, v, t, colour, weights, extra, _) in enumerate(PARTS):
    vm, tri, uv = at[i]; n = normals(v, t); n = weld(v, n) if name == 'head' else n; vv, nn = v[vm], n[vm]
    if name == 'glove': TURNR, TURNS = SOLE - vv[:, 1], np.sign(vv[:, 0])
    ids, bar = raster((uv * SIZE).astype(np.float64), tri.astype(np.int64), SIZE); y, x = np.nonzero(ids >= 0)
    q = tri[ids[y, x]]; b = bar[y, x][..., None]; P, N = (vv[q] * b).sum(1), (nn[q] * b).sum(1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); free = ~seen[y, x]
    tex[y[free], x[free]] = np.clip(colour(P[free], N[free], *([] if extra is None else [(extra[vm][q] * b).sum(1)[free]])), 0, 255).astype(np.uint8); seen[y, x] = True
    w = np.maximum(weights(vv), 0); o = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, o, 1); w4 /= w4.sum(1, keepdims=True)
    ranges.append((name, sum(map(len, TT)) * 3, len(tri) * 3)); MM.append({k: d[vm] for k, d in MORPH.get(name, {}).items()}); VV.append(vv); NN.append(nn); UV.append(uv); TT.append(tri.astype(np.uint32) + off); WW.append((o, w4)); off += len(vv)
for i, p_ in enumerate(PARTS):
    if p_[0] == 'glove': VV[i] = turn(VV[i]); NN[i] = turn(NN[i], TURNR, TURNS)
print('atlas used %.0f %%' % (100 * seen.mean())); q = nd.distance_transform_edt(~seen, return_distances=False, return_indices=True); tex = tex[tuple(q)]
Image.fromarray(tex).save('/tmp/_atlas.webp', quality=92); img = open('/tmp/_atlas.webp', 'rb').read()

# ------------------------------------------------------------ glb
buf = bytearray(); views, accs = [], []
def acc(a, ct, ty, target=None, mm=False):
    while len(buf) % 4: buf.append(0)
    v = dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes); v.update(target=target) if target else None; buf.extend(a.tobytes()); views.append(v)
    d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty); d.update(min=a.min(0).tolist(), max=a.max(0).tolist()) if mm else None; accs.append(d); return len(accs) - 1
MOVING = ('head', 'eyes', 'lash', 'mouth')      # these carry the face movements: a mesh of their own, so the rest needs no targets
mats, meshes = [], []
for title, pick_ in (('Mira', lambda n: n not in MOVING), ('MiraFace', lambda n: n in MOVING)):
    I = [i for i, q in enumerate(PARTS) if pick_(q[0])]; prims = []; base = 0
    if not I: continue
    cat = lambda a, ty: np.concatenate([a[i] for i in I]).astype(ty)
    att = dict(POSITION=acc((cat(VV, float) * PX).astype('<f4'), 5126, 'VEC3', 34962, True), NORMAL=acc(cat(NN, '<f4'), 5126, 'VEC3', 34962), TEXCOORD_0=acc(cat(UV, '<f4'), 5126, 'VEC2', 34962),
        JOINTS_0=acc(cat([a for a, _ in WW], '<u2'), 5123, 'VEC4', 34962), WEIGHTS_0=acc(cat([a for _, a in WW], '<f4'), 5126, 'VEC4', 34962)); more = {}
    if title == 'MiraFace':
        tg = [dict(POSITION=acc((np.concatenate([MM[i].get(k, np.zeros((len(VV[i]), 3))) for i in I]) * PX).astype('<f4'), 5126, 'VEC3', 34962, True)) for k in TARGETS]; more = dict(targets=tg)
    for i in I:
        mats.append(dict(name=PARTS[i][0], doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=0.9)))
        prims.append(dict(attributes=att, indices=acc((TT[i].reshape(-1) - TT[i].min() + base).astype('<u4'), 5125, 'SCALAR', 34963), material=len(mats) - 1, **more)); base += len(VV[i])
    meshes.append(dict(name=title, primitives=prims, **(dict(weights=[0] * len(TARGETS), extras=dict(targetNames=TARGETS)) if more else {})))
ib = np.tile(np.eye(4, dtype='<f4'), (len(BN), 1, 1)); ib[:, 3, :3] = -JP * PX; ibm = acc(ib.reshape(-1, 16), 5126, 'MAT4'); nodes = []
for i, n in enumerate(BN):
    p = J[n][0]; nodes.append(dict(name=n, **({'extras': {'curl': CURL[n]}} if n in CURL else {}), translation=((JP[i] - (JP[BN.index(p)] if p else 0)) * PX).tolist())); kids = [k for k, m in enumerate(BN) if J[m][0] == n]; nodes[-1].update(children=kids) if kids else None
nodes += [dict(name=m['name'], mesh=i, skin=0) for i, m in enumerate(meshes)]; nodes += [dict(name='MiraRoot', children=[0, *range(len(BN), len(nodes))])]
while len(buf) % 4: buf.append(0)
views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(img))); buf.extend(img)
while len(buf) % 4: buf.append(0)
j = dict(asset=dict(version='2.0', generator='maps_body.py'), extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'], scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=meshes,
         skins=[dict(joints=list(range(len(BN))), inverseBindMatrices=ibm, skeleton=0)], materials=mats, textures=[dict(extensions=dict(EXT_texture_webp=dict(source=0)))], images=[dict(bufferView=len(views) - 1, mimeType='image/webp')], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x4E4942) + buf)
print('saved', OUT, os.path.getsize(OUT) // 1024, 'KB', sum(map(len, TT)), 'triangles')
