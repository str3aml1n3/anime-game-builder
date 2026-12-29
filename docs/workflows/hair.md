# Hair

1. Reference: hair alone from front, side and back; no face, no ear.
2. Trace the big silhouette and the main sections: bangs, side locks, crown, back. A handful of simple forms before any single lock.
3. Build the sections as separate parts: `cap` (scalp), `fringe`, `loose` (single locks), `tail` (back). Each lock is a line on the skull with a width at each point (`over()` in `src/hair.js`), thick in the middle, pointed at the end.
4. Lay locks in order, back to front, each overlapping the next, so the scalp never shows.
5. Colour in broad flat areas: base, one shade, one shine ring over the crown, darker towards the inside. Few lines. The shine is separate from the base colour and is left out in shadow; the shade is a darker hair colour, not grey.
6. Shading normals come from a simple smooth volume of the hairstyle, not from each lock, or the light breaks into stripes.
7. Bones: three or more per long section, drag near 2 x the root of the stiffness.

**Check** (`parts.js out.jpg cap,fringe,tail,loose`, then the head, then moving)
- [ ] Silhouette from front, side and back against the drawing
- [ ] No bald spot from above and behind, no flat crown
- [ ] Locks taper; no comb of equal strips
- [ ] Bangs clear the eyes as drawn; ears not swallowed
- [ ] Run, turn, sudden stop: no arm or shoulder through the hair, no whipping tips
- [ ] Every other hairstyle still fits crown, clips and ears

Sources: [silhouette, sections, simple forms, then mesh](https://x.com/Crashsune/status/2061558913284112411); [hair shading from a proxy volume](https://x.com/Weytant_V/article/2084943393738867029); [separate hair sheets](https://x.com/sayaka_aiart/status/2100114707478929532).
