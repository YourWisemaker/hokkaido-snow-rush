# ADR 13: Coins fly to a skier in the air

**Context.** Jump coins hung on one fixed flight path. Measured on the real sim, a normal player caught 10 to 63 % of them. Slower, faster, off centre or pressing jump all missed. Arief called it too hard.

**Decision.** While the skier is airborne, or a coin hangs out of reach, coins within 8 m fly to the skier. Ramps are 1 m wider on each side, small jumps are higher, and a jump released up to 0.3 s after the lip still counts. `tests/jumpcoins.test.ts` holds the catch rate at 80 % or more from 32 to 115 km/h.

**Rejected.** Re-aiming the arc for each takeoff: coins would jump around in view. A bigger invisible pickup zone: coins vanish before they are touched.

**Cost.** Coins move, so anything that draws them reads their position every frame. Coins on the ground still need steering.
