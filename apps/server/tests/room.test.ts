import { expect, test } from 'bun:test';
import type { Pose, ToPlayer } from '@snow/sim/wire';
import { Room, type Race } from '../src/room';

const at = (s: number, hearts = 3): Pose => [0, 0, 0, -s, 0, 0, hearts, 0], HOME = at(99999);

function hill(accounts: string[] = []) {
  let clock = 1000;
  const saved: Race[] = [], room = new Room('ABCDEF', 'hirafu', (r) => saved.push(r), () => clock), heard: ToPlayer[][] = [[], [], [], [], [], []];
  const join = (i: number) => room.join(`p${i}`, 'skis', (m) => heard[i]!.push(m), accounts[i]);
  const last = (i: number) => heard[i]!.at(-1)!;
  /** Two friends on their way down. */
  const race = () => { const a = join(0), b = join(1); room.start(a, 5); room.ready(a); room.ready(b); clock += 3000; return [a, b] as const; };
  return { room, join, last, heard, saved, race, wait: (ms: number) => { clock += ms; } };
}

test('only the host picks the mountain and starts, and not alone', () => {
  const { room, join, last } = hill(), a = join(0);
  room.start(a, 5);
  expect(last(0).t).toBe('room');
  const b = join(1);
  room.start(b, 5); room.goto(b, 'teine');
  expect(last(1)).toMatchObject({ t: 'room', loc: 'hirafu', players: [{ gear: 'skis' }, {}] });
  room.goto(a, 'teine');
  expect(last(1)).toMatchObject({ t: 'room', loc: 'teine' });
  room.start(a, 5);
  expect(last(1)).toMatchObject({ t: 'start', seed: 5 });
  expect(room.open).toBe(false);
});

test('the signal comes when every hill is there, or after twenty seconds', () => {
  const { room, join, last } = hill(), a = join(0), b = join(1);
  room.start(a, 5);
  room.ready(a); room.tick();
  expect(last(0).t).toBe('start');
  room.ready(b);
  expect(last(0)).toEqual({ t: 'go', in: 3000 });
  const slow = hill(), c = slow.join(0);
  slow.join(1); slow.room.start(c, 5); slow.room.ready(c);
  slow.wait(20_001); slow.room.tick();
  expect(slow.last(0).t).toBe('go');
});

test('the clock of the room gives time and place, the race ends with the last one, and the next can start', () => {
  const { room, last, saved, race, wait } = hill(), [a, b] = race();
  wait(-1); room.move(a, HOME); wait(1); // before the start signal
  wait(60_000);
  room.move(b, HOME);
  expect(last(0)).toEqual({ t: 'finish', id: b, place: 1, time: 60_000 });
  room.move(a, at(500));
  room.tick();
  expect(last(1)).toMatchObject({ t: 'at', at: { [a]: at(500) } });
  wait(5000);
  room.move(a, HOME);
  const results = [{ id: b, name: 'p1', time: 60_000 }, { id: a, name: 'p0', time: 65_000 }];
  expect(last(1)).toEqual({ t: 'over', results });
  expect(saved).toMatchObject([{ loc: 'hirafu', seed: 5, results }]);
  room.start(a, 6);
  expect(last(1)).toMatchObject({ t: 'start', seed: 6 });
});

test('a dead heat goes to the one who was announced first', () => {
  const { room, last, race, wait } = hill(), [a, b] = race();
  wait(60_000);
  room.move(b, at(9000)); room.move(a, at(9999));
  expect(last(0)).toMatchObject({ t: 'over', results: [{ id: b, time: 60_000 }, { id: a, time: 60_000 }] });
});

test('whoever is out of hearts or leaves does not hold up the race', () => {
  const { room, last, race, wait } = hill(), [a, b] = race();
  wait(60_000);
  room.move(a, at(900, 0));
  room.move(a, HOME); // too late
  room.move(b, HOME);
  expect(last(1)).toMatchObject({ t: 'over', results: [{ id: b }, { id: a, time: 0 }] });
  const two = hill(), [c, d] = two.race();
  two.wait(60_000);
  two.room.move(d, HOME);
  two.room.leave(c);
  expect(two.heard[1]!.at(-2)).toMatchObject({ t: 'room', host: d });
  expect(two.last(1)).toMatchObject({ t: 'over', results: [{ id: d }] });
});

test('giving up before the signal counts too', () => {
  const { room, join, last } = hill(), a = join(0), b = join(1);
  room.start(a, 5); room.move(b, at(8, 0)); room.ready(a);
  expect(last(0).t).toBe('go');
  room.move(a, at(8, 0));
  expect(last(0).t).toBe('over');
});

test('a race ends a minute after the winner, the farthest of the others first', () => {
  const { room, join, last, heard, wait } = hill(), ids = [0, 1, 2].map(join);
  room.start(ids[0]!, 5); ids.forEach((id) => room.ready(id));
  wait(3000 + 90_000);
  room.move(ids[0]!, at(300)); room.move(ids[2]!, at(900)); room.move(ids[1]!, HOME);
  wait(59_000); room.tick();
  expect(last(0).t).toBe('at');
  wait(1001); room.tick();
  expect(heard[0]!.at(-1)).toMatchObject({ t: 'over', results: [{ id: ids[1] }, { id: ids[2], time: 0 }, { id: ids[0], time: 0 }] });
});

test('six seats, and an empty room is open again', () => {
  const { room, join } = hill();
  [0, 1, 2, 3, 4].forEach(join);
  expect(room.open).toBe(true);
  join(5);
  expect(room.open).toBe(false);
  const two = hill(), ids = two.race();
  ids.forEach((id) => two.room.leave(id));
  expect(two.room.open).toBe(true);
});

test('Bitcoin go by linked players beaten, even when the winner leaves first', () => {
  for (const [accounts, paid] of [[['x', 'y'], [{ account: 'y', btc: 60, exp: 20, win: true }, { account: 'x', btc: 30, exp: -10, win: false }]], [['', 'y'], []], [['x', ''], []]] as const) {
    const { room, saved, race, wait } = hill([...accounts]), [a, b] = race();
    wait(60_000); room.move(b, HOME); room.leave(b);
    wait(1000); room.move(a, HOME);
    expect(saved.at(-1)!.scores).toEqual(paid as never);
  }
});

test('somebody over the line faster than anybody can ski gets no place and no win', () => {
  const { room, saved, race, wait, last } = hill(['x', 'y']), [a, b] = race();
  wait(5000); room.move(b, HOME);
  expect(last(0).t).not.toBe('finish');
  wait(60_000); room.move(a, HOME);
  expect(saved[0]).toMatchObject({ scores: [{ account: 'x', btc: 60, win: true }, { account: 'y', btc: 0, exp: -10, win: false }], results: [{ id: a }, { id: b, time: 0 }] });
});

test('nobody is sent away during a race', () => {
  const { room, race } = hill(), [a, b] = race();
  expect(room.kick(a, b)).toBe(false);
  expect(room.players).toHaveLength(2);
});

test('first of six earns 500 Bitcoin, the last 30', () => {
  const { room, join, saved, wait } = hill(['a', 'b', 'c', 'd', 'e', 'f']), ids = [0, 1, 2, 3, 4, 5].map(join);
  room.start(ids[0]!, 5); ids.forEach((id) => room.ready(id));
  wait(3000 + 90_000);
  for (const id of ids) room.move(id, HOME);
  expect(saved[0]!.scores.map((p) => [p.btc, p.exp])).toEqual([[500, 60], [320, 30], [200, 10], [120, -10], [60, -30], [30, -50]]);
});

test('leaving is a defeat, and a winner who is the last to go still gets everything', () => {
  const { room, join, saved, wait } = hill(['x', 'y', 'z']), [a, b, c] = [0, 1, 2].map(join);
  room.start(a!, 5); for (const id of [a, b, c]) room.ready(id!);
  wait(60_000); room.leave(a!); room.move(b!, HOME); room.leave(b!); room.leave(c!);
  expect(saved.at(-1)!.scores).toEqual([{ account: 'y', btc: 120, exp: 30, win: true }, { account: 'x', btc: 0, exp: -20, win: false }, { account: 'z', btc: 0, exp: -20, win: false }]);
});
test('a race nobody finishes changes no rank', () => {
  const { room, saved, race } = hill(['x', 'y']);
  for (const id of race()) room.leave(id);
  expect(saved.at(-1)?.scores ?? []).toEqual([]);
});

test('a match has no host, waits for more, and starts by itself', () => {
  let clock = 1000;
  const heard: ToPlayer[] = [], room = new Room('ABCDEF', 'hirafu', () => {}, () => clock, false, 'Quick match', true, true), join = () => room.join('p', '', (m) => heard.push(m)), last = () => heard.at(-1)!;
  const a = join();
  expect(last()).toMatchObject({ t: 'room', match: true, host: 0 });
  expect(last()).not.toHaveProperty('in');
  clock += 60_000; room.tick(); room.start(a, 5); room.goto(a, 'teine');
  expect(last()).toMatchObject({ t: 'room', loc: 'hirafu' }); // alone, it waits
  const b = join();
  expect(last()).toMatchObject({ in: 20_000 });
  expect(room.kick(a, b)).toBe(false);
  room.leave(b);
  expect(last()).not.toHaveProperty('in'); // alone again
  join(); clock += 5000; join();
  expect(last()).toMatchObject({ in: 15_000 }); // whoever comes late does not hold it up
  join(); join(); join();
  expect(last()).toMatchObject({ in: 4000 }); // full
  clock += 3999; room.tick();
  expect(room.waiting).toBe(true);
  clock += 1; room.tick();
  expect(last().t).toBe('start');
});
