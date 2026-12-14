# Art direction from Shiosaka

Use these as starting points for a clear summer afternoon. For another season, preserve the relationships between values and choose new local colors.

## Compose in motion

Open [the street](frames/street.jpg) and trace the path from the player to the sky. A dark shop edge frames the near plane. A bright opening leads the eye to the next action. The clouds are visible in the gaps. Reproduce the depth with real geometry. Test a half turn and the view on the return walk.

Start the lens near shoulder height with a moderate field of view. Step back before widening it. Keep overhead wires above the face and leave a gap between the silhouette and the strongest background contrast. Check the lead character against both light pavement and a shaded facade.

## Light a neutral object first

Place white paper, a painted metal box and a skin-tone swatch in sun and shade. Lock exposure during look development. Paper in sunlight should look nearly white. Preserve printing on it. Cool the shadows with blue sky fill. Put warmth into bread, wood and terracotta. If all three swatches look yellow, remove the global cast before adjusting individual materials.

A suggested display palette for the first pass uses paper #F7F8F5, deep eaves #18334A, maritime blue #137CB5, water #29B4C4, leaf light #99CE62, blossom #F3AFCD and a small vermilion accent #D94B38. Use the accent to guide attention. Vary value more than hue within each group.

For painted boats or siding, try this two-band response. These are approximate display-space multipliers from one material family. Tune after tone mapping. Do not paste these numbers blindly into a linear lighting pipeline.

```text
facing = smoothstep(-0.06, 0.08, dot(normal, directionToSun))
weight = facing * (0.27 + 0.73 * shadowVisibility)
tint = mix((0.51, 0.61, 0.76), (1.09, 1.03, 0.96), weight)
paint = albedo * tint + smallSkyBounce
```

Use unit vectors and visibility 1 for full sunlight. Avoid double application of direct light. Reserve hard glints for glass, enamel and metal. Keep faces soft. Use a thin lit rim only where it separates key shapes. Ease contrast in the distance. If the image looks flat, inspect the contact shadow under the feet before increasing saturation.

## Build recognizable shapes

- [Harbor](frames/harbor.jpg). A boat needs a tapered bow, open gunwale, bench, waterline, cleats and a mooring. Let the hull interrupt the water highlights. Parent attachments to the moving hull.
- [Steps](frames/steps.jpg). Split the crown into asymmetric masses and leave sky holes. Give each mass a cool underside and scattered bright outer leaves. Anchor motion at branch roots. Match wind in visible leaves and shadow casting. Watch for alpha shimmer.
- [Crossing](frames/crossing.jpg). Put the arm pivot at the hinge. Let the lamp flash before motion. Avoid synchronized loops across the whole street.
- [Station](frames/station.jpg). Use original local signage, one type family and two weights as a starting constraint. Make one sign readable at street distance. Keep posters, price tags and receipts legible in close-up. Use verified lettering for clues.
- [Reflection](frames/reflection.jpg). Keep the whole silhouette inside the readable area. Exclude floating highlights across the eyes. Use a ripple at contact to locate the surface.

## Diagnose the first weak frame

If the street looks like a model railway, lower the camera, add a familiar door or bicycle for scale and inspect the kerb height. If the view is noisy, mute the three highest-contrast background objects. If it feels empty, stage evidence of one interrupted routine before adding pedestrians. If the character feels pasted on, check grounding, shadow direction and the color of reflected pavement light.
