import { expect, test } from 'vitest';
import { drive, ease, hair, limit, REST, spring, swing } from '../src/yuki/rig';
import raw from '../src/yuki/yuki.json?raw';

test('a pose stays within its limits and is reached by easing', () => {
  const to = { ...REST }, now = { ...REST };
  limit({ ...REST, headX: 9, eyeL: -2, smile: 3 }, to);
  expect([to.headX, to.eyeL, to.smile]).toEqual([1, 0, 1]);
  ease(now, to, 0.05);
  expect(now.headX).toBeGreaterThan(0.3); expect(now.headX).toBeLessThan(1);
  expect(1 - now.eyeL).toBeGreaterThan(now.headX);
  ease(now, to, 5);
  expect(now.headX).toBeCloseTo(1);
});

test('hair lags, swings past and settles, at any frame rate', () => {
  for (const fps of [20, 60, 144]) {
    const s = spring(1.5); let past = 0;
    swing(s, 25, 1 / fps);
    expect(s.at).toBeLessThan(25);
    for (let f = 0; f < fps * 6; f++) { swing(s, 25, 1 / fps); past = Math.max(past, s.at); }
    expect(past).toBeGreaterThan(26); expect(past).toBeLessThan(40);
    expect(s.at).toBeCloseTo(25, 1);
  }
  const still = spring(1.5);
  swing(still, 25, 5);
  expect(still.at).toBe(25);
});

test('the model knows every value the game sends', () => {
  const model = JSON.parse(raw);
  const range = new Map<string, { min: number; max: number }>(model.parameters.map((p: { id: string; min: number; max: number }) => [p.id, p]));
  for (const side of [-1, 1]) {
    const all = Object.fromEntries(Object.keys(REST).map((k) => [k, side])) as unknown as typeof REST, pose = { ...REST };
    limit(all, pose);
    drive(pose, hair(), 0, 1 / 60, (id, v) => {
      expect(range.has(id), id).toBe(true);
      expect(v, id).toBeGreaterThanOrEqual(range.get(id)!.min); expect(v, id).toBeLessThanOrEqual(range.get(id)!.max);
    });
  }
});
