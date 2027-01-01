import { expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const location = { hash: '', pathname: '/', search: '' };
  Object.assign(globalThis, { location, history: { replaceState: (_: unknown, __: string, to: string) => { location.search = new URL(to, 'https://game').search; } } });
});
import { CHALLENGES } from '../src/config/challenges';
import { entry, owed, startPlayerTwo } from '../src/net/playertwo';
import { invited, links, waiting } from '../src/net/room';
import { game, type GameState } from '../src/state/game';
import { profile } from '../src/state/profile';

type Result = NonNullable<GameState['result']>;
const ran = (score: number) => ({ stats: { score }, race: null }) as unknown as Result;
const raced = (place: number, time?: number) => ({ stats: { score: 900 }, race: { place, standings: [{ you: false, time: 70 }, { you: true, time }] } }) as unknown as Result;

it('puts a run on the right board', () => {
  expect(entry(ran(1234.6))).toEqual({ board: 'score', value: 1235 });
  expect(entry(raced(2, 91.25))).toEqual({ board: 'finish-time', value: 91250 });
  for (const none of [null, ran(0), raced(0)]) expect(entry(none)).toBeNull();
});
it('has keys PlayerTwo accepts', () => { for (const { id } of CHALLENGES) expect(id).toMatch(/^[a-z0-9-]{1,40}$/); });
it('owes only what is finished and not there yet', () =>
  expect(owed({ challenges: { a: { best: 1, done: true }, b: { best: 1, done: false }, c: { best: 1, done: true } } }, new Set(['c']))).toEqual(['a']));

it('tells PlayerTwo about a run, and tries a refused trophy again', async () => {
  const unlock = vi.fn().mockRejectedValueOnce(new Error('too soon')).mockResolvedValue({}), submit = vi.fn().mockResolvedValue({});
  const p2 = { params: { room: 'abc234' }, invite: async ({ room }: { room: string }) => `https://p2/${room}`, loading: { done: vi.fn() }, gameplay: { start: vi.fn(), stop: vi.fn() }, trophies: { list: async () => ({ trophies: [{ key: 'bear-1', earned: {} }] }), unlock }, scores: { submit } };
  startPlayerTwo({ init: async () => p2, on: () => {} });
  await vi.waitFor(() => expect(unlock).not.toHaveBeenCalled());
  expect([invited, waiting(), await links.make('XYZ789')]).toEqual(['ABC234', true, 'https://p2/XYZ789']);
  game.set({ ready: true }); game.set({ fps: 59 });
  expect(p2.loading.done).toHaveBeenCalledTimes(1);
  game.set({ screen: 'playing' });
  profile.set({ challenges: { 'bear-1': { best: 1, done: true }, 'yeti-1': { best: 1, done: true } } });
  await vi.waitFor(() => expect(unlock.mock.calls).toEqual([['yeti-1']]));
  await new Promise((done) => setTimeout(done));
  game.set({ result: ran(500), loc: 'teine' }); game.set({ screen: 'over' }); game.set({ result: ran(500) });
  await vi.waitFor(() => expect(unlock.mock.calls).toEqual([['yeti-1'], ['yeti-1']]));
  expect(submit.mock.calls).toEqual([['score', 500, { tags: { track: 'teine' } }]]);
  expect([p2.gameplay.start.mock.calls.length, p2.gameplay.stop.mock.calls.length]).toEqual([1, 1]);
});
it('does nothing anywhere else', () => expect(() => startPlayerTwo(undefined)).not.toThrow());
