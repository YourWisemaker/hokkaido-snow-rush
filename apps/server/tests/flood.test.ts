import { afterAll, expect, test } from 'bun:test';
import { createApp } from '../src/app';
import { chat } from '../src/chat';
import type { Rpc } from '../src/db';
import { home, lines, pace } from '../src/flood';
import { players } from '../src/players';

const SITE = 'http://localhost:5173', calls: string[] = [];
const db: Rpc = async (name, a) => {
  calls.push(name);
  if (name === 'player_me') return [{ id: a.p_token, uid: 100_000_001, name: 'Aki', country: 'JP', muted: false }] as never;
  if (name === 'player_seen') return [{ id: a.p_token, muted: false, banned: false }] as never;
  return (['board', 'ladder', 'friend_list'].includes(name) ? [{ name: 'evil.com', state: 'asks' }] : name === 'player_new' ? true : []) as never;
};
const app = createApp([SITE]);
app.use(players([SITE], db, async () => null)).use(chat([SITE], db, app.roomOf)).listen(0);
afterAll(async () => { await app.stop(true); });
const base = `localhost:${app.server!.port}`;
const get = (path: string, ip = '1.1.1.1', init: RequestInit = {}) => fetch(`http://${base}${path}`, { ...init, headers: { 'cf-connecting-ip': ip, 'content-type': 'application/json' } });
const line = (path: string, ip: string, token?: string) => new Promise<{ ws: WebSocket; first: any }>((ok) => {
  const ws = new WebSocket(`ws://${base}/${path}`, { headers: { origin: SITE, 'cf-connecting-ip': ip } } as any);
  ws.onopen = () => { if (token) ws.send(JSON.stringify({ t: 'me', token })); };
  ws.onmessage = (e) => ok({ ws, first: JSON.parse(e.data as string) });
});

test('one home is one visitor, and a new minute starts at nothing', () => {
  expect(['1.2.3.4', '2001:db8:1:2:3:4:5:6', '2001:db8:1:2::9', '2001:db8::1', '::1'].map(home)).toEqual(['1.2.3.4', '2001:db8:1:2', '2001:db8:1:2', '2001:db8:0:0', '0:0:0:0']);
  let now = 0;
  const ok = pace(2, () => now);
  expect([ok('a'), ok('a'), ok('a'), ok('b'), ok(null), ok(null), ok(null)]).toEqual([true, true, false, true, true, true, true]);
  now = 60_000;
  expect(ok('a')).toBe(true);
  const open = lines(1, 2, () => now);
  expect([open.open('x', 'a'), open.open('y', 'a'), open.says('x'), open.says('x'), open.says('x'), open.says('y')]).toEqual([true, false, true, true, false, false]);
  open.close('x');
  expect(open.open('y', 'a')).toBe(true);
});

test('an address that asks too much waits, the others do not', async () => {
  const got: number[] = []; // 61 at a time: a busy computer refuses connections when all 610 knock at once
  for (let i = 0; i < 10; i++) got.push(...await Promise.all(Array.from({ length: 61 }, () => get('/health', '2.2.2.2').then((r) => r.status))));
  expect([got.filter((s) => s === 200).length, got.filter((s) => s === 429).length]).toEqual([600, 10]);
  expect((await get('/health', '3.3.3.3')).status).toBe(200);
});

test('a huge body is not read, and one script does not use up all new accounts', async () => {
  const before = calls.length;
  expect((await get('/online/claim', '4.4.4.4', { method: 'POST', body: JSON.stringify({ take: false, code: 'x'.repeat(600_000) }) })).status).toBe(413);
  expect(calls.length).toBe(before);
  const join = (ip: string) => get('/online/me', ip, { method: 'POST', body: JSON.stringify({ name: 'Aki', country: null }) }).then((r) => r.status);
  for (let i = 0; i < 10; i++) expect(await join('4.4.4.4')).toBe(200);
  expect([await join('4.4.4.4'), await join('5.5.5.5')]).toEqual([429, 200]);
});

test('names on the boards and in the friends list are clean', async () => {
  for (const path of ['board?loc=hirafu&kind=score', 'ranks', 'friends']) { const r = await (await get(`/online/${path}`)).json() as any; expect((r.rows ?? r.friends)[0].name).toBe('Skier'); }
});

test('one account gets eight chat lines, one line twenty messages a second', async () => {
  const all = await Promise.all(Array.from({ length: 10 }, () => line('chat', '6.6.6.6', 'aki')));
  expect([all.filter((l) => l.first.t === 'in').length, all.filter((l) => l.first.why === 'busy').length]).toEqual([8, 2]);
  const { ws } = all.find((l) => l.first.t === 'in')!, before = calls.length;
  const shut = new Promise((r) => { ws.onclose = r; });
  for (let i = 0; i < 500; i++) ws.send(JSON.stringify({ t: 'past', of: 'world', before: 9 }));
  await shut;
  expect(calls.length - before).toBeLessThanOrEqual(42); // the burst may cross into the next second
  for (const l of all) l.ws.close();
});

test('one address gets fifty lines', async () => {
  const all = await Promise.all(Array.from({ length: 51 }, () => line('play?name=A', '7.7.7.7')));
  expect([all.filter((l) => l.first.t === 'room').length, all.filter((l) => l.first.t === 'no').length]).toEqual([50, 1]);
  for (const l of all) l.ws.close();
});
