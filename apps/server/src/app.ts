import { randomInt } from 'node:crypto';
import { LOCATION_IDS } from '@snow/sim/locations';
import { BUSY, GONE, SHUT } from '@snow/sim/wire';
import { Elysia, status, t } from 'elysia';
import { websocket } from 'elysia/websocket';
import { Room, type Race } from './room';

const MAX_ROOMS = 200;
const KEEP = 5 * 60_000; // ms an empty room waits: a phone drops the connection while its owner sends the link in another app
const TICK = 66; // ms, 15 times a second
const MAX_MESSAGES = 40; // a second, from one player
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike

interface Seat { room: Room; id: number; second: number; count: number }

/** origins: the sites whose pages may connect. save: gets every finished race. */
export function createApp(origins: string[], save?: (race: Race) => void) {
  const rooms = new Map<string, Room>(), seats = new Map<string, Seat>();
  const freeCode = (): string => {
    const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    return rooms.has(code) ? freeCode() : code;
  };
  const clear = (age: number) => { for (const [code, r] of rooms) if (!r.players.length && Date.now() - r.emptySince >= age) rooms.delete(code); };
  const timer = setInterval(() => { for (const r of rooms.values()) r.tick(); clear(KEEP); }, TICK);
  const where = t.Union(LOCATION_IDS.map((id) => t.Literal(id))), n = t.Number();

  return new Elysia()
    .use(websocket({ maxPayloadLength: 512, idleTimeout: 60, backpressureLimit: 65_536, closeOnBackpressureLimit: true }))
    .onStop(() => clearInterval(timer))
    // Any page may read this one: the game asks it whether the server is awake.
    .get('/health', ({ set }) => { set.headers['access-control-allow-origin'] = '*'; return { ok: true, rooms: rooms.size, players: seats.size }; })
    // With ?room= joins friends, without it opens a new room.
    .ws('/play', {
      query: t.Object({
        name: t.String({ minLength: 1, maxLength: 16 }),
        gear: t.Optional(t.String({ maxLength: 120, pattern: '^[a-z0-9.-]*$' })),
        room: t.Optional(t.String({ maxLength: 6 })),
        loc: t.Optional(where),
      }),
      body: t.Union([
        t.Object({ t: t.Literal('start') }),
        t.Object({ t: t.Literal('ready') }),
        t.Object({ t: t.Literal('loc'), loc: where }),
        t.Object({ t: t.Literal('at'), at: t.Tuple([n, n, n, n, n, n, n, n]) }),
      ]),
      // Not in beforeHandle: that one runs again for every message.
      upgrade({ request }) {
        if (!origins.includes(request.headers.get('origin') ?? '')) throw status(403, 'origin');
      },
      open(ws) {
        const { name, gear, loc, room: asked } = ws.query;
        if (!asked && rooms.size >= MAX_ROOMS) clear(0);
        if (!asked && rooms.size >= MAX_ROOMS) return ws.close(BUSY, 'busy');
        const code = asked ?? freeCode(), room = asked ? rooms.get(code) : new Room(code, loc ?? 'hirafu', save);
        if (!room) return ws.close(GONE, 'no such room');
        if (!room.open) return ws.close(SHUT, 'full or racing');
        rooms.set(code, room);
        seats.set(ws.id, { room, id: room.join(name, gear ?? '', (m) => void ws.send(m)), second: 0, count: 0 });
      },
      // Counted before validation, so that rubbish counts too.
      parse(ws) {
        const seat = seats.get(ws.id), second = Math.floor(Date.now() / 1000);
        if (!seat) return;
        if (seat.second !== second) { seat.second = second; seat.count = 0; }
        if (++seat.count > MAX_MESSAGES) ws.close(1008, 'too many messages');
      },
      message(ws, m) {
        const seat = seats.get(ws.id);
        if (!seat) return;
        const { room, id } = seat;
        if (m.t === 'start') room.start(id, randomInt(1, 2 ** 31));
        else if (m.t === 'ready') room.ready(id);
        else if (m.t === 'loc') room.goto(id, m.loc);
        else room.move(id, m.at);
      },
      close(ws) {
        const seat = seats.get(ws.id);
        if (!seat) return;
        seats.delete(ws.id);
        seat.room.leave(seat.id);
      },
    });
}
