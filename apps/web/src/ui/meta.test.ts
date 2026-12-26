import { expect, it } from 'vitest';
import { GEAR } from '../config/gear';
import { LOCATION_IDS } from '@snow/sim/locations';
import { LINES } from '../config/yukiLines';
import { parseProfile } from '../state/profile';
import { difficulty, levelOf, news, parseUi, rankOf, rarity } from './meta';

it('levels up from saved data only', () => {
  const p = parseProfile(null);
  expect(levelOf(p)).toMatchObject({ level: 1, into: 0, need: 200 });
  expect(levelOf({ ...p, runs: 2 })).toMatchObject({ level: 2, into: 0, need: 400 });
  expect(levelOf({ ...p, runs: 5 })).toMatchObject({ level: 2, into: 300 });
  expect(levelOf({ ...p, runs: 6 })).toMatchObject({ level: 3, into: 0, en: 'Cruiser' });
});
it('grades gear, scores and hills', () => {
  expect(GEAR.filter((g) => g.slot === 'skis').map(rarity)).toEqual([2, 2, 2, 2, 3, 3, 3, 4, 5, 5, 5]);
  expect(['fit-classic', 'fit-matsuri', 'fit-ninja', 'fit-aurora'].map((id) => rarity(GEAR.find((g) => g.id === id)!))).toEqual([2, 3, 4, 5]);
  expect([0, 2000, 5000, 10000].map(rankOf)).toEqual(['C', 'B', 'A', 'S']);
  expect(LOCATION_IDS.map(difficulty)).toEqual([2, 3, 4, 4, 5]);
});
it('flags only what is new, and survives a bad save', () => {
  const p = parseProfile(null);
  expect(news.shop(p)).toEqual([]);
  expect(news.shop({ ...p, coins: 1300 })).toEqual(['hat-indigo', 'hat-matcha', 'hat-yuzu', 'hat-sumi', 'hat-gyunyu', 'hat-melon']);
  expect(parseUi('{"seen":[1,"a"],"calm":"x","mode":"hard"}')).toEqual({ seen: ['a'], calm: false, mode: null });
  for (const raw of ['nope', 'null', null]) expect(parseUi(raw)).toEqual({ seen: [], calm: false, mode: null });
});
it('Yuki has something to say about every pair of skis, or the shop breaks', () => {
  for (const g of GEAR.filter((x) => x.slot === 'skis')) expect(LINES).toHaveProperty(g.id);
});
