# Roadmap

One item per run, finished and checked. Move done items to the bottom with the date.

0. **Shape against the drawings (user, 2026-12-29: "ensure pixel by pixel match on all sides, faces shapes etc"), before anything else.** Measure with `tools/check/match.js` + `match.py`. Still off: back view (drawn sway of the hair, stars on the back of the belt, straps down the back); arms slimmer than drawn from the side; skirt pleats darker and more regular than drawn; hair ends less curled; the forehead gap behind the bangs from the side; seams of shade at the armpit; nose shadow at three quarters; a flat patch of cap beside the parting; ear smaller than drawn at three quarters. Three-quarter references (approximate angles) are in the project's files, `model-builder/refs/`.
1. Movement: sit, turn on the spot, jump, start and stop of a walk, look at the pointer with the eyes.
2. Face: more eye shapes and brows, glasses, freckles, make-up; tears and sweat marks.
3. VRM export (humanoid map, spring bones, expressions), so models open in VTuber apps.
4. Lighter base mesh for phones (259 k triangles, 15 MB now) with levels of detail.
5. The other girls of the dating game as presets, matched against their drawings.
6. More clothes: ankle socks, a dress, modelled laces, a hat; a tie or ribbon as its own choice.
7. More hair: high side ponytail, long straight, a sleeker parting for the curtain fringe, flowers and hats as accessories.

Known flaws: in an exported model trousers can still show at a loose hem at the peak of a run; Mira's own top without her long hair shows the hair's drawn shadow as a box on her back; the exported model has no outline, and there her long hair still passes through an arm swung far back; its hair and skirt swing only inside the saved movements.

## Done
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
