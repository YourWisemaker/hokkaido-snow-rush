import { Vector4 } from 'three';
import { uniform } from 'three/tsl';
import type { VisualFactory } from '../../contracts';
import { Ground } from './ground';
import { snowMaterial } from './material';
import { snowNoise } from './noise';
import { Patch } from './patch';
import { Tracks } from './tracks';

const SPLIT = { low: 0, medium: 4, high: 4 }; // how finely the ground around the skier is divided, 0 leaves it undented

/** The snow surface: ground mesh, snow shader, ski tracks. */
export const createSnow: VisualFactory = (ctx) => {
  const noise = snowNoise(), tracks = new Tracks(ctx, noise), split = SPLIT[ctx.quality.tier];
  const hole = uniform(new Vector4()); // the area drawn by the patch: from and to in metres off the centre line, then in world z
  const [plain, fine] = [false, true].map((dented) => snowMaterial(ctx, tracks, noise, hole, dented));
  const ground = new Ground(ctx.scene, ctx.terrain, plain, ctx.quality.bake < 1), patch = split ? new Patch(ctx.scene, ground, fine, split, hole.value) : null;
  ground.update(ctx);
  return {
    update(c) { ground.update(c); patch?.update(c); tracks.update(c); },
    dispose() { patch?.dispose(); ground.dispose(); tracks.dispose(); plain.dispose(); fine.dispose(); noise.dispose(); },
  };
};
