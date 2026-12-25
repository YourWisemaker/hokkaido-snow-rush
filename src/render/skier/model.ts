import * as THREE from 'three';
import data from '../../assets/skier.bin?url&inline';

/** Baked by tools/blender/skier.py. Inlined, so it is ready before the first frame and needs no request. */
type P3 = [number, number, number];
interface Header {
  bones: string[]; joints: Record<string, P3>; flex: Record<'hip' | 'knee' | 'elbow' | 'waist', number>;
  map: number; maps: [number, number]; lods: { v: number; i: number; cloth: number; lo: number[]; hi: number[] }[];
}

const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const headLen = new DataView(bytes.buffer).getUint32(0, true);
const head: Header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + headLen)));
export const BONES = head.bones;
export const PIVOT = head.joints;
/** Joint angles of the baked tuck, in radians away from the bind pose. */
export const TUCK = head.flex;
const TUCK_REACH = 0.08; // metres the tuck may move cloth, as packed by skier.py

let at = 4 + headLen;
const take = (n: number) => { const b = bytes.slice(at, at + n); at += n; return b; };
const align = () => { at += -at & 3; };

/** [near, far] geometry, shared by every figure for the life of the page. Eight vertex buffers, the most WebGPU promises. */
export const LODS = head.lods.map(({ v, i, cloth, lo, hi }) => {
  const g = new THREE.BufferGeometry();
  const signed = (n: number, size: number, scale = 1) => { const out = new Float32Array(v * size), b = new Int8Array(take(n * size).buffer); for (let k = 0; k < b.length; k++) out[k] = (b[k] / 127) * scale; return out; };
  const q = new Uint16Array(take(v * 6).buffer), pos = new Float32Array(v * 3), uv = new Float32Array(v * 2);
  for (let k = 0; k < pos.length; k++) pos[k] = lo[k % 3] + (q[k] / 65535) * (hi[k % 3] - lo[k % 3]);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(take(i * 2).buffer), 1));
  new Uint16Array(take(cloth * 4).buffer).forEach((n, k) => { uv[k] = n / 65535; });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(signed(v, 3), 3));
  const meta = take(v * 4); // part, occlusion standing, occlusion in a tuck, is it simulated cloth
  for (let k = 0; k < cloth; k++) meta[k * 4 + 3] = 255;
  g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(take(v * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(take(v * 4), 4, true));
  const tangent = signed(cloth, 4);
  for (let k = cloth * 4; k < tangent.length; k += 4) { tangent[k] = 1; tangent[k + 3] = 1; }
  g.setAttribute('tangent', new THREE.BufferAttribute(tangent, 4));
  g.setAttribute('aTuck', new THREE.BufferAttribute(signed(cloth, 3, TUCK_REACH), 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 3);
  align();
  return g;
});

export const clothMap = (fill: number) => {
  const t = new THREE.DataTexture(new Uint8Array(head.map * head.map * 4).fill(fill), head.map, head.map);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};
/** rg = fold normal standing, ba = fold normal in a tuck. */
export const FOLDS = clothMap(128);
/** r = occlusion standing, g = occlusion in a tuck. */
export const SHADE = clothMap(255);

/** The maps are stored as one tall grey picture each, so nothing is lost to colour subsampling. Plain cloth shows until they are decoded. */
export async function decode(file: Uint8Array<ArrayBuffer>, planes: number, into: THREE.DataTexture): Promise<void> {
  const img = await createImageBitmap(new Blob([file], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const g = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, img.width, img.height).data, out = into.image.data as Uint8Array, n = into.image.width * into.image.height;
  for (let c = 0; c < planes; c++) for (let k = 0; k < n; k++) out[k * 4 + c] = px[(c * n + k) * 4];
  into.needsUpdate = true;
}
const files = head.maps.map((n) => { const f = take(n); align(); return f; });
if (typeof OffscreenCanvas !== 'undefined') { void decode(files[0], 4, FOLDS); void decode(files[1], 2, SHADE); }
