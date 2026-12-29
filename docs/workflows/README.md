# Workflows: one character, built from parts

A character is never modelled as one lump. Every part has its own reference, its own mesh and its own check; only parts that pass alone are put together.

| Part | Mesh parts | Workflow |
|---|---|---|
| Base body, skin | `body` | [base-body.md](base-body.md) |
| Head, eyes, mouth | `head eyes lash mouth` | [eyes-and-face.md](eyes-and-face.md) |
| Hair | `cap fringe tail loose` | [hair.md](hair.md) |
| Clothes, shoes, accessories | `stage trim bow braces skirt tulle legL legR cuffL cuffR charms crown` | [clothes.md](clothes.md) |
| Hands | `glove` | [hands.md](hands.md) |
| Bones and weights | all | [rigging.md](rigging.md) |
| Movement | `src/motion.js` | [animation.md](animation.md) |

Breakdown pictures of Mira's parts: [overview](../refs/parts-overview.jpg).

## The order
1. **Break down.** List the parts. Anything that is worn, moves by itself or has another colour is a part of its own.
2. **Reference per part.** Front, side, back and three-quarter of that part alone on plain grey, upright, long lens, no perspective, nothing else in the picture (no ear in a hair picture, no skin in a clothes picture). What the full drawing shows wins over an invented view; note every invented bit.
3. **Build the part whole**, including what other parts will cover. Colour comes from rules or clean line art of that part. Never paste pieces of the full drawing: they carry shadows and edges of their neighbours (this is where the grey smudge on the forehead, the square ear and the marks behind the armpits came from).
4. **Check it alone**: `node tools/check/parts.js out.jpg stage,head`. Four sides, zoomed. No holes, no torn edge, no colour of another part, no straight cut across a soft form.
5. **Put it on its neighbours**: `parts.js out.jpg body+stage+trim`. Rough fit of everything first, judge the balance, then details. An outer part must lie outside the inner one everywhere, or the inner one is hidden there.
6. **Whole character**: [likeness-checklist.md](../likeness-checklist.md), `match.js`/`match.py`, `head.py`.
7. **Moving**: `shots.js` with `live`, `motion.js`, `hands.js`. Look at the largest arm lift, the longest stride, and a second after a sudden stop.
8. **Other settings**: smallest and largest slider, each other top and bottom over the part, short hair (long hair hides mistakes on the back).
9. `app.js` at both sizes, `export.js`, then merge.

If a part fails, go back to its own step. Do not cover a fault with another part.

Sources: [separate pictures and sheets per part, rough assembly before details](https://x.com/sayaka_aiart/status/2100114707478929532); [one concept sheet per item, gear kept rigid, every frame checked](https://x.com/theparuchh/status/2120575541107478546).
