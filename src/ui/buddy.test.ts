import { expect, test } from 'vitest';
import { game } from '../state/game';
import { runTopic } from './yukiTalk';

const at = (patch: object) => ({ ...game.get(), ...patch });
test('she speaks up when something happens in a run', () => {
  const toasts = [{ id: 5, kind: 'trick' as const, en: '', jp: '', points: 900 }];
  expect(runTopic(at({}), at({ kmh: 60 }))).toBe(null);
  expect(runTopic(at({}), at({ toasts }))).toBe('runTrick');
  expect(runTopic(at({ toasts }), at({ toasts }))).toBe(null); // told once
  expect(runTopic(at({ avalanche: 0 }), at({ avalanche: 0.1, toasts }))).toBe('slideComing');
  expect(runTopic(at({ avalanche: 0.4 }), at({ avalanche: 0 }))).toBe('slideGone');
  expect(runTopic(at({ avalanche: 0.4, fallsLeft: 3 }), at({ avalanche: 0, fallsLeft: 2 }))).toBe('runFell'); // caught, not escaped
  expect(runTopic(at({}), at({ yeti: 1 }))).toBe('yetiComing');
  expect(runTopic(at({ yeti: 0.4 }), at({ yetis: 1 }))).toBe('yetiGone');
  expect(runTopic(at({ yeti: 0.4 }), at({}))).toBeNull(); // he got away
  expect(runTopic(at({}), at({ bear: 3 }))).toBe('bearComing');
  expect(runTopic(at({ place: 2 }), at({ place: 1 }))).toBe('runLead');
  expect(runTopic(at({ fallsLeft: 3 }), at({ fallsLeft: 4 }))).toBe('runHeart');
  expect(runTopic(at({ shield: 1 }), at({ shield: 0 }))).toBe('runShieldGone');
  expect(runTopic(at({ shield: 9 }), at({ shield: 8 }))).toBeNull(); // only counting down
  expect(runTopic(at({ fallsLeft: 2 }), at({ fallsLeft: 1 }))).toBe('runLastFall');
});
