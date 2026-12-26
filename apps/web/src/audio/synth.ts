// Noise, thumps and echo, rendered into plain arrays.

export const SR = 32000;

export function rng(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; };
}

/** Removes DC, normalises to the peak and fades both ends so no note can click. */
export function finish(x: Float32Array, peak = 0.9, sr = SR): Float32Array {
  let px = 0, py = 0, max = 1e-9;
  for (let i = 0; i < x.length; i++) {
    py = x[i] - px + 0.996 * py;
    px = x[i];
    x[i] = py;
    max = Math.max(max, Math.abs(py));
  }
  const g = peak / max, inN = Math.round(sr * 0.0015), outN = Math.min(x.length >> 2, Math.round(sr * 0.08));
  for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / inN, (x.length - 1 - i) / outN);
  return x;
}

/** A body or a slab of snow hitting the ground: a low thump with a little grit. */
export function thud(): Float32Array {
  const out = new Float32Array(Math.round(0.6 * SR)), rand = rng(91);
  let phase = 0, lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    phase += (2 * Math.PI * (58 + 30 * Math.exp(-t / 0.02))) / SR;
    lp += 0.08 * (rand() - lp);
    out[i] = Math.min(1, t / 0.003) * Math.exp(-t / 0.058) * (Math.sin(phase) + 1.2 * lp * Math.exp(-t / 0.03));
  }
  return finish(out);
}

export type NoiseKind = 'white' | 'pink' | 'brown';
/** A seamless noise loop: the tail is folded back over the head. */
export function noise(kind: NoiseKind, seconds = 4, sr = SR): Float32Array {
  const n = Math.round(seconds * sr), fold = Math.round(sr * 0.2), x = new Float32Array(n + fold), rand = rng(kind.length * 977 + kind.charCodeAt(0));
  let b0 = 0, b1 = 0, b2 = 0, brown = 0;
  for (let i = 0; i < x.length; i++) {
    const w = rand();
    if (kind === 'white') x[i] = w * 0.5;
    else if (kind === 'pink') {
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      x[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
    } else { brown = 0.996 * brown + w * 0.045; x[i] = brown; }
  }
  const out = x.slice(0, n);
  for (let i = 0; i < fold; i++) {
    const a = i / fold;
    out[i] = x[i] * Math.sqrt(a) + x[n + i] * Math.sqrt(1 - a);
  }
  return out;
}

/** Stereo reverb tail: decorrelated noise that darkens as it dies. */
export function impulse(sr: number, seconds = 2.6): [Float32Array, Float32Array] {
  return [5, 6].map((seed) => {
    const out = new Float32Array(Math.round(sr * seconds)), rand = rng(seed * 7919);
    let lp = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length;
      lp += (0.85 - 0.7 * Math.sqrt(t)) * (rand() - lp);
      out[i] = lp * (1 - t) ** 2 * Math.exp(-3 * t) * Math.min(1, i / (sr * 0.012));
    }
    return out;
  }) as [Float32Array, Float32Array];
}
