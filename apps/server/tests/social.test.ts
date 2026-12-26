import { afterAll, expect, test } from 'bun:test';
import { createApp } from '../src/app';
import { chat, type Me } from '../src/chat';
import type { Rpc } from '../src/db';
import { address, hash, seen } from '../src/db';
import { players } from '../src/players';
import { clean } from '../src/words';

const SITE = 'http://localhost:5173';
const people: Me[] = ['aki', 'beni', 'chika', 'dan'].map((id, i) => ({ id, uid: 100_000_001 + i, name: id, country: i === 2 ? 'ID' : 'JP', btc: 0, exp: 0, wins: 0, losses: 0, muted: id === 'dan', google: false, code: false }));
const who = (token: unknown) => people.find((p) => hash(p.id) === token), reports: unknown[] = [], visits: unknown[] = [];
// What chat_lines does, in short. The real one runs on Postgres in the browser check.
const saved: { id: number; hall: string | null; by: Me; to?: Me; text: string }[] = [], mates = ['aki', 'beni'], byId = (id: unknown) => people.find((p) => p.id === id)!;
let full = false;
const out = (l: (typeof saved)[number]) => ({ id: l.id, uid: l.by.uid, name: l.by.name, text: l.text, at: 1 });
const db: Rpc = async (name, a) => {
  if (name === 'chat_save') {
    if (full) throw new Error('down');
    const by = byId(a.p_by), to = people.find((p) => p.uid === a.p_uid);
    if (a.p_hall === null && !(to && mates.includes(by.id) && mates.includes(to.id))) return null as never;
    return saved.push({ id: saved.length + 1, hall: a.p_hall as string | null, by, to, text: a.p_text as string }) as never;
  }
  if (name === 'chat_past') return saved.filter((l) => l.hall !== null && l.hall === a.p_hall && (a.p_before === null || l.id < (a.p_before as number))).map(out) as never;
  if (name === 'chat_mates') return saved.filter((l) => l.to && [l.by.id, l.to.id].includes(a.p_me as string)).map((l) => ({ ...out(l), mate: l.by.id === a.p_me ? l.to!.uid : l.by.uid, fresh: l.by.id !== a.p_me })) as never;
  if (name === 'chat_line') return saved.filter((l) => l.id === a.p_id && l.by.id !== a.p_me && (l.hall === 'world' || l.hall === a.p_region || l.to?.id === a.p_me)).map((l) => ({ by_id: l.by.id, text: l.text })) as never;
  if (name === 'player_me') return [who(a.p_token)].filter(Boolean).map((p) => ({ ...p })) as never;
  if (name === 'friend_list') return (a.p_token === hash('aki') ? [{ uid: 100_000_002, name: 'beni', state: 'friend' }, { uid: 100_000_003, name: 'chika', state: 'asked' }] : []) as never;
  if (name === 'player_seen') { visits.push(a.p_ip); return [{ id: who(a.p_token)?.id, muted: false, banned: a.p_ip === '6.6.6.6' }] as never; }
  if (name === 'chat_report') { reports.push(a); return true as never; }
  throw new Error(name);
};
const app = createApp([SITE], { owner: async (t) => (people.some((p) => p.id === t) ? { id: t, muted: false, banned: false, exp: 0, wins: 0, losses: 0 } : null) });
app.use(chat([SITE], db, app.roomOf, () => 1e12 + performance.now() * 100, app.silence)).listen(0); // a hundred times faster, so nobody waits between two lines
afterAll(async () => { await app.stop(true); });

function line(path: string, token?: string, origin = SITE, ip = '1.2.3.4') {
  const ws = new WebSocket(`ws://localhost:${app.server!.port}/${path}`, { headers: { origin, 'cf-connecting-ip': ip, 'x-forwarded-for': '9.9.9.9' } }), heard: any[] = [];
  ws.onopen = () => { if (token) say({ t: 'me', token }); };
  ws.onmessage = (e) => heard.push(JSON.parse(e.data));
  const say = (m: unknown) => ws.send(JSON.stringify(m));
  const hear = async (fits: (m: any) => boolean) => { for (let i = 0; i < 200; i++) { const m = heard.find(fits); if (m) return m; await Bun.sleep(5); } return null; };
  return { ws, say, hear, heard };
}
const enter = async (token: string) => { const c = line('chat', token); await c.hear((m) => m.t === 'in'); await Bun.sleep(20); return c; };

test('the world hears everything, a region only itself, and links and bad words stay out', async () => {
  const [a, b, c] = await Promise.all(['aki', 'beni', 'chika'].map(enter));
  a.say({ t: 'say', to: 'world', text: 'hello  all' });
  expect((await c.hear((m) => m.t === 'line')).line).toMatchObject({ uid: 100_000_001, name: 'aki', text: 'hello all' });
  await Bun.sleep(20);
  a.say({ t: 'say', to: 'region', text: 'こんにちは' });
  expect(await b.hear((m) => m.to === 'region')).toMatchObject({ line: { text: 'こんにちは' } });
  await Bun.sleep(20);
  a.say({ t: 'say', to: 'world', text: 'see evil.com' });
  expect(await a.hear((m) => m.t === 'no')).toEqual({ t: 'no', why: 'link' });
  expect(c.heard.some((m) => m.to === 'region' || m.line?.text.includes('evil'))).toBe(false);
  const late = line('chat', 'chika'), past = await late.hear((m) => m.t === 'in');
  expect(past.world.map((l: any) => l.text)).toEqual(['hello all']);
  expect(past.region).toEqual([]);
  expect(JSON.stringify([past, ...c.heard])).not.toContain('"by"'); // whose account it is stays here
  const seat = line('play?name=Aki&linked=1', 'aki'); await seat.hear((m) => m.t === 'room');
  c.say({ t: 'report', id: past.world[0].id });
  expect(await c.hear((m) => m.why === 'reported')).not.toBeNull();
  expect(reports).toEqual([{ p_by: 'chika', p_about: 'aki', p_text: 'hello all' }]);
  a.say({ t: 'say', to: 'world', text: 'still here' });
  expect(await a.hear((m) => m.why === 'muted')).not.toBeNull();
  seat.say({ t: 'say', text: 'and here' });
  expect(await seat.hear((m) => m.t === 'muted')).not.toBeNull(); // in rooms as well
  seat.ws.close();
});
test('nobody talks without an account, silenced, or from another site', async () => {
  const none = line('chat'); await Bun.sleep(30); none.say({ t: 'say', to: 'world', text: 'x' });
  const old = line('chat', 'old'), dan = await enter('dan');
  expect(await old.hear((m) => m.why === 'moved')).not.toBeNull();
  dan.say({ t: 'say', to: 'world', text: 'x' });
  expect(await dan.hear((m) => m.why === 'muted')).not.toBeNull();
  expect(none.heard).toEqual([]);
  const far = line('chat', 'aki', 'https://evil.example'); await Bun.sleep(50);
  expect(far.heard).toEqual([]);
});
test('a friend is invited to the room, somebody who has not said yes is not', async () => {
  const [a, b, c] = await Promise.all(['aki', 'beni', 'chika'].map(enter)), seat = line('play?name=Aki&linked=1', 'aki'), { code } = await seat.hear((m) => m.t === 'room');
  a.say({ t: 'invite', uid: 100_000_002 });
  expect(await b.hear((m) => m.t === 'invite')).toEqual({ t: 'invite', uid: 100_000_001, name: 'aki', code });
  await Bun.sleep(20);
  a.say({ t: 'invite', uid: 100_000_003 });
  expect(await a.hear((m) => m.why === 'away')).not.toBeNull();
  expect(c.heard.some((m) => m.t === 'invite')).toBe(false);
  // Private lines reach the friend and nobody else, and somebody who is no friend is not reached.
  a.say({ t: 'mate', uid: 100_000_002, text: 'psst' });
  expect(await b.hear((m) => m.t === 'mate')).toMatchObject({ uid: 100_000_001, line: { text: 'psst' } });
  expect(await a.hear((m) => m.t === 'mate')).toMatchObject({ uid: 100_000_002 });
  c.say({ t: 'mate', uid: 100_000_001, text: 'let me in' });
  expect(await c.hear((m) => m.why === 'stranger')).not.toBeNull();
  expect(JSON.stringify([a.heard, c.heard.filter((m) => m.t === 'mate')])).not.toContain('let me in');
  const [again, other] = [line('chat', 'beni'), line('chat', 'chika')];
  expect((await again.hear((m) => m.t === 'in')).mates[100_000_001]).toMatchObject([{ text: 'psst' }]);
  expect((await other.hear((m) => m.t === 'in')).mates).toEqual({});
  // The room talks as well, and leaving is heard at once.
  const guest = line(`play?name=Gast&linked=1&room=${code}`, 'dan'); await guest.hear((m) => m.t === 'room');
  guest.say({ t: 'say', text: 'hi' });
  expect(await seat.hear((m) => m.t === 'say')).toEqual({ t: 'say', id: 2, name: 'Gast', text: 'hi', line: 1 });
  guest.say({ t: 'bye' });
  await Bun.sleep(50);
  expect(seat.heard.at(-1).players.length).toBe(1);
  seat.ws.close();
});
test('a line is saved before anybody hears it, waits for a friend who is away, and earlier ones can be asked for', async () => {
  const a = await enter('aki'); // beni is not there
  a.say({ t: 'mate', uid: 100_000_002, text: 'see you later' });
  expect(await a.hear((m) => m.t === 'mate' && m.line.text === 'see you later')).not.toBeNull();
  const b = line('chat', 'beni'), first = await b.hear((m) => m.t === 'in');
  expect([first.mates[100_000_001].at(-1).text, first.unread]).toEqual(['see you later', [100_000_001]]);
  full = true; await Bun.sleep(20);
  a.say({ t: 'say', to: 'world', text: 'lost' });
  expect(await a.hear((m) => m.why === 'broken')).not.toBeNull();
  full = false;
  expect(b.heard.some((m) => m.line?.text === 'lost')).toBe(false);
  await Bun.sleep(20); a.say({ t: 'say', to: 'world', text: 'newest' });
  const { line: last } = await b.hear((m) => m.line?.text === 'newest');
  b.say({ t: 'past', of: 'world', before: last.id });
  const past = await b.hear((m) => m.t === 'past');
  expect([past.of, past.lines.some((l: any) => l.id >= last.id), past.lines.some((l: any) => l.text === 'hello all')]).toEqual(['world', false, true]);
});
test('words', () => {
  expect(clean('you SHIT, Scunthorpe')).toBe('you ****, Scunthorpe');
  expect(clean('死ね')).toBe('**');
  expect(clean('my uid is 600545336')).toBe('my uid is 600545336');
  for (const bad of ['http://x', 'a@b', '0812 3456 7890', '  ']) expect(clean(bad)).toBeNull();
});
test('a banned address gets no chat, and only the header of Cloudflare counts', async () => {
  const bad = line('chat', 'beni', SITE, '6.6.6.6');
  expect(await bad.hear((m) => m.t === 'no')).toEqual({ t: 'no', why: 'banned' });
  expect(bad.heard.some((m) => m.t === 'in')).toBe(false);
  expect(new Set(visits)).toEqual(new Set(['1.2.3.4', '6.6.6.6']));
  expect([address({ 'x-forwarded-for': '1.1.1.1' }), address({ 'cf-connecting-ip': 'x; drop' }), address({ 'cf-connecting-ip': '2001:db8::1' })]).toEqual([null, null, '2001:db8::1']);
  expect([await seen(async () => [] as never)('t', null), await seen(async () => { throw new Error('down'); })('t', null)]).toEqual([null, undefined]); // moved, and nobody knows
});

test('friends see who is there, the time somebody leaves is kept, and each kind of race knows how many are in it', async () => {
  const left: unknown[] = [], own: Rpc = async (name, a) => { if (name === 'player_left') { left.push(a.p_id); return true as never; } return db(name, a); };
  const one = createApp([SITE], { owner: async (id) => ({ id, muted: false, banned: false, exp: 0, wins: 0, losses: 0 }) }), talk = chat([SITE], own, one.roomOf, undefined, undefined, one.racers);
  one.use(players([SITE], own, async () => null, undefined, talk.online)).use(talk).listen(0);
  const base = `localhost:${one.server!.port}`, here = async () => (await fetch(`http://${base}/here`)).json(), open = async (path: string, token: string) => { const ws = new WebSocket(`ws://${base}/${path}`, { headers: { origin: SITE } } as any); await new Promise<void>((r) => { ws.onmessage = () => r(); ws.onopen = () => ws.send(JSON.stringify({ t: 'me', token })); }); return ws; };
  const list = async () => (await (await fetch(`http://${base}/online/friends`, { headers: { authorization: 'Bearer aki' } })).json() as { friends: any[] }).friends.map((f) => [f.name, f.online]);
  expect(await list()).toEqual([['beni', false], ['chika', undefined]]); // chika has not said yes, so aki learns nothing
  const beni = await open('chat', 'beni'), tab = await open('chat', 'beni'), chika = await open('chat', 'chika');
  expect(await list()).toEqual([['beni', true], ['chika', undefined]]);
  expect(await here()).toEqual({ casual: 0, ranked: 0 });
  for (const ws of [beni, tab]) ws.send(JSON.stringify({ t: 'look', ranked: true }));
  chika.send(JSON.stringify({ t: 'look', ranked: true })); await Bun.sleep(30);
  expect(await here()).toEqual({ casual: 0, ranked: 2 }); // two tabs are one player
  const race = await open('play?name=chika&linked=1', 'chika');
  expect(await here()).toEqual({ casual: 1, ranked: 1 });
  chika.send(JSON.stringify({ t: 'look', ranked: null })); race.close(); tab.close(); await Bun.sleep(50);
  expect([left, await here()]).toEqual([[], { casual: 0, ranked: 1 }]); // the other tab is still open
  beni.close(); await Bun.sleep(50);
  expect([left, await list()]).toEqual([['beni'], [['beni', false], ['chika', undefined]]]);
  await one.stop(true);
});
