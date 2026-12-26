import { expect, test } from 'bun:test';
import type { Race } from '../src/room';
import { rows, saver } from '../src/save';

const race = (...times: number[]): Race => ({ loc: 'teine', seed: 5, finish: 2000, ranked: true, scores: [], results: times.map((time, i) => ({ id: i + 1, name: `p${i}`, time })) });

test('one row a player, no time for whoever did not finish', () => {
  expect(rows(race(90_000, 0), 'x')).toEqual([
    { race_id: 'x', loc: 'teine', seed: 5, name: 'p0', place: 1, time_ms: 90_000, ranked: true },
    { race_id: 'x', loc: 'teine', seed: 5, name: 'p1', place: 2, time_ms: null, ranked: true },
  ]);
});

test('no rows when nobody finished, or when nobody can be that fast', () => {
  expect(rows(race(0, 0), 'x')).toBeNull();
  expect(rows(race(900, 90_000), 'x')).toBeNull();
});

test('sends the race whole, with the key in its header, and survives a database that is down', async () => {
  const sent: [string, RequestInit][] = [];
  await saver('https://db.test', 'key', (async (url: string, init: RequestInit) => { sent.push([url, init]); return new Response(null, { status: 201 }); }) as unknown as typeof fetch)(race(90_000, 95_000));
  expect(sent).toHaveLength(1);
  expect(sent[0]![0]).toBe('https://db.test/rest/v1/race_results');
  expect(sent[0]![1].headers).toMatchObject({ apikey: 'key' });
  expect(JSON.parse(sent[0]![1].body as string)).toHaveLength(2);
  await saver('https://db.test', 'key', (async () => { throw new Error('down'); }) as unknown as typeof fetch)(race(90_000));
});
