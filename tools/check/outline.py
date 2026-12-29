"""python3 tools/check/outline.py <folder> <out> <ids>: per character <out>/<id>.jpg = her drawing | the drawing's traced lines over the finished model (after outline.js)"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
D, O, ids = sys.argv[1:4]
E = {1: (150, 0, 255), 2: (255, 90, 0), 3: (0, 160, 0), 4: (230, 0, 60), 5: (0, 60, 255)}      # hair, skin, top, bottom, jacket
for n in ids.split(','):
    a, L, p = np.asarray(Image.open(f'{D}/{n}.png').convert('RGB')), np.asarray(Image.open(f'{D}/{n}_L.png')), np.asarray(Image.open(f'{O}/{n}_model.png').convert('RGB'))
    h, w = min(a.shape[0], p.shape[0]), min(a.shape[1], p.shape[1]); a, L, p = a[:h, :w], L[:h, :w], p[:h, :w].copy()
    for c, k in E.items():
        m = nd.binary_opening(L == c, iterations=2); p[nd.binary_dilation(m, iterations=2) & ~nd.binary_erosion(m)] = k
    Image.fromarray(np.hstack([a, p])).save(f'{O}/{n}.jpg', quality=90)
