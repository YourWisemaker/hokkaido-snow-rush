import * as THREE from 'three';
import atlasUrl from '../../assets/forest.webp?url&inline';
import rocksMesh from '../../assets/forest-rocks.bin?url&inline';
import rocksUrl from '../../assets/forest-rocks.webp?url&inline';
import { hash, rng } from '../../core/math';

/** Fir fronds and birch sprays baked by tools/blender/forest.py. Top row first, so v runs downwards. */
export const ATLAS_SIZE = 1024;
export type Tile = readonly [x0: number, y0: number, x1: number, y1: number];
export const HEAVY: Tile = [1, 1, 511, 255], MEDIUM: Tile = [1, 257, 511, 511], BARE: Tile = [1, 513, 511, 767];
export const SIDE: readonly Tile[] = [[1, 769, 511, 895], [1, 897, 511, 1023]];
export const SPRAY: readonly Tile[] = [[513, 1, 1023, 511], [513, 513, 1023, 1023]];

const inlined = (url: string) => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
/** Decoded before the game starts, so the first frame already has its trees. Shared by every run, never disposed. */
async function baked(url: string): Promise<THREE.Texture> {
  const t = new THREE.Texture(await createImageBitmap(new Blob([inlined(url)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  t.flipY = false; t.generateMipmaps = true; t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
export const [atlas, rockSkin] = await Promise.all([baked(atlasUrl), baked(rocksUrl)]);

/** Boulders from tools/blender/forest_rocks.py. Five floats a vertex: position, then where it sits in `rockSkin`. */
export const BOULDERS: { verts: Float32Array; index: Uint16Array }[] = [];
const raw = inlined(rocksMesh).buffer;
for (let at = 0; at < raw.byteLength;) {
  const [v, i] = new Uint32Array(raw, at, 2);
  BOULDERS.push({ verts: new Float32Array(raw, at + 8, v * 5), index: new Uint16Array(raw, at + 8 + v * 20, i) });
  at += 8 + v * 20 + Math.ceil(i / 2) * 4;
}

const N = 256;
/** Tiling noise: `p` cells across the tile. */
function value(x: number, y: number, p: number, seed: number): number {
  const u = (x / N) * p, v = (y / N) * p, i = Math.floor(u), j = Math.floor(v);
  const s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
  const h = (m: number, n: number) => hash((i + m) % p, (j + n) % p, seed);
  return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
}
const fbm = (x: number, y: number, p: number, seed: number) =>
  value(x, y, p, seed) * 0.5 + value(x, y, p * 2, seed + 1) * 0.27 + value(x, y, p * 4, seed + 2) * 0.15 + value(x, y, p * 8, seed + 3) * 0.08;

/** Tiling surface detail. R soft relief, G rock joints (0 in the crack), B fine crumbs, A birch marks (1 = dark). */
function grainData(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * 4), P = 6, r = rng(700);
  const site = (i: number, j: number) => { const a = (i + P) % P, b = (j + P) % P; return [i + 0.15 + 0.7 * hash(a, b, 21), j + 0.15 + 0.7 * hash(a, b, 22)]; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * P + fbm(x, y, 5, 31) * 0.9, v = (y / N) * P + fbm(x, y, 5, 41) * 0.5;
    let near = 9, next = 9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const [sx, sy] = site(Math.floor(u) + i, Math.floor(v) + j), d = Math.hypot(sx - u, sy - v);
      if (d < near) { next = near; near = d; } else if (d < next) next = d;
    }
    const k = (y * N + x) * 4;
    out[k] = fbm(x, y, 4, 1) * 255;
    out[k + 1] = Math.min(1, (next - near) * 5) * 255;
    out[k + 2] = (value(x, y, 32, 51) * 0.6 + value(x, y, 64, 52) * 0.4) * 255;
  }
  // Birch: one turn of the trunk across, two metres up. Fine cross-grain dashes, a few eyes where limbs were shed.
  const mark = (cx: number, cy: number, w: number, h: number, dark: number) => {
    for (let y = Math.floor(cy - h); y <= cy + h; y++) for (let x = Math.floor(cx - w); x <= cx + w; x++) {
      const d = Math.hypot((x - cx) / w, (y - cy) / h) + (hash((x + N) % N, (y + N) % N, 61) - 0.5) * 0.4;
      const k = (((y + N) % N) * N + ((x + N) % N)) * 4 + 3;
      if (d < 1) out[k] = Math.max(out[k], dark * Math.min(1, (1 - d) * 2.5) * 255);
    }
  };
  for (let i = 0; i < 120; i++) mark(r() * N, r() * N, 6 + r() * r() * 46, 0.8 + r() * 1.3, 0.35 + r() * 0.55);
  for (let i = 0; i < 5; i++) {
    const x = r() * N, y = ((i + r() * 0.7) / 5) * N;
    mark(x, y, 15 + r() * 12, 3.5 + r() * 3, 1);
    for (const s of [-1, 1]) for (let q = 1; q < 14; q++) mark(x + s * q * 3, y + q * 0.75, 4, 1.4, 0.95 - q * 0.05); // the dark brow under each eye
  }
  return out;
}
const data = grainData();
/** Slopes of the two snow channels, so snow gets clean normals: RG of the soft relief, BA of the crumbs. 0.5 is flat. */
function slopeData(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * 4), at = (x: number, y: number, c: number) => data[(((y + N) % N) * N + ((x + N) % N)) * 4 + c];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) [[0, 5], [2, 0.6]].forEach(([c, k], i) => {
    const o = (y * N + x) * 4 + i * 2;
    out[o] = 127.5 + (at(x + 1, y, c) - at(x - 1, y, c)) * k; out[o + 1] = 127.5 + (at(x, y + 1, c) - at(x, y - 1, c)) * k;
  });
  return out;
}
const tiling = (d: Uint8Array<ArrayBuffer>) => {
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 4;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
};
export const grain = tiling(data), slopes = tiling(slopeData());
