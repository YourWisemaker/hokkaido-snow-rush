import { expect, test } from 'vitest';
import { CALLS, call, setVoice, WORDS, type Word } from '../src/audio/voice';

test('she says a word that fits, never the same twice in a row if there is another', () => {
  const said: Word[] = [];
  setVoice((w) => said.push(w));
  for (let i = 0; i < 40; i++) call('tap');
  call('runQuiet'); // nothing to say here
  setVoice(null);
  call('tap');
  expect(said).toHaveLength(40);
  expect(said.every((w, i) => CALLS.tap!.includes(w) && w !== said[i - 1])).toBe(true);
});

test('every recorded word is used somewhere', () => {
  expect(new Set(Object.values(CALLS).flat())).toEqual(new Set(WORDS));
});
