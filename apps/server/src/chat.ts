import type { ChatLine, Hall, Here, Invite, ToChat, Tally } from '@snow/sim/wire';
import { Elysia, status, t } from 'elysia';
import { address, hash, seen, type Rpc } from './db';
import { clean } from './words';

const KEEP = 50; // lines of each hall, in memory only
const PAUSE = 1500; // ms between two lines of one player
const MAX_GUESTS = 500;
const FRESH = 20_000; // ms a list of friends is believed
const PAIRS = 1000;
const HALLS = 100; // lines are kept for this many regions, the quietest one goes first

export interface Me extends Tally { id: string; uid: number; name: string; country: string | null; btc: number; muted: boolean; google: boolean; code: boolean }
interface Pair { ids: string[]; uids: number[]; lines: (ChatLine & { by: string })[] }
interface Guest { friends: number[]; asked: number; me: Me; token: string; last: number; invited: number; reported: Set<number>; ranked: boolean | null; send(m: ToChat): void }

/** World and region chat, private lines and invitations between friends. Linked players only. roomOf: the code of the room an account is in. silenced: hears who loses their voice here. racers: who is in a room, and of which kind. */
export function chat(origins: string[], db: Rpc, roomOf: (account: string) => string | undefined, now: () => number = Date.now, silenced: (account: string) => void = () => {}, racers: () => { account?: string; ranked: boolean }[] = () => []) {
  const guests = new Map<string, Guest>(), asked = new Set<string>(), halls = new Map<string, (ChatLine & { by: string })[]>();
  const pairs = new Map<string, Pair>(); // private lines, by both accounts
  let next = 1;
  const own = ({ by: _, ...line }: ChatLine & { by: string }): ChatLine => line;
  const key = (to: Hall, me: Me) => (to === 'world' ? 'world' : me.country && `region ${me.country}`);
  const past = (to: Hall, me: Me): ChatLine[] => (halls.get(key(to, me) ?? '') ?? []).map(own);

  const mates = (me: Me) => Object.fromEntries([...pairs.values()].filter((p) => p.ids.includes(me.id)).map((p) => [p.uids[p.ids[0] === me.id ? 1 : 0]!, p.lines.map(own)]));
  /** The line as others may see it, or null after telling the player what is wrong with it. */
  const say = (g: Guest, text: string): ChatLine | null => {
    const line = clean(text), why = g.me.muted ? 'muted' : now() - g.last < PAUSE ? 'fast' : line ? null : 'link';
    if (why) { g.send({ t: 'no', why }); return null; }
    g.last = now();
    return { id: next++, uid: g.me.uid, name: clean(g.me.name) ?? 'Skier', text: line! };
  };
  /** Where a friend is. Empty, after telling the player, when they are no friend or have the chat closed. */
  const reach = async (g: Guest, uid: number): Promise<Guest[]> => {
    if (now() - g.asked > FRESH) {
      g.friends = (await db<{ uid: number; state: string }[]>('friend_list', { p_token: hash(g.token) })).filter((f) => f.state === 'friend').map((f) => f.uid);
      g.asked = now();
    }
    const there = g.friends.includes(uid) ? [...guests.values()].filter((o) => o.me.uid === uid) : [];
    if (!there.length) g.send({ t: 'no', why: 'away' });
    return there;
  };
  const whisper = async (g: Guest, uid: number, text: string) => {
    const there = await reach(g, uid), said = there.length ? say(g, text) : null;
    if (!said) return;
    const o = there[0]!.me, ids = [g.me.id, o.id].sort(), k = ids.join(), pair = pairs.get(k) ?? { ids, uids: ids[0] === g.me.id ? [g.me.uid, uid] : [uid, g.me.uid], lines: [] };
    pair.lines.push({ ...said, by: g.me.id });
    if (pair.lines.length > KEEP) pair.lines.shift();
    pairs.delete(k); pairs.set(k, pair);
    if (pairs.size > PAIRS) pairs.delete(pairs.keys().next().value!);
    for (const x of there) x.send({ t: 'mate', uid: g.me.uid, line: said });
    for (const x of guests.values()) if (x.me.id === g.me.id) x.send({ t: 'mate', uid, line: said });
  };
  const talk = (g: Guest, to: Hall, text: string) => {
    const hall = key(to, g.me), said = hall && say(g, text);
    if (!hall || !said) return;
    const lines = halls.get(hall) ?? [];
    lines.push({ ...said, by: g.me.id });
    if (lines.length > KEEP) lines.shift();
    halls.delete(hall); halls.set(hall, lines);
    if (halls.size > HALLS) halls.delete([...halls.keys()].find((h) => h !== 'world')!);
    for (const o of guests.values()) if (key(to, o.me) === hall) o.send({ t: 'line', to, line: said });
  };
  /** The game of every linked player keeps this line open, so whoever has one is there. */
  const online = (uid: number) => [...guests.values()].some((g) => g.me.uid === uid);
  const silence = (account: string) => { for (const o of guests.values()) if (o.me.id === account) o.me.muted = true; };
  const report = async (g: Guest, id: number) => {
    const line = [key('world', g.me), key('region', g.me)].flatMap((h) => halls.get(h ?? '') ?? []).concat([...pairs.values()].filter((p) => p.ids.includes(g.me.id)).flatMap((p) => p.lines)).find((l) => l.id === id);
    if (!line || line.by === g.me.id || g.reported.has(id) || g.reported.size >= 20) return;
    g.reported.add(id);
    if (await db<boolean>('chat_report', { p_by: g.me.id, p_about: line.by, p_text: line.text })) { silence(line.by); silenced(line.by); }
    g.send({ t: 'no', why: 'reported' });
  };
  /** Everybody once, also with two tabs open. The room somebody is in counts, not the list they looked at before. */
  const here = (): Here => {
    const kinds = new Map<unknown, boolean>();
    for (const g of guests.values()) if (g.ranked !== null) kinds.set(g.me.id, g.ranked);
    for (const r of racers()) kinds.set(r.account ?? r, r.ranked);
    const ranked = [...kinds.values()].filter(Boolean).length;
    return { casual: kinds.size - ranked, ranked };
  };
  const invite = async (g: Guest, uid: number) => {
    const code = roomOf(g.me.id);
    if (!code) return;
    if (now() - g.invited < PAUSE) return g.send({ t: 'no', why: 'fast' });
    g.invited = now();
    const there = await reach(g, uid), card: Invite = { uid: g.me.uid, name: clean(g.me.name) ?? 'Skier', code };
    for (const o of there) o.send({ t: 'invite', ...card });
    if (there.length) g.send({ t: 'no', why: 'invited' });
  };

  return Object.assign(new Elysia().get('/here', ({ set }) => { set.headers['access-control-allow-origin'] = '*'; return here(); }).ws('/chat', {
    body: t.Union([
      t.Object({ t: t.Literal('me'), token: t.String({ minLength: 1, maxLength: 100 }) }),
      t.Object({ t: t.Literal('say'), to: t.Union([t.Literal('world'), t.Literal('region')]), text: t.String({ minLength: 1, maxLength: 120 }) }),
      t.Object({ t: t.Literal('mate'), uid: t.Integer({ minimum: 1, maximum: 999_999_999 }), text: t.String({ minLength: 1, maxLength: 120 }) }),
      t.Object({ t: t.Literal('report'), id: t.Integer({ minimum: 1 }) }),
      t.Object({ t: t.Literal('look'), ranked: t.Nullable(t.Boolean()) }),
      t.Object({ t: t.Literal('invite'), uid: t.Integer({ minimum: 1, maximum: 999_999_999 }) }),
    ]),
    upgrade({ request }) {
      if (!origins.includes(request.headers.get('origin') ?? '')) throw status(403, 'origin');
    },
    async message(ws, m) {
      const g = guests.get(ws.id);
      try {
        if (m.t === 'me') {
          if (g || asked.has(ws.id)) return;
          if (guests.size + asked.size >= MAX_GUESTS) { ws.send({ t: 'no', why: 'busy' } satisfies ToChat); ws.close(); return; }
          asked.add(ws.id);
          const [[me], visit] = await Promise.all([db<Me[]>('player_me', { p_token: hash(m.token) }), seen(db)(m.token, address(ws.headers))]).catch((e) => { asked.delete(ws.id); throw e; });
          if (!asked.delete(ws.id)) return; // gone meanwhile
          if (!me) { ws.send({ t: 'no', why: 'moved' } satisfies ToChat); ws.close(); return; }
          if (visit?.banned) { ws.send({ t: 'no', why: 'banned' } satisfies ToChat); ws.close(); return; }
          guests.set(ws.id, { me, token: m.token, last: 0, invited: 0, asked: -Infinity, friends: [], reported: new Set(), ranked: null, send: (x) => void ws.send(x) });
          ws.send({ t: 'in', world: past('world', me), region: past('region', me), mates: mates(me) } satisfies ToChat);
        } else if (!g) return;
        else if (m.t === 'look') g.ranked = m.ranked;
        else if (m.t === 'say') talk(g, m.to, m.text);
        else if (m.t === 'mate') await whisper(g, m.uid, m.text);
        else if (m.t === 'report') await report(g, m.id);
        else await invite(g, m.uid);
      } catch { ws.send({ t: 'no', why: 'broken' } satisfies ToChat); } // the database did not answer, db.ts has logged it
    },
    close(ws) {
      asked.delete(ws.id);
      const g = guests.get(ws.id);
      guests.delete(ws.id);
      if (g && !online(g.me.uid)) void db('player_left', { p_id: g.me.id }).catch(() => {}); // db.ts has logged it
    },
  }), { silence, online });
}
