# ADR 3: One pure height function, no origin rebasing

**Context.** Skis float or sink when the mesh and the physics disagree about the ground. Endless worlds also lose float precision far from the origin.

**Decision.** `Terrain.height(x, z)` is a pure function of position and seed. Mesh, physics, props, tracks and the crash body all read it. Vertex data is stored relative to its chunk, and Three builds model-view matrices in double precision, so we skip rebasing.

**Cost.** World-space values inside shaders get about 2 mm coarse after 20 km. That is a 15 minute run at full speed. If runs get longer, rebase z and y together.
