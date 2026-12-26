import * as THREE from 'three';
import { Fn, attribute, cameraPosition, dFdx, dFdy, cross, dot, float, fract, fwidth, mix, mx_noise_float, normalView, positionView, positionWorld, normalize, property, sin, smoothstep, step, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import type { BearState, FrameCtx } from '../../contracts';
import { clamp, hash, smoothstep as ease } from '../../core/math';
import { DIVE } from '../../sim/huri';
import type { Terrain } from '../../sim/terrain';
import { bounce, type F, type V3, type V4 } from './fur';

const SKIN = 0, DOWN = 1, QUILL = 2, COVERT = 3, HORN = 4, CLAW = 5, EYE = 6;
const BODY = 0, NECK = 1, HEAD = 2, TAIL = 3, ARM = 4, FORE = 5, LEG = 10; // then the hand, the left arm is 7 to 9, the left leg 11
// Where each bone turns, with the wings spread flat. She faces -z.
const SHOULDER = [0.42, 0.26, -0.62], ELBOW = [1.65, 0.3, -0.12], WRIST = [2.95, 0.3, -0.86], TIP = [3.75, 0.3, -0.62];
const PIVOTS: number[][] = [[0, 0, 0], [0, 0.16, -1.02], [0, 0.5, -1.72], [0, 0.05, 1.15], SHOULDER, ELBOW, WRIST, ...[SHOULDER, ELBOW, WRIST].map(([x, y, z]) => [-x, y, z]), [0.3, -0.32, 0.45], [-0.3, -0.32, 0.45]];
const PARENT = [-1, BODY, NECK, BODY, BODY, ARM, FORE, BODY, 7, 8, BODY, BODY];
/** The body from tail to skull: z, y, half width, half height. */
const TRUNK = [[1.5, 0.08, 0.05, 0.04], [1.15, 0.05, 0.27, 0.2], [0.6, -0.02, 0.5, 0.42], [0, -0.05, 0.64, 0.58], [-0.55, 0.02, 0.6, 0.57], [-0.95, 0.14, 0.43, 0.44], [-1.25, 0.29, 0.3, 0.32], [-1.5, 0.43, 0.25, 0.27], [-1.72, 0.53, 0.26, 0.27], [-1.95, 0.55, 0.25, 0.26], [-2.12, 0.52, 0.17, 0.19], [-2.2, 0.5, 0.1, 0.13]];

let shared: THREE.BufferGeometry | undefined; // kept for the whole page

/** Every feather is a small bent blade of its own. */
function model(): THREE.BufferGeometry {
  if (shared) return shared;
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], kind: number[] = [], bone: number[] = [], weight: number[] = [], index: number[] = [];
  let seed = 0;
  const rnd = () => hash(seed++, 7, 41);
  const point = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, what: number, tone: number, b: number, b2 = b, w2 = 0) => {
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); tex.push(u, v); kind.push(what, tone); bone.push(b, b2, 0, 0); weight.push(1 - w2, w2, 0, 0);
    return pos.length / 3 - 1;
  };
  const p = new THREE.Vector3(), n = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

  /** A blade from `from` along `dir`, its upper face towards `face`. `droop` bends the tip down, `lead` is how much of it lies before the quill. */
  const feather = (from: THREE.Vector3, dir: THREE.Vector3, face: THREE.Vector3, long: number, wide: number, what: number, tone: number, on: number, { droop = 0.1, lead = 0.5, rows = 3, on2 = on, w2 = 0, flat = 0 } = {}) => {
    way.copy(dir).normalize(); side.crossVectors(way, face).normalize(); up.crossVectors(side, way).normalize();
    const first = pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows, fat = what === DOWN ? Math.sin(Math.PI * (0.16 + 0.84 * v)) ** 0.7 : Math.min(1, 0.35 + v * 3.2) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.28) ** 2.4));
      for (const [i, s] of [-lead, 0, 1 - lead].entries()) {
        p.copy(from).addScaledVector(way, long * v).addScaledVector(up, -droop * long * v * v + (i === 1 ? 0.035 * wide : -0.09 * wide)).addScaledVector(side, s * wide * fat);
        n.copy(up).addScaledVector(way, droop * 2 * v).addScaledVector(side, (i - 1) * (flat ? 0.12 : 0.35)).normalize();
        point(p, n, i - 1, v, what, tone, on, on2, w2);
      }
      if (r) for (const i of [0, 1]) { const o = first + r * 3 + i; index.push(o - 3, o - 2, o, o - 2, o + 1, o); }
    }
  };
  /** A bent tube: points, radius at each. */
  const tube = (path: number[][], what: number, on: number, sides = 8, squash = 1) => {
    const first = pos.length / 3;
    path.forEach(([x, y, z, r], i) => {
      const q = path[Math.max(0, i - 1)], w = path[Math.min(path.length - 1, i + 1)];
      way.set(w[0] - q[0], w[1] - q[1], w[2] - q[2]).normalize(); side.crossVectors(way, a.set(0, 1, 0.01)).normalize(); up.crossVectors(side, way);
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * Math.PI * 2;
        n.set(0, 0, 0).addScaledVector(side, Math.cos(t)).addScaledVector(up, Math.sin(t));
        point(p.set(x, y, z).addScaledVector(side, Math.cos(t) * r * squash).addScaledVector(up, Math.sin(t) * r), n, k / sides, i / (path.length - 1), what, 0.5, on);
        if (i && k) { const o = first + i * (sides + 1) + k; index.push(o - sides - 2, o - sides - 1, o - 1, o - sides - 1, o, o - 1); }
      }
    });
  };

  // ---------- body ----------
  const at = (z: number) => { // the trunk at z, smoothly between its rings
    const i = clamp(TRUNK.filter((r) => r[0] > z).length, 1, TRUNK.length - 1), q = TRUNK[i - 1], w = TRUNK[i], t = ease(0, 1, (q[0] - z) / (q[0] - w[0])) * 0.5 + 0.5 * clamp((q[0] - z) / (q[0] - w[0]), 0, 1);
    return [1, 2, 3].map((c) => q[c] + (w[c] - q[c]) * t);
  };
  const joint = (z: number): [number, number, number] => (z > -1.35 ? [BODY, NECK, ease(-0.75, -1.3, z)] : [NECK, HEAD, ease(-1.45, -1.8, z)]);
  const skin = (z: number, t: number, grow: number) => { const [y, rx, ry] = at(z); p.set(Math.sin(t) * rx * grow, y + Math.cos(t) * ry * grow, z); n.set(Math.sin(t) / rx, Math.cos(t) / ry, 0).normalize(); };
  const RINGS = 36, ROUND = 18, first = pos.length / 3;
  for (let i = 0; i <= RINGS; i++) for (let k = 0; k <= ROUND; k++) {
    const z = 1.5 - (3.7 * i) / RINGS; skin(z, (k / ROUND) * Math.PI * 2, z < -1.95 ? 0.97 : 0.86);
    const [q, w, f] = joint(z);
    point(p, n, k / ROUND, i / RINGS, SKIN, 0.3, q, w, f);
    if (i && k) { const o = first + i * (ROUND + 1) + k; index.push(o - ROUND - 2, o - 1, o - ROUND - 1, o - ROUND - 1, o - 1, o); }
  }
  // Plumage, laid like tiles from the tail up. Short on the face, long and loose on the back.
  const from = new THREE.Vector3(), dir = new THREE.Vector3(), out = new THREE.Vector3();
  for (let z = 1.25, row = 0; z > -2.12; row++) {
    const small = ease(-0.7, -2, z), long = 0.52 - 0.38 * small, wide = 0.27 - 0.17 * small, [, rx, ry] = at(z), count = Math.max(7, Math.round((Math.PI * (rx + ry)) / (wide * 0.62)));
    for (let k = 0; k < count; k++) {
      const t = ((k + (row % 2) / 2 + (rnd() - 0.5) * 0.3) / count) * Math.PI * 2;
      if (z < -2.06 && Math.cos(t) < 0.3) continue; // room for the beak
      skin(z + (rnd() - 0.5) * 0.04, t, 1); from.copy(p); out.copy(n);
      dir.set((rnd() - 0.5) * 0.22, 0, 1).addScaledVector(out, 0.14 + 0.12 * rnd() - 0.25 * ease(0.3, 1.2, z) + 0.3 * ease(-0.5, -0.9, z) * (1 - small));
      const [q, w, f] = joint(z);
      feather(from, dir, out, long * (0.85 + 0.3 * rnd()), wide, DOWN, Math.cos(t) * 0.5 + 0.5, q, { droop: 0.05, rows: 3, on2: w, w2: f });
    }
    z -= long * 0.3;
  }

  // ---------- head ----------
  tube([[0, 0.56, -2.08, 0.17], [0, 0.56, -2.24, 0.155], [0, 0.545, -2.4, 0.13], [0, 0.5, -2.54, 0.098], [0, 0.42, -2.64, 0.062], [0, 0.31, -2.68, 0.028], [0, 0.23, -2.665, 0.004]], HORN, HEAD, 12, 0.72);
  tube([[0, 0.42, -2.04, 0.12], [0, 0.4, -2.22, 0.09], [0, 0.385, -2.4, 0.055], [0, 0.38, -2.52, 0.008]], HORN, HEAD, 10, 0.9);
  for (const s of [-1, 1]) {
    const eye = new THREE.IcosahedronGeometry(0.062, 2), q = eye.getAttribute('position');
    for (let i = 0; i < q.count; i++) { a.fromBufferAttribute(q, i); index.push(point(b.set(0.2 * s, 0.6, -2.04).add(a), a.normalize(), a.z, a.y, EYE, s, HEAD)); }
    eye.dispose();
    // A heavy brow, so she always looks angry.
    for (let i = 0; i < 6; i++) feather(from.set((0.13 + 0.012 * i) * s, 0.69 - 0.004 * i, -2.2 + i * 0.035), dir.set(0.32 * s, 0.1, 1), out.set(0.6 * s, 1, 0), 0.34, 0.1, DOWN, 0.95, HEAD, { droop: 0.05 });
  }
  for (let i = 0; i < 13; i++) { // the crest
    const t = i / 12, s = i % 2 ? 1 : -1;
    feather(from.set(0.09 * s * (0.4 + t * 0.6), 0.8 - 0.09 * t, -2.0 + 0.34 * t), dir.set(0.16 * s, 0.42 - 0.3 * t, 1), out.set(0.3 * s, 1, -0.3), 0.95 - 0.35 * t, 0.13, COVERT, 0.8, HEAD, { droop: -0.12 + 0.2 * t, rows: 5 });
  }

  // ---------- tail ----------
  for (let i = -6; i <= 6; i++) {
    const t = i / 6; // the outer ones lie below
    feather(from.set(0.13 * t, 0.1 - 0.035 * Math.abs(i), 1.05), dir.set(0.95 * t, -0.02, 1.35), out.set(0, 1, 0), 2.15 - 0.3 * t * t, 0.44, QUILL, 0.5 + 0.08 * (i & 1), TAIL, { droop: 0.07, lead: 0.5 - 0.2 * t, rows: 10, flat: 1 });
  }
  for (let r = 0; r < 2; r++) for (let i = -4; i <= 4; i++) feather(from.set(0.05 * i, 0.17 - 0.012 * Math.abs(i) + r * 0.03, 0.95 - r * 0.2), dir.set(0.17 * i, -0.02, 1.2), out.set(0, 1, 0), 0.85 - r * 0.15, 0.3, COVERT, 0.4 + r * 0.2, TAIL, { rows: 4, flat: 1 });

  // ---------- wings ----------
  const S = new THREE.Vector3(...SHOULDER), E = new THREE.Vector3(...ELBOW), W = new THREE.Vector3(...WRIST), T = new THREE.Vector3(...TIP);
  for (const s of [1, -1]) {
    const flip = (v: THREE.Vector3) => (v.x *= s, v), arm = s > 0 ? ARM : ARM + 3, fore = arm + 1, hand = arm + 2;
    /** A place along the leading edge: 0 shoulder, 1 elbow, 2 wrist, 3 tip. */
    const edge = (t: number, v: THREE.Vector3) => { const [q, w] = t < 1 ? [S, E] : t < 2 ? [E, W] : [W, T]; v.lerpVectors(q, w, t - Math.min(2, Math.floor(t))); return t < 1 ? arm : t < 2 ? fore : hand; };
    const skinOn = (t: number): [number, number, number] => (t < 1.5 ? [arm, fore, ease(0.8, 1.2, t)] : [fore, hand, ease(1.8, 2.2, t)]);
    for (const [q, w, r, r2, on] of [[S, E, 0.2, 0.13, arm], [E, W, 0.13, 0.09, fore], [W, T, 0.09, 0.03, hand]] as const) {
      const path = [0, 0.33, 0.66, 1].map((t) => { edge(0, a); a.lerpVectors(q, w, t); return [a.x * s, a.y - 0.02, a.z + 0.05, r + (r2 - r) * t]; });
      tube(path, SKIN, on, 8);
    }
    const face = out.set(0, 1, 0).clone(), below = new THREE.Vector3(0, -1, 0);
    // The ten long quills of the hand open like fingers.
    for (let i = 0; i < 10; i++) {
      const t = i / 9, turn = 0.16 + 1.32 * (1 - t) ** 1.12; // from straight out to straight back
      from.lerpVectors(W, T, t); from.y += 0.012 * (i - 5);
      feather(flip(from), flip(dir.set(Math.cos(turn), 0, Math.sin(turn))), face, 1.95 + 0.75 * Math.sin(Math.PI * (0.25 + 0.6 * t)), 0.4, QUILL, 0.15 + 0.05 * (i & 1), hand, { droop: -0.05 - 0.07 * t, lead: s > 0 ? 0.28 : 0.72, rows: 12, flat: 1 });
    }
    for (let i = 0; i < 15; i++) {
      const t = i / 14, on = edge(1 + t * 0.98, from); from.y += 0.008 * (i % 2);
      feather(flip(from), flip(dir.set(0.1 + 0.12 * t, 0, 1)), face, 1.62 + 0.14 * t, 0.36, QUILL, 0.4 + 0.06 * (i & 1), on, { droop: 0.07, lead: s > 0 ? 0.32 : 0.68, rows: 9, flat: 1 });
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8, on = edge(t * 0.95, from); from.y += 0.02 + 0.006 * (i % 2);
      feather(flip(from), flip(dir.set(0.02 + 0.08 * t, -0.03, 1)), face, 1.35 + 0.2 * t, 0.36, QUILL, 0.55, on, { droop: 0.1, rows: 7, flat: 1 });
    }
    // Small ones wrap the front of the wing, from below it to above.
    for (let round = 0; round < 6; round++) for (let t = 0; t < 2.97; t += 0.05) {
      const w = -1.1 + round * 0.62, thick = (0.2 - 0.055 * t) * 1.05; edge(t + (round % 2) * 0.025, from); const [q, v, f] = skinOn(t);
      from.y += Math.sin(w) * thick - 0.02; from.z += 0.05 - Math.cos(w) * thick;
      feather(flip(from), flip(dir.set(0.35 + 0.35 * t, Math.max(0, Math.cos(w)) * (w < 0 ? -0.5 : 0.5), 0.35 + Math.abs(Math.sin(w)))), flip(up.set(0, Math.sin(w), -Math.cos(w)).clone()), 0.27, 0.15, DOWN, 0.55 + 0.2 * rnd(), q, { droop: 0.05, on2: v, w2: f });
    }
    // Rows of coverts over the quills, above and below, each shorter than the one under it.
    for (const [r, long, wide, step_] of [[0, 1.02, 0.3, 0.085], [1, 0.74, 0.26, 0.075], [2, 0.5, 0.21, 0.062], [3, 0.32, 0.17, 0.052]] as const) for (const under of r < 3 ? [0, 1] : [0]) for (let t = 0; t < 2.98; t += step_ * (under ? 1.5 : 1)) {
      edge(t, from); const [q, w, f] = skinOn(t), h = under ? -0.05 - 0.02 * r : 0.05 + 0.035 * r;
      from.y += h + (rnd() - 0.5) * 0.012; from.z += 0.02 - 0.03 * r; from.x += (rnd() - 0.5) * 0.03;
      const lean = 0.08 + 0.1 * t + 1.05 * ease(1.9, 2.95, t);
      feather(flip(from), flip(dir.set(lean + (rnd() - 0.5) * 0.12, under ? 0.03 : -0.03, 1)), under ? below : face, long * (0.9 + 0.2 * rnd()) * (t > 2.4 ? 0.85 : 1), wide, COVERT, under ? 0.95 : 0.35 + 0.17 * r + 0.1 * (rnd() - 0.5), q, { droop: 0.06, rows: 4, on2: w, w2: f, flat: 1 });
    }
  }

  // ---------- legs ----------
  for (const s of [1, -1]) {
    const on = s > 0 ? LEG : LEG + 1, x = 0.3 * s;
    for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) {
      const t = ((k + r / 2) / 9) * Math.PI * 2, w = 0.25 - 0.035 * r;
      feather(from.set(x + Math.sin(t) * w, -0.3 - r * 0.13, 0.45 + Math.cos(t) * w), dir.set(Math.sin(t) * 0.15, -1, 0.15 + Math.cos(t) * 0.15), out.set(Math.sin(t), 0.1, Math.cos(t)), 0.42, 0.2, DOWN, 0.35, on, { droop: 0.15 });
    }
    tube([[x, -0.5, 0.46, 0.13], [x, -0.85, 0.52, 0.085], [x, -1.15, 0.48, 0.07], [x, -1.4, 0.44, 0.085]], CLAW, on, 9);
    for (const [dx, dz, l] of [[0, -1, 0.4], [0.62, -0.85, 0.36], [-0.62, -0.85, 0.36], [0, 1, 0.3]]) { // three toes in front, one behind, each with a hooked claw
      const q = (f: number, y: number, r: number) => [x + dx * l * f, y, 0.44 + dz * l * f, r];
      tube([q(0, -1.38, 0.075), q(0.5, -1.4, 0.062), q(1, -1.46, 0.055)], CLAW, on, 7);
      tube([q(0.95, -1.45, 0.058), q(1.25, -1.45, 0.045), q(1.48, -1.55, 0.026), q(1.56, -1.7, 0.003)], HORN, on, 7);
    }
  }

  const g = (shared = new THREE.BufferGeometry());
  g.setIndex(index);
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', tex, 2], ['aKind', kind, 2], ['skinWeight', weight, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint32Array(bone), 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8);
  return g;
}

function material({ atmos: a }: FrameCtx): THREE.Material {
  const mat = new MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const kind = varying(attribute('aKind', 'vec2')) as unknown as V3, at = varying(attribute('position', 'vec3')) as unknown as V3, st = uv();
  const tone = property('vec3', 'hrTone'), rough = property('float', 'hrRough'), bump = property('float', 'hrBump'), glow = property('vec3', 'hrGlow'), deep = property('float', 'hrDeep');
  mat.colorNode = Fn(() => {
    const is = (n: number) => step(kind.x.sub(n).abs(), 0.5) as F, u = st.x, v = st.y, t = kind.y;
    const blade = is(DOWN).add(is(QUILL)).add(is(COVERT)).toVar(), grit = mx_noise_float(at.mul(9)), fine = mx_noise_float(at.mul(vec3(60, 60, 60)));
    // Barbs run out from the quill towards the tip, and part here and there.
    const run = v.mul(is(QUILL).mul(95).add(is(COVERT).mul(46)).add(is(DOWN).mul(26))).sub(u.abs().mul(is(QUILL).mul(9).add(6))), px = fwidth(run).toVar(), barb = sin(run.mul(6.283)).mul(smoothstep(0.7, 0.2, px));
    const quill = smoothstep(0.09, 0.02, u.abs()).mul(is(QUILL).add(is(COVERT).mul(0.6))).mul(smoothstep(1, 0.7, v)), rim = smoothstep(0.55, 1, u.abs().max(v.mul(v))).toVar();
    // Crimson, burning to orange on the breast and the edges, soot at the ends of the long quills.
    const crimson = vec3(0.42, 0.028, 0.016), ember = vec3(0.78, 0.17, 0.028), soot = vec3(0.028, 0.008, 0.01), wine = vec3(0.17, 0.012, 0.014);
    const plume = mix(mix(ember, crimson, smoothstep(0.15, 0.6, t)), wine, smoothstep(0.7, 1, t).mul(0.55));
    const bars = smoothstep(0.1, 0.35, sin(v.mul(27).add(u.abs().mul(1.6)).add(t.mul(30)))).mul(smoothstep(0.15, 0.35, v)).mul(0.62);
    const flight = mix(mix(crimson, ember, smoothstep(0.35, 0, v).mul(0.5)), soot, smoothstep(0.62, 0.86, v.add(grit.mul(0.08))).max(bars));
    const covert = mix(mix(wine, crimson, smoothstep(0.25, 0.6, t)), ember, rim.mul(0.8).max(smoothstep(0.85, 0.95, t).mul(0.35)));
    const horn = mix(vec3(0.75, 0.36, 0.05), vec3(0.03, 0.022, 0.02), smoothstep(0.35, 0.85, v)), scale = mix(vec3(0.5, 0.24, 0.05), vec3(0.2, 0.09, 0.03), smoothstep(0.2, 0.9, sin(v.mul(60)).mul(0.5).add(0.5)));
    const c = plume.mul(is(DOWN)).add(flight.mul(is(QUILL))).add(covert.mul(is(COVERT))).add(ember.mul(0.5).mul(is(SKIN))).add(horn.mul(is(HORN))).add(scale.mul(is(CLAW))).toVar();
    c.assign(mix(c, vec3(0.62, 0.32, 0.14), quill.mul(0.7)));
    c.mulAssign(barb.mul(0.13).mul(blade).add(1).mul(grit.mul(0.16).add(1)).mul(fract(t.mul(37)).mul(0.14).add(0.92)));
    deep.assign(mix(float(1), mix(float(0.38), float(1), smoothstep(0, 0.55, v)), blade)); // each lies in the shadow of the one before
    // Frost on the back of a bird that lives on a mountain.
    const frost = smoothstep(0.5, 0.85, fine.mul(0.5).add(grit.mul(0.35)).add(rim.mul(0.35))).mul(blade).mul(0.28);
    c.assign(mix(c, vec3(0.86, 0.88, 0.93), frost));
    const slit = smoothstep(0.02, 0.012, vec2(at.z.add(2.045).mul(1), 0).length()).mul(smoothstep(0.06, 0.03, at.y.sub(0.6).abs()));
    c.assign(mix(c, vec3(1, 0.45, 0.02).mul(slit.oneMinus()), is(EYE)));
    glow.assign(vec3(1, 0.5, 0.06).mul(slit.oneMinus()).mul(is(EYE)).mul(1.7));
    rough.assign(mix(mix(float(0.78), float(0.7), is(QUILL)), float(0.26), is(HORN).add(is(EYE)).min(1)).add(is(CLAW).mul(-0.1)).add(frost));
    bump.assign(barb.mul(0.0012).mul(blade).add(quill.mul(0.006)).add(sin(v.mul(60)).mul(0.004).mul(is(CLAW))));
    tone.assign(c);
    return vec4(c, 1);
  })() as unknown as V4;
  mat.roughnessNode = rough; mat.metalness = 0; mat.aoNode = deep;
  mat.normalNode = Fn(() => {
    const base = normalView, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, base), r2 = cross(base, sx), det = dot(sx, r1);
    return normalize(base.mul(det.abs()).sub(r1.mul(dFdx(bump)).add(r2.mul(dFdy(bump))).mul(det.sign())));
  })() as unknown as V3;
  // The sun behind her shines red through the feathers.
  const through = dot(normalize(cameraPosition.sub(positionWorld)), a.uSunDir).negate().max(0).mul(a.uSunColor).mul(0.55);
  mat.emissiveNode = bounce(a, tone as unknown as V3, deep as unknown as F, float(0.08)).add((tone as unknown as V3).mul(through)).add(glow) as unknown as V3;
  return mat;
}

const GRID = 10, SHADE = 5.2; // squares, and metres across, of her shadow on the snow
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const way = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), e = new THREE.Euler();

/** Huri, the red giant bird, and the dark mark on the snow that shows where she will strike. */
export class HuriFigure {
  private mesh: THREE.SkinnedMesh;
  private mark: THREE.Mesh<THREE.PlaneGeometry, MeshBasicNodeMaterial>;
  private bones = PIVOTS.map(() => new THREE.Bone());
  private dark = uniform(0);
  private beat = 0; private fold = 0; private strike = 0; private bank = 0; private work = 1; private fresh = true;

  constructor(ctx: FrameCtx) {
    const { bones } = this;
    bones.forEach((b, i) => { const on = PARENT[i], at = PIVOTS[i], base = on < 0 ? [0, 0, 0] : PIVOTS[on]; b.position.set(at[0] - base[0], at[1] - base[1], at[2] - base[2]); if (on >= 0) bones[on].add(b); });
    this.mesh = new THREE.SkinnedMesh(model(), material(ctx));
    this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    // Two wings, a body and a tail, with soft edges.
    const w = uv().sub(0.5).mul(2), x = w.x.abs(), span = smoothstep(0.42, 0.1, w.y.sub(x.mul(0.35)).add(0.02).abs().div(float(1.08).sub(x).max(0.02))).mul(step(x, 1)), body = smoothstep(1, 0.55, vec2(w.x.div(0.17), w.y.div(0.62)).length());
    mat.colorNode = vec4(vec3(0.16, 0.006, 0.02), span.max(body).mul(this.dark)) as unknown as V4;
    const plane = new THREE.PlaneGeometry(1, 1, GRID, GRID);
    this.mark = new THREE.Mesh(plane, mat); this.mark.frustumCulled = false; this.mark.renderOrder = 3;
    ctx.scene.add(this.mesh, this.mark);
  }
  set visible(on: boolean) { if (on && !this.mesh.visible) this.fresh = true; this.mesh.visible = this.mark.visible = on; }

  update(b: BearState, k: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, terrain: Terrain, dt: number, time: number): void {
    const { bones, mesh } = this, near = (rate: number) => (this.fresh ? 1 : 1 - Math.exp(-rate * dt)), dive = b.mode === 'dash' ? clamp(b.time / DIVE, 0, 1) : 0, hang = b.mode === 'rear' || b.mode === 'dash';
    // She looks where she flies, and turns in the air to face her prey before she drops on it.
    if (hang) way.set(k.x - b.x, k.y + 0.8 - b.y, k.z - b.z); else way.set(b.vx, b.vy * 0.7, b.vz);
    if (b.mode === 'dash') way.normalize().multiplyScalar(14 * (1 - dive)).add(up.set(b.vx - k.vx * (1 - dive), b.vy, b.vz - k.vz * (1 - dive)));
    way.normalize();
    right.crossVectors(way, Y).normalize();
    this.bank += (clamp(((b.vx - k.vx) * -way.z + 0) * 0.06, -0.75, 0.75) * (hang ? 0.3 : 1) - this.bank) * near(3);
    up.crossVectors(right, way);
    q.setFromRotationMatrix(m.makeBasis(right, up, way.negate())).multiply(turn.setFromAxisAngle(Z, -this.bank));
    if (hang) q.multiply(turn.setFromAxisAngle(X, b.mode === 'rear' ? 0.5 : 0.55 * ease(0.6, 0.95, dive))); // chest up while she hangs, and when the claws come forward
    if (this.fresh) mesh.quaternion.copy(q); else mesh.quaternion.slerp(q, near(b.mode === 'dash' ? 9 : 5));
    mesh.position.set(b.x, b.y, b.z);

    const tuck = b.mode === 'dash' ? ease(0, 0.25, dive) * (1 - ease(0.62, 0.88, dive)) : 0;
    this.fold += (tuck - this.fold) * near(14); this.strike += ((b.mode === 'dash' ? ease(0.5, 0.85, dive) : 0) - this.strike) * near(b.mode === 'dash' ? 16 : 4);
    this.work += ((hang ? 1.15 : 0.75) - this.work) * near(3);
    this.beat += dt * (hang ? 9.5 : 6.2) * (1 - this.fold);
    this.fresh = false;
    const { beat, fold, strike } = this, flap = this.work * (1 - fold) * (1 - 0.6 * strike), s0 = Math.sin(beat), s1 = Math.sin(beat - 0.75), s2 = Math.sin(beat - 1.5), lift = Math.max(0, Math.cos(beat)) * flap; // the wing gives on the way up
    for (const s of [1, -1]) {
      const i = s > 0 ? ARM : ARM + 3;
      bones[i].quaternion.setFromEuler(e.set(0.12 * flap * Math.cos(beat), s * -(0.62 * fold + 0.1 * lift), s * (0.12 + 0.52 * s0 * flap + 0.3 * strike + 0.1 * fold)));
      bones[i + 1].quaternion.setFromEuler(e.set(0, s * (0.75 * fold + 0.22 * lift), s * (0.05 + 0.3 * s1 * flap - 0.2 * lift)));
      bones[i + 2].quaternion.setFromEuler(e.set(0, s * -(1.15 * fold + 0.5 * lift), s * (0.06 + 0.4 * s2 * flap + 0.12 * strike)));
      bones[s > 0 ? LEG : LEG + 1].quaternion.setFromEuler(e.set(-1.25 + 2.1 * strike + 0.05 * Math.sin(beat + s), 0, s * 0.18 * strike)); // trailing in flight, thrust forward to strike
    }
    bones[BODY].position.y = -0.16 * s0 * flap;
    bones[NECK].quaternion.setFromEuler(e.set(-0.1 - 0.35 * (hang ? 1 - fold : 0) + 0.06 * s0 * flap, 0, 0));
    bones[HEAD].quaternion.setFromEuler(e.set(-0.12 - 0.25 * strike, 0.12 * Math.sin(time * 1.7) * (hang ? 0 : 1), 0));
    bones[TAIL].quaternion.setFromEuler(e.set(0.08 + 0.12 * s1 * flap - 0.5 * strike, 0, 0.25 * this.bank));

    // The mark gets smaller and darker as she comes down. It lies on the snow, whatever its shape.
    const see = b.mode === 'rear' ? 0.65 * ease(0, 0.4, b.time) : b.mode === 'dash' ? 0.65 + 0.25 * dive : 0, wide = SHADE * (b.mode === 'dash' ? 1.35 - 0.35 * dive : 1.35);
    this.dark.value = see; this.mark.position.set(b.toX, b.y, b.toZ);
    if (see > 0) {
      const at = this.mark.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0, i = 0; j <= GRID; j++) for (let c = 0; c <= GRID; c++, i++) { const x = (c / GRID - 0.5) * wide, z = (j / GRID - 0.5) * wide; at.setXYZ(i, x, terrain.height(b.toX + x, b.toZ + z) + 0.06 - b.y, z); }
      at.needsUpdate = true;
    }
  }
  dispose(): void {
    this.mesh.removeFromParent(); (this.mesh.material as THREE.Material).dispose(); this.mesh.skeleton.dispose();
    this.mark.removeFromParent(); this.mark.geometry.dispose(); this.mark.material.dispose();
  }
}
