import { expect, test } from 'vitest';
import { POOL } from '../config/gacha';
import { LINES, QUESTIONS, type Line, type Topic } from '../config/yukiLines';
import { parseProfile } from '../state/profile';
import { blink, follow, glance, pose, tapTopic, type YukiParams, type YukiState } from './yukiMotion';
import { gachaTopic, pick, pullTopic, resultTopic, streakAfter, homeTopic, hourTopic } from './yukiTalk';

const state = (patch: Partial<YukiState> = {}): YukiState => ({ mood: 'happy', letter: '', react: null, reactAge: 0, eyes: { x: 0, y: 0 }, head: { x: 0, y: 0 }, body: { x: 0, y: 0 }, asleep: false, ...patch });

test('she moves within limits and without snapping, whatever happens', () => {
  const now = {} as YukiParams, before = {} as YukiParams;
  for (const react of ['joy', 'hop', 'startle', 'scarf'] as const) {
    for (let f = 0; f < 240; f++) {
      const t = f / 60;
      pose(t, state({ mood: 'excited', react, reactAge: t, eyes: { x: 1, y: 1 }, head: { x: 1, y: 1 }, body: { x: 1, y: 1 } }), now);
      for (const k of ['headX', 'headY', 'headZ', 'bodyY', 'irisX', 'smile'] as const) {
        expect(Math.abs(now[k])).toBeLessThanOrEqual(1);
        if (f) expect(Math.abs(now[k] - before[k])).toBeLessThan(0.2);
      }
      Object.assign(before, now);
    }
  }
  const eyes = { x: 0, y: 0 }, body = { x: 0, y: 0 }, to = { x: 1, y: 0 };
  follow(eyes, to, 14, 0.1); follow(body, to, 2, 0.1);
  expect(eyes.x).toBeGreaterThan(body.x);
});

test('blinks come at uneven intervals', () => {
  const shut: number[] = [];
  for (let t = 0; t < 40; t += 0.02) if (blink(t) < 0.2 && t - (shut.at(-1) ?? -1) > 0.4) shut.push(t);
  const gaps = shut.slice(1).map((t, i) => t - shut[i]);
  expect(shut.length).toBeGreaterThan(8);
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(1);
});

test('left alone she looks to both sides and back', () => {
  const p = { x: 0, y: 0 }, seen = new Set<number>();
  for (let t = 0; t < 60; t++) { glance(t, p); seen.add(Math.sign(p.x)); expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(1); }
  expect([...seen].sort()).toEqual([-1, 0, 1]);
});

test('no line follows itself, and touch players never hear about keys', () => {
  for (const topic of Object.keys(LINES) as Topic[]) {
    const said: Line[] = [];
    for (let i = 0; i < 12; i++) {
      const last = said.at(-1), line = pick(topic, true, Math.random, said);
      expect(line.only).not.toBe('keys');
      if (LINES[topic].length > 1) expect(line).not.toBe(last);
    }
  }
  expect(Object.values(LINES).flat().length).toBeGreaterThanOrEqual(60);
  expect(QUESTIONS.every((q) => ['keys', 'touch'].every((d) => q.answers.some((a) => !a.only || a.only === d)))).toBe(true);
});

test('she picks the topic that fits', () => {
  const p = parseProfile(null), hit = (id: string, isNew: boolean) => ({ item: POOL.find((g) => g.id === id)!, isNew, refund: 0 });
  expect(gachaTopic(p, 0)).toBe('notYet');
  expect(gachaTopic({ ...p, coins: 1e6 }, 12)).toBe('streak'); // a run comes before another pull
  expect(gachaTopic({ ...p, owned: POOL.map((g) => g.id) }, 12)).toBe('complete');
  expect(pullTopic([hit('fit-aurora', false), hit('fit-nishiki', false)])).toBe('dupe');
  expect(pullTopic([hit('fit-aurora', true)])).toBe('gotSSR');
  expect(streakAfter(4, [hit('fit-aurora', true), hit('fit-aurora', false)])).toBe(1);
  expect(streakAfter(4, [hit('fit-aurora', false)])).toBe(5);
  expect(resultTopic({ score: 100, avalanchesSurvived: 0 }, true, false)).toBe('badRun');
  expect(resultTopic({ score: 9000, avalanchesSurvived: 0 }, true, false)).toBe('record');
  expect([tapTopic(0.5, 0.2), tapTopic(0.5, 0.65), tapTopic(0.5, 0.9), tapTopic(0.05, 0.9)]).toEqual(['tapHead', 'tapScarf', 'tap', 'tapFlake']);
});

test('she greets by the clock', () => {
  expect([0, 4, 5, 10, 11, 16, 17, 22, 23].map(hourTopic)).toEqual(['late', 'late', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'late']);
  expect(homeTopic(0, false, 'hirafu', 2)).toBe('first');
  expect(homeTopic(4, false, 'hirafu', 2)).toBe('late');
});
