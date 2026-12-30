# Likeness of the dating game's girls

Same rows as [likeness-checklist.md](likeness-checklist.md), checked by eye beside each girl's standee and her front/side/back sheet on 2026-12-29
(the sheets are in the project's files, `model-builder/refs/cast/`; they are not in this public repository).
✓ matches · ~ close, difference named

| Check | Viv | Petya | Sonya | Dona | Yuzuriha | Minie |
|---|---|---|---|---|---|---|
| Face, eyes | ✓ glasses, red lips | ✓ mole under her right eye | ✓ | ~ eyes a little rounder than drawn | ~ longer face and tilted eyes since 2026-12-29; drawn chin still finer | ✓ rosy cheeks |
| Fringe, side locks | ✓ | ✓ | ✓ | ~ tufts on the crown a little stiff | ✓ lock between the eyes, two open triangles of forehead | ✓ |
| Back hair | ✓ low side bun | ✓ loose knot | ✓ rolled curls | ✓ side ponytail | ~ ends in even points, drawn in fewer, wider waves | ✓ small braid |
| Figure | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Clothes | ✓ suit with lapels, lace camisole | ~ edge of the left armhole a little uneven | ✓ knit, shirt collar, tartan | ✓ jeans, short V-neck | ~ flowers fewer than drawn | ~ hoodie less oversized than drawn |
| Accessories, shoes | ✓ | ✓ sweatbands | ✓ clip | ✓ watch | ✓ pins, flower with tassel, sandals | ✓ three clips |
| Walk, run, cheer | ✓ | ✓ | ✓ | ✓ | ✓ | ~ hem opens a little when she cheers |

All of them: with the hair pinned up a thin darker bar can show at the temple.

## Traced outline, front (2026-12-29)

Share of the area that model and drawing have in common, 1 = exact. Before = the models as merged earlier that day, each posed as well as possible. Check: `tools/check/outline.js`.
Only the front drawing is original art; the side and back sheets came from an image generator and are a guide.

| | whole outline | hair | skin | top | bottom | jacket |
|---|---|---|---|---|---|---|
| Viv | 0.75 → 0.89 | 0.44 → 0.60 | 0.37 → 0.62 | 0.38 → 0.74 | 0.37 → 0.89 | 0.11 → 0.48 |
| Petya | 0.73 → 0.84 | 0.49 → 0.77 | 0.55 → 0.61 | 0.60 → 0.64 | not drawn | |
| Sonya | 0.82 → 0.91 | 0.58 → 0.73 (ringlets 0.73, but read as drill curls; rolls since) | 0.51 → 0.60 | 0.57 → 0.85 | 0.53 → 0.84 | |
| Dona | 0.85 → 0.88 | 0.22 → 0.54 | 0.38 → 0.53 | 0.53 → 0.69 | 0.73 → 0.91 | |
| Yuzuriha | 0.87 → 0.92 | 0.22 → 0.44 | 0.36 → 0.62 | 0.59 → 0.65 | 0.49 → 0.68 (sash lowered to its drawn place) | |
| Minie | 0.89 → 0.94 | 0.30 → 0.63 | 0.60 → 0.69 | 0.43 → 0.79 | hidden | |

Since 2026-12-29 the model stands in the pose of the drawing (`poses.json`: arms, hips, shoulders, head tilt), so a tilted hip is no longer read as a wide one. The pose is only for the check.

Hair of Viv, Petya and Yuzuriha is traced lock by lock (`src/castHair2.js`). Their numbers stay lower than they look: the ends lie over cloth and move with the springs.

Faces (`face.js` + `face.py`): mean distance between drawn and modelled lines in mm, before → now. Where a mouth is drawn open (Dona) or hair hangs over the eyes (Dona, Yuzuriha) the number stays high; look at the sheet.

| | eyes, brows, glasses | mouth, nose |
|---|---|---|
| Viv | 1.7 → 1.2 | 6.4 → 2.1 |
| Petya | 1.3 → 0.9 | 2.5 → 1.0 |
| Sonya | 1.5 → 1.3 | 3.6 → 1.5 |
| Dona | 4.7 → 3.9 | 3.1 → 3.1 |
| Yuzuriha | 0.87 → 0.92 | 0.22 → 0.44 | 0.36 → 0.62 | 0.59 → 0.65 | 0.49 → 0.68 (sash lowered to its drawn place) | |
| Minie | 1.5 → 1.4 | 4.5 → 4.2 |

Arms that hold or lean on something in the drawing (Viv, Petya, Sonya) are not posed, that keeps their numbers down.

Viv has the pose and the one-sided smile of her drawing (`stance: 'folder'`, `mouth[4]`). Open: Petya's knot fuller; Sonya's skirt a little wide at the hem, her fringe lower; Dona (traced hair, shirt and jeans of 2026-12-29 look much closer though the overlap numbers fell: her tail and hem hang elsewhere): tail nearer the middle, hem rounder, her jeans narrower at the waist;
Yuzuriha's hands loosely closed, long hair spreading behind the sleeves; Minie's front lock sweeping to the middle, hair wider at the bottom, hood fuller.

Minie after her second round: hair traced lock by lock, hoodie with grey lining, thick black cords, wide blush, clips on the hair. Still different: a narrow gap under each arm, the braid is blockier than drawn, thin strands at the crown lie too parallel, the long hair is browner towards the ends.

## Mizuha (new, not from the game), 2026-12-29
Traced outline against her approved drawing (kept in the project's files). The drawn jacket is knee-long; it was shortened on request, so the area below the hip hem is left out of the count.

| | whole outline | hair | skin | top | bottom | jacket |
|---|---|---|---|---|---|---|
| first version | 0.89 | 0.63 | 0.68 | 0.53 | 0.63 | 0.70 |
| now | 0.93 | 0.80 | 0.75 | 0.62 | 0.78 | 0.82 |

~ sash sits about 4 cm lower than drawn (higher would cut into the bust), which is most of the loss in `top` · ~ sleeve corners slightly less deep than drawn · ~ hair at the back one even round shape · necklace heavier than drawn on request

## Base head, 2026-12-30
Jaw lines of all seven lie on the drawn ones (before: cheeks beside the mouth 5 to 18 % too narrow, Mizuha's face 14 % too long). Necks: Petya, Sonya and Minie wider, Mizuha slimmer. Mizuha's jacket ends at the hip on request (user, 2026-12-29: "a short jacket"), do not lengthen it to the drawing.

## Celeste, 2026-12-30
Set up beside her drawing from the game, measured by eye at the same pupil distance (0.70 mm per pixel), not yet traced: updo, bun, fringe, glasses, key, cardigan and skirt sit where they are drawn. ~ bun a little smaller than drawn · ~ shirt has a chest pocket the drawing lacks · ~ skirt starts 4 cm lower · hem of the skirt is not in the drawing, it ends above the knee here
