# ADR 2: Simulation is separate from rendering

**Context.** Physics tied to frame rate feels different on every machine and cannot be tested.

**Decision.** `src/sim` runs at a fixed 120 Hz with no Three, React or DOM. Rendering interpolates between the last two steps. Tests, the menu backdrop and screenshots drive the same sim with an autopilot.

**Cost.** Two copies of the skier state, and render code must read the interpolated one.
