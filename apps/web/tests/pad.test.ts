import { expect, it } from 'vitest';
import { PAD, readPad } from '../src/game/pad';
import { nearest } from '../src/ui/padMenu';

const pad = (axes: number[], ...down: (keyof typeof PAD)[]) => ({ axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.some((b) => PAD[b] === i), touched: false, value: 0 })) });

it('a resting stick does not steer, a full one steers fully, and the D-pad does the same', () => {
  expect(readPad(pad([0.12, 0])).steer).toBeCloseTo(0);
  expect(readPad(pad([-1, 0])).steer).toBe(-1);
  expect(readPad(pad([0, 0], 'right')).steer).toBe(1);
  expect(readPad(pad([1, 0], 'right')).steer).toBe(1);
  expect(readPad(pad([0, 0], 'rt', 'a', 'rb'))).toMatchObject({ accel: true, jump: true, boost: true, brake: false });
});

it('the focus goes to what lies straight ahead, and stays when nothing does', () => {
  const at = (x: number, y: number) => ({ left: x, right: x + 100, top: y, bottom: y + 40 });
  const boxes = [at(0, 0), at(120, 0), at(0, 60), at(300, 50)];
  expect(nearest(boxes[0], boxes, 'right')).toBe(1);
  expect(nearest(boxes[0], boxes, 'down')).toBe(2);
  expect(nearest(boxes[2], boxes, 'up')).toBe(0);
  expect(nearest(boxes[0], boxes, 'left')).toBe(-1);
});
