import { expect, it } from 'vitest';
import { another, DOING, FACTS } from '../src/config/loadingLines';

it('never shows the same line twice in a row, and can reach all others', () => {
  for (const list of [DOING, FACTS]) for (let now = 0; now < list.length; now++) {
    const next = new Set(Array.from({ length: list.length - 1 }, (_, k) => another(list.length, now, () => (k + 0.5) / (list.length - 1))));
    expect(next.size).toBe(list.length - 1);
    expect(next.has(now)).toBe(false);
  }
});

it('has every loading line in both languages, and short enough for a phone', () => {
  for (const { en, jp } of [...DOING, ...FACTS]) { expect(jp).toMatch(/[ぁ-ん一-龠ァ-ヶ]/); expect(en.length).toBeLessThanOrEqual(100); expect(jp.length).toBeLessThanOrEqual(60); }
});
