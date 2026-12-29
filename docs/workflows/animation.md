# Animation

1. Say in one line what the movement shows (cheerful, tired, shy). Then the few key poses, readable as a silhouette.
2. Hips first: weight, height, sideways shift. Then chest against hips, then head, then arms, then hands, then hair and cloth.
3. **Wind up, act, settle.** A small move the other way before a big one; a little too far at the end, then back.
4. **Nothing arrives together.** Forearm after upper arm, hand after forearm, fingers after the hand; about 0.05 to 0.1 s each.
5. Hands and head travel on arcs. Left and right are never the same at the same moment, except on purpose (cheer).
6. Slow in, slow out; the fast part is short.
7. Feet: a planted foot is fixed on the ground and the leg is solved from it. Heel, sole, toe.
8. Idle: breathing, weight shift, blink and small glances run at different lengths, so no loop is noticed.
9. Changing from one movement to the next blends over 0.2 to 0.4 s, with the feet staying planted.

**Check**
- [ ] A strip of 8 moments per movement (`shots.js` with `live` and `still`), front and side
- [ ] First and last frame of a loop match, speed too
- [ ] `app.js` reports the planted foot below 2 mm of sliding
- [ ] Hands in each movement (`hands.js`)
- [ ] No joint snaps between two frames; no part through another
- [ ] Shortest and tallest figure, skirt and trousers

Sources: [easing, springs, arms and legs a few frames late, arcs](https://x.com/flxrnc/status/2105311836190978392); [each frame looked at for pops and clipping](https://x.com/theparuchh/status/2120575541107478546).
