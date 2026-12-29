# Roadmap

One item per run, finished and checked. Move done items to the bottom with the date.

1. Movement: sit, turn on the spot, jump, start and stop of a walk, look at the pointer with the eyes.
2. Face: more eye shapes and brows, glasses, freckles, make-up; tears and sweat marks.
3. VRM export (humanoid map, spring bones, expressions), so models open in VTuber apps.
4. Lighter base mesh for phones (254 k triangles, 15 MB now) with levels of detail.
5. The other girls of the dating game as presets, matched against their drawings.
6. More clothes: ankle socks, a dress, modelled laces, a hat; a tie or ribbon as its own choice.
7. More hair: high side ponytail, long straight, a sleeker parting for the curtain fringe, flowers and hats as accessories.

Known flaws: in an exported model trousers can still show at a loose hem at the peak of a run; Mira's own top without her long hair shows the hair's drawn shadow as a box on her back; the exported model has no outline; its hair and skirt swing only inside the saved movements.

## Done
- 2026-12-29: skirts hang on 20 chains of bones (`src/skirt.js`), swing, trail in a walk and stay outside the legs; hair and skirt also swing in the exported movements; `tools/check/motion.js` shows running frames.
- 2026-12-29: short crop, half-up, side ponytail; ribbon, clips, hairband; fringes follow the round of the skull; stray strip on the back of the neck under loose tops gone.
- 2026-12-29: shirt tucked in or loose, belt with loops and buckle, shirt under the open jacket.
- 2026-12-29: sneakers with their own sole, toe cap, laces and stripes (`src/shoes.js`), a Shoes choice beside the socks.
- 2026-12-29: shirt with a folded collar, placket, buttons, cuffs and pocket; trousers no longer come through a loose top's hem in a run.
- 2026-12-29: loose T-shirt, hoodie with a folded hood and pouch pocket, open jacket over any fitted top (`src/tops.js`).
- 2026-12-29: shorts and trousers with their own geometry; shoulder-blade patches and specks on exported tops gone; `tools/check/export.js` shows a saved GLB in a plain viewer.
- 2026-12-29: first version (see README).
