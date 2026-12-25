import * as THREE from 'three';
import { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cos, float, mat3, max as gmax, mix, mod as gmod, mrt, mx_noise_float, positionGeometry, sin, smoothstep as step3, uniform, uniformArray, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { clamp, hash, smoothstep } from '../../core/math';
import { applyAtmosphere } from '../atmosphere';

const LAYERS = [12, 34, 90]; // cube size in metres of the near, middle and far flake volumes
const SHARE = [0.16, 0.42, 1]; // cumulative share of flakes per layer
const DRIFTS = 80, DRIFT_BOX = 52;
const mod = (v: number, m: number) => ((v % m) + m) % m;

/** Falling flakes in three depth layers that wrap round the camera, plus snow blowing low across the slope. */
export function createSnowfall(ctx: FrameCtx) {
  const { scene, atmos, quality, loc } = ctx;
  const max = Math.round(6500 * quality.particles), big = loc.lanterns ? 1.75 : 1; // night flakes are fat and slow
  const quad = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', quad); geo.setIndex([0, 1, 2, 2, 1, 3]);
  const seed = new Float32Array(max * 4), layer = new Float32Array(max);
  for (let i = 0; i < max; i++) {
    seed.set([hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4)], i * 4);
    const h = hash(i, 5); layer[i] = SHARE.findIndex((s) => h <= s);
  }
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); geo.setAttribute('layer', new THREE.InstancedBufferAttribute(layer, 1));
  const shift = LAYERS.map(() => new THREE.Vector3()), centre = LAYERS.map(() => new THREE.Vector3()), streak = new THREE.Vector3();
  const uStreak = uniform(streak), uAspect = uniform(1), uFocal = uniform(1), uFlow = uniform(0);
  const veil = () => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });

  const mat = veil(), fall4 = attribute<'vec4'>('seed', 'vec4'), kind = attribute<'float'>('layer', 'float').toInt();
  const pick = <T extends 'float' | 'vec3'>(list: unknown[], type: T) => uniformArray(list as number[], type).element(kind) as unknown as Node<T>;
  const box = pick(LAYERS, 'float'), uShift = pick(shift, 'vec3'), uCentre = pick(centre, 'vec3'), corner = positionGeometry.xy;
  const vFade = varying(float(0), 'vFade'), vLong = varying(float(0), 'vLong'), vRel = varying(vec3(0), 'vFlakeRel'), vP = varying(corner, 'vCorner');
  mat.vertexNode = Fn(() => {
    const off = gmod(fall4.xyz.mul(box).add(uShift), box).sub(box.mul(0.5)).toVar();
    const ph = fall4.xyz.mul(6.283).add(atmos.uTime.mul(fall4.w.add(0.6)));
    const rel = off.add(uCentre).add(vec3(sin(ph.x), sin(ph.y).mul(0.4), cos(ph.z)).mul(0.35)).toVar();
    const tail = rel.sub(uStreak.mul(fall4.w.mul(0.6).add(0.7)));
    const view = mat3(cameraViewMatrix), clip = (p: Node<'vec3'>) => cameraProjectionMatrix.mul(vec4(view.mul(p), 1)).toVar();
    const a = clip(rel), b = clip(tail), e = off.abs().div(box.mul(0.5));
    const alpha = step3(1, 0.8, gmax(e.x, gmax(e.y, e.z))).mul(step3(1.2, 3, rel.length())).toVar();
    // Half width in metres, never thinner than about a pixel so far flakes stay calm instead of twinkling.
    const size = pick([0.017, 0.034, 0.06], 'float').mul(big).mul(fall4.w.mul(0.9).add(0.6));
    const wide = vec2(uAspect, 1), sa = a.xy.div(a.w).mul(wide).toVar(), sb = b.xy.div(b.w).mul(wide).toVar(), d = sa.sub(sb), len = d.length().toVar();
    const w = gmax(size.mul(uFocal).div(a.w), 0.0016).toVar();
    const ax = len.greaterThan(1e-5).select(d.div(gmax(len, 1e-5)), vec2(0, 1)).toVar();
    vLong.assign(len.div(w.mul(2))); vRel.assign(rel);
    vFade.assign(alpha.mul(mix(1, 0.45, step3(w, w.mul(12), len)))); // a longer smear spreads the same light thinner
    const p = corner.y.greaterThan(0).select(sa.add(ax.mul(w)), sb.sub(ax.mul(w))).add(vec2(ax.y.negate(), ax.x).mul(corner.x).mul(w));
    const gone = a.w.lessThan(0.4).or(b.w.lessThan(0.4)).or(alpha.lessThan(0.01));
    return gone.select(vec4(2, 2, 2, 1), vec4(p.div(wide).mul(a.w), a.z, a.w));
  })();
  const { uFogColor, uFogSunColor, uSunColor, uSunDir, uNight, uShadowTint } = atmos;
  const back = gmax(vRel.normalize().dot(uSunDir), 0).pow(8);
  mat.colorNode = mix(mix(uFogColor.mul(0.5).add(0.45), uSunColor.mul(1.2).add(uFogColor), uNight), uFogSunColor.mul(1.25), back.mul(0.8).mul(uNight.oneMinus()));
  const y = gmax(vP.y.abs().mul(vLong.add(1)).sub(vLong), 0); // a round flake drawn out into a capsule
  mat.opacityNode = step3(1, 0, vec2(vP.x, y).length()).mul(vFade).mul(0.8);
  mat.mrtNode = mrt({ velocity: vec4(0) }); // keep the motion of whatever is behind a flake
  const flakes = new THREE.Mesh(geo, mat);
  flakes.frustumCulled = false; flakes.renderOrder = 60;

  // Spindrift: ribbons of loose snow that hug the slope and snake along with the wind.
  const dGeo = new THREE.InstancedBufferGeometry();
  dGeo.setAttribute('position', quad); dGeo.setIndex([0, 1, 2, 2, 1, 3]); dGeo.instanceCount = DRIFTS;
  const ends = new THREE.InstancedBufferAttribute(new Float32Array(DRIFTS * 4), 4).setUsage(THREE.DynamicDrawUsage); // x, z, y at tail, y at head
  const extra = new THREE.InstancedBufferAttribute(new Float32Array(DRIFTS * 2), 2).setUsage(THREE.DynamicDrawUsage); // alpha, random
  dGeo.setAttribute('ends', ends); dGeo.setAttribute('extra', extra);
  const along = new THREE.Vector3(1, 0, 0);
  const uAlong = uniform(along), dMat = veil(), tip = attribute<'vec4'>('ends', 'vec4'), more = attribute<'vec2'>('extra', 'vec2');
  dMat.positionNode = Fn(() => {
    const across = vec3(uAlong.z.negate(), 0, uAlong.x).mul(corner.y).mul(more.y.mul(1.3).add(1)).toVar();
    const flat = vec3(tip.x, 0, tip.y).add(uAlong.mul(corner.x).mul(5)).add(across);
    // Lies flat on the fall line, just clear of the bumps.
    return vec3(flat.x, mix(tip.z, tip.w, corner.x.mul(0.5).add(0.5)).add(across.z.mul(loc.terrain.grade)).add(0.22), flat.z);
  })();
  const vE = varying(more), vWorld = varying(dMat.positionNode as Node<'vec3'>), rel = vWorld.sub(cameraPosition), dist = rel.length(), dir = rel.div(dist);
  const n = (p: Node<'vec2'>) => mx_noise_float(p).mul(0.6).add(0.5);
  const bend = n(vec2(vP.x.mul(1.3).sub(uFlow.mul(0.35)), vE.y.mul(50))).sub(0.5);
  const q = vec2(vP.x.mul(1.1).sub(uFlow).add(vE.y.mul(40)), vP.y.add(bend.mul(0.9)).mul(3.4).add(vE.y.mul(9)));
  const thick = n(q).mul(0.55).add(n(q.mul(vec2(2.1, 3.3))).mul(0.45)).toVar();
  // Thin veils shade the snow under them blue, thick ones catch the light. White on white alone would not read.
  dMat.colorNode = applyAtmosphere(atmos, uShadowTint.mul(1.2).add(uSunColor.mul(mix(0.1, 0.62, step3(0.6, 0.8, thick)))), dir, dist, atmos.uFogBaseY)
    .add(uFogSunColor.mul(gmax(dir.dot(uSunDir), 0).pow(5)).mul(0.45).mul(thick.mul(thick)));
  dMat.opacityNode = step3(0.36, 0.72, thick).mul(step3(1, 0.3, vP.x.abs())).mul(step3(1, 0.2, vP.y.abs())).mul(vE.x).mul(step3(2, 6, dist)).mul(0.6);
  dMat.mrtNode = mrt({ velocity: vec4(0) });
  const drifts = new THREE.Mesh(dGeo, dMat);
  drifts.frustumCulled = false; drifts.renderOrder = 55;
  scene.add(flakes, drifts);

  const blown = LAYERS.map(() => new THREE.Vector3()), last = ctx.camera.position.clone(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), roll = new THREE.Vector3();
  return {
    update({ camera, dt, quality: q, terrain, skier, screen }: FrameCtx) {
      const snow = atmos.uSnowfall.value, wind = atmos.uWind.value, fall = loc.lanterns ? 0.85 : 1.35;
      const speed = wind.length();
      if (dt > 0) {
        // Smoothed, so a camera shake does not whip every flake about. A respawn or restart is not motion.
        vel.multiplyScalar(0.8).addScaledVector(fwd.copy(camera.position).sub(last), 0.2 / dt);
        if (vel.lengthSq() > 70 * 70) vel.set(0, 0, 0);
      } else if (screen === 'photo') vel.set(0, 0, 0);
      last.copy(camera.position);
      camera.getWorldDirection(fwd);
      LAYERS.forEach((box, i) => {
        const b = blown[i], c = centre[i];
        b.x = mod(b.x + wind.x * dt * 0.8, box); b.z = mod(b.z + wind.z * dt * 0.8, box); b.y = mod(b.y - fall * dt * (1 + speed * 0.06), box);
        c.copy(fwd).multiplyScalar(box * 0.36);
        shift[i].set(mod(b.x - camera.position.x - c.x + box / 2, box), mod(b.y - camera.position.y - c.y + box / 2, box), mod(b.z - camera.position.z - c.z + box / 2, box));
      });
      streak.copy(wind).multiplyScalar(0.8); streak.y -= fall;
      streak.sub(vel).multiplyScalar(loc.lanterns ? 0.011 : 0.018);
      uAspect.value = camera.aspect; uFocal.value = camera.projectionMatrix.elements[5];
      geo.instanceCount = Math.min(max, Math.round(6500 * q.particles * Math.pow(clamp(snow, 0, 1), 0.85)));
      flakes.visible = geo.instanceCount > 0;

      const blow = smoothstep(2.5, 11, speed) * (0.35 + 0.65 * q.particles);
      drifts.visible = blow > 0.02;
      if (!drifts.visible) return;
      along.copy(wind).divideScalar(speed); uFlow.value += dt * speed * 0.42;
      roll.x = mod(roll.x + wind.x * dt * 0.7, DRIFT_BOX); roll.z = mod(roll.z + wind.z * dt * 0.7, DRIFT_BOX);
      const cx = skier.x, cz = skier.z - 16, half = DRIFT_BOX / 2;
      for (let i = 0; i < DRIFTS; i++) {
        const x = cx + mod(hash(i, 81) * DRIFT_BOX + roll.x - cx, DRIFT_BOX) - half, z = cz + mod(hash(i, 82) * DRIFT_BOX + roll.z - cz, DRIFT_BOX) - half;
        ends.setXYZW(i, x, z, terrain.height(x - along.x * 5, z - along.z * 5), terrain.height(x + along.x * 5, z + along.z * 5));
        const edge = Math.max(Math.abs(x - cx), Math.abs(z - cz)) / half;
        extra.setXY(i, blow * smoothstep(1, 0.75, edge), hash(i, 83));
      }
      ends.needsUpdate = extra.needsUpdate = true;
    },
    dispose() { scene.remove(flakes, drifts); geo.dispose(); dGeo.dispose(); mat.dispose(); dMat.dispose(); },
  };
}
