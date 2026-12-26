import { randomInt } from 'node:crypto';
import { LOCATION_IDS } from '@snow/sim/locations';
import { Elysia, status, t } from 'elysia';
import { websocket } from 'elysia/websocket';
import { Room, type Pose } from './room';

const MAX_ROOMS = 200;
const TICK = 66; // ms, 15 times a second
const MAX_MESSAGES = 40; // a second, from one player
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike

interface Seat { room: Room; id: number; second: number; count: number }

/** origins: the sites whose pages may connect. */
export function createApp(origins: string[]) {
  const rooms = new Map<string, Room>(), seats = new Map<string, Seat>();
  const freeCode = (): string => {
    const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    return rooms.has(code) ? freeCode() : code;
  };
  const timer = setInterval(() => { for (const r of rooms.values()) r.tick(); }, TICK);

  return new Elysia()
    .use(websocket({ maxPayloadLength: 512, idleTimeout: 60, backpressureLimit: 65_536, closeOnBackpressureLimit: true }))
    .onStop(() => clearInterval(timer))
    .get('/health', () => ({ ok: true, rooms: rooms.size, players: seats.size }))
    // With ?room= joins friends, without it opens a new room. Refusals come as an HTTP status before the upgrade.
    .ws('/play', {
      query: t.Object({
        name: t.String({ minLength: 1, maxLength: 16 }),
        room: t.Optional(t.String({ maxLength: 6 })),
        loc: t.Optional(t.Union(LOCATION_IDS.map((id) => t.Literal(id)))),
      }),
      body: t.Union([
        t.Object({ t: t.Literal('start') }),
        t.Object({ t: t.Literal('at'), at: t.Tuple([t.Number(), t.Number(), t.Number(), t.Number(), t.Number()]) }),
      ]),
      // Not in beforeHandle: that one runs again for every message.
      upgrade({ request, query }) {
        if (!origins.includes(request.headers.get('origin') ?? '')) throw status(403, 'origin');
        if (query.room ? !rooms.has(query.room) : rooms.size >= MAX_ROOMS) throw status(query.room ? 404 : 503, 'room');
        if (query.room && !rooms.get(query.room)!.open) throw status(409, 'full or racing');
      },
      open(ws) {
        const { name, loc } = ws.query, code = ws.query.room ?? freeCode();
        const room = rooms.get(code) ?? new Room(code, loc ?? 'hirafu');
        if (!room.open) return ws.close(4009, 'full or racing'); // two friends took the last seat at once
        rooms.set(code, room);
        seats.set(ws.id, { room, id: room.join(name, (m) => void ws.send(m)), second: 0, count: 0 });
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
        if (m.t === 'start') seat.room.start(seat.id, randomInt(1, 2 ** 31));
        else seat.room.move(seat.id, m.at as Pose);
      },
      close(ws) {
        const seat = seats.get(ws.id);
        if (!seat) return;
        seats.delete(ws.id);
        seat.room.leave(seat.id);
        if (!seat.room.players.length) rooms.delete(seat.room.code);
      },
    });
}
