# Engine notes

Choose the path already in use. The design target travels between engines. The render code needs a native implementation. Confirm APIs against the installed version before editing.

## Unity

Inspect Graphics and Quality settings and the active camera. Keep the current render pipeline. Implement the color response in a small test material first. Sample the existing shadow map. In a custom shader, check the depth and shadow caster passes and match the foliage cutout threshold across passes. Compare a standalone player frame to the editor.

For a water-only actor, isolate the renderer on a dedicated layer. Exclude it from the normal camera, mirror the view across the water plane and render the actor into a transparent target. Composite only inside the water mask with small moving UV offsets. Invert face culling only for the reflected pass and restore render state even on early exit. Prevent recursive cameras. Release targets on teardown. On cancel, restore the original layer, transform and visibility. Use a single actor across the handoff.

For a carried bag, define a palm contact point in bone-local space. Drive the arm toward a stable elbow pole. Blend from reach to loaded pose. Gather each handle toward its own palm during transfer, leaving the ends attached to the bag. Apply swing below the grip. Keep the solver after animation sampling.

## Three.js

Use the existing renderer and loop. Check output color conversion, tone mapping and shadow support. Mark color textures as color data and keep masks and normals as data. Start with a ramp for a sunlit wall. Carry shadow visibility into the ramp if using a custom shader. Batch repeated static details by material. Instance leaves with per-instance phase offsets. Cap pixel ratio on constrained devices and measure actual frame time.

For a reflection, use a second camera and a render target during the encounter. Exclude the water from its own pass. Restore the original target and camera masks before the main render. Dispose targets, event listeners and imported resources when a scene unloads. Test pointer capture, cancellation, resize and touch on the intended browser.

## Unreal Engine

Start in the project's current lighting setup. Fix exposure in a test volume and compare a neutral wall in sun and shade. Use material instances for palette and roughness. Introduce stepped shading on one surface before attempting a full-screen effect. A raw normal-to-light approximation needs a separate solution for cast shadows. Check foliage motion against bounds and shadow distance.

For a reflection, prototype with SceneCapture2D, a restricted actor list and a render target sampled by the water material. Capture only during the encounter. Implement enter, retry and resolve as named gameplay states. Check input restoration and camera transitions in a packaged build.

## Blender

Use a consistent physical scale and a known-height stand-in. Model hero silhouettes from gameplay distance first. Build modular wall bays, roof ends and window inserts. Separate pivoting pieces, moving cloth and rigid architecture. Put pivots at hinges and axles. Keep leaf roots fixed with vertex weights. Check normals and UV padding before export.

Export a test piece using the target project's supported format. Round-trip one door, one cutout branch and one animated joint. Verify units, handedness, pivots, shading and animation timing in the target viewer. Keep the editable source. For a Blender-only request, deliver the scene and camera preview and state what still needs a runtime.
