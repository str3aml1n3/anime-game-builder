"""The side and back drawings were made one by one: features sit on slightly different rows than in the front view (her chin is
10 px higher from the side). This puts every row of theirs on the front view's row, so one 3D shape can fit all drawings.
python3 align_views.py mira  ->  side_a.png, seg_side_a.png, back_a.png, ... (used by maps_body.py and tools/check/match.py)"""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator
# row in that drawing -> row of the same feature in the front drawing (crown of the hair, brow, eye, nose tip, mouth, chin, collar, belt ...)
SIDE = [(0, 0), (57, 57), (105, 110), (151, 160), (177.5, 187), (202, 210.5), (224, 230), (249, 259), (290, 294), (330, 330), (1376, 1376)]
BACK = [(0, 0), (12, 26), (45, 57), (250, 256), (550, 556), (700, 706), (1350, 1350), (1376, 1376)]
ROW = lambda pairs: PchipInterpolator([b for _, b in pairs], [a for a, _ in pairs])(np.arange(1376))       # front row -> row in the drawing
def warp(f, pairs, order):
    im = Image.open(f); a = np.asarray(im.convert('RGB'), np.float32); r = ROW(pairs)[:, None] + np.zeros(a.shape[1]); c = np.zeros(a.shape[0])[:, None] + np.arange(a.shape[1])
    return Image.fromarray(np.clip(np.stack([nd.map_coordinates(a[..., k], [r, c], order=order, mode='nearest') for k in range(3)], -1), 0, 255).astype(np.uint8))
if __name__ == '__main__':
    D = sys.argv[1]
    for n, o in (('side', 1), ('seg_side', 0), ('back', 1)): warp(os.path.join(D, n + '.png'), BACK if n == 'back' else SIDE, o).save(os.path.join(D, n + '_a.png'))
