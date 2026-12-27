import { clamp } from '@snow/sim/math';
import type { InputState } from '../contracts';

/** Numbers of the "standard" layout, which browsers give to Xbox, PlayStation and most other pads. */
export const PAD = { a: 0, b: 1, x: 2, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
const DEAD = 0.18; // a worn stick rests a little off centre

export type PadLike = Pick<Gamepad, 'axes' | 'buttons'>;
export const held = (p: PadLike, b: keyof typeof PAD): boolean => !!p.buttons[PAD[b]]?.pressed || (p.buttons[PAD[b]]?.value ?? 0) > 0.3;
export const findPad = (): Gamepad | undefined => navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard') ?? undefined;

const past = (v: number) => Math.sign(v) * clamp((Math.abs(v) - DEAD) / (1 - DEAD), 0, 1);
export const readPad = (p: PadLike): InputState => ({
  steer: clamp(past(p.axes[0] ?? 0) + (held(p, 'right') ? 1 : 0) - (held(p, 'left') ? 1 : 0), -1, 1),
  accel: held(p, 'rt') || held(p, 'up'), brake: held(p, 'lt') || held(p, 'down'),
  jump: held(p, 'a'), boost: held(p, 'x') || held(p, 'rb'),
});
