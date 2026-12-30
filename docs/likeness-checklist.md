# Likeness checklist: does the 3D model look like her drawings?

For Mira and every later character (user, 2026-12-29: "Her head shape is different too", "Write a checklist about such things").
Go through all of it after every change to a character's shape or paint, and before saying that something matches.
Each hourly run takes the first item marked ✗ or ~, fixes it, and updates the marks. A mark needs a check made that day, not a memory of one.

Building or changing a part: [workflows/](workflows/README.md) first, this list afterwards.

**How to look.** `node tools/check/match.js /tmp/mt 4 '{"outline":true}'` renders front, side and back without perspective on the drawing's own pixel grid.
Put each beside its drawing at 4x. Then look at the page itself (`tools/check/shots.js`), because its camera can change a shape that measures right.
`python3 tools/check/match.py /tmp/mt /tmp/mo` gives the overlap of the whole outline, `python3 tools/check/head.py /tmp/mt` the head row by row.
**Trace first** (user, 2026-12-29: "you should be able to trace an outline and it should fit"): for every character with an original front drawing run
`node tools/check/outline.js <folder> /tmp/ol viv,petya,sonya` and `python3 tools/check/outline.py <folder> /tmp/ol viv,petya,sonya` (three at a time; the folder is `model-builder/outline/` in the project's files).
It stands the model like the drawing, prints the overlap of the whole outline and of hair, skin, top, bottom and jacket, and draws the traced lines over the finished model. No number may fall below the table in
[likeness-cast.md](likeness-cast.md); look at the pictures too. A new character is traced and passes this before she goes live.
**Measure, change, measure again** (user, 2026-12-29, after a post about OpenCV as a ruler for 3D work): keep the older output folder, then `python3 tools/check/ruler.py <folder> <out> viv <older out>` (needs `pip install opencv-python-headless`) prints per part the overlap, the distance of the contours in mm, too wide or narrow, and the colour difference, and writes `viv_heat.jpg`: heat map plus the five worst places enlarged. `tools/check/fit_body.js` fits the body widths by itself (+0.5 to +1 points; the hand-traced hair gave far more). Never change the camera to win points, and look at front, 45 degrees, side and back before keeping a fit: they are not part of the measurement. The model's shaded folds count into the colour difference.
Faces: `node tools/check/face.js <folder> /tmp/fc viv` and `python3 tools/check/face.py <folder> /tmp/fc <folder with the drawings> viv` line the face up eye to eye without hair and print how far eyes, brows, glasses, nose and mouth lie from the drawn lines.
The front drawing wins where the drawings disagree. New character: copy the table with all marks empty.

✓ matches · ~ close, difference named · ✗ clearly different

| # | Check | How | Mira |
|---|---|---|---|
| | **Head** | | |
| 1 | Skull: width, height and roundness, front and side | `head.py`, under 3 px on average | ✓ front 0.8 to 1.9 px, side 1.8 to 2.1 px |
| 2 | Cheeks, jaw and chin: width at each height, how pointed | `head.py`; hide the hair and look | ✓ under 1 px since 2026-12-29 (was 2 to 5 px too wide, chin too blunt) |
| 3 | Profile: forehead, nose, lips, chin; back of the head and nape | `head.py`; side at 4x | ~ face 1.3 px; hair at the nape 4 px too far back |
| 4 | Head size against the body, neck length and width | front and side sheets | ✓ |
| 5 | Same shape on the page as in the drawing (no wide-angle swelling) | page beside drawing, heads scaled to one size | ✓ long lens since 2026-12-29 |
| 6 | Three quarters, both sides | references in the project's files, `model-builder/refs/` | ~ temple bulges a little over the far eye |
| | **Face** | | |
| 7 | Eyes: size, height, distance, tilt; iris colour, highlight, lashes | front at 4x | ~ iris darker and lashes heavier than drawn |
| 8 | Brows, nose, mouth: place, length, thickness | front at 4x | ✓ |
| 9 | Ears: size, height, how far they stand out | front, side, three quarters | ✓ size right, drawn line round the back since 2026-12-29 |
| 10 | Blush and shade: no patches or hard edges | front and three quarters | ✓ clean skin since 2026-12-29 |
| | **Hair** | | |
| 11 | Hairline, parting and bangs: which eye they cover, where they end | front at 4x | ~ roots run up inside the crown, single hairs taper since 2026-12-29; bangs end a little higher over her right eye |
| 12 | Side locks: number, place, curl of the tips | front and side | ~ tips curl less |
| 13 | Outline of the long hair, front, side and back | `match.py` | ~ long hair traced from the back view 2026-12-29: parting, wide locks, curled tips; the locks lie a little narrower at the hips than drawn |
| 14 | Colour, shine band, few clean lines | all sides | ✓ one block of light to a lock, wavy below, since 2026-12-29 |
| | **Body** | | |
| 15 | Shoulders, chest, waist, hips: width at each height | `match.py` sheets | ✓ |
| 16 | Arms and hands: thickness, length, pose of the fingers | front and side | ~ fingers tapered and curved since 2026-12-29; arms slimmer from the side |
| 17 | Legs, knees, calves and feet | all sides | ~ shins stand under the hips and have a kneecap since 2026-12-30 (they were swept back); clean sole and heel as their own part since 2026-12-29; the drawings disagree on the sole (gold in front, violet from the side), the arch line over the heel at the back is missing |
| 18 | Body depth from the side: chest, belly, back, seat | side | ✓ |
| | **Clothes** | | |
| 19 | Every piece is there: collar, bow, star, buttons, frill, trim, straps, belt, stars, cuffs, boots | tick off against each drawing | ✓ straps with rivets, three five-pointed stars behind, trim up to the bow since 2026-12-29; hem lower than drawn on purpose, so the chest is covered |
| 20 | Skirt: length, width, number and shade of the pleats, frill | all sides | ~ folded pleats, hem and frill rebuilt after the drawings 2026-12-29; the frill goes all round the back, the drawing leaves its middle open |
| 21 | Crown and earrings: size, height, tilt | front and side | ✓ posts stand on the band, kite-shaped stone, width and earrings as drawn in front, since 2026-12-29; from the side the band ends a little further forward than drawn (it would sink into the hair) |
| 22 | Colours of each piece beside the drawing | all sides | ✓ |
| | **In use** | | |
| 23 | Nothing pokes through or tears: idle, walk, run, turned head | `motion.js`, `shots.js` | ✓ |
| 24 | Same likeness with each expression | `shots.js` with `mood` | ✓ |
| 25 | Other hairstyles and clothes still fit after the change | `shots.js` with presets | ~ outer spikes of the crown sink a little into the blunt fringe |
