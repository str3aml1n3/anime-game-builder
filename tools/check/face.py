# How far the drawn lines of the face (eyes, brows, nose, mouth, glasses, chin) lie from the model's, in mm.
#   python3 tools/check/face.py <folder> <out> <folder with the drawings> [viv,petya]
# After face.js. Writes <out>/<id>_face.jpg: drawing | model | the drawing's lines in blue over the model without hair.
import sys, json, math, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
folder, out, art = sys.argv[1:4]
E = json.load(open(f'{folder}/eyes.json')); H = json.load(open(f'{out}/heads.json')); ids = sys.argv[4].split(',') if len(sys.argv) > 4 else list(H)
N, S = 700, 3500                                                          # picture size, pixels per metre of a head of size 1
def ink(a, t=16):
    L = a.astype(float) @ [.3, .59, .11]; return (nd.gaussian_filter(L, 9) - L) > t
yy, xx = np.mgrid[:N, :N]
AREA = {'eyes': ((xx > 100) & (xx < 600) & (yy > 215) & (yy < 385)), 'mouth': ((xx > 255) & (xx < 445) & (yy > 385) & (yy < 510))}
print('mean distance between drawn and modelled lines, mm (both ways)')
for g in ids:
    (x0, y0), (x1, y1), ppm = E[g]['right'], E[g]['left'], E[g]['ppm']; a = math.atan2(y1 - y0, x1 - x0); mx, my = (x0 + x1) / 2, (y0 + y1) / 2; k = ppm * H[g] / S; c, s = math.cos(a) * k, math.sin(a) * k; ox, oy = N / 2, N / 2 - 0.012 * S
    im = Image.open(f'{art}/{g}.webp').convert('RGBA'); bg = Image.new('RGBA', im.size, (159, 218, 230, 255)); bg.alpha_composite(im)
    d = np.asarray(bg.convert('RGB').transform((N, N), Image.AFFINE, (c, -s, mx - c * ox + s * oy, s, c, my - s * ox - c * oy), Image.BICUBIC))
    m = np.asarray(Image.open(f'{out}/{g}_face_bare.png').convert('RGB')); w = np.asarray(Image.open(f'{out}/{g}_face_all.png').convert('RGB'))
    A, B = ink(d), ink(m); hair = np.abs(w.astype(int) - m).sum(2) > 40       # where the model's hair covers the face nothing can be compared
    # hair in the drawing: the flat pixels that are nearer to its hair than to skin; measured by the label map if there is one
    lab = os.path.join(folder, f'{g}_L.png')
    if os.path.exists(lab):
        q = Image.open(lab).convert('L'); f = im.size[0] / q.size[0]; q = np.asarray(q.transform((N, N), Image.AFFINE, tuple(v / f for v in (c, -s, mx - c * ox + s * oy, s, c, my - s * ox - c * oy)), Image.NEAREST)); 
        v = np.unique(q[q > 0]); step = 1 if v.size and v.max() < 12 else 40; hair |= nd.binary_dilation(np.round(q / step) == 1, iterations=4)
    out_ = []
    for n, z in AREA.items():
        z = z & ~hair; a1, b1 = A & z, B & z
        if a1.sum() < 50 or b1.sum() < 50: out_.append(f'{n} -'); continue
        da, db = nd.distance_transform_edt(~(B & ~hair)), nd.distance_transform_edt(~(A & ~hair)); r = (np.minimum(da[a1], 60).mean() + np.minimum(db[b1], 60).mean()) / 2; out_.append(f'{n} {r / S * 1000 * H[g]:.1f}')
    o = m.copy(); o[A & ~hair] = o[A & ~hair] * .25 + np.array([0, 60, 255]) * .75; Image.fromarray(np.hstack([d, w, o])).save(f'{out}/{g}_face.jpg', quality=88)
    print(f'{g:9}', ', '.join(out_))
