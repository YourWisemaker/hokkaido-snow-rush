import { expect, test } from 'bun:test';
import { Room, type ToPlayer } from '../src/room';

function hill() {
  let clock = 1000;
  const room = new Room('ABCDEF', 'hirafu', () => clock), heard: ToPlayer[][] = [[], [], [], []];
  const join = (i: number) => room.join(`p${i}`, (m) => heard[i]!.push(m));
  const last = (i: number) => heard[i]!.at(-1)!;
  return { room, join, last, heard, wait: (ms: number) => { clock += ms; } };
}

test('only the host starts, and not alone', () => {
  const { room, join, last } = hill(), a = join(0);
  room.start(a, 5);
  expect(last(0).t).toBe('room');
  const b = join(1);
  room.start(b, 5);
  expect(last(1).t).toBe('room');
  room.start(a, 5);
  expect(last(1)).toMatchObject({ t: 'start', seed: 5 });
  expect(room.open).toBe(false);
});

test('the clock of the room gives time and place, and the race ends with the last one', () => {
  const { room, join, last, heard, wait } = hill(), a = join(0), b = join(1);
  room.start(a, 5);
  room.move(a, [0, 0, -99999, 0, 0]); // before the start signal
  wait(3000 + 60_000);
  room.move(b, [0, 0, -99999, 0, 0]);
  expect(last(0)).toEqual({ t: 'finish', id: b, place: 1, time: 60_000 });
  room.move(a, [1, 2, -500, 0, 0]);
  room.tick();
  expect(last(1)).toMatchObject({ t: 'at', at: { [a]: [1, 2, -500, 0, 0] } });
  wait(5000);
  room.move(a, [0, 0, -99999, 0, 0]);
  expect(heard[1]!.slice(-1)[0]).toEqual({ t: 'over', results: [{ id: b, name: 'p1', time: 60_000 }, { id: a, name: 'p0', time: 65_000 }] });
  expect(room.open).toBe(true);
});

test('someone who leaves does not hold up the race, and the next one becomes host', () => {
  const { room, join, last, heard, wait } = hill(), a = join(0), b = join(1);
  room.start(a, 5);
  wait(60_000);
  room.move(b, [0, 0, -99999, 0, 0]);
  room.leave(a);
  expect(heard[1]!.at(-2)).toMatchObject({ t: 'room', host: b });
  expect(last(1)).toMatchObject({ t: 'over', results: [{ id: b }] });
});

test('a race ends after ten minutes, unfinished ones last', () => {
  const { room, join, last, wait } = hill(), a = join(0), b = join(1);
  room.start(a, 5);
  wait(100_000);
  room.move(b, [0, 0, -99999, 0, 0]);
  wait(10 * 60_000);
  room.tick();
  expect(last(0)).toMatchObject({ t: 'over', results: [{ id: b }, { id: a, time: 0 }] });
});

test('four seats', () => {
  const { room, join } = hill();
  [0, 1, 2, 3].forEach(join);
  expect(room.open).toBe(false);
});
