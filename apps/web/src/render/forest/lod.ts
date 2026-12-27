/** Distance bands [start, end] in metres over which one level hands over to the next, and the last one dithers out. */
export interface Bands { near: [number, number]; mid: [number, number]; end: [number, number] }
/** Slack for how far the camera may move before trees are bucketed again. */
export const MARGIN = 4;

/** `trees` is how thick the forest is, 1.1 on an ordinary hill. A thicker one turns into pictures sooner, so that every map draws about as much. reach: how much sooner still on a computer without a graphics card. */
export function bands(tier: 'low' | 'medium' | 'high', view: number, trees = 1.1, reach = 1): Bands {
  const k = tier === 'high' ? 1 : tier === 'medium' ? 0.85 : 0.65 * reach, far = k * Math.min(1, 1.1 / trees);
  return { near: [36 * k, 43 * k], mid: [165 * far, 190 * far], end: [view - 120, view - 20] };
}

/** Which levels need this tree: bit 1 near, bit 2 mid, bit 4 far. Both bits are set across a crossfade. */
export function lodMask(d: number, b: Bands): number {
  if (d > b.end[1] + MARGIN) return 0;
  return (d < b.near[1] + MARGIN ? 1 : 0) | (d > b.near[0] - MARGIN && d < b.mid[1] + MARGIN ? 2 : 0) | (d > b.mid[0] - MARGIN ? 4 : 0);
}
