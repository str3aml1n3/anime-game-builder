# Roadmap

One item per run, finished and checked. Move done items to the bottom with the date.

1. Clothes with their own geometry, continued: belt choice, a shirt that can be tucked in or worn under the jacket. `tops.js` (cut the body mesh at the edges, move it out, hang it) and `garment.js` (outline per height) are the patterns to reuse.
2. More hair: side ponytail, short crop, half-up; smoother crown on blunt and curtain fringes; hair clips and ribbons.
3. Skirt on spring bones, so long skirts swing and never cut through a knee.
4. Movement: sit, turn on the spot, jump, start and stop of a walk, look at the pointer with the eyes.
5. Face: more eye shapes and brows, glasses, freckles, make-up; tears and sweat marks.
6. VRM export (humanoid map, spring bones, expressions), so models open in VTuber apps.
7. Lighter base mesh for phones (254 k triangles, 15 MB now) with levels of detail.
8. The other girls of the dating game as presets, matched against their drawings.

Known flaws: in an exported model trousers can still show at a loose hem at the peak of a run; Mira's own top without her long hair shows the hair's drawn shadow as a box on her back; the exported model has no outline and no hair springs.

## Done
- 2026-12-29: sneakers with their own sole, toe cap, laces and stripes (`src/shoes.js`), a Shoes choice beside the socks.
- 2026-12-29: shirt with a folded collar, placket, buttons, cuffs and pocket; trousers no longer come through a loose top's hem in a run.
- 2026-12-29: loose T-shirt, hoodie with a folded hood and pouch pocket, open jacket over any fitted top (`src/tops.js`).
- 2026-12-29: shorts and trousers with their own geometry; shoulder-blade patches and specks on exported tops gone; `tools/check/export.js` shows a saved GLB in a plain viewer.
- 2026-12-29: first version (see README).
