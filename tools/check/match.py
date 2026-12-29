"""How well renders of tools/check/match.js lie on the drawings: python3 tools/check/match.py <prefix> <out-prefix>
Writes <out>_<view>.jpg (drawing, model, difference: red = only drawn, blue = only modelled) and <out>_face.jpg, prints the numbers."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
pre, out = sys.argv[1:3]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../mira-source/mira/')
def load(f, size=(768, 1376)): return np.asarray(Image.open(f).convert('RGB').resize(size, Image.LANCZOS)).astype(int)
def fig(a, t=18):      # everything that is not the white background connected to the border
    w = (255 - a.min(2)) < t; l, n = nd.label(w); e = np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]]); return ~np.isin(l, e[e > 0])
def hair(a): r, g, b = a[..., 0], a[..., 1], a[..., 2]; return (b > r + 25) & (r > g + 15)
for v in ('front', 'side', 'back'):
    a, b = load(D + v + ('_a' if os.path.exists(D + v + '_a.png') else '') + '.png'), load(f'{pre}_{v}.png'); A = fig(a); g = b[..., 1] - np.maximum(b[..., 0], b[..., 2]); B = g < 128; b = np.where((g > 20)[..., None], 255, b); best = max(((A & np.roll(np.roll(B, dy, 0), dx, 1)).sum() / (A | np.roll(np.roll(B, dy, 0), dx, 1)).sum(), dx, dy) for dx in range(-6, 7, 2) for dy in range(-6, 7, 2))
    d = np.full(a.shape, 255, np.uint8); d[A & B] = (205, 205, 205); d[A & ~B] = (225, 40, 40); d[B & ~A] = (40, 70, 225); L = (nd.gaussian_gradient_magnitude(a.mean(2), 1) > 22) & A & B; d[L] = (90, 90, 90)
    skin = [(255 - x[..., 2] > 12) & (x[..., 0] > 215) & (x[..., 0] - x[..., 2] < 90) & (x[..., 0] > x[..., 2] + 12) for x in (a, b)]
    print(f"{v}: outline overlap {(A & B).sum() / (A | B).sum():.3f} (best shift {best[1:]}: {best[0]:.3f}), skin overlap {(skin[0] & skin[1]).sum() / max(1, (skin[0] | skin[1]).sum()):.3f}, mean colour difference {np.abs(a - b).mean(2)[A | B].mean():.1f}")
    Image.fromarray(np.hstack([a.astype(np.uint8), b.astype(np.uint8), d])).save(f'{out}_{v}.jpg', quality=90)
