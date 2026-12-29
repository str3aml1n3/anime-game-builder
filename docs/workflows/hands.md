# Hands

What makes a hand look like a toy: fingers of one width, all bent by the same angle, straight across the palm, a flat palm, a thumb stuck to the side, no change while the arm moves.

**Shape**
1. Palm and fingers about equally long. Fingers taper; tips at different heights, the middle one longest.
2. The back of a finger is nearly straight, its underside soft. The palm is hollow, the ball of the thumb thick.
3. The thumb starts at the wrist and is turned about a quarter against the other fingers.
4. Knuckles lie on an arc, not on a line. The gap between middle and ring finger is the smallest.

**Bending** (`fan()` and the named shapes in `src/motion.js`)
1. Take the closing axis from the bones of each finger, across its own direction. An axis a few degrees off makes a fist fold sideways.
2. Each finger points towards the middle of the palm when it closes; spread fingers come together as they bend.
3. At rest the little finger bends most and the index least. Middle joints lead, knuckles follow, tips last.
4. Largest angles: knuckle 90, middle joint 110, tip 70 degrees.
5. In a fist the thumb lies over the index and middle finger.
6. Named shapes, not numbers in a movement: rest, loose, open, fist, peace, on the hip.
7. Wrist and fingers follow the arm a moment later (0.05 s), and settle.

**Check** (`node tools/check/hands.js out.jpg`: glove alone, from the back, palm and both sides, 8 moments)
- [ ] No two neighbouring fingers parallel and equally bent in a relaxed hand
- [ ] Fist closed, no finger through the palm or its neighbour
- [ ] Peace sign readable from the front
- [ ] No pinched wrist, cuff stays round
- [ ] In the whole figure at page size the hands read as gestures

Known: seen exactly from the side, a fist still has a small gap in its middle.

Sources: [little finger leads](https://x.com/emoria_inc/status/1788906524284494322), [closing towards the palm's middle](https://x.com/emoria_inc/status/1789805043480494211), [the palm folds too](https://x.com/emoria_inc/status/1790623516980924463), [middle and ring finger stay close](https://x.com/emoria_inc/status/1791451829785809058), [proportions and taper](https://x.com/animesijyuku/status/828876461209591809).
