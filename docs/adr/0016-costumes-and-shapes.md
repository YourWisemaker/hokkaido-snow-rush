# ADR 16: Equipment changes the 3D model

**Context.** Every item only recoloured one shared model. Arief wants what you equip to change the skier's model.

**Decision.** Skis, hats and goggles each have their own shape, named in `src/config/gear.ts`. Four costumes replace the clothes on the same skeleton: Santa, Reindeer Mascot, Snow Haori and Snow Samurai. All four are SSR and come only from the gacha. A costume may hide the equipped hat, and the shop says so. The pumpkin head is built in code, `src/render/skier/pumpkin.ts`. Only what is worn is loaded.

**Rejected.** A different shape for every outfit: seventeen garments to rig and check for clipping, for differences nobody sees from behind.

**Cost.** Every costume must pass the layer check in `tests/skier.test.ts` in every pose. Shapes do not change handling: only the ski's `stats` do.
