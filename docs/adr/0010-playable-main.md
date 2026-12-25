# ADR 10: `main` stays playable while WebGPU is built beside it

**Context.** Moving to WebGPU (ADR 9) rewrites every custom shader. For a while the new version has missing scenery.

**Decision.** `main` keeps the complete WebGL2 game and is always deployable. The move happens on branch `webgpu`, area by area. Fixes to gameplay, menus and sound land on `main` and are merged into `webgpu`, never the other way round. `webgpu` replaces `main` once all four locations look better, the same tests pass on both backends, and a five minute run logs no errors.

**Cost.** Two versions of the shaders exist for a short time, and visual fixes made only on `main` are thrown away.
