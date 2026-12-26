import * as THREE from 'three';
import { float, normalView, positionGeometry, positionViewDirection, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import type { MeshBasicNodeMaterial } from 'three/webgpu';
import type { FrameCtx, Pickup, PickupKind } from '../../contracts';
import { clamp, damp } from '../../core/math';
import { MAX_RIVALS } from '../../sim/race';
import { veiled } from './swarm';

const SEEN = 420, POOL = 2; // metres, and how many of a kind can be in view at once
const RIVALS_SEEN = 340; // metres, as far as they are drawn themselves
const BEAM = 16; // metres of light over each find, so it is noticed in time to steer for it

const at = new THREE.Vector3();

function heart(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.62);
  s.bezierCurveTo(-0.25, -0.38, -0.72, -0.1, -0.72, 0.26);
  s.bezierCurveTo(-0.72, 0.66, -0.2, 0.74, 0, 0.36);
  s.bezierCurveTo(0.2, 0.74, 0.72, 0.66, 0.72, 0.26);
  s.bezierCurveTo(0.72, -0.1, 0.25, -0.38, 0, -0.62);
  return s;
}
function crest(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.72);
  s.bezierCurveTo(-0.4, -0.5, -0.6, -0.2, -0.6, 0.5);
  s.quadraticCurveTo(-0.25, 0.48, 0, 0.7);
  s.quadraticCurveTo(0.25, 0.48, 0.6, 0.5);
  s.bezierCurveTo(0.6, -0.2, 0.4, -0.5, 0, -0.72);
  return s;
}
function bolt(): THREE.Shape {
  return new THREE.Shape([[0.14, 0.78], [-0.46, -0.1], [-0.06, -0.1], [-0.2, -0.78], [0.46, 0.16], [0.06, 0.16], [0.3, 0.78]].map(([x, y]) => new THREE.Vector2(x, y)));
}
const LOOK = { heart: { shape: heart, color: '#ff2f5e' }, shield: { shape: crest, color: '#49b8ff' }, boost: { shape: bolt, color: '#ffae00' } } satisfies Record<PickupKind, { shape(): THREE.Shape; color: string }>;
const KINDS = Object.keys(LOOK) as PickupKind[];

/** Hearts, shields and boosts on the hill, each under a beam of light, the bubble around a shielded skier, the red arrow over the Yeti, the bear or the oni, and one over every rival, each in a colour of their own. */
const MARKS = ['#12d66b', '#2f7bff', '#ffd21f', '#a24bff', '#12d8ec']; // no red: that one means danger
export class Rescue {
  readonly meshes: THREE.Mesh[] = [];
  private kinds = KINDS.map((kind) => {
    const { shape, color } = LOOK[kind];
    const body = new THREE.ExtrudeGeometry(shape(), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 4, curveSegments: 14 }).center();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.1, emissive: color, emissiveIntensity: 0.45 });
    const light = veiled(), tint = new THREE.Color(color), up = positionGeometry.y.div(BEAM).add(0.5);
    light.side = THREE.DoubleSide;
    light.colorNode = vec4(vec3(tint.r, tint.g, tint.b).mul(1.6), smoothstep(1, 0, up).mul(normalView.z.abs().pow(2)).mul(0.5));
    const beam = new THREE.CylinderGeometry(0.42, 0.42, BEAM, 20, 1, true);
    const pool = Array.from({ length: POOL }, () => {
      const thing = new THREE.Mesh(body, mat), ray = new THREE.Mesh(beam, light);
      thing.castShadow = true; ray.renderOrder = 17;
      this.meshes.push(thing, ray);
      return { thing, ray };
    });
    return { kind, pool, used: 0 };
  });
  private uOn = uniform(0);
  private bubble: THREE.Mesh<THREE.SphereGeometry, MeshBasicNodeMaterial>;
  private others: THREE.Mesh[]; // the same bubble round every shielded rival
  private arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#ff2440', emissive: '#ff2440', emissiveIntensity: 1.1, roughness: 0.4, flatShading: true }));
  private marks: THREE.Mesh[]; // tells the rivals from everybody else on the hill

  constructor() {
    const mat = veiled(), rim = float(1).sub(normalView.dot(positionViewDirection).abs());
    mat.colorNode = vec4(vec3(0.42, 0.82, 1.25), rim.pow(2.6).mul(0.85).add(0.05).mul(this.uOn));
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 20), mat);
    this.bubble.renderOrder = 18;
    const steady = veiled();
    steady.colorNode = vec4(vec3(0.42, 0.82, 1.25), rim.pow(2.6).mul(0.85).add(0.05));
    this.others = Array.from({ length: MAX_RIVALS }, () => { const m = new THREE.Mesh(this.bubble.geometry, steady); m.renderOrder = 18; return m; });
    const cone = new THREE.ConeGeometry(0.24, 0.42, 4).rotateX(Math.PI);
    this.marks = Array.from({ length: MAX_RIVALS }, (_, i) => new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ color: MARKS[i], emissive: MARKS[i], emissiveIntensity: 0.9, roughness: 0.4, flatShading: true })));
    this.meshes.push(this.bubble, this.arrow, ...this.others, ...this.marks);
    for (const m of this.meshes) m.visible = false;
  }

  private show(p: Pickup, time: number): void {
    const k = this.kinds[KINDS.indexOf(p.kind)], slot = k.pool[k.used];
    if (!slot) return;
    k.used++;
    slot.thing.position.set(p.x, p.y + 0.12 * Math.sin(time * 2.4), p.z);
    slot.thing.rotation.y = Math.sin(time * 1.3) * 0.7; // swings, so its face stays in view
    slot.ray.position.set(p.x, p.y + BEAM / 2 - 0.6, p.z);
  }

  update({ sim, skier: k, time, dt, screen, camera }: FrameCtx): void {
    for (const kind of this.kinds) kind.used = 0;
    if (screen !== 'menu') for (const c of sim.chunks.values()) for (const p of c.pickups) if (!p.taken && k.z - p.z < SEEN && k.z - p.z > -6) this.show(p, time);
    for (const { pool, used } of this.kinds) pool.forEach((s, i) => { s.thing.visible = s.ray.visible = i < used; });
    this.uOn.value = damp(this.uOn.value, sim.shield > 3 || sim.shield % 0.5 > 0.2 ? 1 : 0, 9, dt); // blinks for its last 3 seconds
    this.bubble.visible = this.uOn.value > 0.02;
    this.bubble.position.set(k.x, k.y + 0.85, k.z);
    this.others.forEach((m, i) => { const p = sim.npcs[i]; m.visible = !!p?.rival?.shield; if (m.visible) m.position.set(p.x, p.y + 0.85, p.z); });
    this.marks.forEach((m, i) => {
      const p = sim.npcs[i], away = p ? camera.position.distanceTo(at.set(p.x, p.y, p.z)) : 0;
      m.visible = !!p?.rival && !p.rival.fell && away < RIVALS_SEEN && screen !== 'photo';
      if (!m.visible) return;
      const size = clamp(away / 22, 1, 4); // still readable far down the hill
      m.scale.setScalar(size);
      m.position.set(p.x, p.y + 2.1 + 0.3 * size + 0.06 * Math.sin(time * 3 + i), p.z);
      m.rotation.y = time * 1.5;
    });
    // White fur on white snow is hard to find, and the bear's warning has to be seen at a glance.
    const { yeti, bear } = sim, warns = bear.mode === 'rear' || bear.mode === 'dash', who = warns ? bear : yeti;
    this.arrow.visible = warns || (yeti.mode === 'chase' && !yeti.who);
    this.arrow.position.set(who.x, who.y + (warns ? bear.kind === 'oni' ? 3.9 : bear.kind === 'huri' ? 2.4 : 3.4 : yeti.onna ? 2.9 : 3.9) + 0.15 * Math.sin(time * (warns ? 14 : 4)), who.z);
    this.arrow.rotation.y = time * 2.5;
    this.bubble.scale.setScalar(1.35 - 0.35 * this.uOn.value + 0.02 * Math.sin(time * 5));
  }

  dispose(): void { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
