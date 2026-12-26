// The recorded one-shots behind the effects: one file, cut into slots of equal length. Order as in tools/music/render.mjs.
export const SLOT = 1.5;
export type Shot = 'bell' | 'piano' | 'crash' | 'snare' | 'kick';

const ORDER: [Shot, number][] = [
  ...[84, 91, 96, 103, 108].map((m): [Shot, number] => ['bell', m]),
  ...[60, 64, 67, 71, 74, 78, 81, 85, 88, 92].map((m): [Shot, number] => ['piano', m]),
  ['crash', 0], ['snare', 0], ['kick', 0],
];

/** Where the nearest recording of a note starts, and how fast to play it. */
export function shotFor(shot: Shot, midi: number): { offset: number; rate: number } {
  let best = -1;
  ORDER.forEach(([name, m], i) => { if (name === shot && (best < 0 || Math.abs(m - midi) < Math.abs(ORDER[best][1] - midi))) best = i; });
  return { offset: best * SLOT, rate: 2 ** ((midi - ORDER[best][1]) / 12) };
}
