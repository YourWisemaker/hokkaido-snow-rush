import { DT } from '@snow/sim/sim';

/** Browsers report a frame up to a millisecond early or late. A frame that is nearly a whole number of steps is one, or everything on the hill would move one step in it and three in the next. */
export function evenly(dt: number): number {
  const steps = Math.round(dt / DT);
  return steps > 0 && Math.abs(dt / DT - steps) < 0.12 ? steps * DT : dt;
}

const SOFTEST = 0.75, STEP = 0.85;
/** Share of the resolution this machine keeps up with. Softens in the middle of a run, because a stutter is worse. Sharpens only between runs. */
export class Sharpness {
  share = 1;
  private strain = 0; private slow = 0; private seen = 0;
  reset(): void { this.share = 1; this.strain = this.slow = this.seen = 0; }
  /** Half a second of a run has passed. True when the picture has to be resized. `busy`: milliseconds a frame kept the processor, which fewer pixels do not help. */
  look(fps: number, busy: number): boolean {
    this.seen++;
    if (fps >= 56) { this.strain = Math.max(0, this.strain - 1); return false; }
    this.slow++;
    if (busy > 12 || ++this.strain < 3 || this.share <= SOFTEST) return false;
    this.strain = 0; this.share *= STEP;
    return true;
  }
  /** A new run: a step back up after a long one that never fell behind. */
  next(): void {
    if (this.seen > 40 && !this.slow) this.share = Math.min(1, this.share / STEP);
    this.strain = this.slow = this.seen = 0;
  }
}
