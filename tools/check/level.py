"""A drawing and the model side by side, both turned level and scaled to the distance of the pupils, with a grid in that unit:
python3 tools/check/level.py <drawing.png> x0,y0,x1,y1 <prefix><name> <out.jpg>   (x0..y1 = the two pupils in the drawing; run level.js first)"""
import json, math, sys
from PIL import Image, ImageDraw
def level(img, e, S=170, w=600, h=620):
    (x0, y0), (x1, y1) = e; d = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); c, s = math.cos(a) * d / S, math.sin(a) * d / S; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    o = img.convert('RGB').transform((w, h), Image.AFFINE, (c, -s, mx - c * w / 2 + s * 250, s, c, my - s * w / 2 - c * 250), Image.BICUBIC); g = ImageDraw.Draw(o)
    for i in range(-6, 7): X = w / 2 + i * S / 2; g.line((X, 0, X, h), fill=(0, 120, 255) if i % 2 == 0 else (150, 200, 255))
    for j in range(-6, 9): Y = 250 + j * S / 4; g.line((0, Y, w, Y), fill=(0, 160, 0) if j % 4 == 0 else (150, 220, 150)); g.text((4, Y + 1), f'{j / 4}', fill=(200, 0, 0))
    return o
if __name__ == '__main__':
    p = [float(v) for v in sys.argv[2].split(',')]; W = Image.new('RGB', (1200, 620)); W.paste(level(Image.open(sys.argv[1]), (p[:2], p[2:])), (0, 0)); W.paste(level(Image.open(sys.argv[3] + '.png'), json.load(open(sys.argv[3] + '.json'))), (600, 0)); W.save(sys.argv[4], quality=92)
