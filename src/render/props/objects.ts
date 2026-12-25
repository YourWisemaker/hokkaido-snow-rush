import * as THREE from 'three';
import { toro } from './buildings';
import { Builder, C, poly, prism, ruffle } from './kit';
import { S } from './textures';

/** Board size and height above the snow. */
export const SIGN_W = 2.6, SIGN_H = 1.5, SIGN_Y = 2.35;

/** Wooden post, snow on the board, and roped orange bamboo leading away from the opening. side -1 = left marker. */
export function trailMarker(side: -1 | 1, far = false): THREE.BufferGeometry {
  const b = new Builder(true, far);
  b.cyl(0.11, 0.14, 4.4, C.woodLight, [0, 0.9, -0.05], undefined, {}, 10);
  b.box(SIGN_W + 0.12, SIGN_H + 0.12, 0.08, C.wood, [0, SIGN_Y, 0.08]);
  b.add(ruffle(new THREE.BoxGeometry(SIGN_W + 0.3, 0.2, 0.34, 12, 2, 2), 0.05, side), C.snow, [0, SIGN_Y + SIGN_H / 2 + 0.14, 0.08]);
  b.blob(0.2, 0.14, 0.2, [0, 3.14, -0.05]);
  b.icicles([-1, SIGN_Y - SIGN_H / 2 - 0.05, 0.1], [1, SIGN_Y - SIGN_H / 2 - 0.05, 0.1], 9, 0.22);
  const poles = [1.35, 2.25, 3.15].map((d) => side * d);
  for (const x of poles) {
    b.cyl(0.045, 0.06, 3.6, '#ff6a13', [x, 0.3, 0], [0, 0, -side * 0.04], { paint: 0.3 }, 8);
    for (const y of [0.6, 1.25]) b.cyl(0.062, 0.062, 0.05, C.black, [x, y, 0]);
    b.blob(0.09, 0.07, 0.09, [x + side * 0.05, 2.13, 0]);
  }
  for (const [from, to] of [[side * 0.1, poles[0]], [poles[0], poles[1]], [poles[1], poles[2]]]) {
    const rope = new THREE.QuadraticBezierCurve3(new THREE.Vector3(from, 1.55, 0), new THREE.Vector3((from + to) / 2, 1.2, 0), new THREE.Vector3(to, 1.55, 0));
    b.add(new THREE.TubeGeometry(rope, 8, 0.022, 4), C.black);
    for (const t of [0.3, 0.7]) {
      const p = rope.getPoint(t);
      b.box(0.11, 0.34, 0.012, '#ff6a13', [p.x, p.y - 0.18, p.z], [0, 0, 0.12], { paint: 0.35, sway: 0.5, surf: S.cloth });
    }
  }
  return b.build();
}

/** The painted face, one per side. The arrow takes most of the board, so it reads from well up the hill. */
export function trailSign(side: -1 | 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 296;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffa514'; g.fillRect(0, 0, 512, 296);
  g.strokeStyle = '#10151f'; g.lineWidth = 14; g.strokeRect(10, 10, 492, 276);
  // Arrow pointing into the opening: right from the left marker, left from the right one.
  g.save();
  g.translate(256, 104);
  g.scale(side < 0 ? 1 : -1, 1);
  g.fillStyle = '#10151f';
  g.beginPath();
  for (const [x, y] of [[-210, -36], [50, -36], [50, -84], [222, 0], [50, 84], [50, 36], [-210, 36]]) g.lineTo(x, y);
  g.fill();
  g.restore();
  g.fillStyle = '#12356b'; g.fillRect(17, 196, 478, 83);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 52px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif';
  g.fillText('抜け道 SHORTCUT', 256, 240, 450);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export const ROPE_X = 1.7; // lateral offset of the two haul ropes from the tower
export const TOWER_H = 12;

export function tower(far = false): THREE.BufferGeometry {
  const b = new Builder(true, far);
  b.cyl(0.55, 0.65, 3.4, C.stone, [0, -1.2, 0]);
  b.blob(1.3, 0.4, 1.3, [0, 0.3, 0]);
  b.cyl(0.24, 0.42, TOWER_H - 0.3, C.steel, [0, TOWER_H / 2 - 0.1, 0]);
  // Flange plates and their bolts at each joint of the mast.
  for (const y of [0.55, 4.6, 8.6]) {
    const r = 0.42 - (y / TOWER_H) * 0.18;
    b.cyl(r + 0.09, r + 0.09, 0.09, C.steel, [0, y, 0]);
    for (let i = 0; i < 6; i++) b.box(0.05, 0.14, 0.05, C.black, [Math.cos((i * Math.PI) / 3) * (r + 0.05), y, Math.sin((i * Math.PI) / 3) * (r + 0.05)]);
  }
  b.box(4.1, 0.28, 0.4, C.steel, [0, TOWER_H - 0.3, 0]);
  b.add(ruffle(new THREE.BoxGeometry(4.2, 0.14, 0.5, far ? 2 : 10, 1, 1), 0.045, 2), C.snow, [0, TOWER_H - 0.09, 0]);
  b.blob(0.34, 0.2, 0.34, [0, TOWER_H + 0.05, 0]);
  b.icicles([-2, TOWER_H - 0.44, 0.18], [2, TOWER_H - 0.44, 0.18], 16, 0.3);
  for (const s of [-1, 1]) {
    // Sheave train under the rope, on its rocker beam.
    for (const z of [-0.66, -0.22, 0.22, 0.66]) {
      b.cyl(0.19, 0.19, 0.11, C.black, [s * ROPE_X, TOWER_H - 0.24, z], [0, 0, Math.PI / 2], {}, 10);
      b.cyl(0.07, 0.07, 0.2, '#c9ccd2', [s * ROPE_X, TOWER_H - 0.24, z], [0, 0, Math.PI / 2], { surf: S.steel }, 6);
    }
    b.box(0.08, 0.13, 1.7, '#f0b429', [s * (ROPE_X + 0.14), TOWER_H - 0.26, 0], undefined, { surf: S.steel });
    b.box(0.08, 1, 0.08, C.steel, [s * 0.8, TOWER_H - 0.75, 0], [0, 0, s * 1.05]);
    // Service railing along the cross arm.
    for (const x of [0.5, 1.25, 2]) b.box(0.04, 0.55, 0.04, '#f0b429', [s * x, TOWER_H + 0.2, -0.24], undefined, { surf: S.steel });
    b.box(1.55, 0.04, 0.04, '#f0b429', [s * 1.25, TOWER_H + 0.47, -0.24], undefined, { surf: S.steel });
  }
  for (const x of [-0.17, 0.17]) b.box(0.035, TOWER_H - 2, 0.035, C.black, [x, TOWER_H / 2 + 0.2, 0.33], [-0.015, 0, 0]);
  for (let y = 1.5; y < TOWER_H - 1; y += 0.4) b.box(0.34, 0.03, 0.03, C.black, [0, y, 0.33 - (y - TOWER_H / 2) * 0.015]);
  b.box(0.55, 0.55, 0.06, '#f4f0e6', [0, 3, 0.45]);
  b.box(0.3, 0.3, 0.08, C.vermilion, [0, 3, 0.46], [0, 0, Math.PI / 4]);
  return b.build();
}

/** Where riders sit, in the chair's own space: seat top and the back of the seat. */
export const SEATS = [-0.47, 0.47].map((x) => [x, -3.49, 0.18] as const);

type P = [number, number, number];
/** A round steel tube through the points, its corners bent. */
function tube(b: Builder, r: number, ...pts: P[]): void {
  const path = new THREE.CurvePath<THREE.Vector3>(), v = pts.map((p) => new THREE.Vector3(...p)), bend = 0.09;
  let from = v[0];
  for (let i = 1; i < v.length - 1; i++) {
    const into = v[i].clone().addScaledVector(v[i - 1].clone().sub(v[i]).normalize(), bend);
    const out = v[i].clone().addScaledVector(v[i + 1].clone().sub(v[i]).normalize(), bend);
    path.add(new THREE.LineCurve3(from, into)); path.add(new THREE.QuadraticBezierCurve3(into, v[i], out));
    from = out;
  }
  path.add(new THREE.LineCurve3(from, v[v.length - 1]));
  b.add(new THREE.TubeGeometry(path, pts.length === 2 ? 1 : (pts.length - 2) * 8, r, 7), C.steel);
}

/**
 * Hangs from y = 0 (the rope), faces +z. Sized round a 1.75 m adult: seat 0.45 m deep, back 0.55 m high,
 * safety bar 0.23 m over the seat above the thighs, footrest 0.5 m below, 1.1 m of head room.
 */
export function chair(occupied: boolean, far = false): THREE.BufferGeometry {
  const b = new Builder();
  if (far) {
    b.box(0.09, 2.3, 0.09, C.steel, [0, -1.15, 0]);
    b.box(2.14, 0.08, 0.08, C.steel, [0, -2.3, 0]);
    for (const x of [-1.04, 1.04]) b.box(0.07, 1.25, 0.07, C.steel, [x, -2.92, -0.02]);
    b.box(2.06, 0.07, 0.46, C.vermilion, [0, -3.52, 0.26], undefined, { paint: 0.15 });
    b.box(2.06, 0.46, 0.05, C.vermilion, [0, -3.17, -0.06], undefined, { paint: 0.15 });
    if (!occupied) b.box(1.95, 0.08, 0.42, C.snow, [0, -3.45, 0.26]);
    return b.build();
  }
  // Rope grip, swivel and the curved hanger down to the frame.
  b.box(0.16, 0.1, 0.34, C.black, [0, 0.01, 0]);
  for (const z of [-0.12, 0.12]) b.cyl(0.07, 0.07, 0.06, C.black, [0.06, 0.02, z], [0, 0, Math.PI / 2]);
  b.cyl(0.08, 0.08, 0.14, C.steel, [0, -0.13, 0]);
  tube(b, 0.05, [0, -0.16, 0], [0, -0.55, -0.2], [0, -2.05, -0.2], [0, -2.3, -0.02]);
  for (const x of [-0.3, 0.3]) tube(b, 0.022, [0, -2.02, -0.19], [x, -2.29, -0.03]); // gussets
  // One bent hoop carries the seat.
  tube(b, 0.038, [-1.04, -3.56, -0.04], [-1.04, -2.3, -0.02], [1.04, -2.3, -0.02], [1.04, -3.56, -0.04]);
  for (const x of [-1.04, 1.04]) {
    tube(b, 0.03, [x, -3.57, -0.04], [x, -3.57, 0.5]);
    tube(b, 0.026, [x, -3.26, -0.04], [x, -3.26, 0.5]); // armrest
    b.cyl(0.045, 0.045, 0.09, C.black, [x, -3.26, 0.5], [0, 0, Math.PI / 2]); // safety bar pivot
  }
  // Seat and back are slats on the steel frame.
  for (let i = 0; i < 4; i++) b.box(2.04, 0.05, 0.11, C.vermilion, [0, -3.52, 0.09 + i * 0.125], undefined, { paint: 0.15 });
  for (let i = 0; i < 3; i++) b.box(2.04, 0.14, 0.045, C.vermilion, [0, -3.31 + i * 0.175, -0.05 - i * 0.022], [-0.11, 0, 0], { paint: 0.15 });
  tube(b, 0.027, [-1.04, -3.26, 0.5], [1.04, -3.26, 0.5]); // safety bar
  // Footrest: a rail on two drops from the bar, with a tread under each pair of skis.
  for (const x of [-0.95, 0, 0.95]) tube(b, 0.018, [x, -3.26, 0.5], [x, -4.02, 0.74]);
  tube(b, 0.022, [-1.02, -4.02, 0.74], [1.02, -4.02, 0.74]);
  for (const x of [-0.47, 0.47]) tube(b, 0.02, [x - 0.3, -4.02, 0.74], [x - 0.3, -4.02, 0.82], [x + 0.3, -4.02, 0.82], [x + 0.3, -4.02, 0.74]);
  // Snow lies along the top of the backrest and of the hoop.
  b.add(ruffle(new THREE.BoxGeometry(2, 0.05, 0.09, 10, 1, 1), 0.025, 3), C.snow, [0, -2.865, -0.11]);
  b.add(ruffle(new THREE.BoxGeometry(1.85, 0.04, 0.08, 9, 1, 1), 0.018, 5), C.snow, [0, -2.24, -0.02]);
  if (!occupied) b.add(ruffle(new THREE.BoxGeometry(1.95, 0.09, 0.42, 7, 1, 2), 0.035, 1), C.snow, [0, -3.45, 0.26]);
  return b.build();
}

/** Unit haul-rope segment along z, one metre long. */
export function ropeSegment(): THREE.BufferGeometry {
  return new Builder().cyl(0.04, 0.04, 1, C.black, [0, 0, 0.5], [Math.PI / 2, 0, 0], {}, 5).build();
}

export const LANTERN_Y = 1.95; // height of the paper lantern's flame

export function paperLantern(far = false): THREE.BufferGeometry {
  const b = new Builder(true);
  if (far) {
    b.box(0.15, 3.2, 0.15, C.dark, [0, 1, 0]);
    b.box(0.62, 0.07, 0.07, C.dark, [0.24, 2.55, 0]);
    b.add(new THREE.SphereGeometry(0.29, 6, 4).scale(1, 1.4, 1), '#ff9a36', [0.42, LANTERN_Y, 0], undefined, { glow: 1, surf: S.washi });
    return b.build();
  }
  b.cyl(0.075, 0.09, 3.2, C.dark, [0, 1, 0], undefined, {}, 8);
  b.box(0.62, 0.07, 0.07, C.dark, [0.24, 2.55, 0]);
  b.blob(0.14, 0.08, 0.14, [0, 2.65, 0]);
  const x = 0.42;
  b.add(new THREE.SphereGeometry(0.27, 11, 8).scale(1, 1.4, 1), '#ff9a36', [x, LANTERN_Y, 0], undefined, { glow: 1, surf: S.washi });
  for (const y of [-0.21, -0.07, 0.07, 0.21]) b.add(new THREE.TorusGeometry(0.271 * Math.sqrt(1 - (y / 0.378) ** 2), 0.006, 3, 10), '#8c4422', [x, LANTERN_Y + y, 0], [Math.PI / 2, 0, 0], { glow: 0.3, surf: S.paint });
  for (const y of [-0.38, 0.38]) b.cyl(0.16, 0.16, 0.1, C.black, [x, LANTERN_Y + y, 0], undefined, { surf: S.lacquer }, 9);
  b.box(0.02, 0.14, 0.02, C.black, [x, 2.45, 0]);
  b.box(0.05, 0.22, 0.05, C.vermilion, [x, LANTERN_Y - 0.53, 0]);
  b.blob(0.2, 0.09, 0.2, [x, LANTERN_Y + 0.46, 0]);
  b.blob(0.4, 0.18, 0.4, [0, 0, 0]);
  return b.build();
}
export function stoneLantern(far = false): THREE.BufferGeometry {
  const b = new Builder(true);
  if (far) {
    b.cyl(0.14, 0.34, 1.9, C.stoneDark, [0, 0.2, 0], undefined, {}, 4);
    b.box(0.4, 0.36, 0.4, C.amber, [0, 1.47, 0], undefined, { glow: 1, surf: S.washi });
    b.cyl(0.05, 0.5, 0.45, C.snow, [0, 1.87, 0], undefined, {}, 4);
    return b.build();
  }
  b.cyl(0.34, 0.4, 1.4, C.stoneDark, [0, -0.6, 0], undefined, {}, 8);
  toro(b, 0, 0.05, 0);
  b.blob(0.55, 0.16, 0.55, [0, 0.03, 0]);
  return b.build();
}

/** Bamboo pole with a pennant. */
export function flagPole(color: string, far = false): THREE.BufferGeometry {
  const b = new Builder();
  if (far) b.box(0.07, 2.5, 0.07, C.bamboo, [0, 0.95, 0]);
  else {
    b.cyl(0.035, 0.045, 2.5, C.bamboo, [0, 0.95, 0], undefined, {}, 6);
    for (const y of [0.5, 1.2, 1.9]) b.cyl(0.05, 0.05, 0.035, '#7d6c38', [0, y, 0], undefined, {}, 6);
  }
  const flag = prism(poly([0, 0], [0.75, -0.2], [0, -0.45]), 0.015);
  b.add(flag, color, [0.04, 2.18, 0], [0, 0, 0], { paint: 0.25 });
  const g = b.build();
  // Only the free end of the pennant flutters.
  const p = g.attributes.position, f = g.attributes.aFx;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.5) f.setZ(i, 1);
  return g;
}

/** Milled rim and a raised yen mark. The rare one is bigger, with a square mon hole. Faces come from coinTexture. */
export function coin(big: boolean, far = false): THREE.BufferGeometry {
  const b = new Builder();
  const r = big ? 0.43 : 0.32, layer = big ? 1 : 0;
  // Far off, two octagonal faces are the whole coin.
  if (far) {
    for (const turn of [0, Math.PI]) b.add(new THREE.CircleGeometry(r, 8).translate(0, 0, 0.03), '#ffc62e', [0, 0, 0], [0, turn, 0], { surf: layer, uv: 'keep' });
    return b.build();
  }
  const disc = new THREE.Shape().absarc(0, 0, r - 0.03, 0, Math.PI * 2);
  if (big) disc.holes.push(new THREE.Path([new THREE.Vector2(-0.085, -0.085), new THREE.Vector2(-0.085, 0.085), new THREE.Vector2(0.085, 0.085), new THREE.Vector2(0.085, -0.085)]));
  const body = new THREE.ExtrudeGeometry(disc, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelOffset: -0.012, bevelSegments: 1, curveSegments: 20 });
  body.translate(0, 0, -0.025);
  const add = (g: THREE.BufferGeometry, z = 0) => {
    const flat = g.index ? g.toNonIndexed() : g;
    const p = flat.attributes.position, n = flat.attributes.normal, uv = new Float32Array(p.count * 2);
    // One face stamped on each side, mirrored on the back so it reads the right way. Edges sample the rim: milled.
    for (let i = 0; i < p.count; i++) {
      const side = Math.abs(n.getZ(i)) < 0.4, a = Math.atan2(p.getY(i), p.getX(i));
      if (side) uv.set([0.5 + Math.cos(a) * 0.47, 0.5 + Math.sin(a) * 0.47], i * 2);
      else uv.set([0.5 + (p.getX(i) * Math.sign(p.getZ(i) + z || 1)) / (2 * r), 0.5 + p.getY(i) / (2 * r)], i * 2);
    }
    flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    b.add(flat, '#ffc62e', [0, 0, z], [0, 0, 0], { surf: layer, uv: 'keep' });
  };
  add(body);
  add(new THREE.TorusGeometry(r - 0.028, 0.03, 4, 28));
  if (big) for (const [x, y, w, h] of [[0, 0.095, 0.21, 0.022], [0, -0.095, 0.21, 0.022], [0.095, 0, 0.022, 0.21], [-0.095, 0, 0.022, 0.21]]) {
    const bar = new THREE.BoxGeometry(w, h, 0.09);
    bar.translate(x, y, 0);
    add(bar);
  }
  return b.build();
}
