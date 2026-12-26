import { afterAll, expect, test } from 'bun:test';
import { createApp } from '../src/app';
import type { Rpc } from '../src/db';
import { players } from '../src/players';

const SITE = 'http://localhost:5173';
const calls: [string, any][] = [];
let answer: unknown = true;
const db: Rpc = async (name, args) => { calls.push([name, args]); return answer as never; };
const app = createApp([SITE]);
app.use(players([SITE], db, async (t) => (t === 'good' ? '42' : null))).listen(0);
afterAll(async () => { await app.stop(true); });

const call = (method: string, path: string, body?: unknown, token?: string, origin = SITE) =>
  fetch(`http://localhost:${app.server!.port}/online/${path}`, { method, headers: { origin, ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
const last = () => calls.at(-1)!;
const me = { name: 'Aki', country: 'JP', save: '{}', bests: [] as unknown[] };

test('the token goes to the player, only its hash to the database', async () => {
  const { token } = await (await call('POST', 'me', { name: 'Aki', country: 'JP' })).json() as any;
  const [[name, args], [then, visit]] = calls.slice(-2) as [[string, any], [string, any]];
  expect([name, then]).toEqual(['player_new', 'player_seen']);
  expect(visit.p_token).toBe(args.p_token);
  expect(args.p_token).toMatch(/^[0-9a-f]{64}$/);
  expect(args.p_token).not.toBe(token);
  await call('PUT', 'me', me, token);
  expect(last()[1].p_token).toBe(args.p_token);
});

test('results nobody can ski are left out, malformed ones refused', async () => {
  const good = { loc: 'hirafu', kind: 'time', value: 90_000 };
  await call('PUT', 'me', { ...me, bests: [good, { ...good, value: 5000 }, { loc: 'teine', kind: 'score', value: 2e9 }] }, 'x');
  expect(last()[1].p_bests).toEqual([good]);
  const before = calls.length;
  for (const bad of [{ ...me, name: '' }, { ...me, country: 'japan' }, { ...me, save: 'x'.repeat(60_001) }, { ...me, bests: [{ ...good, loc: 'everest' }] }]) expect((await call('PUT', 'me', bad, 'x')).status).toBe(422);
  expect(calls.length).toBe(before);
});

test('a device whose progress moved away is told so', async () => {
  answer = false;
  expect((await call('PUT', 'me', me, 'old')).status).toBe(401);
  expect((await call('POST', 'code', undefined, 'old')).status).toBe(401);
  answer = true;
});

test('a code is looked at first and taken after', async () => {
  const { code } = await (await call('POST', 'code', undefined, 'x')).json() as any;
  expect(code).toMatch(/^[A-Z2-9]{12}$/);
  const stored = last()[1].p_code;
  answer = [{ name: 'Aki', country: 'JP', save: '{}' }];
  expect(await (await call('POST', 'claim', { code, take: false })).json()).toEqual({ name: 'Aki', country: 'JP', save: '{}', token: null });
  expect(last()[1]).toMatchObject({ p_code: stored, p_take: false });
  expect((await (await call('POST', 'claim', { code, take: true })).json() as any).token).toBeString();
  answer = [];
  expect((await call('POST', 'claim', { code, take: true })).status).toBe(404);
  answer = true;
});

test('a Google account is linked and found by its hash, a false login by nobody', async () => {
  answer = true;
  expect((await call('POST', 'google', { google: 'good' }, 'x')).status).toBe(200);
  const { p_google } = last()[1];
  expect(p_google).toMatch(/^[0-9a-f]{64}$/);
  expect((await call('DELETE', 'google', undefined, 'x')).status).toBe(200);
  expect(last()[0]).toBe('player_unlink');
  answer = false;
  expect((await call('DELETE', 'google', undefined, 'x')).status).toBe(409); // no transfer code yet
  expect((await call('POST', 'google', { google: 'good' }, 'x')).status).toBe(409); // it has other progress already
  answer = [];
  await call('POST', 'claim', { google: 'good', take: false });
  expect(last()[1]).toMatchObject({ p_code: null, p_google });
  const before = calls.length;
  expect((await call('POST', 'google', { google: 'forged' }, 'x')).status).toBe(403);
  expect((await call('POST', 'claim', { google: 'forged', take: true })).status).toBe(403);
  expect(calls.length).toBe(before);
  answer = true;
});

test('only our own pages may call, and the board can be read by region', async () => {
  answer = [];
  const ok = await call('GET', 'board?loc=hirafu&kind=score&country=JP');
  expect(await ok.json()).toEqual({ rows: [] });
  expect(last()[1]).toMatchObject({ p_loc: 'hirafu', p_kind: 'score', p_country: 'JP' });
  expect(ok.headers.get('access-control-allow-origin')).toBe(SITE);
  expect((await call('OPTIONS', 'me')).status).toBe(204);
  expect((await call('OPTIONS', 'me', undefined, undefined, 'https://evil.example')).headers.get('access-control-allow-origin')).toBeNull();
  answer = true;
});
