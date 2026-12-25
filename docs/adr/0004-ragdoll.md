# ADR 4: The crash is a physical body

**Context.** Canned fall animations look wrong on uneven ground, and patching each bad case never ends.

**Decision.** On impact the skier becomes 15 Verlet particles joined by distance constraints, seeded with the real velocity, colliding with the same height function. No physics engine.

**Cost.** No body-to-tree collision beyond what the ragdoll module adds itself.
