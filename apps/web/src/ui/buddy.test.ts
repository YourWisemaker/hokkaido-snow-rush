import { expect, test } from 'vitest';
import { game } from '../state/game';
import { quietTopic, runTopic } from './yukiTalk';

const at = (patch: object) => ({ ...game.get(), ...patch });
test('she speaks up when something happens in a run', () => {
  const toasts = [{ id: 5, kind: 'trick' as const, en: '', jp: '', points: 900 }];
  expect(runTopic(at({}), at({ kmh: 60 }))).toBe(null);
  expect(runTopic(at({}), at({ toasts }))).toBe('runTrick');
  expect(runTopic(at({ toasts }), at({ toasts }))).toBe(null); // told once
  expect(runTopic(at({ avalanche: 0 }), at({ avalanche: 0.1, toasts }))).toBe('slideComing');
  expect(runTopic(at({ avalanche: 0.4 }), at({ avalanche: 0 }))).toBe('slideGone');
  expect(runTopic(at({}), at({ avalanche: 0.1, storm: true }))).toBe('stormComing');
  expect(runTopic(at({ avalanche: 0.4, storm: true }), at({ avalanche: 0 }))).toBe('stormGone');
  expect(runTopic(at({ avalanche: 0.4, fallsLeft: 3 }), at({ avalanche: 0, fallsLeft: 2 }))).toBe('runFell'); // caught, not escaped
  expect(runTopic(at({}), at({ yeti: 1 }))).toBe('yetiComing');
  expect(runTopic(at({ yeti: 0.4 }), at({ yetis: 1 }))).toBe('yetiGone');
  expect(runTopic(at({ yeti: 0.4 }), at({}))).toBeNull(); // he got away
  expect(runTopic(at({}), at({ yeti: 1, onna: true }))).toBe('onnaComing');
  expect(runTopic(at({ yeti: 0.4, onna: true }), at({ onna: true, onnas: 1 }))).toBe('onnaGone');
  expect(runTopic(at({}), at({ bear: 3 }))).toBe('bearComing');
  expect(runTopic(at({}), at({ bear: 3, charger: 'oni' }))).toBe('oniComing');
  expect(runTopic(at({}), at({ bear: 3, charger: 'wolf' }))).toBe('wolfComing');
  expect(runTopic(at({}), at({ bear: 3, charger: 'huri' }))).toBe('huriComing');
  expect(runTopic(at({}), at({ huris: 1 }))).toBe('huriGone');
  expect(runTopic(at({ place: 2 }), at({ place: 1 }))).toBe('runLead');
  expect(runTopic(at({ fallsLeft: 3 }), at({ fallsLeft: 4 }))).toBe('runHeart');
  expect(runTopic(at({ shield: 1 }), at({ shield: 0 }))).toBe('runShieldGone');
  expect(runTopic(at({ shield: 9 }), at({ shield: 8 }))).toBeNull(); // only counting down
  expect(runTopic(at({ fallsLeft: 2 }), at({ fallsLeft: 1 }))).toBe('runLastFall');
});

test('she cheers a combo as it grows, once a step, and small talk knows the mountain', () => {
  expect(runTopic(at({ combo: 1 }), at({ combo: 2 }))).toBeNull(); // too small to mention
  expect(runTopic(at({ combo: 2 }), at({ combo: 3 }))).toBe('runCombo');
  expect(runTopic(at({ combo: 3 }), at({ combo: 3 }))).toBeNull();
  expect(runTopic(at({ combo: 4 }), at({ combo: 5 }))).toBe('runComboBig');
  expect(runTopic(at({ combo: 7 }), at({ combo: 8 }))).toBe('runComboMax');
  expect(runTopic(at({ combo: 6 }), at({ combo: 1 }))).toBe('runComboLost');
  expect(runTopic(at({ combo: 6, fallsLeft: 3 }), at({ combo: 1, fallsLeft: 2 }))).toBe('runFell'); // the fall matters more
  expect(runTopic(at({ distance: 999 }), at({ distance: 1001 }))).toBe('runFar');
  expect(runTopic(at({ place: 3 }), at({ place: 4 }))).toBe('runPassed');
  expect(runTopic(at({}), at({ santa: true }))).toBe('santaComing');
  expect(quietTopic('teine', () => 0)).toBe('runTeine');
  expect(quietTopic('teine', () => 0.9)).toBe('runQuiet');
});
