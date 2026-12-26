import * as THREE from 'three';
import {
  attribute, cameraPosition, cameraViewMatrix, dot, float, fract, length, max, mix, normalMap, normalView, normalWorld, positionGeometry, positionLocal,
  positionViewDirection, positionWorld, mrt, reflect, screenCoordinate, sin, smoothstep, sqrt, texture, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { Atmosphere } from '../../contracts';
import { S } from './textures';

/**
 * Motion vectors for the anti-aliasing. Instances change slots as chunks stream and coins are taken, so Three's
 * previous-matrix lookup would smear: everything here is treated as standing in the world, less what it says it moved.
 */
export function createMotion() {
  const now = uniform(new THREE.Matrix4()), was = uniform(new THREE.Matrix4()), dt = uniform(0);
  let first = true;
  return {
    dt,
    velocity(move: Node<'vec3'> = vec3(0)) {
      const a = now.mul(vec4(positionWorld, 1)), b = was.mul(vec4(positionWorld.sub(move), 1));
      return mrt({ velocity: vec4(a.xy.div(a.w).sub(b.xy.div(b.w)), 0, 1) });
    },
    /** Call once a frame, after the camera has moved and before it is jittered. */
    update(camera: THREE.Camera, seconds: number) {
      was.value.copy(now.value);
      now.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (first) { was.value.copy(now.value); first = false; }
      dt.value = seconds;
    },
  };
}
export type Motion = ReturnType<typeof createMotion>;

/** What a mirror would see: sky above, lit snow below, the sun or moon. There is no environment map. */
export function skyReflect(a: Atmosphere, dir: Node<'vec3'>): Node<'vec3'> {
  const sky = mix(a.uSkyHorizon, a.uSkyZenith, sqrt(max(dir.y, 0)));
  const ground = a.uShadowTint.mul(0.8).add(a.uSunColor.mul(0.55));
  const env = mix(ground, sky, smoothstep(-0.2, 0.08, dir.y));
  // A darker band where the forest stands on the horizon.
  const treeline = smoothstep(0.02, 0.12, dir.y).mul(smoothstep(0.34, 0.14, dir.y));
  return mix(env, a.uShadowTint.mul(0.22), treeline.mul(0.7)).add(a.uSunColor.mul(max(dot(dir, a.uSunDir), 0).pow(300).mul(5)));
}

/** A tangent space normal from the two stored slopes. */
const tangentNormal = (xy: Node<'vec2'>) => {
  const n = xy.mul(2).sub(1);
  return vec3(xy, sqrt(max(float(1).sub(dot(n, n)), 0)).mul(0.5).add(0.5));
};

/** The one material for everything built: the surface id in aFx.y picks texture, gloss and light behaviour. */
export function solidMaterial(atmos: Atmosphere, surfaces: THREE.DataArrayTexture, motion: Motion, moved = false): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial();
  const fx = attribute<'vec4'>('aFx', 'vec4'), v = varying(fx), tint = attribute<'vec3'>('color', 'vec3');
  const is = (id: number) => v.y.sub(id).abs().lessThan(0.5);
  const glass = is(S.glass), water = is(S.water), snow = is(S.snow), ice = is(S.ice), washi = is(S.washi), lacquer = is(S.lacquer), fur = is(S.fur);
  const layer = ice.select(float(S.snow), glass.select(float(0), v.y)).add(0.5).toInt();
  const tex = texture(surfaces, uv()).depth(layer);
  const tone = tex.r.mul(2);
  const facing = max(dot(normalView, positionViewDirection), 0);
  const view = positionWorld.sub(cameraPosition).normalize();
  const night = atmos.uNight, time = atmos.uTime;

  // Onsen: two ripple layers drifting across each other, in world space since the surface is level.
  const ripple = (dir: Node<'vec2'>, scale: number) => texture(surfaces, positionWorld.xz.mul(scale).add(dir.mul(time))).depth(float(S.water).toInt()).gb.sub(0.5);
  const slope = ripple(vec2(0.031, 0.017), 0.31).add(ripple(vec2(-0.022, 0.029), 0.57)).mul(0.42);
  const waterNormal = vec3(slope.x, 1, slope.y).normalize();
  const pool = length(vec2(positionGeometry.x.div(3.5), positionGeometry.z.sub(1.3).div(2.5)));

  // Glass: a dim room behind the pane, different for every window.
  const seed = uv().x.div(2).floor(), pane = vec2(fract(uv().x.div(2)).mul(2), uv().y);
  const rnd = (k: number) => fract(sin(seed.mul(k)).mul(43758.5453));
  const lamp = smoothstep(0.7, 0.05, length(pane.sub(vec2(rnd(12.99).mul(0.6).add(0.2), rnd(78.23).mul(0.3).add(0.5)))));
  const curtain = smoothstep(0.06, 0, pane.x.sub(rnd(39.3).mul(0.3))).max(smoothstep(0.94, 1, pane.x.add(rnd(11.1).mul(0.3))));
  const folds = sin(pane.x.mul(60)).mul(0.12).add(0.88);
  const shape = smoothstep(0.2, 0.17, length(pane.sub(vec2(rnd(93.1), 0.2)).mul(vec2(1.6, 1)))).mul(rnd(5.7).step(0.45));
  const room = tint.mul(float(1.05).sub(pane.y.mul(0.6)).add(lamp.mul(0.9))).mul(mix(float(1), folds.mul(0.45), curtain))
    .mul(shape.mul(-0.65).add(1)).mul(rnd(3.3).mul(0.45).add(0.6));

  const fresnel = (f0: number) => float(1).sub(facing).pow(5).mul(1 - f0).add(f0);
  const mirror = skyReflect(atmos, reflect(view, normalWorld));

  const chip = lacquer.and(tex.r.lessThan(0.2));
  const paint = chip.select(vec3(0.16, 0.09, 0.05), tint.mul(tone));
  const foot = v.w.greaterThan(0.5).and(snow.not()).select(mix(float(0.5), float(1), smoothstep(-0.1, 0.9, positionGeometry.y)), float(1));
  const albedo = glass.select(vec3(0.03, 0.035, 0.045), water.select(mix(tint.mul(0.45), tint.mul(1.1).add(0.1), smoothstep(0.78, 1, pool)), paint.mul(foot)));
  mat.colorNode = vec4(albedo, 1);
  mat.roughnessNode = glass.select(float(0.07), water.select(float(0.06), ice.select(float(0.12), tex.a)));
  mat.metalnessNode = is(S.steel).select(float(0.3), float(0));
  mat.normalNode = water.select(cameraViewMatrix.mul(vec4(waterNormal, 0)).xyz.normalize(),
    normalMap(glass.or(ice).select(vec3(0.5, 0.5, 1), tangentNormal(tex.gb))));

  const glow = max(v.x, 0).mul(mix(float(0.45), float(1.7), night)).add(max(v.x.negate(), 0).mul(mix(float(1), float(0.12), night)));
  // Lit paper is brightest where the flame is behind it, and its fibres show.
  const paper = washi.and(v.x.greaterThan(0)).select(tone.mul(facing.mul(facing).mul(0.85).add(0.45)), float(1));
  const windows = room.mul(mix(float(0.16), float(1.8), night)).add(mirror.mul(fresnel(0.2)).mul(night.mul(-0.8).add(1)));
  const spa = skyReflect(atmos, reflect(view, waterNormal)).mul(fresnel(0.12))
    .add(tint.mul(mix(float(0.14), float(0.16), night)))
    // Lamplight from the bathhouse side, broken up by the ripples.
    .add(vec3(1, 0.52, 0.18).mul(smoothstep(2.6, -1, positionGeometry.z)).mul(smoothstep(-0.05, 0.12, slope.x.add(slope.y))).mul(night).mul(0.45))
    .add(vec3(1, 0.55, 0.2).mul(smoothstep(0.55, 1, dot(reflect(view, waterNormal).xz.normalize(), vec2(0.35, -0.94))).mul(night).mul(0.8)));
  mat.emissiveNode = glass.select(windows, water.select(spa, ice.select(mirror.mul(0.18).add(glow), paint.mul(glow).mul(paper))))
    // Light caught in the tips of the coat.
    .add(fur.select(atmos.uSunColor.mul(0.5).add(atmos.uShadowTint.mul(0.6)).mul(tint).mul(float(1).sub(facing).pow(2.5).mul(1.6)), vec3(0)));

  const sway = (t: Node<'float'>) => sin(t.mul(7).add(positionGeometry.x.mul(9))).mul(0.09).mul(fx.z);
  mat.positionNode = positionLocal.add(vec3(0, 0, sway(time)));
  const flutter = vec3(0, 0, sway(time).sub(sway(time.sub(motion.dt))));
  mat.mrtNode = motion.velocity(moved ? flutter.add(attribute<'vec3'>('aMove', 'vec3')) : flutter);
  return mat;
}

/** Struck brass-gold: all metal, so its sky and ground reflection is worked out here or it would read black. */
export function coinMaterial(atmos: Atmosphere, faces: THREE.DataArrayTexture, motion: Motion): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial();
  const fx = varying(attribute<'vec4'>('aFx', 'vec4'));
  const tex = texture(faces, uv()).depth(fx.y.add(0.5).toInt());
  const gold = vec3(1, 0.53, 0.09);
  const struck = tex.r.mul(0.95).add(0.22); // polished high points, tarnish in the hollows
  mat.colorNode = vec4(gold.mul(struck), 1);
  mat.mrtNode = motion.velocity(attribute<'vec3'>('aMove', 'vec3'));
  mat.metalness = 1;
  mat.roughness = 0.3;
  mat.normalNode = normalMap(tangentNormal(tex.gb));
  // The struck relief bends the reflection, so turn the mapped normal back into world space.
  const relief = vec4(normalView, 0).mul(cameraViewMatrix).xyz.normalize();
  const seen = skyReflect(atmos, reflect(positionWorld.sub(cameraPosition).normalize(), relief));
  // Warm the mirrored blue towards grey, or gold turns olive.
  const lum = dot(seen, vec3(0.2126, 0.7152, 0.0722));
  const env = mix(seen, vec3(1.15, 1, 0.8).mul(lum), 0.75).add(mix(vec3(0.14), vec3(1.25, 0.8, 0.42), atmos.uNight));
  const gleam = max(sin(screenCoordinate.x.add(screenCoordinate.y).mul(0.011).sub(atmos.uTime.mul(2.4))), 0).pow(80);
  mat.emissiveNode = gold.mul(struck).mul(env.mul(0.34)).add(vec3(1, 0.9, 0.65).mul(gleam).mul(0.7));
  return mat;
}
