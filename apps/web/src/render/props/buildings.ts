import * as THREE from 'three';
import { Builder, C, poly, prism, ruffle } from './kit';
import { S } from './textures';

// Local frame: +z is the front (faces the piste), y = 0 is the floor. Foundations reach well below for the slope.
/** A snow drift [x, z, rx, ry, rz], seated on the real ground at placement. */
export type Drift = [number, number, number, number, number];
export interface Model { geo: THREE.BufferGeometry; smoke?: [number, number, number]; drifts?: Drift[] }

type Roof = { half: number; eave: number; ridge: number; len: number; snow: number; front?: boolean; z?: number; x?: number; color?: string; thatch?: boolean };

function ridge(b: Builder, { ridge: r, len, snow: t, front, z = 0, x = 0 }: Roof): void {
  const crest = r + t * 1.2, along = (d: number, y: number): [number, number, number] => (front ? [x, y, z + d] : [x + d, y, z]);
  b.box(front ? 0.3 : len + 0.5, 0.22, front ? len + 0.5 : 0.3, C.dark, along(0, crest - 0.08));
  const logs = Math.max(2, Math.round(len / 1.8));
  for (let i = 0; i <= logs; i++) {
    const d = (i / logs - 0.5) * (len - 0.9);
    b.cyl(0.13, 0.13, 1.25, C.wood, along(d, crest + 0.07), front ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], {}, 7);
    b.blob(front ? 0.42 : 0.16, 0.09, front ? 0.16 : 0.42, along(d, crest + 0.2));
  }
}

/** Rafter ends under the eaves and barge boards up each gable: what a roof edge is made of. */
function timberwork(b: Builder, { half: h, eave: e, ridge: r, len, front, z = 0, x = 0 }: Roof): void {
  const at = (u: number, y: number, d: number): [number, number, number] => (front ? [x + u, y, z + d] : [x + d, y, z - u]);
  const slope = Math.atan2(r - e, h), rafters = Math.round(len / 0.65);
  for (const side of [-1, 1]) {
    const turn: [number, number, number] = [0, front ? 0 : Math.PI / 2, -side * slope];
    for (let i = 0; i <= rafters; i++) b.box(0.5, 0.13, 0.1, C.woodLight, at(side * (h - 0.16), e - 0.2, (i / rafters - 0.5) * (len - 0.1)), turn);
    for (const end of [-1, 1]) {
      const d = end * (len / 2 + 0.19);
      b.box(Math.hypot(h, r - e) + 0.2, 0.2, 0.08, C.dark, at(side * (h / 2 + 0.03), (e + r) / 2 - 0.19, d), turn);
    }
  }
}

/** Steep gable roof under a thick, uneven blanket of snow. `front` puts the gable triangle facing +z. */
function roof(b: Builder, o: Roof): void {
  const { half: h, eave: e, ridge: r, len, snow: t, front, z = 0, x = 0, thatch } = o;
  const turn: [number, number, number] = [0, front ? 0 : Math.PI / 2, 0];
  const deep = thatch ? 0.42 : 0.24;
  b.add(prism(poly([-h, e], [0, r], [h, e], [h, e - deep], [0, r - deep - 0.06], [-h, e - deep]), len + 0.34), o.color ?? C.roof, [x, 0, z], turn, { uv: 'roof', surf: thatch ? S.thatch : S.tile });
  const s = new THREE.Shape();
  s.moveTo(-h, e - 0.02);
  s.lineTo(0, r - 0.02);
  s.lineTo(h, e - 0.02);
  s.quadraticCurveTo(h + 0.46, e - 0.16, h + 0.32, e + t * 0.55);
  s.quadraticCurveTo(h + 0.12, e + t * 1.2, h - 0.35, e + t * 1.05 + ((r - e) * 0.35) / h);
  s.lineTo(0.55, r + t * 0.95 - 0.2);
  s.quadraticCurveTo(0, r + t * 1.45, -0.55, r + t * 0.95 - 0.2);
  s.lineTo(-h + 0.35, e + t * 1.05 + ((r - e) * 0.35) / h);
  s.quadraticCurveTo(-h - 0.12, e + t * 1.2, -h - 0.32, e + t * 0.55);
  s.quadraticCurveTo(-h - 0.46, e - 0.16, -h, e - 0.02);
  b.add(ruffle(prism(s, len - 0.2, 0.22, b.far ? 2 : Math.round(len * 1.3), b.far), 0.075, len + x), C.snow, [x, 0, z], turn);
  timberwork(b, o);
  ridge(b, o);
  for (const side of [-1, 1]) {
    const u = side * (h + 0.14), l = len / 2;
    if (front) b.icicles([x + u, e - 0.16, z - l], [x + u, e - 0.16, z + l], Math.round(len * 3.4), 0.5);
    else b.icicles([x - l, e - 0.16, z + u], [x + l, e - 0.16, z + u], Math.round(len * 3.4), 0.5);
  }
}

/** Glowing paper screen or pane with a wooden lattice, facing +z. */
function windowPane(b: Builder, x: number, y: number, z: number, w: number, h: number, cols = 3, rows = 3, color = C.amber): void {
  b.box(w + 0.16, h + 0.16, 0.08, C.dark, [x, y, z]);
  b.box(w, h, 0.06, color, [x, y, z + 0.03], undefined, { glow: 0.85 });
  for (let i = 1; i < cols; i++) b.box(0.035, h, 0.03, C.wood, [x - w / 2 + (w * i) / cols, y, z + 0.07]);
  for (let i = 1; i < rows; i++) b.box(w, 0.035, 0.03, C.wood, [x, y - h / 2 + (h * i) / rows, z + 0.07]);
  b.box(w + 0.3, 0.1, 0.2, C.wood, [x, y - h / 2 - 0.12, z + 0.06]);
  b.blob(w * 0.55, 0.07, 0.14, [x, y - h / 2 - 0.05, z + 0.08]);
}

function noren(b: Builder, x: number, y: number, z: number, color: string): void {
  b.box(1.9, 0.07, 0.07, C.dark, [x, y, z]);
  for (let i = 0; i < 4; i++) b.box(0.4, 0.7, 0.03, color, [x - 0.66 + i * 0.44, y - 0.4, z + 0.03]);
  b.add(new THREE.TorusGeometry(0.17, 0.04, 6, 16), C.white, [x, y - 0.34, z + 0.07]);
}

/** Plaster walls on a stone plinth with a dark timber frame. */
/** Drifts against the plinth hide the join with the hill. */
const drifts = (w: number, d: number): Drift[] => [
  [-w / 2 - 0.2, -d / 2 + 0.2, 1.5, 0.7, 1.3], [-w / 2 - 0.2, d / 2 - 0.2, 1.5, 0.7, 1.3],
  [w / 2 + 0.2, -d / 2 + 0.2, 1.5, 0.7, 1.3], [w / 2 + 0.2, d / 2 - 0.2, 1.5, 0.7, 1.3],
  [-w / 4, -d / 2 - 0.3, 1.8, 0.55, 1],
];

function body(b: Builder, w: number, h: number, d: number, plaster: string, posts: number): void {
  const wall = plaster === C.plaster ? {} : { surf: S.wood };
  b.box(w + 0.3, 3.6, d + 0.3, C.stoneDark, [0, -1.85, 0]);
  b.box(w, h, d, plaster, [0, h / 2, 0], undefined, wall);
  for (let i = 0; i <= posts; i++) {
    const x = -w / 2 + (w * i) / posts;
    for (const z of [-d / 2, d / 2]) b.box(0.18, h, 0.14, C.dark, [x, h / 2, z]);
  }
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 4, 0, d / 4]) b.box(0.14, h, 0.18, C.dark, [x, h / 2, z]);
  for (const y of [0.1, h - 0.08]) b.box(w + 0.16, 0.18, d + 0.16, C.dark, [0, y, 0]);
  b.box(w + 0.08, 0.9, d + 0.08, C.wood, [0, 0.5, 0]);
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.42) for (const z of [-d / 2 - 0.05, d / 2 + 0.05]) b.box(0.06, 0.86, 0.04, C.dark, [x, 0.5, z]);
}

function engawa(b: Builder, w: number, z: number): void {
  b.box(w, 0.18, 1.1, C.woodLight, [0, 0.12, z + 0.5]);
  for (let i = 0; i < 5; i++) b.box(0.13, 3, 0.13, C.dark, [-w / 2 + 0.1 + ((w - 0.2) * i) / 4, -1.45, z + 0.98]);
}

function chimney(b: Builder, x: number, y: number, z: number): [number, number, number] {
  b.box(0.6, 1.6, 0.6, C.stone, [x, y, z]);
  b.box(0.8, 0.14, 0.8, C.stoneDark, [x, y + 0.85, z]);
  b.blob(0.48, 0.2, 0.48, [x, y + 1.02, z]);
  return [x, y + 1.35, z];
}

function gable(b: Builder, half: number, base: number, top: number, z: number, color: string): void {
  b.add(prism(poly([-half, base], [half, base], [0, top]), 0.2), color, [0, 0, z]);
}

/** Gassho-zukuri: a tall thatched A with windows in the gable. */
function gassho(far: boolean): Model {
  const b = new Builder(true, far);
  body(b, 6.2, 2.5, 6.4, C.plaster, 4);
  roof(b, { half: 4.25, eave: 1.9, ridge: 7.6, len: 7.4, snow: 0.55, front: true, color: '#7a6248', thatch: true });
  for (const z of [-3.15, 3.15]) {
    gable(b, 3.55, 2.4, 7.05, z, C.plaster);
    b.box(6.2, 0.16, 0.26, C.dark, [0, 3.75, z]);
    b.box(3.6, 0.14, 0.26, C.dark, [0, 5.35, z]);
    for (const x of [-1.6, 0, 1.6]) b.box(0.13, 3 - Math.abs(x) * 0.9, 0.24, C.dark, [x, 3.9 - Math.abs(x) * 0.45, z]);
  }
  for (const x of [-1.55, -0.52, 0.52, 1.55]) windowPane(b, x, 3.05, 3.3, 0.8, 0.9, 2, 3);
  for (const x of [-0.55, 0.55]) windowPane(b, x, 4.55, 3.3, 0.8, 0.95, 2, 3);
  windowPane(b, 0, 6, 3.3, 0.6, 0.6, 2, 2);
  b.box(1.5, 2, 0.1, C.dark, [-1.4, 1.05, 3.24]);
  noren(b, -1.4, 2.1, 3.38, C.indigo);
  windowPane(b, 1.35, 1.35, 3.25, 2, 1.25, 4, 3, C.paper);
  engawa(b, 6.2, 3.1);
  return { geo: b.build(), smoke: [0, 8.6, -1.5], drifts: drifts(6.2, 6.4) };
}

/** Minka: low and wide, ridge along the front, engawa and a long row of shoji. */
function minka(far: boolean): Model {
  const b = new Builder(true, far);
  body(b, 7.4, 2.7, 5.4, C.plaster, 4);
  for (const x of [-3.7, 3.7]) b.add(prism(poly([-2.7, 2.6], [2.7, 2.6], [0, 5.5]), 0.2), C.plaster, [x, 0, 0], [0, Math.PI / 2, 0]);
  for (const x of [-3.82, 3.82]) { b.box(0.1, 0.14, 3.6, C.dark, [x, 3.5, 0]); b.box(0.12, 0.6, 0.8, C.amber, [x, 4.1, 0], undefined, { glow: 0.9 }); }
  roof(b, { half: 3.75, eave: 2.55, ridge: 5.95, len: 8.5, snow: 0.65, color: '#6d573f', thatch: true });
  for (const x of [-2.75, -0.95, 0.85]) windowPane(b, x, 1.4, 2.76, 1.55, 1.7, 3, 4, C.paper);
  b.box(1.4, 2.1, 0.08, C.dark, [2.65, 1.1, 2.73]);
  noren(b, 2.65, 2.2, 2.82, C.vermilion);
  engawa(b, 7.4, 2.6);
  for (const x of [-2.6, 2.6]) windowPane(b, x, 1.6, -2.8, 0.9, 0.8, 2, 2);
  const smoke = chimney(b, -2.4, 5.5, -1);
  return { geo: b.build(), smoke, drifts: drifts(7.4, 5.4) };
}

/** Hokkaido townhouse: two floors, a skirt roof over the shop front, lattice and noren. */
function townhouse(far: boolean): Model {
  const b = new Builder(true, far);
  body(b, 6.6, 5, 5.2, '#7d4c36', 6);
  b.box(6.4, 1.7, 5.24, C.plaster, [0, 3.9, 0]);
  for (let i = 0; i <= 6; i++) b.box(0.12, 1.8, 0.14, C.dark, [-3.2 + (i * 6.4) / 6, 3.9, 2.63]);
  roof(b, { half: 3.45, eave: 4.9, ridge: 7.4, len: 7.5, snow: 0.5 });
  for (const x of [-3.3, 3.3]) b.add(prism(poly([-2.6, 4.9], [2.6, 4.9], [0, 7.05]), 0.2), C.plaster, [x, 0, 0], [0, Math.PI / 2, 0]);
  // Skirt roof across the front.
  b.box(7.2, 0.14, 1.4, C.roof, [0, 2.75, 3.1], [0.33, 0, 0], { surf: S.tile });
  for (let x = -3.4; x <= 3.45; x += 0.68) b.box(0.1, 0.11, 1.35, C.woodLight, [x, 2.63, 3.14], [0.33, 0, 0]);
  b.add(ruffle(prism(poly([2.4, 3.3], [3.75, 2.82], [3.98, 2.9], [3.82, 3.18], [3.1, 3.45], [2.4, 3.65]), 6.9, 0.16, b.far ? 1 : 9, b.far), 0.06, 4), C.snow, [0, 0, 0], [0, -Math.PI / 2, 0]);
  b.icicles([-3.5, 2.55, 3.75], [3.5, 2.55, 3.75], 20, 0.4);
  for (const x of [-2.1, 0, 2.1]) windowPane(b, x, 4.15, 2.68, 1.35, 0.95, 4, 2);
  for (const x of [-2.2, 2.2]) {
    windowPane(b, x, 1.35, 2.66, 1.7, 1.5, 2, 1);
    for (let i = 0; i < 7; i++) b.box(0.07, 1.7, 0.07, C.dark, [x - 0.78 + i * 0.26, 1.35, 2.78]);
  }
  b.box(1.7, 2.3, 0.08, C.amber, [0, 1.15, 2.62], undefined, { glow: 0.6 });
  noren(b, 0, 2.35, 2.74, C.indigo);
  for (const x of [-1.25, 1.25]) {
    b.add(new THREE.SphereGeometry(0.24, 12, 10).scale(1, 1.35, 1), C.vermilion, [x, 2.05, 3.55], undefined, { glow: 0.7, surf: S.washi });
    b.cyl(0.14, 0.14, 0.09, C.black, [x, 2.4, 3.55]);
    b.cyl(0.14, 0.14, 0.09, C.black, [x, 1.7, 3.55]);
  }
  const smoke = chimney(b, 2.2, 6.8, -0.8);
  return { geo: b.build(), smoke, drifts: drifts(6.6, 5.2) };
}

/** Resort lodge with a glazed gable: reads as a gondola station near the village. */
function lodge(far: boolean): Model {
  const b = new Builder(true, far);
  body(b, 7.4, 2.9, 5.6, '#8a5a3c', 4);
  b.add(prism(poly([-3.7, 2.8], [3.7, 2.8], [0, 5.9]), 5.6), '#8a5a3c', [0, 0, 0], [0, 0, 0], { surf: S.wood });
  roof(b, { half: 4.3, eave: 2.55, ridge: 6.45, len: 6.6, snow: 0.55, front: true, color: '#35414f' });
  b.add(prism(poly([-2.7, 3], [2.7, 3], [0, 5.3]), 0.1), C.amber, [0, 0, 2.86], undefined, { glow: 0.75 });
  for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) b.box(0.09, 2.3 * (1 - Math.abs(x) / 2.7), 0.08, C.dark, [x, 3 + 1.15 * (1 - Math.abs(x) / 2.7), 2.94]);
  b.box(5.6, 0.14, 0.14, C.dark, [0, 3, 2.95]);
  for (const x of [-2.5, 0, 2.5]) windowPane(b, x, 1.45, 2.86, 1.9, 1.8, 3, 2, C.paper);
  b.box(3.4, 0.6, 0.12, C.indigo, [0, 2.75, 3]);
  for (let i = 0; i < 5; i++) b.add(new THREE.CircleGeometry(0.17, 12), C.white, [-1.1 + i * 0.55, 2.75, 3.08]);
  engawa(b, 7.4, 2.7);
  const smoke = chimney(b, -2.3, 5.4, -1.2);
  return { geo: b.build(), smoke, drifts: drifts(7.4, 5.6) };
}

export const houses = (far = false): Model[] => [gassho(far), minka(far), townhouse(far), lodge(far)];

/** Log cabin. Kept shallow: a lift tower can stand close behind it. */
export function cabin(far = false): Model {
  const b = new Builder(true, far);
  b.box(6, 3.6, 4.4, C.stoneDark, [0, -1.85, 0]);
  b.box(5.2, 2.6, 3.7, C.wood, [0, 1.3, 0]);
  const log = { surf: S.wood };
  for (let i = 0; i < 8; i++) {
    const y = 0.16 + i * 0.33;
    for (const z of [-1.9, 1.9]) b.cyl(0.18, 0.18, 6, i % 2 ? '#8b5a37' : C.woodLight, [0, y, z], [0, 0, Math.PI / 2], log, 9);
    for (const x of [-2.7, 2.7]) b.cyl(0.18, 0.18, 4.4, i % 2 ? C.woodLight : '#8b5a37', [x, y + 0.16, 0], [Math.PI / 2, 0, 0], log, 9);
  }
  gable(b, 2.75, 2.7, 4.7, 1.85, C.woodLight);
  gable(b, 2.75, 2.7, 4.7, -1.85, C.woodLight);
  roof(b, { half: 3.45, eave: 2.55, ridge: 5.15, len: 4.8, snow: 0.55, front: true });
  b.box(1.2, 2.05, 0.12, '#3b2417', [-1.1, 1.05, 2.06]);
  b.box(1.3, 0.16, 0.2, C.dark, [-1.1, 2.15, 2.1]);
  windowPane(b, 1.15, 1.45, 2.1, 1.5, 1.1, 2, 2);
  windowPane(b, 0, 3.45, 1.98, 0.9, 0.7, 2, 2);
  b.box(5.6, 0.16, 0.9, C.woodLight, [0, 0.05, 2.45]);
  // Skis and poles leaning by the door.
  for (const [x, col] of [[-2.25, C.vermilion], [-2.05, C.vermilion], [2.25, C.indigo], [2.45, C.indigo]] as const) b.box(0.11, 2, 0.04, col, [x, 1.05, 2.42], [-0.16, 0, 0]);
  for (let i = 0; i < 9; i++) b.cyl(0.14, 0.14, 0.9, i % 3 ? C.woodLight : C.wood, [3.05, 0.15 + Math.floor(i / 3) * 0.25, -0.9 + (i % 3) * 0.28], [0, 0, Math.PI / 2], {}, 8);
  b.blob(0.6, 0.2, 0.55, [3.05, 0.92, -0.6]);
  const smoke = chimney(b, 1.6, 4.3, -0.7);
  return { geo: b.build(), smoke, drifts: [[-2.8, 1.2, 1.2, 0.65, 1.4], [2.8, 1.2, 1.2, 0.65, 1.4], [-2.8, -1.6, 1.2, 0.6, 1.2], [2.8, -1.6, 1.2, 0.6, 1.2]] };
}

/** Stone lantern. Also used along the course. */
export function toro(b: Builder, x: number, y: number, z: number): void {
  b.cyl(0.3, 0.38, 0.22, C.stoneDark, [x, y + 0.11, z], undefined, {}, 8);
  b.cyl(0.12, 0.16, 0.95, C.stone, [x, y + 0.65, z], undefined, {}, 8);
  b.cyl(0.34, 0.22, 0.14, C.stone, [x, y + 1.18, z], undefined, {}, 6);
  b.cyl(0.21, 0.21, 0.36, C.amber, [x, y + 1.42, z], undefined, { glow: 1, surf: S.washi }, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    b.box(0.05, 0.38, 0.05, C.stoneDark, [x + Math.sin(a) * 0.22, y + 1.42, z + Math.cos(a) * 0.22]);
  }
  b.cyl(0.1, 0.5, 0.26, C.stone, [x, y + 1.73, z], undefined, {}, 6);
  b.blob(0.42, 0.18, 0.42, [x, y + 1.88, z]);
  b.blob(0.09, 0.1, 0.09, [x, y + 2.06, z], C.stone, {});
}

/** Weathered red gate. Its posts stand 3.1 either side of the middle and run deep into the snow, for a slope. */
export function torii(far = false): Model {
  const b = new Builder(true, far), red = '#b4402f', lit = { paint: 0.15, surf: S.lacquer };
  const curved = (half: number, y: number, h: number, lift: number, grow = 0): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-half - grow, y + lift);
    s.quadraticCurveTo(0, y - lift * 0.55, half + grow, y + lift);
    s.lineTo(half, y + lift + h);
    s.quadraticCurveTo(0, y - lift * 0.55 + h, -half, y + lift + h);
    return s;
  };
  for (const s of [-1, 1]) {
    b.cyl(0.21, 0.25, 6.8, red, [s * 3.1, 1.4, 0], undefined, lit, 14);
    b.cyl(0.3, 0.31, 0.7, C.black, [s * 3.1, 0.25, 0], undefined, {}, 14);
    b.cyl(0.29, 0.29, 0.16, C.black, [s * 3.1, 4.55, 0], undefined, {}, 14);
    b.box(0.16, 0.34, 0.46, C.black, [s * 2.82, 3.55, 0]);
  }
  b.box(7.3, 0.3, 0.24, red, [0, 3.55, 0], undefined, lit);
  b.box(0.36, 0.8, 0.2, red, [0, 4.1, 0], undefined, lit);
  b.add(prism(curved(3.75, 4.5, 0.3, 0.16), 0.34, 0, 1, far), red, [0, 0, 0], [0, 0, 0], lit);
  b.add(prism(curved(4.05, 4.8, 0.26, 0.24, 0.12), 0.52, 0, 1, far), C.black);
  b.add(prism(curved(3.85, 5.1, 0.26, 0.24), 0.46, 0.13, 1, far), C.snow);
  for (const [x, w] of [[-2.05, 0.95], [-0.75, 0.5], [1.5, 1.2]]) b.blob(w, 0.1, 0.16, [x, 3.7, 0]);
  b.icicles([-2.8, 3.42, 0], [-1.2, 3.42, 0], 7, 0.3);
  b.icicles([0.8, 3.42, 0], [2.4, 3.42, 0], 6, 0.25);
  // The straw rope with its folded paper.
  b.cyl(0.07, 0.07, 6, '#cbb06a', [0, 3.2, 0.2], [0, 0, Math.PI / 2], {}, 7);
  for (const x of [-1.8, 0, 1.8]) for (let i = 0; i < 3; i++) b.box(0.16, 0.18, 0.02, C.white, [x + (i % 2) * 0.1, 3.02 - i * 0.16, 0.22]);
  return { geo: b.build() };
}

/** Old wooden hall up a few stone steps. */
export function shrine(far = false): Model {
  const b = new Builder(true, far);
  b.box(5.4, 3.6, 4.6, C.stoneDark, [0, -1.6, -0.6]);
  b.box(5.6, 0.12, 4.8, C.stone, [0, 0.22, -0.6]);
  for (let i = 0; i < 5; i++) {
    b.box(2.2, 2.2, 0.45, C.stone, [0, -0.95 - i * 0.28, 1.9 + i * 0.42]);
    b.blob(0.24, 0.06, 0.2, [-0.95, 0.16 - i * 0.28, 1.9 + i * 0.42]);
    b.blob(0.24, 0.06, 0.2, [0.95, 0.16 - i * 0.28, 1.9 + i * 0.42]);
  }
  b.box(3.8, 0.5, 2.9, C.wood, [0, 0.5, -1]);
  b.box(3, 2.2, 2.2, C.woodLight, [0, 1.85, -1.1]);
  for (let x = -1.4; x <= 1.45; x += 0.35) b.box(0.06, 2.2, 0.04, C.dark, [x, 1.85, 0.02]);
  for (const x of [-1.5, -0.55, 0.55, 1.5]) b.cyl(0.11, 0.11, 2.3, C.wood, [x, 1.9, 0.06]);
  for (const x of [-1.5, 1.5]) { b.cyl(0.11, 0.11, 2.3, C.wood, [x, 1.9, -2.2]); b.cyl(0.1, 0.1, 2.4, C.wood, [x, 1.55, 0.95]); }
  b.box(3.3, 0.18, 0.18, C.wood, [0, 2.85, 0.95]);
  windowPane(b, 0, 1.7, 0.08, 0.9, 1.6, 4, 6, C.paper);
  roof(b, { half: 2.35, eave: 2.95, ridge: 4.55, len: 4.4, snow: 0.45, z: -0.6 });
  b.box(0.9, 0.5, 0.55, C.woodLight, [0, 0.75, 0.75]);
  for (const x of [-2.1, 2.1]) toro(b, x, 0.1, 1.55);
  return { geo: b.build(), drifts: [[-2.7, -0.8, 1.1, 0.6, 1.6], [2.7, -0.8, 1.1, 0.6, 1.6]] };
}

/** Snow monkey sitting chest deep: a shaggy coat round a bare pink face. */
function monkey(b: Builder, x: number, y: number, z: number, turn: number): void {
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [x + dx * Math.cos(turn) + dz * Math.sin(turn), y + dy, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  const ball = (r: number, sx: number, sy: number, sz: number, p: [number, number, number], color: string, shag = 0, w = 20, h = 14) => {
    let g: THREE.BufferGeometry = new THREE.SphereGeometry(r, b.far ? 6 : w, b.far ? 4 : h);
    g.scale(sx, sy, sz);
    if (shag && !b.far) g = ruffle(g, shag, p[0] * 7 + p[1]);
    b.add(g, color, at(...p), [0, turn, 0]);
  };
  // Pear shaped body, sloping shoulders, thick ruff.
  ball(0.34, 1, 1.1, 0.9, [0, 0.14, -0.02], C.fur, 0.028);
  ball(0.26, 1.15, 0.8, 0.85, [0, 0.42, -0.03], C.fur, 0.025);
  ball(0.235, 1.02, 0.98, 0.95, [0, 0.67, 0.01], C.fur, 0.022);
  // Bare face: heart shaped mask, muzzle, deep set eyes.
  for (const s of [-1, 1]) ball(0.085, 1, 1.05, 0.6, [s * 0.055, 0.69, 0.195], C.face, 0, 14, 10);
  ball(0.092, 1.05, 0.85, 0.75, [0, 0.605, 0.19], C.face, 0, 14, 10);
  ball(0.052, 1.2, 0.75, 0.9, [0, 0.6, 0.245], '#c96d62', 0, 10, 8);
  ball(0.05, 2.1, 0.45, 0.8, [0, 0.745, 0.205], '#b96a5c', 0, 10, 6);
  for (const s of [-1, 1]) {
    ball(0.024, 1, 1, 0.7, [s * 0.055, 0.695, 0.248], C.black, 0, 8, 6);
    ball(0.009, 1, 1, 1, [s * 0.018, 0.607, 0.293], C.black, 0, 5, 4);
    ball(0.062, 0.45, 1, 0.9, [s * 0.232, 0.69, 0], C.face, 0, 10, 8);
    ball(0.13, 0.85, 1.5, 0.9, [s * 0.29, 0.26, 0.05], C.fur, 0.02, 12, 10); // upper arm
    ball(0.085, 0.95, 0.9, 1.7, [s * 0.24, 0.13, 0.22], C.fur, 0.015, 10, 8); // forearm
  }
  ball(0.012, 5, 0.5, 1, [0, 0.573, 0.262], '#8e453f', 0, 8, 4); // mouth
  // Folded towel on the head.
  b.box(0.3, 0.07, 0.22, C.white, at(0, 0.915, 0.01), [0, turn, 0.05]);
  b.box(0.32, 0.035, 0.06, C.vermilion, at(0, 0.955, 0.01), [0, turn, 0.05]);
}

/** Rock pool with turquoise water, bathhouse behind, bamboo fence and two snow monkeys. */
export function onsen(far = false): Model {
  const b = new Builder(true, far);
  const pz = 1.3, rx = 3.5, rz = 2.5;
  b.add(new THREE.CylinderGeometry(1, 0.92, 3.6, 22).scale(rx + 0.2, 1, rz + 0.2), C.stoneDark, [0, -1.72, pz]);
  b.add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(rx, 1, rz), C.water, [0, 0.14, pz]);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 0.42 + 0.24 * Math.abs(Math.sin(i * 7.3));
    const x = Math.cos(a) * (rx + 0.15), z = pz + Math.sin(a) * (rz + 0.15);
    b.rock(r * 1.08, [x, 0.14, z], i % 3 ? C.stoneDark : C.stone);
    if (i % 3 !== 1) b.blob(r * 0.8, r * 0.34, r * 0.8, [x, 0.14 + r * 0.55, z]);
  }
  monkey(b, -1.2, -0.12, pz + 0.2, 0.5);
  monkey(b, 2.3, 0.55, pz - 1.9, -0.4);
  b.box(0.5, 0.2, 0.4, C.woodLight, [1.5, 0.5, pz + 2.5]);
  // Bathhouse.
  b.box(4.8, 3.4, 2.4, C.stoneDark, [-0.6, -1.75, -2.6]);
  b.box(4.4, 2.3, 2, C.woodLight, [-0.6, 1.1, -2.6]);
  for (let i = 0; i <= 10; i++) b.box(0.07, 2.3, 0.05, C.wood, [-2.8 + i * 0.44, 1.1, -1.58]);
  roof(b, { half: 1.7, eave: 2.2, ridge: 3.6, len: 5.2, snow: 0.45, x: -0.6, z: -2.6 });
  windowPane(b, -2, 1.35, -1.55, 0.9, 0.9, 3, 3, C.paper);
  b.box(1.1, 1.8, 0.06, C.amber, [0.4, 0.95, -1.54], undefined, { glow: 0.8 });
  noren(b, 0.4, 1.95, -1.46, C.indigo);
  // Bamboo fence round the sides.
  const stake = (x: number, z: number, i: number) => b.cyl(0.07, 0.07, 4.2, i % 4 ? C.bamboo : '#98854a', [x, -0.95 + (i % 2) * 0.05, z], undefined, {}, 6);
  for (let i = 0; i < 22; i++) for (const x of [-4.5, 4.5]) stake(x, -3.3 + i * 0.2, i);
  for (const x of [-4.5, 4.5]) { for (const y of [0.3, 0.95]) b.box(0.2, 0.08, 4.4, C.dark, [x, y, -1.2]); b.blob(0.16, 0.1, 2.2, [x, 1.22, -1.2]); }
  toro(b, 3.2, 0.1, -1.7);
  return { geo: b.build(), smoke: [0, 0.4, pz] };
}
