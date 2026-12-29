# How Mira's mesh was made (copied from the dating game's notes, Dec 24, 2026)

Paths in these notes are the old ones: `tools/model3d/` is now `tools/mira-source/`, `mira_v8.glb` is `assets/models/mira.glb`. Rebuild:
`cd tools/mira-source && python3 maps_body.py mira ../../assets/models/mira.glb` (pip: numpy scipy pillow numba fast-simplification).

- **Mira 3D v4, from the ground up out of the Nano Banana maps (Dec 24; a test only, "the game itself is 2d")**: `python3 tools/model3d/maps_body.py tools/model3d/mira
  <out.glb>` (~40 s, no GPU) → 170 k triangles, 9 MB, skeleton + weights. Viewer `tools/proto/mira3d/` (stand, walk,
  knee up, painted / shaded). Method = the Medieval Arena hero's (front + back height fields that follow the normal maps, sized by
  the side view), but **part by part** (body, head, hair cap, inner + outer hair sheet, skirt, tulle, legs, crown, braces): that is
  what v1/v2 lacked, her hair no longer fuses with arms and back. Depth maps → side view columns: front col = 243 + 1.36 × (254 −
  value); the back depth map only fits the hair. Traps: take each part's colours only from its own pixels, eroded (outline
  ink and white edges smear over the sides otherwise); tell arm from torso by the nearer 3D shape, not by |x|; paint leg sides
  from the side view; `fast_simplification` stops short of its target on even meshes (loop it); xatlas took minutes (replaced by
  flat charts per axis). Outline overlap with the drawings: front 94 %, side 85 %, back 68 % (the back drawing has another stance).
  Left: ragged hair edges, a blurry patch on her top under the arms, no blink / mouth shapes, hands seen from the side are smooth.
  Fresh 4K drawings with the hair off and an arm off would fix most.
- **Mira 3D v5 (same day)**: same script, now → `assets/models/mira_v5.glb` (158 k triangles,
  7.6 MB; replaces v4). Close-ups of every part from 8 sides showed that most defects had one cause: a drawing pasted on a surface
  that turns away from it. What fixed them: **hair = locks swept along traced lines** (height-field sheets always end in ragged
  edges), each lock its own atlas strip and cel-painted by rule; pleats, belt, tulle, cuffs, collar painted by rule in the
  mesh's own angle/row; the top's sides from the side view, shifted 19 px so the gold trim meets the front one; `soft()` (blur
  pyramid) for hidden skin instead of nearest-pixel fill (blocks); hands = front-view line × side-view outline → real fingers;
  ears built out; her second brow mirrored (bangs hide it). Traps: lock roots must follow the skull's width or they stick out as
  horns; a "hole" in the hand was the viewer's pose pushing the skirt through it (arms now hang 5° in, not 14°): test the
  raw mesh before hunting for a hole. Outline overlap: front 88 % (hands and hair ends are simpler than drawn), side 85 %, back 65 %.
  Left: no blink / mouth shapes, thin loose strands look stiff, a small step where glove cuff meets hand, straight hair ends
  (the drawing's curl), slightly soft paint on the bow and the gold trim.
- **Mira 3D v6: blink, talk, smile from Google's GNM (same day)**: `mira_v6.glb`, now v7
  (182 k triangles, 10 MB; replaces v5) has shape keys BlinkL, BlinkR, Open, Round, Wide, Smile on its own mesh `MiraFace`.
  `tools/model3d/gnm_face.py` warps GNM's front view onto her drawn lids, lips, brows and jaw, moves each spot there and warps back,
  so GNM's narrow eye closes as her tall one; result = small fields in `mira/gnm_face.npz` (the build needs only that file).
  What it took on her side: lid openings cut in the head, eyes on a sheet 1 px behind, upper lashes and lip line as their own
  thin parts (painted on the skin they stretched: a moustache on "Open"), a mouth with inside, tongue and teeth. Changed by hand
  against GNM: closed-lid line drawn 60 % towards an even anime arc, chin drop × 0.55, cheeks pushed out far less (× 0.3: a realistic
  smile bulges on her thin face). Measure features on `hunyuan/front4x.png`, not front.png (2 rows apart).
  Weights: GitHub `google/gnm` holds only code; Hugging Face (`google/gnm-v4`) is blocked in our sessions; Google's XR Blocks keeps
  GNM Head v3 (same expressions) in GitHub `xrblocks/assets-gnm`, Apache 2.0.
  Left: open mouth has a slightly sharp upper corner, the crease above the eye does not move, brows do not move.
- **Mira 3D v7: fingers, brows, real trim (same day)**: `mira_v7.glb`, now v8, 231,505 triangles, 13.7 MB, no GNM hands
  needed. Gloves built from scratch: palm and five fingers = round cones along joint lines traced on the side view (`FING`), joined to the palm with a
  soft union but to each other with a plain minimum (or the fingers web), a hollow flared cuff over a bare wrist (the old cuff step came from cutting the
  arm and starting the hand on the same row). 3 joints a finger; each joint's closing axis is stored in the glTF (`extras.curl`). Bow, star and gold
  trim are parts of their own: paint where the front and side picture meet always smears, so wipe it by rule (`tidy()`) and lay geometry on top
  (the trim is snapped to the surface, taking the *highest* nearby point, or it sinks in). Arm weights must ask which part a point belongs to
  (arm or trunk field), not how far out it is: a raised arm pulled the side of the chest along. Brow targets = GNM's movement x2 with the inner end of
  the frown pushed further; `Frown` is by rule. Round mouth corners: spread the opening as (1 - x²)^0.72 instead of the scan's straight taper.
  Checks need a fixed moment: `__v.still = seconds` (headless frames are too slow for eased poses).
- **Mira 3D v8: cuffs, shoes, belt, crown, outlines, dance (same day)**: `assets/models/mira_v8.glb` (replaces v7),
  253,749 triangles, 14.9 MB. Where the front and side pictures meet, paint smears every time: wipe it by rule and lay vector art or
  geometry on top (top = 8x vector drawing, side hem and shade by rule, gold = cel-shaded `Bits` tubes and stars). The depth map
  holds the straps, which became two sharp ridges down her belly: below the bust the body now comes from the side profile only
  (check a cross-section of the mesh when an outline shows where nothing should be). Outlines = the same skinned mesh drawn
  `BackSide`, pushed out along its normals: three.js flips `transformedNormal` for BackSide, so subtract it; push the hull 18 mm
  away from the camera or small creases show as specks. Every bone a move turns needs a rest value in `pose()`, or it stays bent
  when the move ends (her left hand went through the skirt after the dance): test move → move, not each move from standing.
  Left: finger lines in a fist fade from some angles, a short line at the armpit with the arm raised, slightly ragged gold on the heels.
- **GNM Body, looked into, not used (preview of Dec 21, Apache 2.0)**: one 37,105-vertex body + head + hands, 1.708 m A-pose, 64 joints
  (4 per finger, toes, eyes) + 24 twist helpers, bone lengths and build adjustable. From its documents only: its weights are on
  Hugging Face / Kaggle alone, so nothing was run. Useful for Mira: the finger joints + weights (her hands are one bone each), the
  twist helpers for shoulders, forearms and thighs, the collar bones. Not useful: its proportions (scans of real adults) and its surface (bare
  body, no hair or clothes), and it has no pose corrections yet, so deep knee and hip bends lose volume like ours.