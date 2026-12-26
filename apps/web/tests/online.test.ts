import { expect, it } from 'vitest';
import { bestsOf, NO_RACES, parseOnline, REGIONS } from '../src/net/online';

it('knows the regions of the world, each once', () => {
  const ids = REGIONS.map((r) => r.id);
  for (const id of ['JP', 'ID', 'US', 'TW', 'GB', 'BR']) expect(ids).toContain(id);
  for (const id of ['EU', 'ZZ', 'SU', 'UK', 'XX']) expect(ids).not.toContain(id);
  expect(ids.length).toBeGreaterThan(200);
  expect(new Set(REGIONS.map((r) => r.name)).size).toBe(ids.length);
});
it('sends the highest score and the shortest time of each mountain', () => {
  const run = (loc: 'hirafu' | 'teine', score: number) => ({ name: 'A', loc, score, distance: 1, topSpeed: 1, at: 1 }), race = (time: number) => ({ name: 'A', loc: 'hirafu' as const, time, place: 1, of: 1, at: 1 });
  expect(bestsOf({ leaderboard: [run('hirafu', 5), run('hirafu', 9.4), run('teine', 0)], races: [race(91.25), race(80.5)] }))
    .toEqual([{ loc: 'hirafu', kind: 'score', value: 9 }, { loc: 'hirafu', kind: 'time', value: 80500 }]);
});
it('survives garbage', () => {
  for (const raw of [null, 'x{', '{"token":5,"country":"mars"}']) expect(parseOnline(raw)).toEqual({ token: null, country: null, guessed: false, moved: false, google: false, uid: null, btc: 0, code: false, tally: NO_RACES });
});
