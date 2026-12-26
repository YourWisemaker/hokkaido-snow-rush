import { beforeEach, expect, it } from 'vitest';
import { draw, PITY, POOL, PULL_COST, RATES } from '../src/config/gacha';
import { GEAR } from '../src/config/gear';
import { buy, parseProfile, poolComplete, profile, pull } from '../src/state/profile';

/** Small seeded generator, so a failure repeats. */
const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
beforeEach(() => profile.set(parseProfile(null)));

it('gives what the published rates say', () => {
  const rand = seeded(1), n = { r: 0, sr: 0, ssr: 0 };
  for (let i = 0; i < 40000; i++) n[draw(1, 0, [], rand).pulled[0].item.rarity]++;
  for (const k of ['r', 'sr', 'ssr'] as const) expect(Math.abs(n[k] / 400 - RATES[k])).toBeLessThan(0.7);
});
it('keeps its promises on the worst luck', () => {
  const ten = draw(10, 0, [], () => 0.999).pulled;
  expect(ten.map((x) => x.item.rarity)).toEqual([...Array(9).fill('r'), 'sr']);
  expect(draw(1, PITY - 2, [], () => 0.999)).toMatchObject({ pity: PITY - 1 });
  const last = draw(1, PITY - 1, [], () => 0.999);
  expect(last.pulled[0].item.rarity).toBe('ssr');
  expect(last.pity).toBe(0);
});
it('never repeats an SSR while one is missing', () => {
  let owned: string[] = [];
  for (let i = 0; i < POOL.filter((g) => g.rarity === 'ssr').length; i++) { const { item, isNew } = draw(1, PITY - 1, owned, () => 0).pulled[0]; expect(isNew).toBe(true); owned = [...owned, item.id]; }
  expect(draw(1, PITY - 1, owned, () => 0).pulled[0].refund).toBeGreaterThan(0);
});
it('charges once, saves the result and stops when all is owned', () => {
  expect(pull(1)).toBeNull();
  profile.set({ coins: PULL_COST[10] });
  const got = pull(10, seeded(3))!, p = profile.get();
  expect(p.coins).toBe(got.reduce((s, x) => s + x.refund, 0));
  expect(got.every((x) => p.owned.includes(x.item.id))).toBe(true);
  expect(parseProfile(JSON.stringify(p))).toEqual(p);
  profile.set({ coins: 1e6, owned: [...p.owned, ...POOL.map((g) => g.id)] });
  expect(poolComplete(profile.get())).toBe(true);
  expect(pull(10)).toBeNull();
});
it('sells R outfits but never SR or SSR', () => {
  profile.set({ coins: 1e6 });
  for (const g of GEAR.filter((x) => x.rarity)) expect(buy(g.id)).toBe(g.rarity === 'r');
});
it('has the costumes as SSR, never for sale', () => {
  const costumes = GEAR.filter((g) => g.costume && !g.challenge);
  expect(costumes.map((g) => g.costume).sort()).toEqual(['attus', 'drifter', 'haori', 'kaparamip', 'reindeer', 'ruunpe', 'samurai', 'santa']);
  for (const g of costumes) expect([g.rarity, g.price, g.challenge]).toEqual(['ssr', 0, undefined]);
});
