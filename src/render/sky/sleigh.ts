import * as THREE from 'three';
import { Fn, attribute, cos, float, floor, fract, instanceIndex, mix, mx_noise_float, sin, smoothstep, step, uniform, uv, varying, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial, SpriteNodeMaterial } from 'three/webgpu';
import data from '../../assets/sleigh.bin?url&inline';
import type { FrameCtx, VisualModule } from '../../contracts';
import { CoatMaterial, loadHides, type F, type V3, type V4 } from '../skier/fur';

const DEER = 9, SIZE = 2.1, DUST = 420; // one leads, four pairs follow, all of it larger than life so it reads across the valley
const FIRST = -3.4, STEP = 2.75, APART = 0.62; // where the last pair runs, in metres ahead of the sleigh
const RED = vec3(0.42, 0.012, 0.016), GOLD = vec3(0.85, 0.52, 0.13);

let shared: THREE.BufferGeometry[] | undefined;
/** Reindeer and sleigh, unpacked when the first one flies and kept for the life of the page. */
const models = () => (shared ??= loadHides(data).map(({ geometry }) => { for (const n of ['skinIndex', 'skinWeight']) geometry.deleteAttribute(n); return geometry; }));

const partOf = () => { const id = floor((varying(attribute('aMeta', 'vec4')) as unknown as V4).x.mul(255).add(0.5)); return (n: number) => step(id.sub(n).abs(), 0.5) as F; };

function deerMaterial(night: F, stride: F) {
  const m = new CoatMaterial(), at = attribute('position', 'vec3') as unknown as V3, p = varying(at) as unknown as V3, is = partOf(), i = float(instanceIndex);
  // The gallop: fore and hind legs swing against each other, the left a little after the right, more the lower they are.
  const fore = step(at.z, 0), hip = mix(vec3(0, 0.98, 0.5), vec3(0, 0.92, -0.4), fore), beat = stride.add(i.mul(1.7)).add(fore.mul(2.5)).add(step(0, at.x).mul(0.55));
  const low = smoothstep(0, 0.42, hip.y.sub(at.y)), turn = sin(beat).mul(0.85).sub(fore.mul(0.25)).mul(low), y = at.y.sub(hip.y), z = at.z.sub(hip.z), fold = cos(beat).max(0).mul(0.2).mul(smoothstep(0.35, 0.85, hip.y.sub(at.y)));
  m.shift = vec3(0, y.mul(cos(turn)).sub(z.mul(sin(turn))).sub(y).add(fold), z.mul(cos(turn)).add(y.mul(sin(turn))).sub(z)).mul(step(at.y, hip.y)).mul(step(at.y, 1)) as unknown as V3;
  const lead = varying(step(i, 0.5)) as unknown as F;
  m.colorNode = Fn(() => {
    const pale = smoothstep(0.86, 0.72, p.y).mul(0.35).add(smoothstep(-0.52, -0.66, p.z).mul(smoothstep(1.42, 1.2, p.y))).add(smoothstep(0.62, 0.74, p.z)).clamp(0, 1); // ruff, belly and tail
    const coat = mix(vec3(0.17, 0.078, 0.032), vec3(0.5, 0.4, 0.29), pale).mul(mx_noise_float(p.mul(vec3(26, 9, 26))).mul(0.22).add(1)).mul(mix(float(0.45), float(1), smoothstep(0.2, 0.75, p.y)));
    return vec4(coat.mul(is(0)).add(vec3(0.42, 0.3, 0.17).mul(is(1))).add(vec3(0.02).mul(is(2).add(is(5)))).add(RED.mul(is(3))).add(mix(vec3(0.03), RED, lead).mul(is(4))).add(GOLD.mul(is(7))), 1);
  })() as unknown as V4;
  m.roughnessNode = is(5).mul(-0.6).add(is(7).mul(-0.5)).add(is(3).mul(-0.3)).add(0.85) as unknown as F; m.metalnessNode = is(7).mul(0.8) as unknown as F;
  m.emissiveNode = vec3(5, 0.25, 0.12).mul(is(4)).mul(lead).add(GOLD.mul(is(7)).mul(0.5)).add(vec3(0.035, 0.02, 0.011).mul(night).mul(is(0))) as unknown as V3;
  return m;
}
function sleighMaterial(night: F) {
  const m = new MeshStandardNodeMaterial(), p = varying(attribute('position', 'vec3')) as unknown as V3, is = partOf();
  m.colorNode = Fn(() => {
    const swirl = smoothstep(0.06, 0.02, sin(p.z.mul(9).add(sin(p.y.mul(11)).mul(1.4))).mul(0.5).sub(p.y.sub(0.78).mul(2.2)).abs()).mul(step(0.5, p.x.abs())); // painted scrollwork
    const cell = floor(p.x.mul(3).add(5)).add(floor(p.y.mul(3.4)).mul(3)), wrap = mix(mix(vec3(0.03, 0.2, 0.09), vec3(0.05, 0.12, 0.42), step(0.5, fract(cell.mul(0.37)))), vec3(0.55, 0.5, 0.42), step(0.72, fract(cell.mul(0.61))));
    const c = mix(RED, GOLD, swirl).mul(is(6)).add(GOLD.mul(is(7))).add(RED.mul(1.35).mul(is(8))).add(vec3(0.82).mul(is(9))).add(vec3(0.62, 0.33, 0.24).mul(is(10))).add(vec3(0.02).mul(is(5))).add(vec3(0.27, 0.12, 0.05).mul(mx_noise_float(p.mul(60)).mul(0.2).add(1)).mul(is(11))).add(wrap.mul(is(12)));
    return vec4(c, 1);
  })() as unknown as V4;
  m.roughnessNode = is(6).mul(-0.55).add(is(7).mul(-0.6)).add(is(5).mul(-0.5)).add(0.88) as unknown as F; m.metalnessNode = is(7).mul(0.85) as unknown as F;
  m.emissiveNode = GOLD.mul(is(7)).mul(0.35).add(RED.mul(is(6).add(is(8))).mul(night).mul(0.22)).add(vec3(0.1).mul(is(9)).mul(night)) as unknown as V3;
  return m;
}
/** Stardust shed by the runners: each speck is born at the sleigh, drifts back and sinks, gold when young and blue when old. */
function dustMaterial(clock: F) {
  const m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const i = float(instanceIndex), rnd = (n: number) => fract(sin(i.mul(12.9898).add(n)).mul(43758.5453)), age = fract(rnd(1).add(clock.mul(0.16)));
  const wide = age.mul(2.2).add(0.45);
  m.positionNode = vec3(rnd(2).sub(0.5).mul(2).mul(wide), rnd(3).sub(0.5).mul(wide).sub(age.mul(1.6)).add(0.3), age.mul(17).add(rnd(4)).add(0.4)) as unknown as V3;
  m.scaleNode = rnd(5).pow(3).mul(0.24).add(0.05).mul(age.oneMinus().mul(0.7).add(0.3)) as unknown as F;
  const a = varying(age), twinkle = varying(sin(clock.mul(9).add(i)).mul(0.35).add(0.65)), disc = smoothstep(0.5, 0, uv().sub(0.5).length());
  m.colorNode = vec4(mix(vec3(3, 1.5, 0.42), vec3(0.35, 0.9, 2.6), smoothstep(0.08, 0.5, a)), disc.pow(2).mul(a.oneMinus()).mul(twinkle).mul(smoothstep(0, 0.03, a)));
  m.fog = false;
  return m;
}

/** Santa's sleigh. Five draw calls while he is in the sky, none before and after. */
export function createSleigh({ scene, atmos }: FrameCtx): VisualModule {
  const night = atmos.uNight as unknown as F, stride = uniform(0), clock = uniform(0), [deer, sleigh] = models();
  const herd = new THREE.InstancedMesh(deer, deerMaterial(night, stride as unknown as F), DEER), body = new THREE.Mesh(sleigh, sleighMaterial(night));
  const strap = new THREE.BoxGeometry(0.028, 0.028, 1), reins = new THREE.InstancedMesh(strap, new MeshBasicNodeMaterial({ color: 0x6b3a12 }), 2);
  const dust = new THREE.Sprite(dustMaterial(clock as unknown as F)); dust.count = DUST;
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  group.add(body, herd, reins, dust); group.scale.setScalar(SIZE); group.rotation.order = 'YXZ';
  for (const o of group.children) o.frustumCulled = false;
  // Two reins, from his mittens over the pairs to the one in front.
  const from = -0.45, to = FIRST - 4 * STEP + 0.6;
  for (const k of [0, 1]) { q.setFromEuler(e.set(0.012, 0, 0)); reins.setMatrixAt(k, m.compose(at.set(k ? 0.17 : -0.17, 1.2, (from + to) / 2), q, new THREE.Vector3(1, 1, from - to))); }
  scene.add(group);
  let warm = 3; // frames drawn early, so his shaders are ready

  return {
    update(c) {
      const f = c.sim.santa;
      group.visible = f.time > 0 || warm > 0;
      if (!group.visible) return;
      if (warm > 0) warm--;
      stride.value = f.time * 8.5; clock.value = f.time;
      if (f.time) group.position.set(f.x, f.y, f.z); else group.position.set(c.skier.x, c.skier.y - 60, c.skier.z); // under the snow while warming up
      group.rotation.set(0.05 * Math.sin(f.time * 0.9), -f.yaw, 0.04 * Math.sin(f.time * 0.7));
      for (let i = 0; i < DEER; i++) {
        const row = i ? Math.floor((i - 1) / 2) : 4, side = i ? (i % 2 ? -1 : 1) : 0, beat = f.time * 8.5 + i * 1.7;
        at.set(side * APART, 0.1 * Math.sin(beat) + 0.07 * Math.sin(f.time * 1.3 - row * 0.7), FIRST - row * STEP);
        q.setFromEuler(e.set(0.05 * Math.cos(beat), 0, 0));
        herd.setMatrixAt(i, m.compose(at, q, one));
      }
      herd.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent(); herd.dispose(); reins.dispose(); strap.dispose();
      for (const o of [herd, body, reins, dust]) (o.material as THREE.Material).dispose();
    },
  };
}
