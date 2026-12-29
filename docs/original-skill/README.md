# Anime Game Builder

A Codex skill for building playable 3D anime towns. Give Codex a place, a time of day and one strange thing that happens there.

![Haru on a cherry-lined shopping street in Shiosaka](references/frames/street.jpg)

These are in-game frames from **Shiosaka**, a Unity mystery about a town where people disappear from the street but stay in photographs. The skill shares the art direction and development workflow behind these scenes. Game source, models and engine packages are separate.

## Try it

Open your game project in Codex and paste this request.

```text
Add https://github.com/amirmushichge/anime-game-builder as a project-local
Codex skill in .agents/skills/anime-game-builder. Inspect the files first.
Keep the references folder. Do not overwrite an existing skill or install
other software. Tell me when the skill is ready.
```

Or clone it yourself from your project root.

```sh
git clone https://github.com/amirmushichge/anime-game-builder.git .agents/skills/anime-game-builder
```

Start a new Codex session in that project and try this brief.

```text
Use $anime-game-builder in my existing Unity project.
Make a five-minute mystery set at a hillside laundromat after a summer storm.
A school uniform in the dryer is still getting wetter.
Let me walk from a bus stop to the shop, investigate the dryer and
change something I can spot on the walk back.
Show me the first playable shot before expanding the neighborhood.
```

If your tool cannot load skills, give it [SKILL.md](SKILL.md) and the [engine notes](references/engines.md) as project instructions.

## Give the player a reason to look twice

| Line up the mast | Find a reflection | Bring her back |
| --- | --- | --- |
| ![A photograph lined up with the sailboat](references/frames/align.jpg) | ![A girl visible only in the water](references/frames/reflection.jpg) | ![The girl tying a thread to the bag](references/frames/return.jpg) |

In Shiosaka, the player moves until a mast lines up with a lighthouse. A girl appears in the water before she appears on the pier. For a new game, the skill asks Codex to invent a different interaction that belongs to your setting.

## Build a place you can recognize from a single frame

| A landmark visible from the alley | A canopy with gaps for daylight |
| --- | --- |
| ![Sailboat and lighthouse at the end of a lane](references/frames/harbor.jpg) | ![Sunlight filtering through blossom over a shrine gate](references/frames/steps.jpg) |
| **A quiet pause between streets** | **Small details at walking height** |
| ![A railway crossing by the sea](references/frames/crossing.jpg) | ![Station signs, posters and vending machines](references/frames/station.jpg) |

The [art direction guide](references/art-direction.md) covers light, foliage, materials, framing and animation. The [playtest guide](references/playtest.md) checks the walk, the interaction and the return visit.

## Choose your tools

| Tool | What the skill guides |
| --- | --- |
| Unity | The original production workflow. Build a playable street, shade it, stage an encounter and verify in the player. |
| Three.js | Adapt the look for a browser scene with a small asset budget. |
| Unreal Engine | Translate the lighting, material and interaction design into a level. |
| Blender | Author reusable geometry and validate exports for a game engine. |

The screenshots come from the original Unity project. The packaged skill has not yet been tested on a fresh game in each engine. It contains instructions and reference images. You supply the project, tools and assets you have permission to use.

[Codex skills guide](https://developers.openai.com/codex/skills/) · [Report a problem](https://github.com/amirmushichge/anime-game-builder/issues)
