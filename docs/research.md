# Research log

Newest first. What was looked at, what was taken, what is worth trying.

## 2026-12-29, 10:09 run: straps and trim
- X (web search limited to x.com): nothing on straps themselves, only general skin-through-cloth fixes: [closing the edge of a garment inwards instead of thickening all of it](https://x.com/ensiryu/status/1546740331072278528) (what the top's hem already does), [robust weight transfer](https://x.com/pennzou/status/1923957277968756865). Nothing copied.
- Own finding: the trim vanished because its line kept depths of an older body, up to 25 px inside the new one. After a change of the body, measure lines laid on it again.

## 2026-12-29: parts, hands, rigging, movement
Asked for by the user. Posts found by web search and read through Apify; what was taken is in [workflows/](workflows/README.md), with a link beside each rule. Text only, no code or model copied.
- Taken now: one reference sheet per part and rough assembly first; garment as its own mesh with the body hidden below it; closing directions and order of the fingers; hand and fingers a moment late.
- Worth trying: twist bones, a painted shadow map for the face, shading normals for hair from a simple volume, eyes built as flat layers with little depth.
- Own finding: colour copied from the full drawing always brings shadows of neighbouring parts along. Clean tone plus rules, and small soft masks only where the drawing is needed (brows, ear, nose).

## 2026-12-29
- Skirts, X: [a collider moves only bones, so the cloth between two bones still lets a leg through](https://x.com/snow_mil/status/1252984489476669440); [front skirt bones as children of the thigh](https://x.com/SiroinoWorks/status/1947599652980986253); [colliders on the legs are not enough](https://x.com/sig_ic5/status/1694635665215128053). GitHub: [SPCRJointDynamics](https://github.com/SPARK-inc/SPCRJointDynamicsUE4) links neighbouring chains into a net. Nothing copied. Ours: neighbouring chains share speed, and the legs are measured from the skirt's axis outwards, so the cloth is spanned round both legs and cannot be passed.
- X: [HairMesh, a Blender add-on](https://x.com/maier_ak/status/2130535445867950309) (GPL-3.0, so nothing taken): curves drawn on the head, walls between them become locks. [A side-tail tutorial](https://x.com/vtuberkaibou/status/1763519564296737197) uses the same few steps for any style: curves first, then locks. Ours: `over()` lays a lock along stops given as azimuth and elevation on the skull.
- [CHARM](https://arxiv.org/html/2509.21114v1) (paper): anime hair as few control points with a width each, the same description as our locks.
- Layered clothes: Roblox and others hide the surfaces an outer layer covers ([hidden surface removal for layered clothing](https://patents.google.com/patent/US12190427), a patent, so not copied); avatar makers on X do the same by hand, [deleting the body mesh under a garment](https://x.com/usa_tewi_inaba/status/1830085443788161098). Our older `uHide` rule now also trims the shirt inside a jacket.
- [Open Shoe Designer](https://sourceforge.net/projects/openshoedesigner/) (read about only, nothing taken): shoes are built round a last, a smooth stand-in for the foot. `shoes.js` makes its last from the outline of all of the foot above each height, which irons out the base mesh's heel and arch.
- X: [Nyanneco Shoelace Tool](https://x.com/CGWjp/status/1990910952565584023), a Blender add-on for modelled laces. Ours are painted; real ones would be a later step.
- [GarmentCode](https://arxiv.org/html/2306.03642v2) (sewing patterns as parametric parts that share an edge; read only, no code taken): our shirt collar is likewise a part driven by the neck edge. It is a stand plus a leaf that walks down the measured slope of the shoulders for a set length (`shirtCollar()`).
- X, web search limited to x.com: nothing concrete on collars beyond commission and course posts.
- [MakeHuman's MakeClothes](https://static.makehumancommunity.org/assets/creatingassets/makeclothes/clothes.html): clothes are tied to body faces and the body under them is hidden ("delete group"). `tops.js` does both: weights come from the cut skin, `uHide` drops the skin inside.
- X: [a hoodie whose hood is invisible from inside, at 82k polygons](https://x.com/imgloomie/status/2041309472283406842): our cloth is drawn on both sides and joined to ~6k triangles.
- [MeshTailor](https://discourse.threejs.org/t/meshtailor-fit-clothes-and-gear-onto-any-3d-body-in-the-browser/98266) (MIT per its page; read only): simulates a thinned net of ~2,600 points and lets the full garment follow the nearest net triangle. Worth trying for loose tops and long skirts.
- [Robust skin weight transfer](https://www.dgp.toronto.edu/~rinat/projects/RobustSkinWeightsTransfer/preprint.pdf): copy weights only where the nearest skin is a sure match, spread the rest over the cloth. `garment.js` uses the simple form (nearest skin, then smoothing).
- X, web search limited to x.com: nothing new on shorts beyond commission posts.
- [pixiv/three-vrm](https://github.com/pixiv/three-vrm) (MIT): the VRM spring-bone model (inertia, rest direction, gravity, sphere/capsule colliders) and MToon's lit/shade split are the
  patterns behind `springs.js` and `paint.js` (own code). Its loader is the route to VRM export.
- [M3-org/CharacterStudio](https://m3-org.github.io/characterstudio-docs/docs/about) (MIT): character = manifest of traits, colour picker, GLB/VRM export, logic apart from the UI. Same split here: a character is one flat settings object.
- [andreaint/walkToy](https://github.com/andreaint/walkToy) (MIT): procedural puppet walk in three.js; read for ideas only.
- X (found through web search; no Apify access in this session): [HairDeck](https://x.com/Stefan_3D_AI/status/2116475792331022690), one image to rigged hair cards with bone chains, exports to VRM;
  [a learned cloth solver in the browser](https://x.com/serozdarturk/status/2129972630707225015); [Stylized HairMesh Creator](https://x.com/CataRackta/status/2109252665381388498), curves to hair locks;
  [note on VRM skirts](https://x.com/kariha_moon5/status/2017614552020791598): spring-bone skirts collide with themselves in big movements.

- 2026-12-29, shape matching: no image service was reachable, so the references are Mira's three existing drawings. They are orthographic but drawn one by one, hence the row alignment before measuring.
- 2026-12-29, hair against arms: VRM guides ([Virtual Cast](https://wiki.virtualcast.jp/wiki/en/vrm/setting/spring)) put collider spheres on the arms and let the hair bones collide. Three wide bones cannot bend round an arm, so ours moves the vertices. The X search brought nothing on it.

## 2026-12-29, 09:09 run: head shape
- X (web search limited to x.com): mostly VRoid tips and collar tutorials ([clown collar](https://x.com/fracore34/status/1731448752521548026), [VRoid thread](https://x.com/JuniKodama/status/1565025482315563008)); nothing used directly.
- GitHub, not used, worth a look for hair (check the licence first): [hair-guide-mesh](https://github.com/khrtz/hair-guide-mesh) (tapered clumps from guide curves), [triforge](https://github.com/AftabIbrahimKazi/triforge) (three.js hair nodes), [hairmesh](https://github.com/riel-gab/hairmesh).
- Own finding: drawings have next to no perspective, so a character is judged through a long lens.

## 2026-12-29: neural cloth for the fit of the clothes
- **NeDO** (arXiv 2612.31513, github.com/zhojyu/nedo, Apache-2.0): a small neural cloth solver, about 110,000 parameters. **three-drape** (github.com/serdarozturk/three-drape, Apache-2.0) is a three.js version with a slow fallback for machines without WebGPU. The best candidate found; **not run or used here yet**.
- HOOD and ContourCraft need CUDA and the SMPL body. Robust Skin Weights Transfer (MIT) is about weights, not about fit.
- Used instead for now: `src/fit.js`, plain geometry, no network. Worst depth of cloth inside the skin it covers, before and after (`tools/check/fit.js`): hoodie 10 to 5 mm, jacket 13 to 5, tucked shirt 12 to 4, T-shirt 7 to 5. Shorts in a run still reach 10 mm. In pictures the difference is hardly visible, because skin under cloth was hidden already.
- Tried locally the same day (user's go-ahead), three-drape's 48-wide network on the T-shirt: at the shirt's present cut hardly any difference; with a pattern 30 % wider and 5 cm longer (rest shape wide, started gathered on her) real folds, and in a run the cloth swings and lags behind. Neckline pinned to the skin, body and shorts as colliders, 1/120 s steps, no self contact: the front hem crumples on the raised thigh. About 0.5 s a step on a machine without a graphics card; speed on a phone unknown.
- Now in the page as a test switch (user, same day): `src/neural.js`.
- **tinyNeDO** (github.com/wrong-nebula/tinyNeDO, Apache-2.0): 23 to 27 KB of weights, its scenes have 500 to 2,200 points at 60 frames a second by its own numbers. Colliders are capsules or a baked distance field, not a skinned body, and its three.js package is for the WebGPU renderer; the builder uses WebGL. Better for capes and skirts. Read, not run.

## 2026-12-29: eyes, from the moritsu repository
- Same owner, private: technique only. `tools/characters/handmade/paint.py` (`eye()`) paints from the back: white, plum rim (not black), iris as flat pools of light lying lower and lower, soft pupil, the lid's shade as one clear curve over white and iris alike, then one large and two small lights. Its method notes come from github.com/andrewtdiz/anime-pilot (no code taken).
- Here the same layers are drawn in the shader (`eyeball()` in paint.js) from the one eye colour, so every character gets them; rays roughen the bands' edges. Open: the fringe's shadow on the forehead, as moritsu has it.

## 2026-12-29: natural gaze
- ["Eyes Alive"](https://www.cis.upenn.edu/~badler/papers/EyesAlive.pdf) (Lee, Badler, Badler 2002): jump sizes fall off exponentially (mean about 7 degrees), a jump lasts 25 ms + 2.4 ms per degree; talking people hold a gaze about 3.1 s and look away about 0.9 s, listeners hold it longer. `gaze.js` uses the duration formula, exponential sizes and irregular stays; the shares of looking at you, ahead and aside are our own choice.
- Surveys found, not read in full: [Look me in the Eyes](https://diglib.eg.org/items/0f9611f6-094f-414e-adbd-f193bdde7895/full). Head following only the larger glances, and more slowly, is set by eye here.

## 2026-12-29: light and shade, hair in movement
- Face shadows: the two usual ways are a signed-distance shadow map per face or normals taken from a sphere ([omuzaki #2572](https://github.com/dazsel/omuzaki/issues/2572), names Unity Toon Shader and lilToon; [MingToon](https://x.com/kim_raming/article/2081531269624820110) and the shadow chapter of [ToonShadingCollection](https://github.com/TechMiZ/ToonShadingCollection) found, not read). Here: round-form normals, no map. Nothing copied.
- Hard shadows on the web: [virtual shadow maps in WebGPU](https://x.com/pushmatrix/status/2128134429767794828) for whole worlds; for one figure a single 1024 or 2048 map is enough.
- [Hair that keeps its shape](https://app.cinevva.com/blog/2026-09-13-hair-that-keeps-its-shape): rest direction from the head and not from the bent link above, whole links tested against the body and not only their ends, no rebound at a contact, body and clothes stepped together with the hair. The first three were here already (`lay`, `push()` on tip and middle, friction); the last one is new: `sweep()` feeds the moving skirt to the hair.

## 2026-12-29: hair from one picture
- [HairDeck](https://huggingface.co/hyz317/HairDeck) (posts on X by [its author](https://x.com/hyz317/status/2116066762513125797) and [Itaru Tomita](https://x.com/itarutomy/status/2116057513183637776)): one picture in, separate hair cards with bone chains out, as GLB or VRM. Weights Apache-2.0 by its page, licence of the code not checked. Needs a CUDA graphics card and two gated models, so it is not run here. Worth a try for the next new hairstyle.
- Left aside: [hair shadows on the face](https://x.com/Weytant_V/article/2084943393738867029) (page could not be read); ours come from the shadow map.
- [CHARM](https://arxiv.org/html/2509.21114v1): anime hair as a short list of points with a width each, the same form as the lock tables in `maps_body.py`; found while fitting the hair beside the jaw, nothing copied.
- Eyes: [notes on building anime eyes](https://github.com/Lida-V/3DCharaMakeSkills-Lida/blob/main/skills/lida-avatar-workflow/references/eye-modeling.md) (Lida-V) came up for iris and lashes; only seen as a search hit, nothing used. Mira's eyes were fitted by eye beside her own drawing at 12x.
- Clean toon hair takes its normals from a simple proxy form instead of the strands ([Easy Custom Normals](https://fondanttools.gumroad.com/l/stylized-normals), a paid Blender tool, idea only); `sheet` in paint.js does this in the shader, so it also follows moving hair.

## 2026-12-30: calm shadows on faces, armpits of wide tops
- Other toon shaders replace the face's shadow by one painted threshold map per face ([URPSimpleGenshinShaders](https://github.com/NoiRC256/URPSimpleGenshinShaders), [anime-style face shader](https://godotshaders.com/shader/anime-style-face-shader/)); only seen as search hits, nothing copied. Ours stays a real shadow, with its edge evened out over 6 mm.
- Armpits: [arm, shoulder and armpit rig](https://x.com/Lluc3D/status/1826833160828756369) and other shoulder topology posts on X change the mesh flow (search hits only). For the hoodie an extra piece of cloth, the tailor's gusset, was enough.

## 2026-12-30: base head
- No outside source this time: the drawings are the reference. Hiding the hair and laying the jaw lines over the drawings showed what the overlap numbers had hidden (narrow skull, flat forehead, no jaw corner).

## 2026-12-30: turning forearms
- [three-vrm](https://github.com/pixiv/three-vrm) (MIT) does it with roll constraints on helper bones, other rigs with one to four twist joints ([Unreal forum](https://forums.unrealengine.com/t/modular-rig-forearm-twist/1997065), [Babylon forum](https://forum.babylonjs.com/t/twisted-bones-for-vrm-avatar/27446)). Only read as search hits, nothing copied. Ours: three joints, turn taken out of the pose by swing and twist.

## 2026-12-30: ragged shade on cloth
- Usual practice for toon shading is to give the mesh smoother normals than its surface has (transferred from a simple shape or blurred). Known technique, no source read or code copied; ours blurs over the garment's own mesh.

## 2026-12-30: rounder cloth
- Curved point-normal triangles (Vlachos et al. 2001, "Curved PN Triangles") put new corners on the curve given by the normals at an edge's two ends; Taubin smoothing (1995) evens out without shrinking. Written from memory of the methods, no code copied.

## 2026-12-30: jump and turn
- X: a list of the usual principles (anticipation, arcs, follow through) at <https://x.com/AdhamDannaway/status/1643636379782377472>; the jump follows them: crouch with the arms back, a free flight at real gravity, a landing that gives way, arms last.
- GitHub search for stepping on the spot in three.js gave mostly toy walkers, e.g. <https://github.com/andreaint/walkToy> and <https://github.com/loooog/mannequin.js>; not read further, no code used. Ours plants each foot at a heading and steps 45 degrees at a time.

## 2026-12-30: sitting
- Skirts on seated avatars are a known sore point; tools on Booth add leg colliders or blend shapes made for the seated pose ([leg colliders](https://booth.pm/ja/items/8660959), [seated blend shapes](https://booth.pm/ja/items/8566319), [VRMSkirtTool](https://booth.pm/ja/items/4649508)). Seen as search hits only, nothing copied; X gave nothing for the search.
- Own finding: joints that fall and are pushed out of colliders jam at the hips. Laying each chain down link by link, as steep as thighs and seat let it be, is steady and needs no colliders to fight.
- The seated blend shapes sold for avatars (see above) gave the idea for loose shorts and tops: here `lap()` in model.js computes such a shape from a height map of her skin whenever clothes or body change. Own code.

## 2026-12-30: VRM export
- The VRM 1.0 specification ([vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification)) and the type definitions beside [pixiv/three-vrm](https://github.com/pixiv/three-vrm) (MIT) say what goes in the file. three-vrm only reads; [vrm-transform](https://github.com/mrxz/vrm-transform) edits files that exist. The writer (`src/vrm.js`) is own code on GLTFExporter's plugin hook; three-vrm is only used by the check.
- Skirt colliders: a thigh capsule as thick as the thigh pushes a close skirt out at the waist, one kept clear of the whole skirt lets the thigh through in a long step. Its thickness is limited only by the part of the skirt below 30 % of the thigh.

## 2026-12-30: starting and stopping
- Searches for gait initiation and termination and for foot sliding gave papers on walk engines (e.g. [Bruderlin and Calvert 1989](https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/bruderlin89.pdf)) and GitHub issues asking for the same thing ([aurelith #11](https://github.com/ejsadiarin/aurelith/issues/11)); search hits only, not read further, nothing copied. X gave nothing for it.
- Own approach (`src/change.js`): keep the difference between where a foot is and where the new movement wants it, and let it shrink only while the foot is in the air. A walk starts and ends at mid-stance, where both feet are under her, so the differences stay below 5 cm.

### 2026-12-30, folds on tight cloth
No new search: the lines come straight from Viv's drawing (one line under the bust, two short ones a side at the waist), drawn with `stroke()` as thin lines without shade.

### 2026-12-30, backgrounds
No new search. Sets are real geometry with the figure's own light direction and flat shading, one mesh per place. Leaves: overlapping balls whose rim is torn away by noise, light and dark patches by the same noise. The page's long lens shows only about two metres of height behind her, so signs, foliage and hills are placed low.

### 2026-12-30, visual polish
- User's pointer: <https://www.youtube.com/watch?v=YKhldkWFodg> (Stefan 3D AI). Only its page and chapter list could be read, not the talk itself: lighting, materials and normal maps, light through skin, rim light, secondary motion, tone and grade.
- Done inside the toon shaders instead of with image passes, so phones draw one picture. Threads are a height function sampled twice, a step apart towards the light (the old emboss trick), faded out before it gets finer than a pixel. Hair gleam after Kajiya and Kay (1989), from memory. No code copied.

### 2026-12-30, fishnet
No new search: lines from the angle round the limb and the length along it, as wide in pixels as `fwidth` says and lighter when finer than a pixel.

### 2026-12-30, faces at 3/4
No new search. Measured on Mira's own drawings at two angles: beside the far eye the drawing keeps about 0.15 of the eye-to-chin height of cheek, the model had 0.05; it has about 0.08 now. The rest is a cheat of the drawing (its front view is narrower than that allows). From cheekbone to chin the edge is one line.

### 2026-12-30, body at 3/4
No new search. Widths read off two new drawings of the bare base figure (3/4 from the front and from behind): shins 10 to 15 mm too thick from the ankle to a third of the way up, hardly any pinch under the knee, the waist straight down to hips that began 8 cm too low. Legs now follow the drawing within about 3 mm down to the ankle (just above the shoe they stay thicker, the shoes are made for it), the trunk goes about half of the way, because the front view of the fitted figure does not allow the rest.

### 2026-12-30, close tops
Nothing usable on X. The usual fix in figure software is a "breast bridge", a shape that keeps cloth from following the skin in between ([Daz forum](https://forum.daz3d.com/forums/discussion/501566/looking-for-breast-bridge-keeping-clothes)). Here it is worked out for every figure instead of sculpted: the hull of the front, row by row (`span()` in fit.js, own code).

### 2026-12-30, collar from behind, hand on an edge
Two searches (outlines on collars, blazers from behind on X) gave little that applies. [Inverted hull outlines](https://noggi3d.notion.site/Line-Art-36a2ccea40b18002a370ca9655169cd0) explains the thick black rim: a band that stands off its cloth shows the shell behind it at full width, so it has to lie close. [How to draw a suit collar](https://medibangpaint.com/en/use/2021/02/how-to-draw-a-suit-or-jacket-collar): behind, the collar is a narrow even band. Own code.

### 2026-12-31, lapels
[Anatomy of a suit jacket](https://www.gentlemansgazette.com/the-anatomy-suit-jacket/) and [lapel types](https://enzocustom.com/journal/the-peak-notch-shawl-lapel): the notch belongs near the collarbone, the lapel's tip is a corner and its outer edge runs nearly straight down to the button. Ours sat 3 cm too low with a round tip. For faces at an angle, [ruki on X](https://x.com/rukikuri/status/1224022213600272385) favours front to 3/4 and mends the rest with shape keys, as `cheek()` and `evenEdge()` do here.

### 2026-12-31, hair ties
No new search. Read off Dona's drawing: two thin white turns of cord just above the shirt's hem, pinching the tail, and a puffed teal scrunchie behind the ear. Own code (`cord()`, `scrunchie()` in hair.js).

### 2026-12-31, layers of clothes
Everybody who layers clothes leaves out what is covered instead of fighting over depth: [CharacterClippingProtector](https://github.com/Hines94/CharacterClippingProtector) hides areas per garment, [a pull request in shooter-mmo](https://github.com/DrottPoker/shooter-mmo/pull/287) the faces of a garment under the one over it, [Hiding faces below mesh](https://discourse.threejs.org/t/learning-three-js-hiding-faces-below-mesh-weight-masking-modifiers/47835) the same for three.js. We do it by height, side and back in the shader (`uHide`), own code. Nothing usable on X.

### 2026-12-31, outer corner of the eye
Read off Viv's drawing: the white is about half an iris wide outside the iris and ends at the last lash, its corners a cool grey. [Opening shape and lid mass in squash](https://github.com/nrc4867/squash/pull/19) treats opening and lash as one shape for the same reason. Nothing usable on X, no code taken.

### 2026-12-31, light on the hair
Read off the drawings: Minie has a few rounded white drops in a loose group on each side of the parting, Dona one broad blue-grey belt whose strands end in slanted tips. Same split elsewhere: a painted ring fixed to the head ([Unity Toon Shader, Angel Ring](https://docs.unity3d.com/Packages/com.unity.toonshader@0.13/manual/AngelRing.html)) or a shape cut per strand ([illustration-like hair highlight for Godot](https://godotshaders.com/shader/procedural-illustration-esque-hair-highlight-shader/)); on X mostly tools for sale and Blender nodes ([HairFlow-NPR](https://x.com/dextune/status/2133827102910845292)). Only search results looked at, no code taken.

### 2026-12-31, lines round the face
Pushing the outline shell back in depth on the face is common practice: [UnityURPToonLitShaderExample](https://www.Github.com/ColinLeung-NiloCat/UnityURPToonLitShaderExample/blob/master/SimpleURPToonLitOutlineExample_Shared.hlsl) and the [outline notes of urp-toon-shader](https://github.com/Delt06/urp-toon-shader/wiki/Outline) came up for it. [Dan Fessler on X](https://x.com/DanFessler/status/2128367772275286245) has an outline that hugs the surface where shells tear off. Only search results looked at, no code taken; ours differs by place: shallow at jaw and chin, deep at nose and brow.

### 2026-12-31, rim of light on slow curves
A rim worked out from the angle to the viewer gets as wide as the surface is flat. The usual ways out are a threshold and a mask per material ([Unity Toon Shader, Rimlight](https://docs.unity3d.com/Packages/com.unity.toonshader@0.14/manual/Rimlight.html), [AdultLink/Rimlight](https://github.com/AdultLink/Rimlight)) or a rim read from the depth picture, which costs a second pass. We took a higher threshold for loose tops. Only search results looked at; [on X](https://x.com/LezTusi/status/1660670300223320064) somebody varies the width by the side the light comes from, as ours does. No code taken.

### 2026-12-31, patterns on a sleeve that changes its shape
A print laid out for one pose shears in another; the usual answers are flat pattern pieces as texture layout (Marvelous Designer) or two layouts blended over each other ([Pixar, Blended UVs](https://graphics.pixar.com/library/BlendedUVs/paper.pdf)). Ours is drawn by a formula, so its layout itself follows how level the forearm is, slowly. Only search results looked at; X and GitHub had nothing on it.

### 2026-12-31, hems on a seated figure, threads that shimmer
How others keep fine procedural patterns calm: fade them out before one thread is as small as a pixel, measured with `fwidth` ([band-limited patterns](https://github.com/seanmizen/seanorepo/issues/903), [grain that fades instead of shimmering](https://github.com/javierbq/RayMol/pull/556), [textile notes for WebGL2](https://github.com/jarod1820-glitch/webgl2-textile-optics-notes)). Ours did, but too late; it now starts at a sixth of a pixel. For hems on a seated figure nothing usable came up. Only search results looked at, no code taken

### 2026-12-31, long tops on a seated figure
[Skirts and coat tails tearing in a squat](https://www.getly.store/store/3dsuperstaff-mv3co0xx/posts/skirts-and-coat-tails-tearing-in-a-squat-how-auto-rig-weights-handle-loose-clothing) names the same cause: automatic weights bind a hanging hem to the thighs. Two layers of cloth that cross are usually kept apart in the solver ([bloodshot, thin layers](https://github.com/anomalyco/bloodshot/pull/353)); without one we keep their order when pushing them off the hips. Only search results looked at, no code taken

### 2026-12-31, hair that flies up when she sits down
- VRM springs have a setting for this, `center`: the points are kept relative to a chosen node, so moving that node does not swing the hair ([UniVRM: center](https://vrm.dev/univrm1/vrm1_tutorial/springbone/center/), [tip on X](https://x.com/m_sigepon/status/1260541960181280770), [specification](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md)). All or nothing, it would also take the bounce out of a run and the lift out of a jump.
- Here instead (own code): every point goes along with the root for 85 % of its way, only up to 0.9 m/s and evened out over 0.07 s. Slow sinking no longer lifts the hair, quick movement still does.

### 2026-12-31, ribs on hems and cuffs
Nothing on X or GitHub that helps directly; notes on [procedural knit with calm edges in three.js](https://github.com/jarod1820-glitch/webgl2-textile-optics-notes) say the same as ours: measure a line's width with `fwidth` and fade to the mean tone before it gets smaller than a pixel. Ribs are now drawn by the angle of each pixel's own place round body or wrist, not by the corners' uv.

### 2026-12-31, the trunk from the side
Nothing usable on X or GitHub about the side profile of an anime trunk ([a modelling guide](https://github.com/toyxyz/Anime-Character-AI-Guide) only asks for a side reference sheet). Measured here instead: at the waist the model was 172 mm deep and 188 mm wide, nearly round. It is 138 mm deep now, with the hollow of the back 6 cm in front of the seat (own tables, `figure()`).
