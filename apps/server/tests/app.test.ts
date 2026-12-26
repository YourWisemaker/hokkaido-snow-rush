import { afterAll, expect, test, setSystemTime } from 'bun:test';
import { ACCOUNT, BANNED, BUSY, GONE, KICKED, MOVED, SHUT, TWICE } from '@snow/sim/wire';
import { createApp } from '../src/app';
import type { Race } from '../src/room';

const SITE = 'http://localhost:5173';
const saved: Race[] = [], app = createApp([SITE], { save: (r) => { saved.push(r); } }).listen(0), base = `localhost:${app.server!.port}`;
afterAll(async () => { await app.stop(true); });

function connect(query: string, origin = SITE, host = base) {
  const ws = new WebSocket(`ws://${host}/play?${query}`, { headers: { origin } }), heard: any[] = [], wake = new Set<() => void>();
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
const any = () => true, at = (s: number) => [0, 1, 2, -s, 0.1, 0, 3, 0];

const NEW = { exp: 0, wins: 0, losses: 0 }; // a player without a race

test('two friends meet by code, race and see each other', async () => {
  const a = connect('name=Aki&loc=teine'), { code } = await a.hear(any);
  const b = connect(`name=Beni&country=ID&room=${code}`);
  expect(await b.hear(any)).toMatchObject({ t: 'room', loc: 'teine', you: 2, host: 1, players: [{ name: 'Aki' }, { name: 'Beni', country: 'ID' }] });
  await a.hear((m) => m.players?.length === 2);
  a.say({ t: 'start' });
  const [x, y] = await Promise.all([a, b].map((p) => p.hear((m) => m.t === 'start')));
  expect(x).toEqual(y);
  const late = connect(`name=Late&room=${code}`);
  expect(await late.hear(any)).toEqual({ t: 'no', code: SHUT }); // the race is on
  a.say({ t: 'ready' }); b.say({ t: 'ready' });
  await Bun.sleep((await a.hear((m) => m.t === 'go')).in + 50);
  a.say({ t: 'at', at: at(30) });
  expect((await b.hear((m) => m.t === 'at')).at[1]).toEqual(at(30));
  setSystemTime(Date.now() + 90_000); // nobody is over the line within a second
  b.say({ t: 'at', at: at(99999) }); // the one who came by code is heard as well
  expect(await a.hear((m) => m.t === 'finish')).toMatchObject({ id: 2, place: 1 });
  a.say({ t: 'at', at: at(99999) });
  expect((await b.hear((m) => m.t === 'over')).results).toMatchObject([{ name: 'Beni' }, { name: 'Aki' }]);
  setSystemTime();
  expect(b.refused()).toEqual([]);
  a.ws.close();
  await b.hear((m) => m.t === 'room' && m.host === 2);
  expect(saved).toMatchObject([{ loc: 'teine', results: [{ name: 'Beni' }, { name: 'Aki' }] }]);
  b.ws.close();
  for (let i = 0; i < 50 && (await health()).players; i++) await Bun.sleep(10);
  // The code still works for whoever comes back.
  expect(await connect(`name=Beni&room=${code}`).hear(any)).toMatchObject({ code, players: [{ name: 'Beni' }] });
}, 10_000);

const health = async () => (await fetch(`http://${base}/health`)).json() as Promise<{ ok: boolean; rooms: number; players: number }>;

test('refuses other sites, unknown rooms and bad names, and says why', async () => {
  const lost = connect('name=A&room=NOPE22');
  expect(await lost.hear(any)).toEqual({ t: 'no', code: GONE });
  await lost.hear(() => false);
  expect(lost.code()).toBe(GONE);
  const why = async (query: string, origin = SITE) => (await fetch(`http://${base}/play?${query}`, {
    headers: { origin, connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==', 'sec-websocket-version': '13' },
  })).status;
  expect(await Promise.all([why('name=A', 'https://example.com'), why('name='), why('name=A&loc=moon'), why('name=A&gear=%3Cb%3E'), why('name=A&country=idn')])).toEqual([403, 422, 422, 422, 422]);
});

test('drops who floods the room, also with rubbish', async () => {
  const a = connect('name=A');
  await a.hear(any);
  for (let i = 0; i < 100; i++) a.ws.send('rubbish');
  await a.hear(() => false);
  expect(a.code()).toBe(1008);
});

test('an account races on one device at a time', async () => {
  const one = createApp([SITE], { owner: async (token) => (token === 'down' ? undefined : token === 'old' ? null : { id: 'player', muted: false, banned: false, ...NEW }) }).listen(0), at = `localhost:${one.server!.port}`;
  const join = async (token: string, room = '') => { const p = connect(`name=A&linked=1${room && `&room=${room}`}`, SITE, at); await new Promise((r) => { p.ws.onopen = r; }); p.say({ t: 'me', token }); return { ...p, first: await p.hear(any) }; };
  const desktop = await join('desktop');
  expect(desktop.first).toMatchObject({ t: 'room', players: [{ name: 'A' }] });
  const { code } = desktop.first;
  expect((await join('phone', code)).first).toEqual({ t: 'no', code: TWICE }); // the same race
  expect((await join('phone')).first).toEqual({ t: 'no', code: TWICE }); // or another one
  expect((await join('old', code)).first).toEqual({ t: 'no', code: MOVED });
  expect((await join('down', code)).first.players).toHaveLength(2); // the database is no reason not to play
  const again = await join('desktop', code); // the line broke, the old seat is still there
  expect(again.first.players).toHaveLength(2);
  expect(await desktop.hear((m) => m.t === 'no')).toEqual({ t: 'no', code: TWICE });
  again.ws.close();
  while ((await (await fetch(`http://${at}/health`)).json() as { players: number }).players > 1) await Bun.sleep(10);
  expect((await join('phone', code)).first).toMatchObject({ t: 'room', code });
  await one.stop(true);
});

test('the list shows open rooms with a free place, never a private one', async () => {
  const list = async () => (await fetch(`http://${base}/rooms`)).json() as Promise<{ code: string }[]>, kind = async (n: 0 | 1) => (await (await fetch(`http://${base}/rooms?ranked=${n}`)).json() as { title: string }[]).map((r) => r.title);
  const hidden = connect('name=Aki'), { code: secret, listed } = await hidden.hear(any);
  expect(listed).toBe(false);
  const a = connect('name=shit&loc=teine&open=1'), { code } = await a.hear(any);
  expect(await list()).toEqual([{ code, title: "****'s Room", host: '****', loc: 'teine', players: 1, ranked: false }] as any);
  const b = connect(`name=Beni&room=${code}`);
  await b.hear(any);
  const named = connect('name=Emi&open=1&ranked=1&title=Beginners%20only');
  expect(await named.hear(any)).toMatchObject({ title: 'Beginners only', ranked: true });
  expect([await kind(0), await kind(1)]).toEqual([["****'s Room"], ['Beginners only']]);
  named.say({ t: 'bye' });
  await named.hear(() => false);
  expect(await connect(`name=Chika&room=${secret}`).hear(any)).toMatchObject({ code: secret, you: 2 }); // the code opens it
  await a.hear((m) => m.players?.length === 2);
  a.say({ t: 'start' });
  await b.hear((m) => m.t === 'start');
  expect(await list()).toEqual([]); // racing
});

test('the host sends somebody away for good, and reports silence an account in the room', async () => {
  const told: string[][] = [], one = createApp([SITE], { owner: async (id) => (id === 'down' ? undefined : { id, muted: id === 'quiet', banned: false, ...NEW }), report: async (...r) => { told.push(r); return true; } }).listen(0), at = `localhost:${one.server!.port}`;
  const join = async (token: string, room = '') => { const p = connect(`name=${token}&linked=1${room && `&room=${room}`}`, SITE, at); await new Promise((r) => { p.ws.onopen = r; }); p.say({ t: 'me', token }); return { ...p, first: await p.hear(any) }; };
  const host = await join('host'), { code } = host.first, bad = await join('bad', code), guest = await join('down', code); // the database does not answer: they race without an account
  expect(await connect(`name=guest&room=${code}`, SITE, at).hear(any)).toEqual({ t: 'no', code: ACCOUNT });
  expect(await (await fetch(`http://${at}/health`)).json()).toMatchObject({ guests: false });
  bad.say({ t: 'kick', id: 1 }); // not the host
  bad.say({ t: 'say', text: 'mean words' });
  const { line } = await host.hear((m) => m.t === 'say');
  host.say({ t: 'report', line }); host.say({ t: 'report', line });
  expect(await host.hear((m) => m.t === 'report')).toEqual({ t: 'report', ok: true });
  expect(told).toEqual([['host', 'bad', 'mean words']]); // once
  bad.say({ t: 'say', text: 'more' });
  expect(await bad.hear((m) => m.t === 'muted')).toBeTruthy();
  guest.say({ t: 'say', text: 'hi' });
  host.say({ t: 'report', line: (await host.hear((m) => m.text === 'hi')).line });
  expect(await host.hear((m) => m.t === 'report' && !m.ok)).toBeTruthy(); // no account, nothing to silence
  host.say({ t: 'kick', id: 2 });
  expect(await bad.hear((m) => m.t === 'no')).toEqual({ t: 'no', code: KICKED });
  expect((await host.hear((m) => m.t === 'room' && m.players.length === 2 && !m.players.some((p: any) => p.name === 'bad')))).toBeTruthy();
  expect((await join('bad', code)).first).toEqual({ t: 'no', code: KICKED });
  const quiet = await join('quiet', code);
  quiet.say({ t: 'say', text: 'psst' });
  expect(await quiet.hear((m) => m.t === 'muted')).toBeTruthy(); // silenced before they came
  await one.stop(true);
});

test('every place pays once, never for a time nobody can ski, and only a ranked race touches the rank', async () => {
  const paid: unknown[][] = [], one = createApp([SITE], { owner: async (id) => ({ id, muted: false, banned: false, ...NEW }), pay: async (...p) => { paid.push(p); return 2000 + p[1]; }, rank: async ({ account, btc, exp, win }) => { paid.push([account, btc, exp, win]); return { btc: 1000 + btc, exp: 300 + exp, wins: 1, losses: 2, gain: exp }; } }).listen(0), host = `localhost:${one.server!.port}`;
  const race = async (wait: number, ranked = '&ranked=1') => {
    const join = async (token: string, room = '') => { const p = connect(`name=${token}&linked=1${room}`, SITE, host); await new Promise((r) => { p.ws.onopen = r; }); p.say({ t: 'me', token }); return { ...p, first: await p.hear(any) }; };
    const a = await join('aki', ranked), b = await join('beni', `&room=${a.first.code}`);
    a.say({ t: 'start' }); await b.hear((m) => m.t === 'start');
    a.say({ t: 'ready' }); b.say({ t: 'ready' });
    setSystemTime(Date.now() + (await a.hear((m) => m.t === 'go')).in + wait);
    b.say({ t: 'at', at: at(99999) }); await Bun.sleep(50);
    a.say({ t: 'at', at: at(99999) }); await b.hear((m) => m.t === 'over');
    await Bun.sleep(50);
    setSystemTime();
    a.say({ t: 'bye' }); b.say({ t: 'bye' }); await Bun.sleep(50);
    return b;
  };
  await race(1000);
  expect(paid).toEqual([]);
  expect(await (await race(90_000)).hear((m) => m.t === 'won')).toEqual({ t: 'won', btc: 1060, got: 60, gain: 20, tally: { exp: 320, wins: 1, losses: 2 } });
  expect(paid).toEqual([['beni', 60, 20, true], ['aki', 30, -10, false]]);
  paid.length = 0;
  expect(await (await race(90_000, '')).hear((m) => m.t === 'won')).toEqual({ t: 'won', btc: 2060, got: 60 });
  expect(paid).toEqual([['beni', 60], ['aki', 30]]);
  await one.stop(true);
});

test('one line at a time, and only so many rooms', async () => {
  const one = createApp([SITE]).listen(0), host = `localhost:${one.server!.port}`, a = connect('name=A', SITE, host);
  await a.hear(any);
  a.say({ t: 'say', text: 'one' }); a.say({ t: 'say', text: 'two' });
  await a.hear((m) => m.text === 'one'); await Bun.sleep(750);
  a.say({ t: 'say', text: 'three' });
  expect((await a.hear((m) => m.text === 'three')).line).toBe(2); // the second was too soon
  for (let left = 199; left > 0; left -= 40) expect((await Promise.all(Array.from({ length: Math.min(left, 40) }, () => connect('name=A', SITE, host).hear(any)))).every((m) => m?.t === 'room')).toBe(true); // not at once, or the system turns some away
  expect(await connect('name=A', SITE, host).hear(any)).toEqual({ t: 'no', code: BUSY });
  await one.stop(true);
});

test('a banned address gets no room', async () => {
  const from: unknown[] = [], one = createApp([SITE], { owner: async (id, ip) => { from.push(ip); return { id, muted: false, banned: id === 'bad', ...NEW }; } }).listen(0), p = connect('name=A&linked=1&open=1', SITE, `localhost:${one.server!.port}`);
  await new Promise((r) => { p.ws.onopen = r; });
  p.say({ t: 'me', token: 'bad' });
  expect(await p.hear(any)).toEqual({ t: 'no', code: BANNED });
  expect(from).toEqual([null]);
  expect(await (await fetch(`http://localhost:${one.server!.port}/rooms`)).json()).toEqual([]);
  await one.stop(true);
});

test('a party goes into a match together, one that suits it, and comes back together', async () => {
  const exp: Record<string, number> = { high: 1500, low: 100, near: 1400 }, one = createApp([SITE], { owner: async (id) => ({ id, muted: false, banned: false, ...NEW, exp: exp[id] ?? 0 }) }).listen(0), at = `localhost:${one.server!.port}`;
  const join = async (token: string, more = '') => { const p = connect(`name=${token}&linked=1${more}`, SITE, at); await new Promise((r) => { p.ws.onopen = r; }); p.say({ t: 'me', token }); return { ...p, first: await p.hear(any) }; };
  const names = (m: any) => m.players?.map((q: any) => q.name).join(), match = (list: string) => (m: any) => m.match && names(m) === list;
  const lead = await join('lead', '&loc=rusutsu'), { code } = lead.first, mate = await join('mate', `&room=${code}`);
  mate.say({ t: 'find' }); lead.say({ t: 'find' }); // only the host looks
  const m = await mate.hear(match('lead,mate'));
  expect(m).toMatchObject({ host: 0, title: 'Quick match', loc: 'rusutsu', ranked: false });
  expect(m.in).toBeGreaterThan(15_000);
  expect((await join('late', `&room=${code}`)).first).toEqual({ t: 'no', code: SHUT }); // the party is out
  expect((await join('thief', `&room=${m.code}`)).first).toEqual({ t: 'no', code: SHUT }); // no code opens a match
  expect([one.roomOf('mate'), await (await fetch(`http://${at}/rooms`)).json()]).toEqual([code, []]);
  const solo = await join('solo', '&loc=teine&find=1');
  expect(solo.first).toMatchObject({ players: [{ name: 'solo' }], listed: false });
  expect(await solo.hear(match('lead,mate,solo'))).toMatchObject({ code: m.code, loc: 'rusutsu' });
  // Four do not fit any more, so they get a match of their own.
  const four = await join('f1'); for (const f of ['f2', 'f3', 'f4']) await join(f, `&room=${four.first.code}`);
  four.say({ t: 'find' });
  expect((await four.hear(match('f1,f2,f3,f4'))).code).not.toBe(m.code);
  mate.say({ t: 'home' }); // the whole party, and only the party
  expect(await lead.hear((x) => !x.match && x.code === code && names(x) === 'lead,mate')).toMatchObject({ host: expect.any(Number) });
  expect(await solo.hear(match('solo'))).not.toHaveProperty('in');
  // Ranked: the closest level, never a casual match.
  const high = await join('high', '&find=1&ranked=1'), low = await join('low', '&find=1');
  await high.hear(match('high')); await low.hear((x) => x.match);
  const near = await join('near', '&find=1&ranked=1');
  expect(await near.hear(match('high,near'))).toMatchObject({ ranked: true });
  await one.stop(true);
});

test('after the race of a match every party is back in its own room, with the rank it won', async () => {
  const real = Date.now, one = createApp([SITE], { owner: async (id) => ({ id, muted: false, banned: false, ...NEW }), rank: async ({ exp }) => ({ btc: 60, gain: exp, exp: 20, wins: 1, losses: 0 }) }).listen(0), at = `localhost:${one.server!.port}`;
  let skip = 0; Date.now = () => real() + skip;
  try {
    const join = async (token: string) => { const p = connect(`name=${token}&linked=1&find=1&ranked=1`, SITE, at); await new Promise((r) => { p.ws.onopen = r; }); p.say({ t: 'me', token }); return { ...p, first: await p.hear(any) }; };
    const a = await join('aki'), b = await join('beni'), pose = (z: number, hearts = 3) => ({ t: 'at', at: [0, 0, 0, z, 0, 0, hearts, 0] });
    await a.hear((m) => m.players?.length === 2);
    skip += 20_000;
    await a.hear((m) => m.t === 'start');
    a.say({ t: 'ready' }); b.say({ t: 'ready' });
    await a.hear((m) => m.t === 'go');
    skip += 90_000;
    a.say(pose(-99_999)); await b.hear((m) => m.t === 'finish'); b.say(pose(-10, 0));
    await a.hear((m) => m.t === 'over');
    expect(await a.hear((m) => m.t === 'room' && !m.match)).toMatchObject({ code: a.first.code, players: [{ name: 'aki' }] });
    expect(await b.hear((m) => m.t === 'room' && !m.match)).toMatchObject({ code: b.first.code, players: [{ name: 'beni' }] });
    expect(await a.hear((m) => m.t === 'room' && m.players[0].tally?.exp === 20)).toMatchObject({ code: a.first.code });
  } finally { Date.now = real; await one.stop(true); }
});
