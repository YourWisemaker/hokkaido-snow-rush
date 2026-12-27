import * as THREE from 'three';
import { uniform } from 'three/tsl';
import type { Atmosphere, VisualFactory } from '../../contracts';
import { clamp, damp, noise2, smoothstep } from '@snow/sim/math';
import { createClouds } from './clouds';
import { createDome } from './dome';
import { createLight } from './light';
import { createLandscape } from './landscape';
import { noiseTexture } from './noise';
import { paintMoon } from './moon';
import { createSleigh } from './sleigh';
import { createSnowfall } from './snowfall';
import { createStars } from './stars';
import { createTimeline, weatherAt } from './timeline';
import { wildAt, wildUniforms } from './wild';

const skyUniforms = (atmos: Atmosphere) => ({
  ...atmos,
  uHaze: uniform(1), // thickness of the air over the valley, 1 = this place on a normal day
  uCover: uniform(0), // 0 blue sky .. 1 overcast
  uNow: uniform(new THREE.Matrix4()), uWas: uniform(new THREE.Matrix4()), // view rotation and projection, this frame and last
});
export type SkyUniforms = ReturnType<typeof skyUniforms>;

/** Light, sky, weather. Writes every shared atmosphere uniform, so it must be built before the other modules. */
export const createSky: VisualFactory = (ctx) => {
  const { scene, atmos, loc, quality, renderer } = ctx;
  const seed = ctx.terrain.seed, t0 = ctx.time;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps whites clean and hues saturated, unlike ACES
  const { day, now, sample } = createTimeline(loc);
  renderer.toneMappingExposure = day.exposure;
  atmos.uNight.value = day.night;
  const u = skyUniforms(atmos), noise = noiseTexture();
  const dark = day.night > 0.5, moon = dark && !loc.wild ? paintMoon(renderer) : null; // the aurora has the wild night to itself
  const clouds = createClouds(ctx, u), wild = loc.wild ? wildUniforms() : null, dome = createDome(u, clouds, noise, moon?.texture ?? null, wild), stars = dark && createStars(u, clouds, !!moon), land = createLandscape(ctx, u, noise, clouds);
  const light = createLight(ctx), snowfall = createSnowfall(ctx), sleigh = ctx.sim.finish ? null : createSleigh(ctx); // he only comes to endless runs
  const anchor = new THREE.Group();
  anchor.add(dome, ...land.meshes); if (stars) anchor.add(stars);
  scene.add(anchor);

  const weather = { snow: 0, fog: 0, wind: 0, mist: 0 };
  const grey = new THREE.Color(), night = { storm: 0, flash: 0, strike: -1, az: 0 }, bolt = new THREE.Color(0.55, 0.65, 0.95), green = new THREE.Color(0.02, 0.16, 0.09);
  let struck = -1;
  const pale = new THREE.Color('#dfe6ee'); // the inside of a snow storm
  let baseY = NaN, first = true, gale = 0; // 0..1 how much of the snow storm is here

  const update: ReturnType<VisualFactory>['update'] = (c) => {
    // Everything here is a function of run time, so a skipped frame never loses state.
    const t = c.time - t0;
    sample(t);
    weatherAt(loc.weather, seed, t, weather);
    if (wild) { wildAt(t, seed, night); weather.snow = Math.max(weather.snow, 0.62 * night.storm); weather.wind = Math.max(weather.wind, 0.6 * night.storm); }
    const { active, storm: blizzard, intensity, gust } = c.sim.avalanche;
    gale = damp(gale, active && blizzard && c.screen !== 'menu' ? intensity : 0, 1.1, c.dt);
    weather.snow = Math.max(weather.snow, gale); weather.fog = Math.max(weather.fog, 0.8 * gale); weather.wind = Math.max(weather.wind, gale);
    const storm = smoothstep(loc.weather.snow, 1, weather.snow); // how much heavier than this place normally is
    atmos.uNight.value = day.night;
    atmos.uSunDir.value.copy(now.sunDir);
    atmos.uSunColor.value.copy(now.sun);
    atmos.uSkyZenith.value.copy(now.zenith); atmos.uSkyHorizon.value.copy(now.horizon);
    now.fog.lerp(pale, 0.45 * gale);
    atmos.uShadowTint.value.copy(now.shadow); atmos.uFogColor.value.copy(now.fog); atmos.uFogSunColor.value.copy(now.fogSun);
    // Heavy weather pulls the palette towards its own fog, never towards grey.
    grey.copy(now.fog).lerp(now.shadow, 0.25);
    atmos.uSkyZenith.value.lerp(grey, storm * 0.75); atmos.uSkyHorizon.value.lerp(now.fog, storm * 0.7);
    atmos.uFogSunColor.value.lerp(now.fog, storm * 0.6); atmos.uShadowTint.value.lerp(now.fog, storm * 0.3);
    atmos.uSunColor.value.multiplyScalar((1 - 0.45 * storm) * (1 - 0.55 * gale));
    for (const k of [atmos.uSkyZenith, atmos.uSkyHorizon, atmos.uFogSunColor]) k.value.lerp(now.fog, 0.9 * gale); // white all round

    // Density is set so the last strip of hill is always lost in air, whatever the draw distance.
    atmos.uFogDensity.value = (1.35 + 2.4 * weather.fog * weather.fog + 1.2 * storm + 0.35 * weather.mist) / quality.viewDistance + 0.005 * gale; // a storm is as thick on a slow computer
    baseY = Math.abs(baseY - c.skier.y) < 60 ? damp(baseY, c.skier.y, 4, c.dt) : c.skier.y;
    atmos.uFogBaseY.value = baseY;
    atmos.uSnowfall.value = weather.snow;
    const swell = noise2(t / 5, 20.5, seed) * 0.35 + 1, dir = noise2(t / 50, 30.5, seed) * 0.7 + (seed % 2 ? 0.3 : Math.PI - 0.3);
    atmos.uWind.value.set(Math.cos(dir), 0, Math.sin(dir)).multiplyScalar((0.6 + 13 * weather.wind) * swell);
    if (blizzard) atmos.uWind.value.x += gust * 5 * gale; // the flakes show which way it shoves
    u.uCover.value = clamp(day.cover + (weather.snow - loc.weather.snow) * (wild ? 0.25 : 0.9), 0, 1); // the storm leaves gaps for the aurora
    u.uHaze.value = 1 + 5 * storm + 2 * weather.mist + 40 * gale;
    land.update(now.az, now.el, c.screen === 'menu');
    if (first) { first = false; clouds.begin(atmos.uWind.value.x, atmos.uWind.value.z, u.uCover.value); }
    clouds.update(t, u.uCover.value);

    anchor.position.copy(c.camera.position);
    u.uWas.value.copy(u.uNow.value);
    u.uNow.value.copy(c.camera.matrixWorldInverse).setPosition(0, 0, 0).premultiply(c.camera.projectionMatrix);
    if (wild) {
      const aurora = 1 - 0.2 * night.storm; // it burns on behind the lightning
      wild.uAurora.value = aurora; wild.uFlash.value = night.flash; wild.uBolt.value = night.az;
      atmos.uShadowTint.value.lerp(green, 0.22 * aurora); // the snow takes a little of its green
      for (const k of [atmos.uSkyZenith, atmos.uSkyHorizon, atmos.uFogColor, atmos.uShadowTint]) k.value.lerp(bolt, 0.42 * night.flash);
      if (night.strike !== struck) { struck = night.strike; if (struck >= 0 && c.screen === 'playing') c.events.emit('thunder', { near: 1 - Math.abs(night.az) }); }
    }
    light.update(c);
    snowfall.update(c);
    sleigh?.update(c);
  };
  update(ctx);
  return {
    update,
    dispose() {
      scene.remove(anchor);
      for (const m of stars ? [dome, stars] : [dome]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      moon?.dispose(); land.dispose(); clouds.dispose(); noise.dispose(); light.dispose(); snowfall.dispose(); sleigh?.dispose();
    },
  };
};
