import { afterAll, expect, test } from 'bun:test';
import { createApp } from '../src/app';

const SITE = 'http://localhost:5173';
const app = createApp([SITE]).listen(0), base = `localhost:${app.server!.port}`;
afterAll(async () => { await app.stop(true); });

function connect(query: string, origin = SITE) {
  const ws = new WebSocket(`ws://${base}/play?${query}`, { headers: { origin } }), heard: any[] = [], wake = new Set<() => void>();
  let closed = 0;
  ws.onmessage = (e) => { heard.push(JSON.parse(e.data)); wake.forEach((f) => f()); };
  ws.onclose = (e) => { closed = e.code; wake.forEach((f) => f()); };
  ws.onerror = () => {};
  /** The first message that fits, or null when the socket closes first. */
  const hear = async (fits: (m: any) => boolean) => {
    for (;;) {
      const m = heard.find(fits);
      if (m || closed) return m ?? null;
      await new Promise<void>((r) => { const f = () => { wake.delete(f); r(); }; wake.add(f); });
    }
  };
  return { ws, hear, refused: () => heard.filter((m) => m.status), code: () => closed, say: (m: unknown) => ws.send(JSON.stringify(m)) };
}
const any = () => true;

test('two friends meet by code, race and see each other', async () => {
  const a = connect('name=Aki&loc=teine'), { code } = await a.hear(any);
  const b = connect(`name=Beni&room=${code}`);
  expect(await b.hear(any)).toMatchObject({ t: 'room', loc: 'teine', you: 2, host: 1, players: [{ name: 'Aki' }, { name: 'Beni' }] });
  await a.hear((m) => m.players?.length === 2);
  a.say({ t: 'start' });
  const [x, y] = await Promise.all([a, b].map((p) => p.hear((m) => m.t === 'start')));
  expect(x).toEqual(y);
  expect(await connect(`name=Late&room=${code}`).hear(any)).toBeNull(); // the race is on
  await Bun.sleep(x.in + 50);
  a.say({ t: 'at', at: [1, 2, -30, 0.1, 0] });
  expect((await b.hear((m) => m.t === 'at')).at[1]).toEqual([1, 2, -30, 0.1, 0]);
  b.say({ t: 'at', at: [0, 0, -99999, 0, 0] }); // the one who came by code is heard as well
  expect(await a.hear((m) => m.t === 'finish')).toMatchObject({ id: 2, place: 1 });
  a.say({ t: 'at', at: [0, 0, -99999, 0, 0] });
  expect((await b.hear((m) => m.t === 'over')).results).toMatchObject([{ name: 'Beni' }, { name: 'Aki' }]);
  expect(b.refused()).toEqual([]);
  a.ws.close();
  await b.hear((m) => m.t === 'room' && m.host === 2);
  b.ws.close();
  for (let i = 0; i < 50 && (await health()).rooms; i++) await Bun.sleep(10);
  expect(await health()).toEqual({ ok: true, rooms: 0, players: 0 });
}, 10_000);

const health = async () => (await fetch(`http://${base}/health`)).json() as Promise<{ ok: boolean; rooms: number; players: number }>;

test('refuses other sites, unknown rooms and bad names', async () => {
  expect(await connect('name=A', 'https://example.com').hear(any)).toBeNull();
  expect(await connect('name=A&room=NOPE22').hear(any)).toBeNull();
  expect(await connect('name=').hear(any)).toBeNull();
  expect(await connect('name=A&loc=moon').hear(any)).toBeNull();
  expect(await health()).toMatchObject({ rooms: 0 });
});

test('says why with an HTTP status', async () => {
  const why = async (query: string, origin = SITE) => (await fetch(`http://${base}/play?${query}`, {
    headers: { origin, connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==', 'sec-websocket-version': '13' },
  })).status;
  expect(await Promise.all([why('name=A', 'https://example.com'), why('name=A&room=NOPE22'), why('name=')])).toEqual([403, 404, 422]);
});

test('drops who floods the room, also with rubbish', async () => {
  const a = connect('name=A');
  await a.hear(any);
  for (let i = 0; i < 100; i++) a.ws.send('rubbish');
  await a.hear(() => false);
  expect(a.code()).toBe(1008);
});
