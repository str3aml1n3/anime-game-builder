# Anime Model Builder: notes for Claude

Browser character builder (static ES modules, three.js r170 vendored, no build). Read `README.md` for the layout.

- **Look before you ship**: `python3 -m http.server 8130 --bind 127.0.0.1`, then `NODE_PATH=$(npm root -g) node tools/check/shots.js out.jpg '[{"preset":"Runner","yaw":0.4},{"yaw":2.4,"face":true}]'`
  makes a contact sheet (`o` settings, `live` movement/mood, `still` moment, `yaw`, `face` close-up). Check front, back, side, close-up and mid-walk.
- **Before every push**: `node tools/check/app.js <out> 390 844` and `<out> 1280 760` (taps the real page, foot sliding, GLB export and re-import).
- The user reads on a phone. Short, plain replies; screenshots as JPEG.
- This repository is **public**. The dating game's repository is private: bring over only what the user asked for. Wholesome content only here:
  every character is an adult and always dressed (there is deliberately no "nothing" option for tops or bottoms).
- New setting = a default in `MIRA` (`src/presets.js`), a control in `TABS` (`src/ui.js`), its use in `model.js` / `paint.js`; if it moves vertices, add it to `key` in `reshape()`.
- **Build in parts (user, 2026-12-29)**: every part has its own reference, mesh and check before it goes on the character. Follow `docs/workflows/README.md` and the page of the area (hair, eyes, body, clothes, hands, rigging, animation).
  `node tools/check/parts.js out.jpg stage,body+stage+trim` shows parts alone or together, `node tools/check/hands.js out.jpg` the hands in 8 moments. Hands must never look stiff or like toy blocks.
- **Work through `docs/BACKLOG.md` from the top** (user, 2026-12-29); tick an item off when it is on the page.
- Log research in `docs/research.md`, plans in `docs/roadmap.md`.

## Matching Mira to her drawings
- **Go through `docs/likeness-checklist.md` after every change of shape or paint**, before saying something matches (user, 2026-12-29), and update its marks. Head: `python3 tools/check/head.py /tmp/mt`.
- The page uses a 10 degree lens from far away: a wide lens (26 degrees at 1.1 m) swelled the face against the skull, though the model measured right. `LENS`/`FAR` in main.js; outline widths in paint.js scale with it.
- Drawings: `tools/mira-source/mira/{front,side,back}.png`; `_a` files are the same with every row moved to the front view's row (`align_views.py`): the side drawing's chin sits 10 px higher.
- Rebuild (~65 s): `cd tools/mira-source && python3 maps_body.py mira ../../assets/models/mira.glb` (pip: numpy scipy numba pillow fast-simplification).
- Measure: `node tools/check/match.js /tmp/mt 4 && python3 tools/check/match.py /tmp/mt /tmp/mo`: overlap numbers and red (only drawn) / blue (only modelled) sheets. The drawings disagree among themselves (hands, sway of the hair): the front view wins.
- Numbers hide faces: always look at the head at 4x from front and side beside the drawing as well, and check that the ear is not covered.
- Her long hair (`tail()`, `loose()` in maps_body.py) is a table traced on `back_a.png`: distance from the middle, row, half width per lock, mirrored. The visible locks face backwards (`axis` far in front of her), or the outer ones are seen edge-on; the ones under them face sideways and fill the side view. Roots are sunk into the cap, blunt ones stood up as tufts.
- `strands()` in maps_body.py paints hair in one flat tone with lines and the shine ring, no shade (its shaded side, dark undersides and the dark patch behind the neck were taken out 2026-12-29). Over her left temple one broad lock ends at the top of the ear (row 178), a small one in a point before it.
- Under the traced back locks lie five long locks per side (`side` in `tail()`), traced on the side drawing and facing sideways. Three layers of short deep ones ended in rows of blunt tips. Locks beside the neck end behind the shoulder (column over 410), or their tips stick out of it.
- Mira's own hair is lit as one sheet (`sheet` in `shadeOf()`, paint.js): normals from the head and, lower down, from an axis 16 cm behind it, and hair closer than 8 cm casts no shadow on hair. By its own normals every lock got a dark side, which read as ridges.
- `uCalm` (paint.js) = 1 for everyone without `shape.look`: the iris runs softly from dark to light, small soft pupil, a line under it; `fine()` in shape.js makes the upper lashes half as thick there. The dating game's girls keep the eyes they were fitted with.
- The light on the cap is one belt drawn along the way round the head (`belt` in `cap()`), not per strand: per strand it broke into blocks with hard corners at the side.
- `fringe` is also worn with every other back style: locks longer than the jaw belong in `tail`. Pull requests here are merged by Claude once the checks pass (user, 2026-12-29).
- Her hands hang turned 35 degrees inwards (`TURN`); `sample()` in motion.js takes it back when the elbow is bent.

## Matching the dating game's girls to theirs
- **Trace, then fit** (user, 2026-12-29): `tools/check/outline.js` + `outline.py`, see the likeness checklist. The folder with drawings and class maps is in the project's files (`model-builder/outline/`, also `fitbody.js` and `targets.py`, which read widths off the drawing); drawings never go into this repository.
- Each girl has `shape` in `cast.js` (`src/shape.js`): face and body width per height, skull, eye distance, waistline (`rise`), a skirt drawn up to the waist (`high`), hair width. It works in rest coordinates before the skin is moved, on hair and garments too. `null` = no change (Mira).
- `look.ink` (0 to 1) = fine light streaks and gleams instead of the light belt on the hair, dark thin outlines. It paints no shade. Compare close-ups of drawing and model side by side (head, chest, whole) and list every difference first.
- `look.ink`: 1 = Yuzuriha (fine light streaks in the hair), 0.88 = Dona (dark strands between lighter ones); above 0.5 outlines are black. `mouth[3]` = 2: lips a little open at rest (`Round`, reshaped in `reshape()`, no teeth).
- A wide sleeve needs more corners than the arm under it (`cone` in tops.js cuts every triangle in four), or its outline is a zigzag; it hangs from the upper arm only.
- `firm` on a lock makes its springs stiffer: thin locks beside the cheeks flew up in a run.
- Robe sleeves: front and back of the opening end at different places (`front` in robe.js), the back hangs on as the drape. Its outline is only pushed back 4 mm, so the chest has a line against the sleeves. A new ornament colour needs an entry in `extraMat` of the exporter as well.
- **Base head** (user, 2026-12-30: "base model shape look wrong, esp head"): everybody but Mira gets `form()` (shape.js) before her own tables: skull, forehead, cheeks, jaw corner, chin. Judge heads **without hair** first (`node tools/check/heads.js out.jpg 1 0,0.7,1.57 Mizuha Viv`), the hair had hidden a narrow egg for weeks.
- `shape.face` = the face, `shape.cover` = the table the traced hair and glasses were fitted with (keep it when the face is traced again, or the hair moves), `shape.throat` = width of the neck.
- Every rule that moves the lower face (`chin`, `jaw`) must move the part `mouth` too, or a ring shows round the open mouth. Check with `"live":{"mood":"happy"}`: shut eyes and open mouth at once.
- `uShut` (left lid, right lid, mouth; set by `setFace()`): paint on lids and lips fades with it, the eyeball draws back behind a shut lid.
- **Look at every girl from both sides (yaw 1.57 and -1.57), and at 0.8 and 2.3, not only from the front** (user, 2026-12-29: "the sides look broken").
- Hair put up (`gathered()`): the nape is four bands going lower and closer to the neck, one band ended in a hard rim. A traced front sheet needs one more edge that dives under the back hair, or a ridge shows from the side.
- Loose strands that stick out (ears, temples): root 0.5 mm wide and inside the hair, falling back as they go out; with a thick root they read as hooks from the side.
- `palm()` in model.js evens out the ledge between palm, ball of the thumb and wrist at load (positions and normals); skin weights were not the cause.
- A trim along an open edge is measured per pixel to the edge itself (`uHole`: 24 points of Petya's left armhole, from `g.userData.ring` in tops.js). Lapel width falls evenly with height down to 5 mm at the hem; wider than the curve under the bust it folds over itself.
- `app.js` at 1280x760 needs about 5 minutes here since the shadow map: give it 7.
- `lean` in `STYLES`: a boxy shirt falls back towards the belly in front instead of standing off below the bust. With `shape.skirt`, a skirt falls in a straight line from hip to hem in front and behind (`follow()` in model.js).
- What is drawn on a face is in `shape.look` (brows, lid crease, mouth, nose, mole, glasses, eye shadow, two iris colours), metres on the finished face from the point between the eyes. A new key also needs a line in `seen()` in main.js, or a reload drops it. `shape.skirt` = width of the skirt per height, after everything else.
- Traced hair (`src/castHair2.js`): each lock is a table `[x, y, half width, z]` in mm on the finished head (x from the middle, y from the eyes, drawing turned so that the eyes are level); `sheet()` fills between traced edges, `bring()` undoes the girl's shape so any head can wear it. Ends that show from the side go under a band or on down the back, a row of blunt ends looks cut. Compare front, both sides and back beside the drawing at the same scale.
- `shape.look.tone` (0 to 1) = drawn in warm grey: lines get darker and thicker (inner hair lines vanish), cloth and skin get a wash, sheer tights, liner. All in paint.js / castPaint.js behind `uTone`; 0 = Mira's look. Of all changes this one made Viv look like herself the most.
- `look.ink` between 0.5 and 0.8 = light hair with soft strands and fine gleams, the hoodie gets its grey lining and thick cords (Minie, 0.7). Tracing in drawing pixels: her scale is 0.615 mm per pixel, not 0.70, because `eyes` and the face width narrow the eye distance; every point goes through `E()` in castHair2.js.
- `big` hoodie: its armpit is smoothed after the skin distance step in tops.js; lowering the cloth there only bent the drawn folds.
- `look.thin` (0 to 1, with `tone`) = fine brown outlines instead of heavy black ones (Petya). Light hair under `tone` gets its light belt, strands and dark parting from the `fair` lines in paint.js; take the hair colour from pixels of the drawing, by eye it came out far too dark.
- Rolled curls (`roll()` in `sonyaSides()`, castHair2.js): the band comes down in front and winds round its own `core`; the tube is turned (`turn`) so that both the band and its opening show. Facing the viewer straight on it looked like a noodle.
- `big` hoodie: a small soft ball of cloth (`gusset` in tops.js) fills each armpit; daylight showed above the place where sleeve and side touch. Lowering the pit instead drew a crease across the chest.
- Face and hoodie shadows take the wide path in `clearOf()` (paint.js): edge evened over 6 mm, shapes thinner than that vanish (tips of Dona's fringe left scraps). The hood is left out, or light leaks in at its edge.
- `cinch` in `STYLES` pulls a ribbed hem in to the waist. Trace jaws at the height of the mouth: Petya's and Sonya's were 15 % too wide there, and that alone made them look unlike themselves.
- Basketball shirt: `scoop()` in tops.js is the neckline and its curve is repeated in castPaint.js (style 5). `lap` = how much the thigh lifts the hem; without it the shorts came through the shirt in a run.
- Blazer: `pad` = shoulder pads, `hung()` in shape.js keeps it from following a narrow waist, `lapels()` walks the open edge both ways and keeps the longer path (one way it ran to the hem: no lapels). Triangles with all corners on an edge are ink all over, give them their own `aLock`.
- Bare hands are the part `glove` (kind 6), not `body`; nails are found at load (`nails()` in model.js, `aLock` of the hands).
- Hanging hair: a few wide overlapping locks between traced edges (`mass()` in castHair2.js); many narrow ones look like a comb.
- `PENCIL.hide` and `CUTS.pencil.hide` are the same height; a different one leaves a gap between skirt and tights.

- **The user judges by the outline** (2026-12-30: "the heads are still very wrong and the knees are inverted"). A check picture must never be squeezed: heads.js once showed a 460 px canvas 400 px wide and every head was shaped by that. Turn the figure, not the camera (a still picture's head looks at the camera).
- `tools/check/level.js` + `level.py` = drawing and model side by side at the same pupil distance: the quickest way to see what is off in a face.
- `taper()` (shape.js) is for everybody, Mira too: fullest under the eyes, small chin; without it the mouth sticks out like a snout at 3/4. `shin()` / `knee()` (model.js) bring the swept-back shins, with their bones, under the hips; anything new worn on the legs goes through `reshape()` and gets it.
- The neck looks for its shadow 4 cm up and inwards (`e` in `clearOf()`, paint.js), so it lies in the shadow of the whole jaw; a half-lit neck swallowed the chin. A face's shadow test is moved 4 cm towards the light.

## Mizuha's pieces (all are general options)
- `haori` (jacket) and `kimono` (top, only under the haori) in tops.js, sleeves and sash (`obi()`) in robe.js, paint in `kimonoTop()` (castPaint.js). The wave pattern uses rest coordinates; ring spacing times a whole number must equal the way round her, or the back shows a step.
- Haori sleeves: `slant` in `CUTS_` (robe.js) carries the opening inwards as it hangs, with a small one the bag ends in a long point under the hand; `round` softens the corner.
- Below the sash the kimono is painted as the skirt's waistband (castPaint.js), or a white strip shows between the two.
- A skirt that is longer behind must be placed by its height after the drop (`place()` in hakama.js), or the white one under it comes through.
- `andon` = the shrine skirt with fine pleats, knee-long, longer behind (`FINE` in hakama.js). `tabi` = socks with a split toe.
- Necklace (`necklace.js`): measured on whatever cloth is worn, rope bound to the chest, pendant on springs without collision. Its meshes go with the hair's (`hang2()` in model.js), so export and disposal need nothing extra. A new colour key needs `tieMaterial` and `extraMat`.
- A hair tie with `follow` rides on the tip bone of the braid beside it.
- `tieMaterial` shares every shared uniform, `uCap` too: the exporter's nape rule may only ask the part `cap` (it silently dropped all ties and necklaces from saved files).
- Pieces with their own atlas must not overlap in UV: it only shows in the export (`tools/check/export.js`), as specks.
- tools/check/shots.js: settings go in `o` (`{"preset":"Viv","o":{"necklace":"rope"}}`), beside `preset` they are ignored without a word.

## Traps
- Forearm turn: `LowerArmA/M/Z` + side (`twist()` in model.js) carry the lower arm's weights by the way along it, `applyPose()` sets their angle by taking the turn about the forearm out of a rotation (`turned()`). Code that asks for `LowerArm` weights must take the three as well.
- `PitL`/`PitR` (inside the ribs) hold the pads under a wide sleeve and shrink when the arm goes up, or two balls hang out under raised arms. Look at new tops in `cheer`, `wave` and `pose`, not only standing.
- Spring chains: each link feeds the next, so drag must stay near 2·√stiffness or hair whips itself apart at the tips.
- Once a link is pushed by her body, the links below it hang by the root frame again (`lay` in springs.js). Without it a strand bent by the shoulder carries on as a straight rod behind her. See it on `Yuzuriha` from the side.
- Garment rules use rest-pose coordinates (`aRest`). When the body is smoothed for another top, `aRest` must be the smoothed copy or hems turn ragged.
- Cloth offsets fade in over 1 cm from a hem; a hard step shows the mesh's triangles as teeth.
- The model faces +Z; thigh pitch negative = forward, shin positive = back. Feet targets are offsets from the rest ankle.
- Morph textures are cached per geometry: after changing deltas call `geometry.dispose()`.
- A hosted artifact blocks `<a download>`: `give()` in main.js uses the `downloads` capability there. It only takes certain kinds of files: `.glb` and `.vrm` are refused, so `give()` puts them in a zip (`src/zip.js`) there.

- Shorts and trousers are own meshes (`garment.js`, built once per cut, own atlas in the export); body and legs inside them are clipped by `uClip`. No lips on open edges: their outline shell came out ragged, the edge line is painted.
- Loose tops (`tops.js`): cut from the smoothed body, short edges joined first (the frill's slivers tear otherwise). The shell carries the body's own arm weight per vertex, or bust and arm rules split its seam. Skin inside is dropped by `uHide`; the exporter's `hid()` repeats the same rule. The jacket's opening is written twice: `gap()` in tops.js, `uGap()` in paint.js.
- Shirt collar (`shirtCollar()` in tops.js) lies on a table of the skin's reach round the neck (`neckline()`): the neck leans and the chest slopes, a plain ring sinks into it. The sweep must run in the same direction as the other collars or its normals point inwards.
- Trousers under a loose top are sorted 4 cm deeper near the hem (`place()` in paint.js, `uClip.zw`), so the hem wins in a run. A plain GLB viewer has no such rule.
- Sneakers (`shoes.js`): the leg starts at `SHOE.hide`; the exporter drops whole leg triangles below it (a half-hidden one stuck out of the heel). They replace the painted heels only when no boots are worn (`uShoe`).
- Top variants are named `style-fit` (`long`, `belt` over a skirt, `tuck` into trousers); ask `hemOf(name)` for the hem, not `STYLES[..].hem`. The belt (`layBelt()` in garment.js) is strips laid on the trousers' waist rings; `aLock.x` = leather, loop or metal. A negative `uClip.w` sorts a shirt's collar points over the jacket and its back inside it.
- Hair never passes through her: `outline.js` measures how far skin and cloth reach (torso table per height and direction, arms as capsules) after every reshape; springs.js keeps the joints out of it and `CLEAR` in paint.js every point of a strand. A new garment is measured by itself if it is in `fig.shapes`; hanging sleeves (`aHang`) are left out. Check: `node tools/check/hair.js out.jpg wavy,braid run,dance '{"bust":1.3}'` (below 1 % inside).
- The outline table reaches down to 0.60 and `sweep()` (outline.js) adds how far the skirt's joints swing out, every frame: at rest measures only, a run threw the skirt through knee-long hair. Its size is repeated in `CLEAR` (paint.js) and `tools/check/hair.js`. Look at long hair from behind in a run.
- A lock that starts beside the neck must end above the arm: a long one is lifted by the arm swinging back and stands out like a rod.
- Hair on the skull goes through `over()` in hair.js (azimuth/elevation stops), not a spline through 3D points: that cut corners and left a flat crown. Hair accessories (`extra()`) sit on the procedural fringe; Mira's own hair is 2 cm lower (`low`).
- Skirt (`skirt.js`): own skeleton (hips + 20 x 4 bones), weights rebuilt in `fit()` after every reshape; `reshape()` still uses the original weights. `near()` limits how far a link swings by itself: without it a hop flips a short skirt up. Its lining is sorted 5 cm deeper (toonMaterial), bent pleats let it through as black specks. Body above 0.60 is hidden in a long skirt.
- `DRAPE` (paint.js, arm positions from `arms()` in model.js) pushes only Mira's own hair behind the upper arms. Keep the strands' depth order when pushing (one common depth made their outlines flicker through); on the built hairstyles it dragged chest locks round the shoulder.
- Check anything on springs with `tools/check/motion.js` (running time), shots.js shows settled poses only.
- `settle()` (fit.js) lifts loose tops and shorts off the skin at the end of `reshape()`; a sleeve is fitted to the arm only, the torso to the torso. Hood and collar (`aLock.x` = 2) are closed double layers: leave them out, or they read as 31 mm inside. Check: `tools/check/fit.js`.
- Oversized T-shirt (`wide` in `STYLES`): its hem hangs `long` below the cut, so `uHemY` = `hemOf()` minus `long` (the paint draws ink below `uHemY`: the hem went black). The swing is only in the vertex shader (`uWide`, `uSway`, `uSwirl`); it is not in the export.
- Neural cloth (`neural.js`, `sheet.js`; off by default, needs WebGPU): the solver sees a coarse sheet of 100 to 700 points; the drawn garment stays skinned and is shifted by it (`SHEET` in paint.js: `aSheet`, `aShare`, `tSheet`, `uSheet`), so it cannot crumple and is never late. **A new loose garment** needs a line in `CLOTH` (pin, what it lies on, `far`) or the same object in `geometry.userData.cloth`; its material kind must be in the `SHEET` list of `vert()`. The solver must always get as much time as has passed. `far` is the leash: a caught point is held near, a cloth with many of them is laid down again (`seat()`). Runs are ended in reverse, each gives back the clip values it found. Hanging sleeves use the shape as they hang for rest, on the spread arm they blow up. `judge()` picks the quality; `N.fixed` holds it for tests. Checks: `node tools/check/neural.js out.jpg run 26 '{"preset":"Petya"}'`, `neuralpage.js out.jpg` (switch, saving, off again).
- Atlas bake: tiny triangles miss every pixel centre, so it is painted several times with small shifts, then grown 14 px. Check with `tools/check/export.js`.

- Shrine robe (`robe.js`, `cross` in `STYLES`): `aHang` = how far a sleeve point hangs below the arm; the shader (`HANG` in paint.js) turns that part straight down and pushes it out of the skirt, `hang()` in model.js makes it lag. The export only has the hanging shape bound to the arm.
- Shrine skirt (`hakama.js`): own mesh on the skirt's bones; `skirt.on` says whether any skirt is worn (skirt, tulle, hakama), never ask `parts.skirt.visible` for that.
- Skirts follow the body by `follow()` in model.js (distance from the axis per height and direction, then and now), not by skin weights: with those the waistband stood off a slim waist. Except on Mira's own top the band is taken in to 7 mm.
- Sneakers: `o.flat` lowers the whole figure by `SHOE.drop` and `flatY()` presses the shoe's upper together; standing poses lose their raised heel in `applyPose()`.
- Every fringe but Mira's: `snug()` in hair.js makes the crown lower and the hair closer. It moves locks, ties, extras, cap, crown, tail and the top of the head alike; new hair pieces must go through it too.
- The neural switch never changes what she wears.
- The dating game's girls: settings in `cast.js`, hair in `castHair.js`, paint in `castPaint.js`, pencil skirt / glasses / hair ornaments in `castWear.js`; marks per girl in `docs/likeness-cast.md`. Check all six after a change to shared hair, tops or paint.
- **No shadow is ever painted** (user, 2026-12-29: "The shadows should not be painted"). `cel()` and the garment paint return flat colours; drawn lines (seams, pockets, outlines) stay. Shade comes from `LIGHT_GLSL` in paint.js: the posed normal against one fixed room light (`uLight`) with a hard step, plus a real shadow map drawn every frame by `src/light.js` (1024 on phones, 2048 else; `pace()` redraws it only every 2nd or 3rd picture when pictures take over 30 ms). Folds are height (`CREASE_GLSL` bends the normal), never colour. `shadeOf()` picks the shade tint for skin, cloth and hair.
- Faces are lit as one round form round the head bone (`uFace`), and their shadow test is moved 2 cm towards the light, or nose and lids get ragged scraps. The light pass leaves out outline meshes and transparent parts; new see-through parts must be `transparent`.
- The normals of loose tops are evened out over about 3 cm (`Nn` in tops.js); by the bare triangles the shade had a ragged edge. A garment built another way needs the same.
- Loose tops are split four ways along their curve at the end of the cut (`rounds` in tops.js), or shoulders and sleeves have corners in their outline. The nearest-point search of `lapels()` uses a grid: by sorting, Viv and Mizuha took 9 s to load. Measure load time after making a mesh finer.
- Dashes near the armpits are scraps of self-shadow, not outlines: `pit` in `clearOf()` moves the shadow test 3 cm out there.
- `sit` (motion.js, `SIT`): `pose.seat` (0 to 1) brings up the stool (`stool.js`, `fig.seat()` after every `applyPose()`), leads the hands onto the thighs (`onLap()`, height from `lapHigh()`) and above 0.5 switches the skirt to `lie()`: each chain laid from the waist, link by link, as steep as `solid()` allows. Do not go back to pushing falling joints out of capsules there, they climb into the waist. The exporter stands her up first; the neural cloth rests while she sits. Fast look: seq.js with `sit`.
- Loose cloth on a seated figure: `lap()` in model.js writes `aSit` (how far each point moves at `uSeat` = 1, rest coordinates) for trousers, shorts and loose tops, from height maps of the skin seen from the front and behind. The maps must be evened out and read between their points, or stripes come out jagged. Skirts have `lie()` instead.
- From one movement to the next: `Change` (change.js), used by the page's loop only (still pictures and the exporter call `sample()` directly). Walk and run go by phase `u`, not by time. A standing foot keeps its place until lifted; never cross-fade foot positions. Check: `node tools/check/change.js out.jpg '{"preset":"Sonya"}' idle,walk,sit 1.6`, or `all` instead of moves for numbers of every pair.
- `jump` and `turn` (motion.js): a foot's sixth number is the heading it was planted at, `p.heading` the body's; `gaze.js` takes the heading out, or she looks past you while turning. The camera steps back for `jump` (`setView()`). A new movement: look at it with `tools/check/seq.js` on a short skirt, a robe and long hair.
- Thighs under a pleated skirt are sorted 6.5 cm deeper from 4 cm below its hem (`pleated` in model.js), or they come through in a crouch.
- The cut that hides hips inside trousers (`uClip.x`) must leave arms out (`vArm`, `aArm` in the exporter): hanging wrists lie at the same rest height and were cut off, a step at every bare wrist for days. Look at the wrists after any change to clips, sleeves or hands.
- A ragged edge of a shadow means bad normals or a bad surface there: fix the shape, do not touch the light. The GLB export carries flat colours, the viewer lights it.
- The light on built hair is one belt at one rest height (kind 4), in a lighter tone of the hair. By length of the lock it landed anywhere and read as grey blotches.
- The blazer's collar and lapels are a flat band swept along the cut's edge (`lapels()` in tops.js), its width gives the notch.
- `shape.hair` widens every lock by height, the ones in front too: divide it out when tracing a front lock (Minie's `wave()`). Hair that leaves a swinging tail needs its own chain along the tail, `follow` leaves it hanging in the air.
- `castTop()` returns linear colour already, do not wrap it in `toL()` again (clothes turned too dark). A trim follows a formula of the rest position or the 3D distance to the open edge (`hole` in tops.js); distances mixed per corner come out ragged.
- Mira's skirt = the belt of the baked `skirt` + `pleats` + `frill` (`pleats.js`, painted as kind 15). Panels fold from the front to the back; normals are set by hand (averaged ones cancel at a fold and the cloth was sorted wrongly there), the tucked side is sorted 2 cm deeper. `tulle` is no longer shown.
- Heeled shoes and boots: sole and heel are the part `soles` (`soles.js`); the leg is cut along `topOf(z)` where `uClip.x` is exactly -5 (shader and exporter use the same table).
- `bust` runs from 0.4 to 1.35: 0.7 still looks full, the randomizer uses the whole range. Randomized characters stay adults: height from 157 cm, `head` at most 1.02. The clasps of the braces are moved from `charms` to `braces` at load.
- Pencil skirt (`cutPencil()`): its weights are the mean of the skin weights nearby, then evened out over the cloth's own grid (point by point it dented at the hip and kinked at the hem); its rows span dents in the skin. The legs are sorted 7.5 cm deeper near the hem (`uClip.zw`), so the thighs stay behind it in a run; a plain GLB viewer has no such rule. Mira's boot cuffs are hidden under it.
- Shorts and trousers go on 7.5 cm above a loose top's hem: a run lifts the hem, and with less the inside of the shirt showed there.
- Locks that start within 4.5 cm keep together (`gather()` in springs.js) and a link stands off at most `STAND`; without it strands caught by an arm splay out like spikes.
- Curls: ribbons wound round their own `core`; without it they looked like noodles.
- Sandals (`sandals.js`): the base mesh has no toes, so the foot is a sum of soft blobs turned into a mesh; `o.drop` = how far the figure is lowered (sneakers and sandals), sole height and strap width are applied in `reshape()`. The lines between the toes are paint.
- Every hair ornament needs an indexed geometry, or the export fails (`put()` in castWear.js adds one).
- `lids` rests the eyelids and `eyeTall`/`chin` change the eye height and face length; the morph deltas follow `eyeTall`.
- Eyes are drawn by `eyeball()` in paint.js from rest coordinates (no texture): colour, iris size (`uIris`), gaze (`uLook`, metres in rest space). `gaze.js` decides where they look; the exporter sets `uLook` to 0 first.
- Gaze (`gaze.js`): `turn()` before the pose (head), `update()` after it (eyes, turned back under the head). `HABIT` = shares of at you / ahead / aside per movement; a new movement needs a line or falls back to `idle`. Still pictures always look at the camera. Check: `node tools/check/eyes.js out.jpg idle '{"preset":"Petya"}'` prints the shares over 5 minutes.
- Loading note (`busy()` in main.js): goes up 3 frames before `apply()` because that blocks the page for 1 to 4 s. A new slow control passes a text as second argument of `app.change()`; sliders do not (about 100 ms). `step()` skips the wait for checks.
- Settings that may be 0 or negative (`eyeTilt`, `bustSway`) need their own range in `clean()` (main.js), or a reload silently resets them.
- Chest sway: `soften()` in model.js, `SOFT` in paint.js, the same offset for skin, cloth and tops, so nothing comes through. Keep it slight (about 5 mm walking, 11 mm running at normal size). Not in the export. `bustSway: 0` for Sonya and Minie.
- Colour: no pieces of the full drawing on skin or cloth (they carry shadows of neighbours). One tone, rules, and soft masks for brows, nose and ear (`painted()` in maps_body.py).
- `armhole()` and `HEM` in maps_body.py are the one edge line for cloth, trim and the vest under it. By depth at the sides and back, by |x| in front: with one of them alone, cloth went missing at the side of the bust or covered the back. The hem is lower than drawn on purpose, so the chest is fully covered.
- Finger closing axes come from the bones in `fan()` (motion.js); the ones baked with the mesh were 20 degrees off because of the hand's `turn()`.
- `trim_line()`'s points carry a depth of their own (third number): `snap()` only finds the nearest surface, so a depth left over from an older body puts the band inside the skin.
- `stage()` is Mira's top; `show.stage` in model.js. Its cloth keeps to the ribs below the armpit (`sewn()`), with the body's arm weights a corner stuck out when she cheered.

- VRM (`src/vrm.js`, called at the end of `exportGLB` with `opts.vrm`): a copy in metres on its own bones, arms turned straight out, bind pose unchanged; lids and lips at rest are baked into the shape because apps reset every expression. A new spring chain, bone or face shape goes there too. Look at it with `node tools/check/vrm.js out.jpg '{"preset":"Viv"}' <three-vrm.module.js>` (npm package, not kept here).

## Paid and shared services
- Meshy was declined by the user: don't spend its credits. If a Colab runtime is used, always stop it when done or on failure.
- Artifact: `python3 tools/artifact.py /tmp/site` makes the copy to host (model as .json parts; the emulator answered 415 for .glb).
