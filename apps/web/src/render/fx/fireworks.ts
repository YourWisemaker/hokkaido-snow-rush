import * as THREE from 'three';
import { Fn, attribute, cameraPosition, exp, float, fract, max, mix, normalize, cross, dot, positionGeometry, select, sin, smoothstep, uniform, varying, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere, FrameCtx } from '../../contracts';
import { quad, still, veiled } from './swarm';

const SHELLS = 14, SPARKS = 150, EVERY = 4.2, RISE = 0.9; // seconds between two shells from one tube, seconds to the top
const HUES = ['#ffd35a', '#ff4d6a', '#58e0ff', '#ff8be0', '#8dff8a', '#ffffff', '#b58cff'];

/** Shells over both sides of the piste for whoever wins a race. One draw call, and the whole flight is worked out on the GPU. */
export class Fireworks {
  readonly mesh: THREE.Mesh;
  private uAge = uniform(-1); private uAt = uniform(new THREE.Vector3()); private start = -1;
  constructor(atmos: Atmosphere) {
    const night = smoothstep(0.35, 0.1, dot((atmos.uSkyZenith as unknown as Node<'vec3'>).add(atmos.uSkyHorizon as unknown as Node<'vec3'>), vec3(0.33))); // by day they need body and colour, at night light
    const g = quad(), n = SHELLS * SPARKS, from = new Float32Array(n * 4), way = new Float32Array(n * 4), hue = new Float32Array(n * 3), c = new THREE.Color(), d = new THREE.Vector3();
    for (let s = 0; s < SHELLS; s++) {
      const side = s % 2 ? 1 : -1, x = side * (5 + ((s * 0.618) % 1) * 55), y = 15 + ((s * 0.382) % 1) * 22, z = -95 - Math.random() * 55, late = (s / SHELLS) * EVERY, big = 12 + Math.random() * 7, a = HUES[s % HUES.length], b = HUES[(s * 3 + 2) % HUES.length];
      for (let i = 0; i < SPARKS; i++) {
        const k = s * SPARKS + i, up = 1 - (2 * (i + 0.5)) / SPARKS, turn = i * 2.39996, core = i % 4 === 0; // spread evenly over a ball, with a smaller one inside
        d.set(Math.cos(turn) * Math.sqrt(1 - up * up), up, Math.sin(turn) * Math.sqrt(1 - up * up)).multiplyScalar(big * (core ? 0.5 : 0.92 + Math.random() * 0.16));
        from.set([x, y, z, late], k * 4); way.set([d.x, d.y, d.z, Math.random()], k * 4); c.set(core ? b : a).toArray(hue, k * 3);
      }
    }
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4)); g.setAttribute('aWay', new THREE.InstancedBufferAttribute(way, 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3));
    g.instanceCount = n;
    const mat = veiled(), at = attribute('aFrom', 'vec4'), go = attribute('aWay', 'vec4'), vC = varying(vec4(0), 'vSpark'), vQ = varying(vec3(0), 'vSparkAt');
    mat.positionNode = Fn(() => {
      const age = this.uAge.sub(at.w).toVar(), t = fract(age.div(EVERY)).mul(EVERY).toVar(), burst = t.sub(RISE).toVar();
      const fly = (b: typeof burst) => at.xyz.add(go.xyz.mul(exp(b.mul(-1.9)).oneMinus())).sub(vec3(0, b.mul(b).mul(1.5), 0)); // air stops the sparks, then they sink
      const climb = (k: typeof burst) => { const u = k.div(RISE).clamp(0, 1); return vec3(at.x, at.y.mul(u.oneMinus().mul(u.oneMinus()).oneMinus()), at.z); };
      const open = burst.greaterThan(0), tail = max(t.sub(go.w.mul(0.16)), 0);
      const p = select(open, fly(max(burst, 0) as unknown as typeof burst), climb(tail as unknown as typeof burst)).toVar(), old = select(open, fly(max(burst.sub(0.09), 0) as unknown as typeof burst), climb(max(tail.sub(0.03), 0) as unknown as typeof burst)).toVar();
      const world = p.add(this.uAt).toVar(), look = normalize(world.sub(cameraPosition)), move = p.sub(old).toVar(), side = normalize(move.add(vec3(1e-4, 2e-4, 0))), out = normalize(cross(look, side)), size = max(float(0.085), world.sub(cameraPosition).length().mul(mix(float(0.0036), float(0.0021), night)));
      const fade = select(open, smoothstep(2.5, 0.9, burst.add(go.w.mul(0.6))), 0.7), twinkle = mix(float(1), sin(age.mul(38).add(go.w.mul(90))).mul(0.5).add(0.5), smoothstep(0.9, 1.6, burst));
      const live = age.greaterThan(0).and(this.uAge.greaterThan(0)).and(fade.greaterThan(0.01)).and(open.or(go.w.lessThan(0.3)));
      vC.assign(vec4(mix(vec3(1, 0.95, 0.85), attribute('aHue', 'vec3'), smoothstep(0, 0.35, burst)), fade.mul(twinkle))); vQ.assign(vec3(positionGeometry.xy, 0));
      return p.add(side.mul(positionGeometry.x).mul(size.add(move.length().mul(0.5))).add(out.mul(positionGeometry.y).mul(size)).mul(select(live, 1, 0)));
    })();
    const r = vQ.xy.dot(vQ.xy), heart = smoothstep(0.35, 0, r);
    mat.colorNode = vec4(mix(vC.rgb.mul(mix(float(1.05), float(1.9), night)), vec3(2.4), heart.mul(mix(float(0.12), float(0.55), night))), smoothstep(1, 0.15, r).mul(vC.a));
    mat.mrtNode = still; mat.fog = false;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 19;
  }
  /** Lights them far down the hill from the winner: the camera looks downhill, so anything near would burst above the picture. */
  light({ x, y, z }: { x: number; y: number; z: number }, time: number): void { this.uAt.value.copy(this.mesh.position.set(x, y - 28, z)); this.start = time; }
  update(c: FrameCtx): void { this.mesh.visible = this.start >= 0; if (this.start >= 0) this.uAge.value = c.time - this.start; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
