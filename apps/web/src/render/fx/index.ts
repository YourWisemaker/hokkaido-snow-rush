import * as THREE from 'three';
import { uniform } from 'three/tsl';
import type { FrameCtx, VisualFactory } from '../../contracts';
import { clamp, damp } from '@snow/sim/math';
import { Avalanche } from './avalanche';
import { Fireworks } from './fireworks';
import { Rescue } from './rescue';
import { Whiteout, WindLines } from './screen';
import { sceneBehind } from './shading';
import { Spray } from './spray';
import { Ground, Swarm, type Kit } from './swarm';
import { bakePuffs, createNoise } from './textures';

/** Spray, powder plume, avalanche, landing bursts, coin sparkle, speed streaks. */
export const createFx: VisualFactory = (ctx) => {
  const { scene, atmos, events, quality: { particles: q, tier, bake } } = ctx;
  const noise = createNoise();
  const kit: Kit = { atmos, noise, puffs: bakePuffs(ctx.renderer, noise, (tier === 'low' ? 512 : 1024) * bake, bake < 1), behind: sceneBehind(ctx.quality), uStep: uniform(0), uPixel: uniform(0.0012), uCamVel: uniform(new THREE.Vector3()) };
  const cap = (n: number) => Math.max(16, Math.round(n * q));
  const puffs = new Swarm('puff', cap(1000), kit);
  const grains = new Swarm('grain', cap(6000), kit);
  const veils = new Swarm('veil', cap(120), kit);
  const glints = new Swarm('glint', cap(260), kit);
  const pools = [veils, puffs, grains, glints];
  for (const p of pools) scene.add(p.mesh);
  const spray = new Spray(ctx, puffs, grains, veils);
  const slide = new Avalanche(ctx, kit, puffs, grains), lines = new WindLines(kit, cap(90)), whiteout = new Whiteout(kit), rescue = new Rescue(), fireworks = new Fireworks(atmos);
  scene.add(slide.body, slide.curls, slide.blocks, slide.slabs, lines.mesh, whiteout.mesh, fireworks.mesh, ...rescue.meshes);

  const ground = new Ground(ctx.terrain), rnd = Math.random;
  /** Glints ride along with the skier, or they would be behind the camera before anyone saw them. tint: 0 gold, 1 ice. */
  const sparkle = (n: number, x: number, y: number, z: number, spread: number, size: number, tint: number) => {
    const k = ctx.sim.skier, g = ground.at(x, z);
    for (let i = Math.ceil(n * Math.max(q, 0.5)); i > 0; i--) {
      const a = rnd() * 6.283, v = spread * (0.35 + rnd() * 0.65);
      glints.spawn(x, y, z, k.vx * 1.08 + Math.cos(a) * v, k.vy * 1.08 + Math.sin(a) * v + spread * 0.25, k.vz * 1.08 + (rnd() - 0.5) * v, ctx.time - rnd() * 0.05, 0.4 + rnd() * 0.5, size * (0.4 + rnd() * 0.8), 0, 1, tint, g);
    }
  };

  // Events fire inside the simulation step, before ctx.skier is refreshed, so handlers read the raw skier.
  const off = [
    events.on('land', ({ impact }) => { const k = ctx.sim.skier; if (ctx.loc.terrain.moguls && impact < 5) return; spray.burst(k.x, k.z, k.vx, k.vz, clamp(impact / 11, 0.08, 1), Math.max(0.35, ctx.terrain.powder(k.x, k.z))); }),
    events.on('takeoff', () => {
      const k = ctx.sim.skier, bank = spray.nearest(k.x, k.z, 1.6, 'snowbank');
      if (bank) spray.burst(bank.x, bank.z, k.vx * 0.8, k.vz * 0.8, 0.6, 1, 1.2); else if (k.speed > 6) spray.burst(k.x, k.z, k.vx, k.vz, 0.12, 0.6);
    }),
    events.on('crash', ({ speed, kind }) => {
      const k = ctx.sim.skier, tree = spray.nearest(k.x, k.z, 3, 'pine', 'birch');
      spray.burst(k.x, k.z, k.vx * 0.6, k.vz * 0.6, clamp(speed / 22, 0.35, 1), 1, 1.25);
      if (tree && (kind === 'pine' || kind === 'birch')) spray.shed(tree, 1.4);
    }),
    events.on('nearMiss', () => { const k = ctx.sim.skier, tree = spray.nearest(k.x, k.z, 4, 'pine', 'birch'); if (tree) spray.shed(tree, 0.8); }),
    events.on('coin', ({ x, y, z, value }) => { sparkle(1, x, y, z, 0, 0.9, 0); sparkle(value > 100 ? 26 : 12, x, y, z, 4.5, 0.42, 0); }),
    events.on('trick', ({ points }) => { const k = ctx.sim.skier; sparkle(clamp(points / 40, 10, 34), k.x, k.y + 0.9, k.z, 6, 0.5, 1); }),
    events.on('pickup', ({ kind, x, y, z }) => sparkle(40, x, y, z, 7, 0.6, kind === 'shield' ? 1 : 0)),
    events.on('rival', ({ what, x, y, z }) => { if (what === 'coin') sparkle(8, x, y + 0.9, z, 4.5, 0.4, 0); else if (what === 'heart' || what === 'shield' || what === 'boost') sparkle(30, x, y + 0.9, z, 7, 0.6, what === 'shield' ? 1 : 0); }),
    events.on('shieldEnd', () => { const k = ctx.sim.skier; sparkle(30, k.x, k.y + 0.9, k.z, 7, 0.45, 1); }),
    events.on('blockLand', ({ x, z, r }) => spray.burst(x, z, 0, -7, 0.4 + r * 0.3, 1, 1.1)),
    events.on('finish', ({ place }) => {
      const k = ctx.sim.skier; sparkle(place <= 3 ? 60 : 24, k.x, k.y + 1.2, k.z, 9, 0.6, place === 1 ? 0 : 1);
      if (place === 1 && ctx.sim.standings().length > 1) fireworks.light(k, ctx.time); // alone is no win
    }),
    events.on('yetiEnd', ({ passed }) => { if (!passed) return; const k = ctx.sim.skier; sparkle(34, k.x, k.y + 0.9, k.z, 7, 0.5, 0); }),
    events.on('shortcut', () => { const k = ctx.sim.skier; sparkle(26, k.x, k.y + 0.9, k.z, 6, 0.5, 0); }),
  ];
  let boosting = false, gale = 0;
  const others = [...ctx.sim.npcs, ctx.sim.yeti];
  // The avalanche, the wind and the finds stay hidden until they are needed. Drawn empty in the first frames, their shaders are ready by then and do not stall the run.
  const hidden = [slide.body, slide.curls, slide.blocks, slide.slabs, lines.mesh, whiteout.mesh, fireworks.mesh, ...rescue.meshes];
  let warm = 3;

  const camLast = new THREE.Vector3().copy(ctx.camera.position), camVel = kit.uCamVel.value;
  return {
    update(c: FrameCtx) {
      kit.uStep.value = c.dt;
      if (c.dt > 0) {
        camVel.subVectors(c.camera.position, camLast).divideScalar(c.dt).clampLength(0, 45);
        camLast.copy(c.camera.position);
      }
      if (c.dt > 0 && c.screen !== 'over') { spray.ride(c.skier); spray.npcs(others, c.skier); }
      if (c.dt > 0) spray.weather(c.skier);
      const k = c.skier, start = k.boosting && !boosting;
      boosting = k.boosting;
      if (start && c.dt > 0) { spray.burst(k.x, k.z, k.vx * 0.7, k.vz * 0.7, 0.35, 0.7); sparkle(8, k.x, k.y + 0.3, k.z, 4, 0.36, 1); }
      slide.update(c); fireworks.update(c); rescue.update(c); lines.update(c); 
      // The snow storm has no body of its own: the air fills, and thickens as its front comes closer.
      const a = c.sim.avalanche, on = a.active && a.storm && c.screen !== 'menu' && c.screen !== 'over';
      gale = damp(gale, on ? a.intensity * (0.45 + 0.55 * clamp(1 - (-k.z - a.s - 6) / 85, 0, 1)) : 0, 1.5, c.dt);
      whiteout.update(c, Math.max(slide.threat, gale), Math.max(slide.inside, gale * 0.3), k.mode !== 'crash');
      if (warm > 0) { warm--; for (const m of hidden) m.visible = true; }
      // One pixel in metres at one metre away, for grains that would otherwise flicker.
      kit.uPixel.value = (0.62 * Math.tan((c.camera.fov * Math.PI) / 360)) / (c.renderer.domElement.height / 2);
      for (const p of pools) p.flush();
    },
    dispose() { for (const f of off) f(); for (const p of pools) p.dispose(); slide.dispose(); rescue.dispose(); lines.dispose(); whiteout.dispose(); fireworks.dispose(); noise.dispose(); },
  };
};
