# ADR 6: React for menus, a plain loop for the game

**Context.** Per-frame React updates drop frames.

**Decision.** The engine owns the loop. React reads a tiny external store that the engine writes about 12 times a second. UI calls the game only through `GameApi`.

**Cost.** Anything needing smooth 60 FPS motion on screen (speed bar, edge effects) has to use CSS transitions or live in the 3D scene.
