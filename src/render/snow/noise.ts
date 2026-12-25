import * as THREE from 'three';
import { hash } from '../../core/math';

const N = 256;
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** RG slope of the first height times `steep`, B first height, A second height, both 0..1. Mipmaps make it fade out by itself with distance. */
function pack(h: Float32Array, h2: Float32Array, steep: number): THREE.DataTexture {
  const d = new Uint8Array(N * N * 4), at = (i: number, j: number) => h[((j + N) % N) * N + ((i + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x;
    d[o * 4] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * steep);
    d[o * 4 + 1] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * steep);
    d[o * 4 + 2] = byte(h[o]); d[o * 4 + 3] = byte(h2[o]);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Tiling heap of rounded lumps, one or none per cell, the tallest wins. */
function lumps(out: Float32Array, cells: number, share: number, amp: number, seed: number): void {
  const f = cells / N, w = (i: number) => (i + cells) % cells;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x * f, py = y * f, xi = Math.floor(px), yi = Math.floor(py);
    let top = 0;
    for (let j = yi - 1; j <= yi + 1; j++) for (let i = xi - 1; i <= xi + 1; i++) {
      const a = w(i), b = w(j), size = hash(a, b, seed);
      if (size > share) continue;
      const r = 0.35 + 0.6 * hash(a, b, seed + 1), d2 = ((px - i - hash(a, b, seed + 2)) ** 2 + (py - j - hash(a, b, seed + 3)) ** 2) / (r * r);
      if (d2 < 1) top = Math.max(top, Math.sqrt(1 - d2) * r);
    }
    out[y * N + x] += top * amp;
  }
}

export type SnowNoise = ReturnType<typeof snowNoise>;
/** `waves`: fractal noise for drifts. `grain`: packed crystals, with loose clods in A. */
export function snowNoise() {
  const crystals = new Float32Array(N * N), clods = new Float32Array(N * N);
  lumps(crystals, 26, 0.8, 0.45, 40); lumps(crystals, 61, 0.9, 0.3, 50); lumps(clods, 18, 0.45, 1, 60);
  const t = { waves: waves(), grain: pack(crystals, clods, 2) };
  return { ...t, dispose() { t.waves.dispose(); t.grain.dispose(); } };
}

function waves(): THREE.DataTexture {
  const h = new Float32Array(N * N), h2 = new Float32Array(N * N);
  const add = (out: Float32Array, cells: number, amp: number, seed: number) => {
    const f = cells / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x * f, py = y * f, xi = Math.floor(px), yi = Math.floor(py), u = px - xi, v = py - yi;
      const a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10), w = (i: number) => i % cells;
      const p = hash(w(xi), w(yi), seed), q = hash(w(xi + 1), w(yi), seed), r = hash(w(xi), w(yi + 1), seed), s = hash(w(xi + 1), w(yi + 1), seed);
      out[y * N + x] += amp * ((p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b - 0.5);
    }
  };
  [4, 8, 16, 32, 64].forEach((c, i) => { add(h, c, 0.5 ** (i * 0.95), i); add(h2, c, 0.5 ** i, i + 20); });
  return pack(h.map((v) => 0.5 + v * 0.6), h2.map((v) => 0.5 + v * 0.6), 4 / 0.6);
}
