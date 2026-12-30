# Anime Model Builder

Build a rigged 3D anime character in the browser: start from Mira, change her body, face, hair, clothes and colours, watch her
idle, walk, run and dance, then export a GLB that works in Blender, Unity, Godot or three.js. Plain ES modules, no build step.

```sh
python3 -m http.server 8130      # then open http://localhost:8130/
```

| Tab | What it does |
| --- | --- |
| Start | Six starting characters, or "Surprise me" |
| Body | Height, head, neck, shoulders, bust, waist, hips, torso, arms, hands, legs, feet, skin |
| Face | Nine expressions, talking, ten fine-tune sliders, eye size, jaw, eye colour |
| Hair | Seven styles × five fringes, length, volume, colour with tips |
| Clothes | Five tops, four bottoms, six leg styles, gloves, bow, braces, crown, colours |
| Move | Idle, walk, run, dance, wave, cheer, jump, turn, sit, pose; speed, stride, hip sway, hair softness, wind |
| Rig | Shows the bones; turn any joint on top of the movement |
| Save | GLB (skeleton, nine face shapes, four clips, baked textures), VRM 1.0 for avatar and VTuber apps (expressions, lip shapes, swinging hair and skirt), picture, settings as text |

## How it works

- `src/model.js`: the base mesh is `assets/models/mira.glb` (Mira v8). Proportions scale each bone's own segment and blend by the
  skin weights, so the result is a normal rest pose, not scaled bones.
- `src/paint.js`: one shader. It keeps the drawn texture, swaps colours by what a pixel is (violet cloth, white cloth, gold, skin)
  and paints other garments by rule in rest-pose coordinates.
- `src/garment.js`, `src/tops.js`: cut shorts, trousers and loose tops from the body as their own meshes.
- `src/shoes.js`: sneakers, built round the outline of the foot.
- `src/sandals.js`: sandals with a bare foot, adjustable sole and straps.
- `src/cast.js`, `castHair.js`, `castPaint.js`, `castWear.js`: the girls of the dating game: settings, hair, paint, glasses and ornaments.
- `src/hair.js`, `src/springs.js`: hair locks swept over the skull, each on its own chain of spring bones.
- `src/motion.js`, `src/face.js`: movements as functions of time, legs solved from the feet up; expressions, blinks, lip flap.
- `src/change.js`: how she gets from one movement to the next without sliding.
- `src/places.js`: where she stands: rooms, streets, a beach, built from plain shapes.
- `src/polish.js`: how cloth, leather, metal, hair and skin answer the light, the rim light, and one colour grade per place.
- `src/work.js`: slow work in small steps, so the page keeps moving while a character loads.
- `src/exporter.js`: bakes the paint and samples the movements into a GLB.
- `src/vrm.js`: turns that into a VRM avatar.
- `tools/mira-source/`: the drawings and the script Mira herself is built from. `tools/check/`: the checks.

Next steps: [docs/roadmap.md](docs/roadmap.md). How each part is built and checked: [docs/workflows](docs/workflows/README.md). Research log: [docs/research.md](docs/research.md). Notes on Mira's mesh:
[docs/mira-3d-notes.md](docs/mira-3d-notes.md).

This repository started as a fork of [anime-game-builder](https://github.com/amirmushichge/anime-game-builder), a skill for building
anime game worlds. That skill is kept in [docs/original-skill](docs/original-skill/README.md).
