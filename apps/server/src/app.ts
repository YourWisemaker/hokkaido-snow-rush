import { randomInt } from 'node:crypto';
import { LOCATION_IDS } from '@snow/sim/locations';
import type { LocationId } from '@snow/sim/types';
import { ACCOUNT, BANNED, BUSY, GONE, KICKED, MOVED, SHUT, TITLE, TWICE, type Tally, type ToPlayer } from '@snow/sim/wire';
import { Elysia, status, t } from 'elysia';
import { websocket } from 'elysia/websocket';
import { address, type Owner } from './db';
import { lines, NAME_IT, pace } from './flood';
import { MAX_PLAYERS, newSeed, Room, type Race, type Score } from './room';
import { clean } from './words';

const MAX_ROOMS = 200;
const KEEP = 5 * 60_000; // ms an empty room waits: a phone drops the connection while its owner sends the link in another app
const TICK = 66; // ms, 15 times a second
const TALK = 700; // ms between two lines of one player
const MAX_MESSAGES = 40; // a second, from one player
const MAX_LINES = 50, MAX_REQUESTS = 600; // from one address: open at once, and in a minute
const MAX_BODY = 512 * 1024; // bytes. The largest is a save of 60,000 characters
const LISTED = 30; // open rooms in one answer
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike

/** home: the room of their party, while they are in a match. account: whose seat it is, for a linked player. token: tells their devices apart. */
interface Seat { room: Room; home?: Room; id: number; said: number; muted: boolean; reported: Set<string>; account?: string; token?: string; send(m: ToPlayer): void; close(code: number, why: string): void }

const REPORTS = 20; // by one player in one room

/** What the races need from the database. save: gets every finished race. owner: the account behind a token, for a visitor from this address, null when it moved, undefined when nobody knows. Without it there are no accounts and anybody may race. pay: adds Bitcoin, answers with how many they have now. rank: writes down what a ranked race brought, answers with what they have now. gain: the EXP that really came or went. report: about a line in a room, true once that silences whoever wrote it. */
export interface Keeper { save?(race: Race): void; owner?(token: string, ip: string | null): Promise<Owner | null | undefined>; report?(by: string, about: string, text: string): Promise<boolean>; pay?(account: string, btc: number): Promise<number>; rank?(score: Score): Promise<Tally & { btc: number; gain: number }> }

/** origins: the sites whose pages may connect. */
export function createApp(origins: string[], { save, owner, pay, rank, report }: Keeper = {}) {
  const rooms = new Map<string, Room>(), seats = new Map<string, Seat>(), asked = new Set<string>(); // asked: who waits for the answer about their account
  const freeCode = (): string => {
    const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    return rooms.has(code) ? freeCode() : code;
  };
  const away = (r: Room) => [...seats.values()].some((s) => s.home === r); // its party is in a match
  const clear = (age: number) => { for (const [code, r] of rooms) if (!r.players.length && Date.now() - r.emptySince >= age && !away(r)) rooms.delete(code); };
  /** Everybody in a room, whoever came first first. */
  const inside = (r: Room) => [...seats.values()].filter((s) => s.room === r).sort((a, b) => a.id - b.id);
  const move = (s: Seat, to: Room, home?: Room) => { const p = s.room.leave(s.id); s.room = to; s.home = home; if (p) s.id = to.admit(p); };
  /** The whole party into the match that suits it best: in ranked the closest level, otherwise the fullest. None has room for all of them: a new one. */
  const find = (party: Room) => {
    const group = inside(party), { ranked, level } = party;
    const [best] = [...rooms.values()].filter((r) => r.match && r.ranked === ranked && r.open && r.players.length + group.length <= MAX_PLAYERS)
      .sort((a, b) => (ranked ? Math.abs(a.level - level) - Math.abs(b.level - level) : b.players.length - a.players.length));
    const code = freeCode(), to = best ?? new Room(code, party.place, done, undefined, false, 'Quick match', ranked, true);
    if (!best) rooms.set(code, to);
    for (const s of group) move(s, to, party);
  };
  const timer = setInterval(() => { for (const r of rooms.values()) r.tick(); clear(KEEP); }, TICK);
  const refuse = (ws: { send(m: ToPlayer): unknown; close(code: number, why: string): unknown }, code: number, why: string) => { ws.send({ t: 'no', code }); ws.close(code, why); };
  const done = (race: Race, room: Room) => {
    for (const s of inside(room)) if (s.home) move(s, s.home); // a match is one race, then every party is back in its own room
    save?.(race);
    const seatsOf = (account: string) => [...seats.values()].filter((s) => s.account === account);
    // A casual race pays the same Bitcoin and leaves rank, wins and losses alone.
    if (!race.ranked) { for (const { account, btc: got } of race.scores) if (got) pay?.(account, got).then((btc) => { for (const s of seatsOf(account)) s.send({ t: 'won', btc, got }); }, () => {}); return; } // db.ts has logged it
    if (rank) for (const score of race.scores) rank(score).then(({ btc, gain, exp, wins, losses }) => {
      const tally = { exp, wins, losses };
      for (const s of seatsOf(score.account)) { s.send({ t: 'won', btc, got: score.btc, gain, tally }); s.room.rank(score.account, tally); }
    }, () => {}); // db.ts has logged it
  };
  const out = (ws: string) => {
    const seat = seats.get(ws);
    if (!seat) return;
    seats.delete(ws);
    seat.room.leave(seat.id);
  };
  const enter = (ws: { id: string; query: { name: string; gear?: string; loc?: LocationId; room?: string; open?: string; ranked?: string; find?: string; title?: string; country?: string }; send(m: ToPlayer): unknown; close(code: number, why: string): unknown }, who?: Owner, token?: string): void => {
    const account = who?.id;
    const close = (code: number, why: string) => refuse(ws, code, why);
    // One seat an account. The same device may have lost its line, so there the new one counts.
    if (account) for (const [id, seat] of seats) if (seat.account === account) {
      if (seat.token !== token) return close(TWICE, 'already racing');
      out(id);
      seat.close(TWICE, 'opened again');
    }
    const { name, gear, loc, room: wanted, open, ranked, find: match, title, country } = ws.query;
    if (!wanted && rooms.size >= MAX_ROOMS) clear(0);
    if (!wanted && rooms.size >= MAX_ROOMS) return close(BUSY, 'busy');
    const code = wanted ?? freeCode(), room = wanted ? rooms.get(code) : new Room(code, loc ?? 'hirafu', done, undefined, open === '1', clean(title ?? '') ?? '', ranked === '1');
    if (!room) return close(GONE, 'no such room');
    if (account && room.barred.has(account)) return close(KICKED, 'sent away');
    if (!room.open || room.match || away(room)) return close(SHUT, 'full or racing');
    rooms.set(code, room);
    const send = (m: ToPlayer) => void ws.send(m);
    seats.set(ws.id, { room, id: room.join(clean(name) ?? 'Skier', gear ?? '', send, account, country, who && { exp: who.exp, wins: who.wins, losses: who.losses }), said: 0, muted: !!who?.muted, reported: new Set(), account, token, send, close });
    if (match && !wanted) find(room);
  };
  const silence = (account: string) => { for (const s of seats.values()) if (s.account === account) s.muted = true; };
  const complain = async (seat: Seat, line: number) => {
    const about = seat.room.written(line);
    if (!report || !seat.account || !about || about.account === seat.account) return;
    if (!about.account) return seat.send({ t: 'report', ok: false });
    if (!seat.reported.has(about.account) && seat.reported.size < REPORTS) {
      seat.reported.add(about.account);
      try { if (await report(seat.account, about.account, about.text)) silence(about.account); } catch { seat.reported.delete(about.account); return; } // db.ts has logged it
    }
    seat.send({ t: 'report', ok: true });
  };
  const where = t.Union(LOCATION_IDS.map((id) => t.Literal(id))), n = t.Number({ minimum: -1e7, maximum: 1e7 }); // the others draw what is in here
  const asks = pace(MAX_REQUESTS), open = lines(MAX_LINES, MAX_MESSAGES);

  const app = new Elysia({ serve: { maxRequestBodySize: MAX_BODY } })
    // First of all, for every route of the server.
    .onRequest(({ request }) => { if (!asks(address({ 'cf-connecting-ip': request.headers.get('cf-connecting-ip') ?? undefined }))) return new Response('too many requests', { status: 429, headers: { 'retry-after': '60', 'access-control-allow-origin': '*' } }); })
    .use(websocket({ maxPayloadLength: 512, idleTimeout: 60, backpressureLimit: 65_536, closeOnBackpressureLimit: true }))
    .onStop(() => clearInterval(timer))
    // Any page may read this one: the game asks it whether the server is awake.
    .get('/health', ({ set }) => { set.headers['access-control-allow-origin'] = '*'; return { ok: true, guests: !owner, rooms: rooms.size, players: seats.size }; })
    // The rooms anybody may join, with ?ranked= only one kind. A private one is never in here.
    .get('/rooms', { query: t.Object({ ranked: t.Optional(t.Union([t.Literal('0'), t.Literal('1')])) }) }, ({ query: { ranked }, set }) => { set.headers['access-control-allow-origin'] = '*'; return [...rooms.values()].filter((r) => !ranked || r.ranked === (ranked === '1')).flatMap((r) => r.offer ?? []).slice(0, LISTED); })
    // With ?find=1 it goes straight into a match, from a private room of their own.
    // With ?room= joins friends, without it opens a new room, with ?open=1 one that is in the list, with ?ranked=1 one that counts for the rank.
    .ws('/play', {
      query: t.Object({
        name: t.String({ minLength: 1, maxLength: 16 }),
        gear: t.Optional(t.String({ maxLength: 120, pattern: '^[a-z0-9.-]*$' })),
        room: t.Optional(t.String({ maxLength: 6 })),
        loc: t.Optional(where),
        linked: t.Optional(t.Literal('1')),
        country: t.Optional(t.String({ pattern: '^[A-Z]{2}$' })),
        title: t.Optional(t.String({ maxLength: TITLE })),
        open: t.Optional(t.Literal('1')),
        ranked: t.Optional(t.Literal('1')),
        find: t.Optional(t.Literal('1')),
      }),
      body: t.Union([
        t.Object({ t: t.Literal('me'), token: t.String({ minLength: 1, maxLength: 100 }) }),
        t.Object({ t: t.Literal('start') }),
        t.Object({ t: t.Literal('ready') }),
        t.Object({ t: t.Literal('loc'), loc: where }),
        t.Object({ t: t.Literal('say'), text: t.String({ minLength: 1, maxLength: 120 }) }),
        t.Object({ t: t.Literal('kick'), id: t.Integer({ minimum: 1 }) }),
        t.Object({ t: t.Literal('report'), line: t.Integer({ minimum: 1 }) }),
        t.Object({ t: t.Literal('find') }),
        t.Object({ t: t.Literal('home') }),
        t.Object({ t: t.Literal('bye') }),
        t.Object({ t: t.Literal('at'), at: t.Tuple([n, n, n, n, n, n, n, n]) }),
      ]),
      // Not in beforeHandle: that one runs again for every message.
      upgrade({ request }) {
        if (!origins.includes(request.headers.get('origin') ?? '')) throw status(403, 'origin');
      },
      open(ws) {
        if (!open.open(ws.id, address(ws.headers))) return refuse(ws, BUSY, 'busy');
        if (ws.query.linked) { setTimeout(() => { if (!seats.has(ws.id) && !asked.has(ws.id)) ws.close(); }, NAME_IT); return; } // says first who they are
        if (owner) refuse(ws, ACCOUNT, 'no account'); else enter(ws);
      },
      // Counted before validation, so that rubbish counts too.
      parse(ws) {
        if (!open.says(ws.id)) ws.close(1008, 'too many messages');
      },
      async message(ws, m) {
        if (m.t === 'me') {
          if (!ws.query.linked || seats.has(ws.id) || asked.has(ws.id)) return;
          asked.add(ws.id);
          const account = await owner?.(m.token, address(ws.headers));
          if (!asked.delete(ws.id)) return; // gone meanwhile
          if (account === null) refuse(ws, MOVED, 'account moved'); else if (account?.banned) refuse(ws, BANNED, 'banned'); else enter(ws, account, m.token);
          return;
        }
        const seat = seats.get(ws.id);
        if (!seat) return;
        const { room, id } = seat;
        if (m.t === 'bye') { out(ws.id); ws.close(); }
        else if (m.t === 'say') {
          const line = clean(m.text);
          if (seat.muted) seat.send({ t: 'muted' });
          else if (!line) seat.send({ t: 'link' });
          else if (Date.now() - seat.said >= TALK) { seat.said = Date.now(); room.say(id, line); }
        } else if (m.t === 'start') room.start(id, newSeed());
        else if (m.t === 'find') { if (room.leads(id)) find(room); }
        else if (m.t === 'home') { const { home } = seat; if (home && room.waiting) for (const s of inside(room)) if (s.home === home) move(s, home); }
        else if (m.t === 'ready') room.ready(id);
        else if (m.t === 'kick') {
          const gone = [...seats].find(([, s]) => s.room === room && s.id === m.id);
          if (gone && room.kick(id, m.id)) { seats.delete(gone[0]); gone[1].close(KICKED, 'sent away'); }
        } else if (m.t === 'report') await complain(seat, m.line);
        else if (m.t === 'loc') room.goto(id, m.loc);
        else room.move(id, m.at);
      },
      close(ws) {
        open.close(ws.id);
        asked.delete(ws.id);
        out(ws.id);
      },
    });
  /** racers: who is in a room, and of which kind. roomOf: the code of the room an account is in, in a match that of their party. silence: takes away their voice in every room. */
  return Object.assign(app, { silence, racers: () => [...seats.values()].map((s) => ({ account: s.account, ranked: s.room.ranked })), roomOf: (account: string) => [...seats.values()].flatMap((s) => (s.account === account ? (s.home ?? s.room).code : []))[0] });
}
