"""A 3/4 drawing against renders from turned.js: python3 tools/check/turned.py <drawing> <out.jpg> <render> [render ...]
Both are cut to the figure (feet to top of the skull is not known in a drawing with a crown, so scale and place are searched). Prints overlap per angle, writes drawing, model, difference for the best one."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
W, H = 768, 1376
def load(f):
    im = Image.open(f).convert('RGB'); k = min(W / im.width, H / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); a = np.asarray(im).astype(int); x = (W - a.shape[1]) // 2; y = (H - a.shape[0]) // 2      # never squeezed: a drawing of another shape gets margins
    return np.pad(a, ((y, H - a.shape[0] - y), (x, W - a.shape[1] - x), (0, 0)), 'edge')
def largest(m): l, n = nd.label(m); return l == 1 + np.argmax(nd.sum(m, l, range(1, n + 1)))
a = load(sys.argv[1]); ground = np.median(np.r_[a[:20].reshape(-1, 3), a[:, :20].reshape(-1, 3)], 0)
w = np.abs(a - ground).max(2) < 16; l, n = nd.label(w); e = np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]]); A = ~np.isin(l, e[e > 0])
l, n = nd.label(w & A); sz = nd.sum(w & A, l, range(1, n + 1)); A &= ~np.isin(l, 1 + np.flatnonzero(sz > 60)); A = largest(A)      # background seen between arm and body
def box(m): y = np.flatnonzero(m.any(1)); x = np.flatnonzero(m.any(0)); return y[0], y[-1], x[0], x[-1]
def move(m, s, dx, dy, order=0): return nd.affine_transform(m.astype(float), [1 / s, 1 / s], [-dy / s, -dx / s], order=order)
best = None; ya, yb, xa, xb = box(A)
for f in sys.argv[3:]:
    b = load(f); g = b[..., 1] - np.maximum(b[..., 0], b[..., 2]); B = largest(g < 128); y0, y1, x0, x1 = box(B); top = None; s0 = (yb - ya) / (y1 - y0)
    for s in s0 * np.array([0.95, 0.97, 0.985, 1, 1.015, 1.03, 1.05]):
        for ddx in range(-40, 41, 8):
            for ddy in (-6, 0, 6):
                dx, dy = (xa + xb) / 2 - s * (x0 + x1) / 2 + ddx, yb - s * y1 + ddy; C = move(B[::1], s, dx, dy) > 0.5; o = (A & C).sum() / (A | C).sum()
                if top is None or o > top[0]: top = (o, s, dx, dy)
    print(f.split('_')[-1], 'overlap %.3f scale %.3f' % top[:2])
    if best is None or top[0] > best[0][0]: best = (top, B, b)
(o, s, dx, dy), B, b = best; C = move(B, s, dx, dy) > 0.5; c = np.dstack([move(np.where(B, b[..., i], 235), s, dx, dy, 1) for i in range(3)])
d = np.full(a.shape, 255, np.uint8); d[A & C] = (205, 205, 205); d[A & ~C] = (225, 40, 40); d[C & ~A] = (40, 70, 225); L = (nd.gaussian_gradient_magnitude(a.mean(2), 1) > 22) & A; d[L & C] = (90, 90, 90)
Image.fromarray(np.hstack([a.astype(np.uint8), np.clip(c, 0, 255).astype(np.uint8), d])).save(sys.argv[2], quality=90)
