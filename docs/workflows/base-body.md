# Base body

1. Reference: body alone in a plain vest and shorts, arms slightly out, front, side, back. Same height in every view: align the rows first (`align_views.py`).
2. Build the torso from its outline (front) and profile (side), each arm on its own, then join them softly at the shoulder only.
3. Skin is one clean tone. Painted by rule: navel and spine line only, never a shadow. The light does all the shading.
4. Under a garment the body carries a plain vest in the garment's colour, so a gap of a pixel does not show skin.
5. Faces that a garment always covers are hidden (`uHide`), in the page and in the exporter alike.
6. Aim at even triangles; more of them at shoulder, elbow, knee and hip than in between.

**Check alone** (`parts.js out.jpg body`)
- [ ] Neck, shoulder and armpit flow without a step, from behind too
- [ ] Both sides mirror; no dark mark anywhere on the skin
- [ ] Waist, hip and arm width match the drawing in `match.py`
- [ ] Sliders at both ends (bust, waist, hips, shoulders) keep a smooth outline
- [ ] Arms up, arms forward, wide step: no collapsed shoulder or hip

Known: the body has 285 k triangles together with the other parts; hand-made models of this kind stay between 7 and 30 k. Reducing it is on the roadmap.

Sources: [T-pose, body as a mannequin, triangle budget per part](https://x.com/sayaka_aiart/status/2100114707478929532); [long lens, plus a top view so that fingers stay apart](https://x.com/Atomic0111/status/2129978442531876907); [covered body faces deleted](https://x.com/usa_tewi_inaba/status/1830085443788161098).

## Heads
1. Hide the hair (`tools/check/heads.js`, second argument 1) and look from the front, three quarters and the side: skull widest above the ears, curved forehead, a corner in the jaw under the ear, chin not falling back.
2. Lay the jaw line over the drawing at the same scale; correct the girl's `face` table, not `form()`, unless all of them are off the same way.
3. Shut eyes and open mouth (mood `happy`), then a run: no rings, no smears, no eye through the lid.
4. Hair on again: nothing of the skull comes through.
