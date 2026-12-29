# A ruler for the likeness, with OpenCV (pip: opencv-python-headless numpy): how far every part of the posed model is from the drawing, in mm, and where.
#   node tools/check/outline.js <folder> <out> viv && python3 tools/check/ruler.py <folder> <out> viv [older <out> to compare with]
# Per part: overlap, mean and worst distance between the two contours, how much too wide (+) or narrow (-) it is, and the colour difference (Lab, 2 = just visible). Lines: distance between drawn and modelled ink.
# Writes <id>_heat.jpg: drawing | model | distance of the contours and lines (blue 0, red 12 mm and more), below it the five worst places at 3x: drawing, before, now.
import sys, json, cv2, numpy as np
folder, out, ids = sys.argv[1:4]; old = sys.argv[4] if len(sys.argv) > 4 else None
P = json.load(open(f'{folder}/poses.json')); N = {1: 'hair', 2: 'skin', 3: 'top', 4: 'bottom', 5: 'jacket'}; K = 4
def classes(d, g, hw): m = cv2.imread(f'{d}/{g}_classes.png')[:, :, 2]; return cv2.resize(np.round(m / 40).astype(np.uint8), hw[::-1], interpolation=cv2.INTER_NEAREST)
def edge(M): return cv2.morphologyEx(M.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
def dist(E): return cv2.distanceTransform((~E).astype(np.uint8), cv2.DIST_L2, 5)
def lines(img): g = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), (0, 0), 1).astype(np.float32); return cv2.GaussianBlur(g, (0, 0), 7) - g > 14
for g in ids.split(','):
    L = cv2.imread(f'{folder}/{g}_L.png', 0); D = cv2.imread(f'{folder}/{g}.png', cv2.IMREAD_UNCHANGED); H, W = L.shape; D = cv2.resize(D, (W, H), interpolation=cv2.INTER_AREA)
    if D.shape[2] == 4: a = D[:, :, 3:] / 255; D = (D[:, :, :3] * a + np.array([232, 218, 159]) * (1 - a)).astype(np.uint8)
    mm = 1000 / (P[g]['s'] * K); skip = cv2.dilate((L == 6).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    def measure(d):
        M = classes(d, g, (H, W)); I = cv2.resize(cv2.imread(f'{d}/{g}_model.png'), (W, H), interpolation=cv2.INTER_AREA); heat = np.zeros((H, W), np.float32); rows = []
        frame = np.zeros((H, W), bool); frame[3:-3, 3:-3] = True; use = ~skip & frame; loose = cv2.dilate((L == 6).astype(np.uint8), np.ones((161, 161), np.uint8)) > 0      # a limb that is not judged may be elsewhere on the model
        for c, n in N.items():
            A, B = L == c, M == c
            if A.sum() < 400: continue
            ea, eb = edge(A) & use, edge(B) & use & ~(loose & (c in (2, 5)) & (L == 0)); da, db = dist(edge(B)), dist(edge(A)); far = np.concatenate([da[ea], db[eb]]) * mm if eb.any() else np.array([99.])
            heat[ea] = np.maximum(heat[ea], np.minimum(da[ea] * mm, 30)); heat[eb] = np.maximum(heat[eb], np.minimum(db[eb] * mm, 30))
            both = cv2.erode((A & B).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0; dE = '-'
            if both.sum() > 200:
                la, lb = [np.median(cv2.cvtColor(q.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)[both], axis=0) for q in (D, I)]; dE = f'{np.linalg.norm(la - lb):.0f} (L {lb[0] - la[0]:+.0f} a {lb[1] - la[1]:+.0f} b {lb[2] - la[2]:+.0f})'
            iou = (A & B & use).sum() / max(1, ((A | B) & use).sum()); rows.append((n, iou, far.mean(), np.percentile(far, 95), (B & use).sum() / max(1, (A & use).sum()) - 1, dE))
        la, lb = lines(D) & use & (L > 0), lines(I) & use & (M > 0); q = np.minimum(np.concatenate([dist(lb)[la], dist(la)[lb]]) * mm, 30); s = (L > 0) & use; t = (M > 0) & use
        return rows, heat, I, (s & t).sum() / (s | t).sum(), q.mean()
    now = measure(out); was = measure(old) if old else None
    print(f"{g}: whole outline {now[3]:.3f}" + (f" (was {was[3]:.3f})" if was else '') + f", ink lines {now[4]:.1f} mm apart" + (f" (was {was[4]:.1f})" if was else ''))
    for i, r in enumerate(now[0]):
        w = next((x for x in was[0] if x[0] == r[0]), None) if was else None
        print(f"  {r[0]:7} overlap {r[1]:.2f}" + (f" (was {w[1]:.2f})" if w else '') + f"  contour {r[2]:.1f} mm" + (f" (was {w[2]:.1f})" if w else '') + f", worst 5 % {r[3]:.0f} mm, area {r[4] * 100:+.0f} %, colour {r[5]}" + (f" was {w[5]}" if w else ''))
    heat, I = now[1], now[2]; J = cv2.applyColorMap(np.clip(cv2.dilate(heat, np.ones((5, 5))) / 12 * 255, 0, 255).astype(np.uint8), cv2.COLORMAP_JET); on = cv2.dilate(heat, np.ones((5, 5))) > 0
    base = cv2.addWeighted(I, 0.35, D, 0.35, 70).astype(np.uint8); base[on] = J[on]; top = np.hstack([D, I, base])
    score = cv2.GaussianBlur(np.where(heat > 5, heat, 0), (0, 0), 18); R = 42; tiles = []
    for k in range(5):
        y, x = np.unravel_index(np.argmax(score), score.shape); y, x = int(np.clip(y, R, H - R)), int(np.clip(x, R, W - R)); score[max(0, y - 80):y + 80, max(0, x - 80):x + 80] = 0; cut = lambda q: cv2.resize(q[y - R:y + R, x - R:x + R], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        tiles.append(np.vstack([cut(D)] + ([cut(was[2])] if was else []) + [cut(I)])); cv2.putText(top, str(k + 1), (x - 8, y + 8), 0, 0.8, (0, 0, 0), 3); cv2.putText(top, str(k + 1), (x + 2 * W - 8, y + 8), 0, 0.8, (255, 255, 255), 2)
    b = np.hstack(tiles); f = top.shape[1] / b.shape[1]; cv2.imwrite(f'{out}/{g}_heat.jpg', np.vstack([top, cv2.resize(b, (top.shape[1], int(b.shape[0] * f)))]), [cv2.IMWRITE_JPEG_QUALITY, 88])
