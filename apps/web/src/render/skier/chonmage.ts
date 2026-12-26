import * as THREE from 'three';
import { BONES } from './model';

/** Part numbers, painted by gearpaint.ts, clear of the ones tools/blender/gear.py gives out: the skier's own hair with a shaved crown, the topknot, the paper cord round it. */
export const SHAVED = 70, KNOT = 71, CORD = 72;
export const HAIR = 6;
const SKIN = 5, LIT = 215;
const SKULL = { y: 1.64, z: -0.003, rx: 0.088, ry: 0.13, rz: 0.101 }; // in front it dips under the forehead, so no edge shows

/** Middle line of the knot from the back of the crown: up, over, and forward along the shaved part. y, z, half width, half height. Half as big again as a real one: the player mostly sees it from behind and far off. */
const SPINE = [
  [1.695, 0.074, 0.034, 0.03], [1.717, 0.092, 0.023, 0.022], [1.739, 0.104, 0.02, 0.02], [1.763, 0.106, 0.026, 0.021], [1.784, 0.092, 0.032, 0.021], [1.792, 0.068, 0.031, 0.019],
  [1.793, 0.04, 0.028, 0.018], [1.793, 0.012, 0.027, 0.018], [1.795, -0.014, 0.031, 0.018], [1.796, -0.04, 0.037, 0.017],
];
const CORDS = [[0.1, 0.24], [0.6, 0.67]]; // along the spine: where it is tied up, and where the fold is held down

/** Hair that lay under a hat comes out into the light and is combed smooth over the skull. As SHAVED the shader shaves it. */
export function shave(body: THREE.BufferGeometry, as = SHAVED): void {
  const meta = body.getAttribute('aMeta').array, pos = body.getAttribute('position'), nor = body.getAttribute('normal'), p = new THREE.Vector3(), n = new THREE.Vector3(), { y, z, rx, ry, rz } = SKULL;
  for (let i = 0; i < pos.count; i++) {
    if (meta[i * 4] !== HAIR && (meta[i * 4] !== SKIN || pos.getY(i) < 1.66)) continue;
    for (const k of [1, 2]) meta[i * 4 + k] = Math.max(meta[i * 4 + k], LIT);
    if (meta[i * 4] === SKIN) continue;
    meta[i * 4] = as;
    p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    const k = THREE.MathUtils.smoothstep(p.y, 1.635, 1.665), r = Math.hypot(p.x / rx, (p.y - y) / ry, (p.z - z) / rz);
    if (!k || r < 0.85) continue; // the inside of the cap stays inside
    pos.setXYZ(i, p.x * (1 + (1 / r - 1) * k), y + (p.y - y) * (1 + (1 / r - 1) * k), z + (p.z - z) * (1 + (1 / r - 1) * k));
    n.lerp(p.set(p.x / rx ** 2, (p.y - y) / ry ** 2, (p.z - z) / rz ** 2).normalize(), k).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
}

/** Goggle straps are cut to go round a hat: draw them in to the bare head. */
export function tighten(g: THREE.BufferGeometry, parts: (part: number) => boolean): void {
  const pos = g.getAttribute('position'), meta = g.getAttribute('aMeta').array;
  for (let i = 0; i < pos.count; i++) {
    if (!parts(meta[i * 4])) continue;
    const k = THREE.MathUtils.smoothstep(pos.getZ(i), -0.05, 0.01);
    pos.setX(i, pos.getX(i) * (1 - 0.13 * k)); pos.setZ(i, pos.getZ(i) * (pos.getZ(i) > 0 ? 1 - 0.13 * k : 1));
  }
}

/** The topknot, in the same layout as the baked gear. */
export function topknot(lod: number): THREE.BufferGeometry {
  const along = lod ? 12 : 64, around = lod ? 8 : 28, curve = new THREE.CatmullRomCurve3(SPINE.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const at = new THREE.Vector3(), way = new THREE.Vector3(), place: number[] = [], part: number[] = [], index: number[] = [], row = around + 1;
  for (let i = 0; i <= along; i++) {
    const t = i / along, k = t * (SPINE.length - 1), n = Math.min(SPINE.length - 2, Math.floor(k)), f = k - n, tied = CORDS.some(([a, b]) => t >= a && t <= b);
    curve.getPoint(t, at); curve.getTangent(t, way);
    const wide = THREE.MathUtils.lerp(SPINE[n][2], SPINE[n + 1][2], f) + (tied ? 0.0025 : 0), high = THREE.MathUtils.lerp(SPINE[n][3], SPINE[n + 1][3], f) + (tied ? 0.0025 : 0);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2, up = Math.sin(a) * high;
      place.push(Math.cos(a) * wide, at.y - way.z * up, at.z + way.y * up); part.push(tied ? CORD : KNOT);
      if (i < along && j < around) { const o = i * row + j; index.push(o, o + 1, o + row, o + 1, o + row + 1, o + row); }
    }
  }
  const last = along * row, tip = place.length / 3; // the cut end, a flat brush
  place.push(0, at.y, at.z); part.push(KNOT);
  for (let j = 0; j < around; j++) index.push(last + j, last + j + 1, tip);
  return pack(place, part, index, 'head', LIT);
}

/** Bare points and triangles in the same layout as the baked gear, all on one bone. `open` is how much light reaches them, 0 to 255. */
export function pack(place: number[], part: number[], index: number[], on: string, open: number): THREE.BufferGeometry {
  const all = part.length, meta = new Uint8Array(all * 4), skin = new Uint8Array(all * 4), weight = new Uint8Array(all * 4), tangent = new Float32Array(all * 4), bone = BONES.indexOf(on);
  for (let i = 0; i < all; i++) { meta.set([part[i], open, open, 0], i * 4); skin[i * 4] = bone; weight[i * 4] = 255; tangent[i * 4] = tangent[i * 4 + 3] = 1; }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(Uint16Array.from(index), 1));
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(place), 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(all * 2), 2));
  g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.setAttribute('tangent', new THREE.BufferAttribute(tangent, 4));
  g.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(all * 3), 3));
  return g;
}
