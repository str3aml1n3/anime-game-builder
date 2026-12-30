# Roadmap

One item per run, finished and checked. Move done items to the bottom with the date.

0. **Shape against the drawings (user, 2026-12-29: "ensure pixel by pixel match on all sides, faces shapes etc"), before anything else.** Work through [likeness-checklist.md](likeness-checklist.md): first item marked ✗ or ~, then update its marks. Work on a part follows its page in [workflows/](workflows/README.md). Next parts: skirt pleats and frill, long hair from behind, boots of their own.
0b. User, 2026-12-29: other clothes on slim and large figures; neural cloth light enough for a phone (theirs was too slow). Done the same day: skirts fit slim waists, flat feet in sneakers, hair fits the head and rests on the shoulders, the robe's lower half, eyes drawn in detail that move by themselves, a slight chest sway.
0c. Done 2026-12-29: neural cloth on a coarse sheet for every loose garment, the robe's sleeves included (`src/sheet.js`). Open: how fast it runs on the user's phone (the line under the switch says it); shirt and skirt do not feel each other's simulated movement.
1. Movement: look at the pointer with the eyes. (Start and stop of a walk done 2026-12-30.)
2. Face: more eye shapes and brows, glasses, freckles, make-up; tears and sweat marks.
3. Done 2026-12-30: VRM 1.0 export (humanoid map, spring bones, expressions, toon materials). Open: gaze (the eyes are painted), hanging robe sleeves that swing, twist bones of the forearm.
4. Twist bones for forearm and upper arm. Lighter base mesh for phones (285 k triangles, 16 MB now) with levels of detail.
5. The other girls of the dating game: Viv, Petya, Sonya, Dona, Yuzuriha and Minie are in (2026-12-29, open points in `docs/likeness-cast.md`). Next: Mizuha, an original spirit medium, once her drawing is approved; her clothes and accessories as options for anyone.
6. More clothes: ankle socks, a dress, modelled laces, a hat; a tie or ribbon as its own choice.
7. More hair: high side ponytail, long straight, a sleeker parting for the curtain fringe, flowers and hats as accessories.

Known flaws: the oversized T-shirt's hem does not swing in an exported model and crumples a little over a raised thigh; in an exported model trousers can still show at a loose hem at the peak of a run; the exported model has no outline, and there her long hair still passes through an arm swung far back; its hair and skirt swing only inside the saved movements.

## Done
- 2026-12-29: "Neural cloth (test)" switch for the loose and oversized T-shirt (`src/neural.js`, three-drape/NeDO on WebGPU), off by default, falls back to the normal cloth.
- 2026-12-29: oversized T-shirt with folds and a hem that lags, twists and lifts as she moves (`sway()` in model.js, `SWAY` in paint.js), own code, no neural solver.
- 2026-12-29: straps, rivets and five-pointed stars on her back; the gold trim runs up to the bow as drawn.
- 2026-12-29: built from parts: Mira's stage top is a garment of its own (closed hem, clean back), face and arm skin without patches; tapered hands whose fingers close one after another; a workflow per area; `parts.js` and `hands.js`.
- 2026-12-29: head shape measured row by row (`tools/check/head.py`): slimmer jaw, pointed chin, wider skull; long camera lens (10 degrees) so the page shows the drawn proportions; folded collar, ear at its drawn size, bangs as deep as drawn from the side, dark hair behind the neck; likeness checklist.
- 2026-12-29: hair painted in broad flat areas as drawn (fewer lines), flatter bangs, broad side lock behind the ear.
- 2026-12-29: bangs, side locks and crown traced lock by lock from the front drawing (her right eye shows, single hairs over it), irises back to the drawn violet, outlines 40 % thinner.
- 2026-12-29: her long hair is laid over the back of the upper arms (`DRAPE` in paint.js) instead of cutting through them in a run.
- 2026-12-29: Mira's head, neck, ears, crown, earrings, hands and hair outline rebuilt over her front, side and back drawings. Outline overlap front 0.875 → 0.943, side 0.847 → 0.864, back 0.662 → 0.704.
- 2026-12-29: skirts hang on 20 chains of bones (`src/skirt.js`), swing, trail in a walk and stay outside the legs; hair and skirt also swing in the exported movements; `tools/check/motion.js` shows running frames.
- 2026-12-29: short crop, half-up, side ponytail; ribbon, clips, hairband; fringes follow the round of the skull; stray strip on the back of the neck under loose tops gone.
- 2026-12-29: shirt tucked in or loose, belt with loops and buckle, shirt under the open jacket.
- 2026-12-29: sneakers with their own sole, toe cap, laces and stripes (`src/shoes.js`), a Shoes choice beside the socks.
- 2026-12-29: shirt with a folded collar, placket, buttons, cuffs and pocket; trousers no longer come through a loose top's hem in a run.
- 2026-12-29: loose T-shirt, hoodie with a folded hood and pouch pocket, open jacket over any fitted top (`src/tops.js`).
- 2026-12-29: shorts and trousers with their own geometry; shoulder-blade patches and specks on exported tops gone; `tools/check/export.js` shows a saved GLB in a plain viewer.
- 2026-12-29: first version (see README).
