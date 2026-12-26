import * as THREE from 'three';
import { pack } from './chonmage';
import { BONES, PIVOT } from './model';

/** Part numbers, painted by gearpaint.ts: dark plates, pale plates, the light in the seams, the core. */
export const PLATE = 97, SHELL_WHITE = 98, LAMP = 99, CORE = 100;
type V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), at = (n: string) => v(...(PIVOT[n] as [number, number, number]));
/** One cross-section: how far along, half width and half depth, and how far its middle is moved out and forward. */
type Row = [along: number, wide: number, deep: number, out?: number, fwd?: number];
/** An eight-sided outline with cut corners. */
const CUT = [[1, 0.5], [0.55, 1], [-0.55, 1], [-1, 0.5], [-1, -0.5], [-0.55, -1], [0.55, -1], [1, -0.5]];

/** Night Circuit: powered armour from helmet to boots, every plate rigid on its own bone, with light in the gaps. */
export function mecha(lod: number): THREE.BufferGeometry {
  const place: number[] = [], part: number[] = [], index: number[] = [], bone: number[] = [], fine = !lod;
  /** Flat faces between outlines, and a lid on both ends. Every piece is convex, so outwards is away from its middle. */
  const solid = (on: string, id: number, rings: V[][]) => {
    const mid = rings.flat().reduce((m, p) => m.add(p), v(0, 0, 0)).divideScalar(rings.length * rings[0].length), n = v(0, 0, 0), e = v(0, 0, 0), b = BONES.indexOf(on);
    const face = (f: V[]) => {
      const centre = f.reduce((m, p) => m.add(p), v(0, 0, 0)).divideScalar(f.length);
      n.subVectors(f[1], f[0]).cross(e.subVectors(f[2], f[0]));
      const list = n.dot(centre.sub(mid)) < 0 ? f.slice().reverse() : f, o = place.length / 3;
      for (const p of list) { place.push(p.x, p.y, p.z); part.push(id); bone.push(b); }
      for (let k = 2; k < list.length; k++) index.push(o, o + k - 1, o + k);
    };
    for (let r = 1; r < rings.length; r++) for (let k = 0; k < rings[r].length; k++) { const j = (k + 1) % rings[r].length; face([rings[r - 1][k], rings[r - 1][j], rings[r][j], rings[r][k]]); }
    face(rings[0]); face(rings.at(-1)!);
  };
  /** A plate round the line from `a` to `b`, with bevelled ends. Built on the right, mirrored for `s` = -1. */
  const armour = (on: string, id: number, s: number, a: V, b: V, rows: Row[], bevel = 0.012) => {
    const way = b.clone().sub(a), long = way.length(); way.divideScalar(long);
    const fwd = (Math.abs(way.z) > 0.9 ? v(0, 1, 0) : v(0, 0, -1)).addScaledVector(way, Math.abs(way.z) > 0.9 ? -way.y : way.z).normalize(), out = v(0, 0, 0).crossVectors(way, fwd).normalize();
    if (out.x < 0) out.negate();
    const cap = (r: Row, d: number): Row => [r[0] + d / long, r[1] - bevel, r[2] - bevel, r[3], r[4]];
    const all = bevel ? [cap(rows[0], -bevel), ...rows, cap(rows.at(-1)!, bevel)] : rows;
    solid(on, id, all.map(([t, w, d, o = 0, f = 0]) => CUT.map(([x, z]) => { const p = a.clone().addScaledVector(way, t * long).addScaledVector(out, o + x * w).addScaledVector(fwd, f + z * d); p.x *= s; return p; })));
  };
  const up = (x: number, y0: number, y1: number, z = 0): [V, V] => [v(x, y0, z), v(x, y1, z)];
  /** A flat blade through four corners. */
  const fin = (on: string, id: number, s: number, corners: number[][], thick: number) => solid(on, id, [-thick, thick].map((d) => corners.map(([x, y, z]) => v((x + d) * s, y, z))));

  // ---------- trunk ----------
  // Heights are measured up from y = 1, so a row at 0.3 lies at 1.3 m.
  const [low, high] = up(0, 1, 2);
  armour('chest', PLATE, 1, low, high, [[0.185, 0.15, 0.138, 0, -0.03], [0.25, 0.168, 0.145, 0, -0.012], [0.36, 0.178, 0.155, 0, -0.008], [0.43, 0.168, 0.138, 0, -0.012], [0.475, 0.125, 0.1, 0, -0.012]]);
  armour('spine', PLATE, 1, low, high, [[0.1, 0.15, 0.118, 0, -0.032], [0.16, 0.14, 0.112, 0, -0.026]], 0.008);
  armour('spine', LAMP, 1, low, high, [[0.166, 0.134, 0.108, 0, -0.026], [0.178, 0.134, 0.108, 0, -0.026]], 0);
  armour('pelvis', PLATE, 1, low, high, [[-0.03, 0.18, 0.142, 0, -0.05], [0.05, 0.176, 0.136, 0, -0.045]]);
  armour('pelvis', PLATE, 1, low, high, [[-0.15, 0.13, 0.115, 0, -0.075], [-0.09, 0.168, 0.135, 0, -0.065], [-0.03, 0.172, 0.138, 0, -0.055]], 0.01); // seat
  armour('pelvis', LAMP, 1, low, high, [[0.066, 0.158, 0.122, 0, -0.04], [0.078, 0.158, 0.122, 0, -0.04]], 0);
  armour('pelvis', SHELL_WHITE, 1, v(0, 1.05, -0.09), v(0, 0.9, -0.085), [[0, 0.046, 0.018], [0.5, 0.042, 0.02], [1, 0.026, 0.016]], 0.006);
  armour('pelvis', CORE, 1, v(0, 1.03, -0.114), v(0, 0.99, -0.114), [[0, 0.012, 0.006], [1, 0.012, 0.006]], 0);
  armour('pelvis', SHELL_WHITE, 1, v(0, 1.03, 0.2), v(0, 0.86, 0.225), [[0, 0.1, 0.016], [0.6, 0.095, 0.018], [1, 0.07, 0.014]], 0.007);
  // Collar, core and the frame round it.
  armour('chest', SHELL_WHITE, 1, low, high, [[0.462, 0.128, 0.118, 0, -0.006], [0.52, 0.112, 0.112, 0, -0.002]], 0.006);
  const hex = (r: number, z: number, y = 1.335) => Array.from({ length: 6 }, (_, k) => v(Math.sin((k * Math.PI) / 3) * r, y + Math.cos((k * Math.PI) / 3) * r, z));
  solid('chest', SHELL_WHITE, [hex(0.056, -0.15), hex(0.05, -0.176)]);
  solid('chest', PLATE, [hex(0.042, -0.17), hex(0.04, -0.179)]);
  solid('chest', CORE, [hex(0.033, -0.17), hex(0.026, -0.186)]);
  // The back unit: a pack with two thrusters and a pair of blades.
  armour('chest', PLATE, 1, v(0, 1.19, 0.185), v(0, 1.45, 0.175), [[0, 0.085, 0.038], [0.3, 0.115, 0.055], [0.85, 0.11, 0.05], [1, 0.08, 0.032]]);
  solid('chest', SHELL_WHITE, [hex(0.05, 0.225, 1.36), hex(0.044, 0.25, 1.36)]);
  solid('chest', CORE, [hex(0.032, 0.24, 1.36), hex(0.026, 0.256, 1.36)]);

  for (const s of [1, -1]) {
    // Breast plates, their vents, ribs of light.
    armour('chest', SHELL_WHITE, s, v(0.105, 1.425, -0.118), v(0.1, 1.29, -0.146), [[0, 0.045, 0.018], [0.35, 0.052, 0.026], [1, 0.034, 0.018]], 0.008);
    for (const y of [1.262, 1.24, 1.218]) armour('chest', LAMP, s, v(0.05, y, -0.146 + (1.262 - y) * 0.35), v(0.118, y + 0.012, -0.142 + (1.262 - y) * 0.35), [[0, 0.004, 0.009], [1, 0.004, 0.006]], 0);
    armour('chest', PLATE, s, v(0.062, 1.27, 0.235), v(0.075, 1.14, 0.262), [[0, 0.03, 0.03], [0.55, 0.036, 0.036], [1, 0.046, 0.046]], 0.004);
    armour('chest', LAMP, s, v(0.0755, 1.136, 0.263), v(0.0765, 1.126, 0.265), [[0, 0.038, 0.038], [1, 0.034, 0.034]], 0);
    fin('chest', SHELL_WHITE, s, [[0.085, 1.43, 0.2], [0.17, 1.53, 0.3], [0.205, 1.42, 0.4], [0.1, 1.28, 0.23]], 0.006);
    fin('chest', LAMP, s, [[0.17, 1.532, 0.3], [0.174, 1.538, 0.306], [0.211, 1.42, 0.408], [0.205, 1.42, 0.4]], 0.005);
    // Skirts: the front pair and the side pair ride half way with the thighs.
    armour(s > 0 ? 'hipR' : 'hipL', PLATE, s, v(0.1, 1.0, -0.1), v(0.115, 0.83, -0.118), [[0, 0.05, 0.014], [0.7, 0.056, 0.018], [1, 0.04, 0.012]], 0.006);
    armour(s > 0 ? 'hipR' : 'hipL', LAMP, s, v(0.107, 0.93, -0.119), v(0.11, 0.87, -0.133), [[0, 0.004, 0.004], [1, 0.004, 0.004]], 0);
    armour(s > 0 ? 'hipR' : 'hipL', SHELL_WHITE, s, v(0.2, 1.01, 0.04), v(0.222, 0.83, 0.05), [[0, 0.016, 0.066], [0.6, 0.02, 0.078], [1, 0.013, 0.05]], 0.006);
    armour(s > 0 ? 'hipR' : 'hipL', LAMP, s, v(0.226, 0.95, 0.045), v(0.237, 0.87, 0.049), [[0, 0.005, 0.005], [1, 0.005, 0.005]], 0);

    armour(s > 0 ? 'hipR' : 'hipL', PLATE, s, v(0.105, 0.97, 0.17), v(0.12, 0.76, 0.145), [[0, 0.07, 0.03], [0.4, 0.088, 0.042], [1, 0.074, 0.03]], 0.01); // behind the thigh
    armour(s > 0 ? 'hipR' : 'hipL', LAMP, s, v(0.112, 0.89, 0.203), v(0.116, 0.8, 0.193), [[0, 0.028, 0.004], [0.12, 0.028, 0.004]], 0);

    // ---------- arms ----------
    const S = s > 0 ? 'R' : 'L', shoulder = at('shoulderR'), elbow = at('elbowR'), hand = at('handR');
    armour(`arm${S}`, SHELL_WHITE, s, shoulder, elbow, [[-0.2, 0.066, 0.092, 0.012], [0.02, 0.092, 0.112, 0.016], [0.3, 0.092, 0.11, 0.018]], 0.02);
    armour(`arm${S}`, LAMP, s, shoulder, elbow, [[0.37, 0.078, 0.095, 0.014], [0.41, 0.078, 0.095, 0.014]], 0);
    armour(`arm${S}`, PLATE, s, shoulder, elbow, [[0.42, 0.082, 0.1, 0.014], [0.54, 0.076, 0.092, 0.012]], 0.01);
    armour(`arm${S}`, CORE, s, shoulder.clone().add(v(0.075, 0.065, 0)), shoulder.clone().add(v(0.093, 0.085, 0)), [[0, 0.018, 0.034], [1, 0.012, 0.028]], 0);
    armour(`upper${S}`, PLATE, s, shoulder, elbow, [[0.56, 0.062, 0.076], [0.86, 0.058, 0.068]], 0.008);
    armour(`elbow${S}`, SHELL_WHITE, s, elbow.clone().add(v(0.03, 0.02, 0.05)), elbow.clone().add(v(0.045, 0.02, 0.085)), [[0, 0.046, 0.046], [1, 0.024, 0.026]], 0.004);
    armour(`fore${S}`, SHELL_WHITE, s, elbow, hand, [[0.14, 0.06, 0.066], [0.34, 0.066, 0.07], [0.72, 0.05, 0.053]], 0.01);
    armour(`fore${S}`, LAMP, s, elbow, hand, [[0.765, 0.046, 0.049], [0.79, 0.046, 0.049]], 0);
    armour(`fore${S}`, PLATE, s, elbow, hand, [[0.2, 0.014, 0.04, 0.066], [0.6, 0.012, 0.03, 0.056]], 0.006);
    armour(`fore${S}`, CORE, s, elbow, hand, [[0.27, 0.005, 0.007, 0.082], [0.55, 0.005, 0.005, 0.07]], 0);

    // ---------- legs ----------
    const hip = at('hipR'), knee = at('kneeR'), foot = at('footR');
    armour(`thigh${S}`, PLATE, s, hip, knee, [[0.2, 0.094, 0.108, 0.014, -0.014], [0.45, 0.092, 0.112, 0.01, -0.006], [0.78, 0.08, 0.1, 0.002, 0]], 0.014);
    armour(`thigh${S}`, LAMP, s, hip, knee, [[0.825, 0.071, 0.09, 0, 0], [0.85, 0.071, 0.09, 0, 0]], 0);
    armour(`thigh${S}`, SHELL_WHITE, s, hip, knee, [[0.32, 0.05, 0.02, 0.012, 0.104], [0.55, 0.056, 0.024, 0.01, 0.108], [0.76, 0.038, 0.018, 0.004, 0.098]], 0.008);
    armour(`thigh${S}`, LAMP, s, hip, knee, [[0.34, 0.005, 0.012, 0.106], [0.7, 0.005, 0.009, 0.088]], 0);
    armour(`knee${S}`, SHELL_WHITE, s, knee.clone().add(v(0, 0.075, -0.1)), knee.clone().add(v(0, -0.075, -0.085)), [[0, 0.04, 0.022], [0.45, 0.062, 0.04], [1, 0.044, 0.022]], 0.01);
    armour(`knee${S}`, CORE, s, knee.clone().add(v(0, 0.028, -0.14)), knee.clone().add(v(0, -0.02, -0.14)), [[0, 0.016, 0.008], [1, 0.01, 0.006]], 0);
    armour(`knee${S}`, PLATE, s, knee.clone().add(v(0.06, 0, 0)), knee.clone().add(v(0.096, 0, 0)), [[0, 0.05, 0.05], [1, 0.042, 0.042]], 0.006);
    armour(`shin${S}`, PLATE, s, knee, foot, [[0.2, 0.08, 0.1, 0, 0.012], [0.42, 0.094, 0.118, 0, 0.022], [0.72, 0.094, 0.122, 0, 0.032], [0.9, 0.08, 0.108, 0, 0.036]], 0.014);
    armour(`shin${S}`, SHELL_WHITE, s, knee, foot, [[0.22, 0.044, 0.02, 0, 0.114], [0.45, 0.06, 0.026, 0, 0.142], [0.88, 0.044, 0.02, 0, 0.148]], 0.008);
    armour(`shin${S}`, LAMP, s, knee, foot, [[0.36, 0.005, 0.05, 0.092, 0.02], [0.42, 0.005, 0.05, 0.094, 0.022]], 0);
    armour(`shin${S}`, LAMP, s, knee, foot, [[0.5, 0.005, 0.042, 0.094, 0.026], [0.56, 0.005, 0.042, 0.094, 0.028]], 0);
    armour(`shin${S}`, SHELL_WHITE, s, knee, foot, [[0.3, 0.05, 0.016, 0, -0.1], [0.62, 0.056, 0.022, 0, -0.1], [0.8, 0.036, 0.014, 0, -0.082]], 0.006);
    armour(`shin${S}`, LAMP, s, knee, foot, [[0.845, 0.03, 0.014, 0, -0.074], [0.87, 0.026, 0.012, 0, -0.074]], 0);
    armour(`boot${S}`, PLATE, s, v(0.13, 0.165, -0.02), v(0.13, 0.115, -0.155), [[0, 0.064, 0.05], [0.6, 0.062, 0.042], [1, 0.048, 0.026]], 0.008);

    // ---------- helmet, sides ----------
    armour('head', PLATE, s, v(0.1, 1.665, 0.014), v(0.134, 1.665, 0.014), [[0, 0.046, 0.046], [1, 0.034, 0.034]], 0.004);
    armour('head', LAMP, s, v(0.136, 1.665, 0.014), v(0.143, 1.665, 0.014), [[0, 0.02, 0.02], [1, 0.016, 0.016]], 0);
    fin('head', SHELL_WHITE, s, [[0.13, 1.672, -0.012], [0.133, 1.7, 0.0], [0.152, 1.83, 0.15], [0.136, 1.668, 0.052]], 0.005);
    armour('head', SHELL_WHITE, s, v(0.092, 1.635, -0.06), v(0.05, 1.545, -0.125), [[0, 0.022, 0.05], [0.6, 0.024, 0.04], [1, 0.024, 0.022]], 0.006); // cheek
  }

  // ---------- helmet ----------
  const [neck, crown] = up(0, 1, 2);
  armour('head', PLATE, 1, neck, crown, [[0.715, 0.112, 0.13, 0, -0.004], [0.745, 0.108, 0.126, 0, -0.004], [0.785, 0.086, 0.1, 0, -0.008], [0.81, 0.05, 0.062, 0, -0.012]], 0.006); // skull, above the goggles
  armour('head', PLATE, 1, v(0, 1.735, -0.095), v(0, 1.682, -0.1), [[0, 0.09, 0.032], [1, 0.088, 0.03]], 0.005); // forehead, down to the goggles
  armour('head', PLATE, 1, v(0, 1.73, 0.075), v(0, 1.565, 0.075), [[0, 0.108, 0.056], [0.5, 0.108, 0.056], [1, 0.082, 0.04]], 0.01); // back of the head
  armour('head', SHELL_WHITE, 1, v(0, 1.735, -0.142), v(0, 1.815, -0.09), [[0, 0.07, 0.012], [0.5, 0.05, 0.014], [1, 0.024, 0.012]], 0.005); // brow
  armour('head', CORE, 1, v(0, 1.752, -0.152), v(0, 1.776, -0.138), [[0, 0.016, 0.005], [1, 0.009, 0.005]], 0);
  solid('head', SHELL_WHITE, [-0.009, 0.009].map((x) => [[1.8, -0.1], [1.852, -0.03], [1.846, 0.07], [1.77, 0.13], [1.77, 0.0]].map(([y, z]) => v(x, y, z)))); // crest
  armour('head', PLATE, 1, v(0, 1.592, -0.122), v(0, 1.535, -0.105), [[0, 0.036, 0.022], [0.5, 0.042, 0.03], [1, 0.03, 0.02]], 0.006); // mouth guard
  if (fine) for (const y of [1.578, 1.562]) armour('head', LAMP, 1, v(-0.02, y, -0.15), v(0.02, y, -0.15), [[0, 0.002, 0.004], [1, 0.002, 0.004]], 0);

  const g = pack(place, part, index, 'head', 235), on = g.getAttribute('skinIndex').array;
  bone.forEach((b, i) => { on[i * 4] = b; });
  return g;
}

/** The skier's own clothes under it: drawn in towards the body, and stiff. */
export function undersuit(g: THREE.BufferGeometry): void {
  const [pos, normal, tuck] = ['position', 'normal', 'aTuck'].map((n) => g.getAttribute(n).array), meta = g.getAttribute('aMeta').array, bone = g.getAttribute('skinIndex').array, zip = BONES.indexOf('zip');
  for (let k = 0; k * 4 < meta.length; k++) {
    if (bone[k * 4] === zip) { pos.set([0, 1.25, 0], k * 3); continue; } // the zip pull would stick out of the collar
    if (meta[k * 4] > 1) continue;
    for (let c = 0; c < 3; c++) { pos[k * 3 + c] -= normal[k * 3 + c] * 0.026; tuck[k * 3 + c] *= 0.3; }
    meta[k * 4 + 3] = 0;
  }
}
