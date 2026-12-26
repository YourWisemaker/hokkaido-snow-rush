import type { ChatLine, Hall, Here, Invite, Talk, Tally, ToChat } from '@snow/sim/wire';
import { Elysia, status, t } from 'elysia';
import { address, hash, seen, type Rpc } from './db';
import { lines, NAME_IT } from './flood';
import { clean } from './words';

const PAUSE = 1500; // ms between two lines of one player
const MAX_GUESTS = 500;
const MAX_TABS = 8; // lines of one account. A phone leaves dead ones behind for a while
const MAX_LINES = 50; // from one address
const MAX_MESSAGES = 20; // a second on one line, each may cost a call to the database
const FRESH = 20_000; // ms a list of friends is believed

export interface Me extends Tally { id: string; uid: number; name: string; country: string | null; btc: number; muted: boolean; google: boolean; code: boolean }
interface Guest { friends: number[]; asked: number; me: Me; token: string; last: number; invited: number; reported: Set<number>; ranked: boolean | null; send(m: ToChat): void }

/** World and region chat, private lines and invitations between friends. A line is saved first and heard after. Linked players only. roomOf: the code of the room an account is in. silenced: hears who loses their voice here. racers: who is in a room, and of which kind. */
export function chat(origins: string[], db: Rpc, roomOf: (account: string) => string | undefined, now: () => number = Date.now, silenced: (account: string) => void = () => {}, racers: () => { account?: string; ranked: boolean }[] = () => []) {
  const guests = new Map<string, Guest>(), asked = new Set<string>(), open = lines(MAX_LINES, MAX_MESSAGES);
  const busy = (ws: { send(m: ToChat): unknown; close(): unknown }) => { ws.send({ t: 'no', why: 'busy' }); ws.close(); };
  const key = (to: Hall, me: Me) => (to === 'world' ? 'world' : me.country && `region ${me.country}`);
  const tidy = (lines: ChatLine[]) => lines.map((l) => ({ ...l, name: clean(l.name) ?? 'Skier' }));
  const past = async (of: Talk, me: Me, before: number | null = null): Promise<ChatLine[]> => {
    const hall = typeof of === 'number' ? null : key(of, me);
    return hall === null && typeof of !== 'number' ? [] : tidy(await db<ChatLine[]>('chat_past', { p_me: me.id, p_hall: hall, p_uid: typeof of === 'number' ? of : null, p_before: before }));
  };
  /** What a player finds when the game opens, also what friends wrote meanwhile. */
  const waiting = async (me: Me): Promise<ToChat> => {
    const [world, region, own] = await Promise.all([past('world', me), past('region', me), db<(ChatLine & { mate: number; fresh: boolean })[]>('chat_mates', { p_me: me.id })]);
    const mates: Record<number, ChatLine[]> = {}, unread = new Set<number>();
    for (const { mate, fresh, ...line } of own) { (mates[mate] ??= []).push(...tidy([line])); if (fresh) unread.add(mate); }
    return { t: 'in', world, region, mates, unread: [...unread] };
  };
  /** The line as others may see it, saved, or null after telling the player what is wrong with it. */
  const say = async (g: Guest, hall: string | null, uid: number | null, text: string): Promise<ChatLine | null> => {
    const line = clean(text), why = g.me.muted ? 'muted' : now() - g.last < PAUSE ? 'fast' : line ? null : 'link';
    if (why) { g.send({ t: 'no', why }); return null; }
    g.last = now();
    const id = await db<number | null>('chat_save', { p_by: g.me.id, p_hall: hall, p_uid: uid, p_text: line });
    if (id === null) { g.send({ t: 'no', why: 'stranger' }); return null; }
    return { id, uid: g.me.uid, name: clean(g.me.name) ?? 'Skier', text: line!, at: Math.floor(Date.now() / 1000) };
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
    const line = await say(g, null, uid, text);
    if (line) for (const o of guests.values()) if (o.me.uid === uid) o.send({ t: 'mate', uid: g.me.uid, line }); else if (o.me.id === g.me.id) o.send({ t: 'mate', uid, line });
  };
  const talk = async (g: Guest, to: Hall, text: string) => {
    const hall = key(to, g.me), line = hall && await say(g, hall, null, text);
    if (line) for (const o of guests.values()) if (key(to, o.me) === hall) o.send({ t: 'line', to, line });
  };
  /** The game of every linked player keeps this line open, so whoever has one is there. */
  const online = (uid: number) => [...guests.values()].some((g) => g.me.uid === uid);
  const silence = (account: string) => { for (const o of guests.values()) if (o.me.id === account) o.me.muted = true; };
  const report = async (g: Guest, id: number) => {
    if (g.reported.has(id) || g.reported.size >= 20) return;
    const [line] = await db<{ by_id: string; text: string }[]>('chat_line', { p_me: g.me.id, p_region: key('region', g.me), p_id: id });
    if (!line) return;
    g.reported.add(id);
    if (await db<boolean>('chat_report', { p_by: g.me.id, p_about: line.by_id, p_text: line.text })) { silence(line.by_id); silenced(line.by_id); }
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
      t.Object({ t: t.Literal('past'), of: t.Union([t.Literal('world'), t.Literal('region'), t.Integer({ minimum: 1, maximum: 999_999_999 })]), before: t.Integer({ minimum: 1 }) }),
      t.Object({ t: t.Literal('read'), uid: t.Integer({ minimum: 1, maximum: 999_999_999 }) }),
      t.Object({ t: t.Literal('look'), ranked: t.Nullable(t.Boolean()) }),
      t.Object({ t: t.Literal('invite'), uid: t.Integer({ minimum: 1, maximum: 999_999_999 }) }),
    ]),
    upgrade({ request }) {
      if (!origins.includes(request.headers.get('origin') ?? '')) throw status(403, 'origin');
    },
    open(ws) {
      if (!open.open(ws.id, address(ws.headers))) return busy(ws);
      setTimeout(() => { if (!guests.has(ws.id) && !asked.has(ws.id)) ws.close(); }, NAME_IT);
    },
    // Counted before validation, so that rubbish counts too.
    parse(ws) { if (!open.says(ws.id)) ws.close(1008, 'too many messages'); },
    async message(ws, m) {
      const g = guests.get(ws.id);
      try {
        if (m.t === 'me') {
          if (g || asked.has(ws.id)) return;
          if (guests.size + asked.size >= MAX_GUESTS) return busy(ws);
          asked.add(ws.id);
          const [[me], visit] = await Promise.all([db<Me[]>('player_me', { p_token: hash(m.token) }), seen(db)(m.token, address(ws.headers))]).catch((e) => { asked.delete(ws.id); throw e; });
          if (!asked.delete(ws.id)) return; // gone meanwhile
          if (!me) { ws.send({ t: 'no', why: 'moved' } satisfies ToChat); ws.close(); return; }
          if (visit?.banned) { ws.send({ t: 'no', why: 'banned' } satisfies ToChat); ws.close(); return; }
          if ([...guests.values()].filter((o) => o.me.id === me.id).length >= MAX_TABS) return busy(ws);
          const early: ToChat[] = []; // said while the saved lines are on their way
          let ready = false;
          const guest: Guest = { me, token: m.token, last: 0, invited: 0, asked: -Infinity, friends: [], reported: new Set(), ranked: null, send: (x) => { if (ready) ws.send(x); else early.push(x); } };
          guests.set(ws.id, guest);
          const first = await waiting(me).catch((e) => { guests.delete(ws.id); ws.close(); throw e; }); // the game tries again by itself
          ready = true;
          for (const x of [first, ...early]) guest.send(x);
        } else if (!g) return;
        else if (m.t === 'look') g.ranked = m.ranked;
        else if (m.t === 'say') await talk(g, m.to, m.text);
        else if (m.t === 'mate') await whisper(g, m.uid, m.text);
        else if (m.t === 'past') g.send({ t: 'past', of: m.of, lines: await past(m.of, g.me, m.before) });
        else if (m.t === 'read') await db('chat_read', { p_me: g.me.id, p_uid: m.uid });
        else if (m.t === 'report') await report(g, m.id);
        else await invite(g, m.uid);
      } catch { ws.send({ t: 'no', why: 'broken' } satisfies ToChat); } // the database did not answer, db.ts has logged it
    },
    close(ws) {
      open.close(ws.id);
      asked.delete(ws.id);
      const g = guests.get(ws.id);
      guests.delete(ws.id);
      if (g && !online(g.me.uid)) void db('player_left', { p_id: g.me.id }).catch(() => {}); // db.ts has logged it
    },
  }), { silence, online });
}
