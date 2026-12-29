# Clothes, shoes, accessories

1. Reference: the garment alone, four sides, hem and neckline fully visible. Decide one line for every edge (neck, armhole, hem) and use that same line for the cloth, the trim and the body's vest: `armhole()` and `HEM` for Mira's top. Two similar lines leave slivers of skin.
2. Start from the body: copy its surface where the garment lies, move it out, cut along the edge lines. Cloth **bridges** hollows (bust to ribs, between the shoulder blades), it is not a second skin.
3. An edge gets thickness or a band. Trims, buttons with depth, bows, belts are parts of their own, laid on the finished cloth.
4. Front details as clean line art (`top_art()`): one half drawn, mirrored, 8x.
5. Weights copied from the body below, then smoothed. Below the armpit the cloth stays with the ribs, not with the arm. Hard things (buckle, star, sole) follow one bone only.
6. Hide the body under it, with a margin at each edge.
7. Decide what lies over what: shirt, top, belt, jacket.

**Check** (`parts.js out.jpg stage,body+stage+trim`)
- [ ] The garment alone has a clean edge all round, inside included
- [ ] On the body: no skin through the cloth, no cloth under the skin, trim visible along its whole length
- [ ] Arms up (`cheer`), run, dance: no spike at the armpit, no cloth pulled along by the arm
- [ ] Bust, waist and hip sliders at both ends
- [ ] With each bottom, with and without jacket, with short hair from behind
- [ ] In the exported file too (`export.js`)

Sources: [bones matched first, then lattice, then weights from the body](https://x.com/p_kogitune/status/1939449324167151937); [faces under clothes removed](https://x.com/ikr_4185/status/1746200052035448923).

## Fit check
`node tools/check/fit.js` (or with names: `hoodie,jacket`) measures how much cloth lies inside the skin it covers, per garment, movement and body size. Run it after any change to a garment, the body or the sliders, and compare with the numbers in `docs/research.md`.
