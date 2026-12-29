"""Head shape against the drawings, row by row (drawing pixels, 1 px = 1.28 mm):
python3 tools/check/head.py <prefix of match.js> [folder of the drawings]   (after: node tools/check/match.js <prefix> 4 '{"outline":true}')
Prints the mean and the largest difference of each contour; more than LIMIT px on average fails (exit 1)."""
import sys, numpy as np
from PIL import Image
LIMIT = 3.0; pre = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'tools/mira-source/mira'
load = lambda p: np.asarray(Image.open(p).convert('RGB').resize((768, 1376), Image.LANCZOS)).astype(int)
paper = lambda a: a.min(-1) > 236
green = lambda a: (a[..., 1] > 170) & (a[..., 0] < 120) & (a[..., 2] < 120)
skin = lambda a: (a[..., 0] > 225) & (a[..., 1] > 185) & (a[..., 2] > 170) & (a[..., 0] - a[..., 2] > 8)
lit = skin; skin = lambda a: lit(a) | ((a[..., 0] > 190) & (a[..., 0] - a[..., 2] > 30) & (a[..., 1] > 140) & (a[..., 0] > a[..., 1] + 25) & (a[..., 2] > 125))      # in the light, or in its shade
def ends(m, r, c0, c1): k = np.flatnonzero(m[r, c0:c1]); return (k[0] + c0, k[-1] + c0) if len(k) else (np.nan, np.nan)
def run(m, r, c):      # the unbroken stretch of skin round column c
    if not m[r, c]: return np.nan, np.nan
    a = b = c
    while m[r, a - 1]: a -= 1
    while m[r, b + 1]: b += 1
    return a, b
d, m, sd, sm = load(f'{D}/front.png'), load(f'{pre}_front.png'), load(f'{D}/side_a.png'), load(f'{pre}_side.png'); bad = 0
def show(name, rows, a, b):
    global bad
    e = np.array([np.subtract(b(r), a(r)) for r in rows], float)
    for i, side in enumerate(('left', 'right')):
        q = e[:, i]; ok = np.isfinite(q)
        if not ok.any(): print(f'{name:22s} {side:5s} not measurable'); continue
        mean = np.abs(q[ok]).mean(); k = np.nanargmax(np.abs(q)); fail = mean > LIMIT; bad += fail; print(f"{name:22s} {side:5s} mean {mean:4.1f} px, largest {q[k]:+5.1f} at row {rows[k]} {'  <-- OFF' if fail else ''}")
show('skull, front', range(84, 170, 3), lambda r: ends(~paper(d), r, 270, 500), lambda r: ends(~green(m), r, 270, 500))
show('hair, front', range(170, 262, 3), lambda r: ends(~paper(d), r, 270, 500), lambda r: ends(~green(m), r, 270, 500))
show('jaw and chin, front', range(234, 250, 3), lambda r: run(skin(d), r, 384), lambda r: run(skin(m), r, 384))
show('skull, side', range(84, 200, 3), lambda r: ends(~paper(sd), r, 250, 520), lambda r: ends(~green(sm), r, 250, 520))
show('profile / nape, side', range(200, 256, 3), lambda r: ends(~paper(sd), r, 250, 520), lambda r: ends(~green(sm), r, 250, 520))
sys.exit(bool(bad))
