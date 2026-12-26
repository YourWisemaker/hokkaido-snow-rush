import { expect, it } from 'vitest';
import { GEAR } from '../src/config/gear';
import { KNITS, ROWS, STITCHES } from '../src/config/knits';
import type { GearShape } from '../src/contracts';
import { dress, hasShape } from '../src/render/skier/gear';
import { LODS } from '../src/render/skier/model';
import { PUMPKIN } from '../src/render/skier/pumpkin';
import { rivalLook } from '../src/render/skier/rivals';

const items = GEAR.filter((g) => g.slot !== 'outfit');
it.each(items)('$id has a 3D shape or a colour of its own', ({ shape, colors }) => {
  expect(shape && hasShape(shape)).toBeTruthy();
  expect(items.filter((g) => g.shape === shape && g.colors[0] === colors[0])).toHaveLength(1);
});
it('the heaviest kit stays inside the 60k triangle budget', () => {
  const size = (lod: number) => dress(LODS[lod], lod, ['race', 'fox', 'retro']).index!.count / 3;
  expect(size(0)).toBeLessThan(60_000);
  expect(size(1)).toBeLessThan(size(0) / 4);
});

it('the pumpkin covers the head and whatever goggles are on it', () => {
  for (const goggles of ['classic', 'mirror', 'retro', 'night', 'ballistic', 'hero', 'coin'] as const) {
    const g = dress(LODS[0], 0, ['allround', 'pumpkin', goggles]), p = g.getAttribute('position'), part = g.getAttribute('aMeta').array;
    for (const i of g.index!.array) {
      if (![5, 6, 9, 10, 48, 49].includes(part[i * 4]) || p.getY(i) < 1.6) continue; // skin, hair and goggles, above the scarf
      expect(Math.hypot((p.getX(i) - PUMPKIN.x) / PUMPKIN.rx, (p.getY(i) - PUMPKIN.y) / PUMPKIN.ry, (p.getZ(i) - PUMPKIN.z) / PUMPKIN.rz)).toBeLessThan(0.89);
    }
  }
});

it('no two shapes share a paint number, or one is drawn in the colours of the other', () => {
  const owner = new Map<number, GearShape>();
  for (const shape of new Set<GearShape>([...items.map((g) => g.shape!), 'matanpushi'])) {
    const parts = dress(LODS[1], 1, [shape]).getAttribute('aMeta').array.filter((n, i) => i % 4 === 0 && n >= 50); // below 50 the skis share a base
    for (const n of new Set(parts)) { expect(owner.get(n), `${shape}, number ${n}`).toBeUndefined(); owner.set(n, shape); }
  }
});

it('the topknot sits on a shaved head at both levels of detail, with the hat off', () => {
  for (const lod of [0, 1]) {
    const g = dress(LODS[lod], lod, ['allround', 'chonmage', 'classic']), part = g.getAttribute('aMeta').array, seen = new Set(Array.from(g.index!.array, (i) => part[i * 4]));
    expect([70, 71, 72].every((n) => seen.has(n))).toBe(true);
    expect([6, 7, 8].some((n) => seen.has(n))).toBe(false); // hair as it was, hat, pom
  }
});

it('knitting charts are the size the hat is knitted from', () => {
  for (const { chart } of Object.values(KNITS)) { expect(chart).toHaveLength(ROWS); for (const row of chart) expect(row).toHaveLength(STITCHES); }
});

it('rivals wear every rarity, and never the same outfit twice in a run', () => {
  const names = new Set<string>(); let plain = 0;
  for (let seed = 0; seed < 300; seed++) {
    const worn = [0, 1, 2, 3, 4].map((i) => rivalLook(i, seed)).filter((l) => l !== null).map((l) => `${l.jacket} ${l.pattern} ${l.costume}`);
    expect(new Set(worn).size).toBe(worn.length);
    plain += 5 - worn.length; for (const w of worn) names.add(w);
  }
  expect(names.size).toBe(GEAR.filter((g) => g.slot === 'outfit' && g.rarity).length);
  expect(plain / 1500).toBeGreaterThan(0.2); expect(plain / 1500).toBeLessThan(0.3);
});

it('every Rare outfit has a print of its own', () => {
  const prints = GEAR.filter((g) => g.slot === 'outfit' && g.rarity === 'r').map((g) => g.pattern);
  expect(prints).not.toContain(undefined);
  expect(new Set(prints).size).toBe(prints.length);
});
it('no skis grip better than Yozakura', () => {
  const grip = (g: (typeof GEAR)[number]) => g.stats?.grip ?? 0, best = Math.max(...GEAR.map(grip));
  expect(best).toBe(1.25);
  expect(GEAR.filter((g) => grip(g) === best).map((g) => g.id)).toEqual(['ski-sakura']);
});
