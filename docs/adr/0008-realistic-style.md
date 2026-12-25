# ADR 8: Realism at PS3/PS4 level, forest layout kept

**Context.** The first brief asked for stylised anime graphics. On 2026-12-25 Arief first chose a mix of anime shapes and realistic light, then the same day moved the target to realism at the level of PS3/PS4 games, without redoing the forest.

**Decision.** Sky, clouds, Mount Yotei, moon, lake, snow, skier, buildings and camera aim for realism: physically plausible light, fine surface detail, real reflections, lens behaviour. The forest keeps its layout, species, sizes and LOD scheme. Its surfaces are upgraded while its shaders move to TSL (ADR 9).

**Rejected.** Large prepared data files with a hand-written renderer. We stay on Three.js and small downloads (ADR 5, ADR 9).

**Cost.** More shader work per pixel, so the low tier has to drop effects on phones.
