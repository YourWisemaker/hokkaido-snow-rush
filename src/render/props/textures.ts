import * as THREE from 'three';
import { hash } from '../../core/math';

/** Surface ids. Each of the first LAYERS is also a layer of the surface texture. */
export const S = { paint: 0, wood: 1, lacquer: 2, plaster: 3, tile: 4, thatch: 5, ashlar: 6, rock: 7, steel: 8, washi: 9, cloth: 10, snow: 11, water: 12, fur: 13, glass: 14, ice: 15 } as const;
const LAYERS = 14;
/** Metres one texture repeat covers, per surface. */
export const TILE = [2, 1.6, 2, 2.4, 1.2, 1.4, 2.4, 1.5, 1.5, 0.5, 0.4, 1.6, 3, 0.35, 1, 1];

const SIZE = 256;
const fade = (t: number) => t * t * (3 - 2 * t);
/** Value noise that tiles over u, v in 0..1 with fx by fy cells, result 0..1. */
function noise(u: number, v: number, fx: number, fy: number, seed: number): number {
  const x = u * fx, y = v * fy, ix = Math.floor(x), iy = Math.floor(y), tx = fade(x - ix), ty = fade(y - iy);
  const at = (i: number, j: number) => hash(((i % fx) + fx) % fx, ((j % fy) + fy) % fy, seed);
  const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
  return a + (b - a) * ty;
}
const fbm = (u: number, v: number, f: number, seed: number) => noise(u, v, f, f, seed) * 0.55 + noise(u, v, f * 2, f * 2, seed + 1) * 0.3 + noise(u, v, f * 4, f * 4, seed + 2) * 0.15;
const edge = (t: number, w: number) => Math.max(0, 1 - Math.min(t, 1 - t) / w); // 1 on a cell border, 0 inside

/** [albedo factor (1 = the part's colour), height, roughness] at u, v. */
type Layer = (u: number, v: number) => [number, number, number];
const LAYER: Layer[] = [
  (u, v) => { const n = fbm(u, v, 8, 3); return [0.93 + n * 0.14, n * 0.3, 0.7]; },
  // Weathered planks: grain along u, knots, open seams, silvered patches.
  (u, v) => {
    const p = Math.floor(v * 4), t = v * 4 - p, warp = fbm(u, v, 4, 11) * 3 + noise(u, v, 2, 16, 12) * 1.5;
    const kx = hash(p, 1, 5), d = Math.hypot(((u - kx + 1.5) % 1 - 0.5) * 7, (t - 0.3 - hash(p, 2, 5) * 0.4) * 2.2);
    const knot = Math.max(0, 1 - d), ring = Math.max(0, 1 - Math.abs(d - 1.1) * 2);
    const grain = Math.sin((t * 6 + warp + ring * 0.6) * Math.PI * 2) * 0.5 + 0.5, fine = noise(u, v, 6, 128, 13), seam = edge(t, 0.06);
    const a = 0.82 + hash(p, 3, 5) * 0.34 + (grain - 0.5) * 0.3 + (fine - 0.5) * 0.3 + (fbm(u, v, 3, 14) - 0.5) * 0.5 - knot * 0.55 - seam * 0.55;
    return [a, grain * 0.25 + fine * 0.2 - seam * 1.4 - knot * 0.2, 0.72 + seam * 0.2];
  },
  // Lacquer: soft gloss, brush streaks and chips down to the wood.
  (u, v) => {
    const chip = fbm(u, v, 10, 21) + noise(u, v, 3, 3, 22) * 0.35 > 1.02;
    const streak = noise(u, v, 4, 64, 23);
    return chip ? [0.12, -0.7 + noise(u, v, 64, 64, 24) * 0.3, 0.85] : [0.94 + streak * 0.08 + fbm(u, v, 5, 25) * 0.08, streak * 0.12, 0.24 + fbm(u, v, 12, 26) * 0.2];
  },
  (u, v) => { const n = fbm(u, v, 4, 31), g = noise(u, v, 96, 96, 32), stain = Math.max(0, fbm(u, v, 3, 33) - 0.55); return [1.03 + (n - 0.5) * 0.2 - stain * 0.6 + (g - 0.5) * 0.08, g * 0.5 + n * 0.8, 0.94]; },
  // Kawara tiles: rounded columns, overlapping rows.
  (u, v) => {
    const row = v * 4, t = row - Math.floor(row), col = Math.sin(u * 6 * Math.PI * 2), lap = edge(t, 0.12);
    return [0.9 + col * 0.18 - lap * 0.4 + hash(Math.floor(u * 6), Math.floor(row), 41) * 0.25, col * 1.2 + t * 1.5 - lap, 0.45 + fbm(u, v, 16, 42) * 0.25];
  },
  // Thatch: bundled straw running down the slope.
  (u, v) => {
    const s = noise(u + noise(u, v, 8, 8, 51) * 0.02, v, 90, 7, 52), row = v * 4, t = row - Math.floor(row), clump = fbm(u, v, 8, 53);
    return [0.45 + s * 0.85 + (clump - 0.5) * 0.5 - edge(t, 0.1) * 0.25, s * 2 + clump + t, 1];
  },
  // Cut stone blocks with mortar.
  (u, v) => {
    const row = Math.floor(v * 6), x = u * 4 + (row % 2) * 0.5 + hash(row, 4, 61) * 0.3, m = Math.max(edge(x - Math.floor(x), 0.035), edge(v * 6 - row, 0.07));
    const n = fbm(u, v, 12, 62);
    return [0.75 + hash(Math.floor(x) % 4, row, 63) * 0.5 + (n - 0.5) * 0.45 + m * 0.2, n * 1.4 - m * 1.8, 0.9];
  },
  (u, v) => {
    const n = fbm(u, v, 4, 71), crack = Math.max(0, 1 - Math.abs(fbm(u, v, 5, 72) - 0.5) * 22), lichen = Math.max(0, fbm(u, v, 9, 73) - 0.6);
    return [0.55 + n * 0.9 - crack * 0.35 + lichen * 1.4, n * 3 + noise(u, v, 48, 48, 74) * 0.6 - crack, 0.88];
  },
  (u, v) => { const n = fbm(u, v, 6, 81), drip = Math.max(0, noise(u, v, 24, 2, 82) * fbm(u, v, 6, 83) - 0.38); return [0.94 + n * 0.14 - drip * 0.9, n * 0.15, 0.42 + drip * 1.2 + n * 0.1]; },
  // Washi: long fibres in a cloudy sheet.
  (u, v) => { const f = noise(u, v, 12, 96, 91), g = noise(u, v, 96, 12, 92), c = fbm(u, v, 6, 93); return [0.8 + c * 0.3 + (f - 0.5) * 0.2 + (g - 0.5) * 0.14, (f + g) * 0.3, 0.9]; },
  (u, v) => { const w = Math.sin(u * 48 * Math.PI) * Math.sin(v * 48 * Math.PI), n = fbm(u, v, 6, 101); return [0.92 + w * 0.07 + (n - 0.5) * 0.25, w * 0.4 + n, 0.86]; },
  (u, v) => { const n = fbm(u, v, 5, 111), g = noise(u, v, 128, 128, 112); return [1 + (g - 0.5) * 0.035, n * 3.5 + g * 0.35, 0.82]; },
  (u, v) => [1, fbm(u, v, 5, 121) * 5, 0.06],
  // Winter coat: clumps of guard hairs hanging down.
  (u, v) => { const hair = noise(u + noise(u, v, 16, 16, 131) * 0.03, v, 80, 14, 132), tuft = fbm(u, v, 10, 133); return [0.55 + hair * 0.65 + (tuft - 0.5) * 0.6, hair * 2 + tuft * 1.5, 0.95]; },
];

let cache: Uint8Array<ArrayBuffer> | undefined;
/** R = albedo / 2, GB = tangent space normal, A = roughness. Baked once, a new texture per build. */
export function surfaceTexture(): THREE.DataArrayTexture {
  if (!cache) {
    cache = new Uint8Array(SIZE * SIZE * 4 * LAYERS);
    const h = new Float32Array(SIZE * SIZE);
    for (let l = 0; l < LAYERS; l++) {
      const at = SIZE * SIZE * 4 * l;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const [a, height, rough] = LAYER[l](x / SIZE, y / SIZE), i = at + (y * SIZE + x) * 4;
        h[y * SIZE + x] = height;
        cache[i] = Math.max(0, Math.min(255, a * 127.5)); cache[i + 3] = Math.min(255, rough * 255);
      }
      const get = (x: number, y: number) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const nx = (get(x - 1, y) - get(x + 1, y)) * 0.9, ny = (get(x, y - 1) - get(x, y + 1)) * 0.9, k = 127.5 / Math.hypot(nx, ny, 1), i = at + (y * SIZE + x) * 4;
        cache[i + 1] = 127.5 + nx * k; cache[i + 2] = 127.5 + ny * k;
      }
    }
  }
  const t = new THREE.DataArrayTexture(cache, SIZE, SIZE, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Relief of one struck face: white is high. */
function coinHeight(big: boolean): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true })!, m = SIZE / 2;
  const grey = (v: number) => `rgb(${v},${v},${v})`;
  const ring = (r: number, w: number, v: number) => { g.strokeStyle = grey(v); g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke(); };
  g.fillStyle = grey(90); g.fillRect(0, 0, SIZE, SIZE);
  g.filter = 'blur(1.2px)';
  ring(m - 9, 18, 230);
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; g.fillStyle = grey(200); g.beginPath(); g.arc(m + Math.cos(a) * (m - 25), m + Math.sin(a) * (m - 25), 3.2, 0, 7); g.fill(); }
  g.fillStyle = grey(235); g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (s: string, x: number, y: number, size: number) => { g.font = `700 ${size}px "Shippori Mincho", "Hiragino Mincho ProN", serif`; g.fillText(s, x, y); };
  if (big) {
    ring(58, 7, 200); // frame of the square hole's field
    // No denominations on either face: what a coin pays is the sim's business.
    text('日', m, 45, 34); text('本', m, m * 2 - 45, 34); text('北', 44, m, 34); text('雪', m * 2 - 44, m, 34);
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.ellipse(m + x * 56, m + y * 56, 17, 7, (x * y * Math.PI) / 4, 0, 7); g.fill(); }
  } else {
    text('¥', m, m + 4, 150);
    text('日本国', m, 46, 26); text('北海道', m, m * 2 - 44, 26);
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(m + side * (72 - Math.abs(i - 2) * 3), m - 44 + i * 22, 13, 5, side * (0.9 - i * 0.22), 0, 7); g.fill(); }
  }
  return g.getImageData(0, 0, SIZE, SIZE).data;
}

/** Layer 0 = 100 yen, 1 = 500 yen. R = height, GB = normal. */
export function coinTexture(): THREE.DataArrayTexture {
  const out = new Uint8Array(SIZE * SIZE * 8);
  [false, true].forEach((big, l) => {
    const px = coinHeight(big), at = SIZE * SIZE * 4 * l;
    const get = (x: number, y: number) => px[(Math.max(0, Math.min(SIZE - 1, y)) * SIZE + Math.max(0, Math.min(SIZE - 1, x))) * 4] / 255;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      // Canvas rows run downwards, texture v runs upwards.
      const i = at + ((SIZE - 1 - y) * SIZE + x) * 4;
      const nx = (get(x - 2, y) - get(x + 2, y)) * 1.6, ny = (get(x, y + 2) - get(x, y - 2)) * 1.6, k = 127.5 / Math.hypot(nx, ny, 1);
      out[i] = get(x, y) * 255; out[i + 1] = 127.5 + nx * k; out[i + 2] = 127.5 + ny * k; out[i + 3] = 255;
    }
  });
  const t = new THREE.DataArrayTexture(out, SIZE, SIZE, 2);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
