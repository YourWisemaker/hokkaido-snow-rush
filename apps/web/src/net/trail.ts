import { lerp, wrapAngle } from '@snow/sim/math';
import type { Seen } from '@snow/sim/race';
import type { Pose } from '@snow/sim/wire';

const DELAY = 120; // ms a friend is shown in the past, so that the next position is mostly here already
const HOLD = 250; // ms they are carried on when it is not
const KEEP = 12;

/** The latest positions of one friend, played back on their own clock, so uneven arrival does not show. */
export class Trail {
  private snaps: Pose[] = [];
  private lag = 0; // our clock minus theirs, travel time included

  push(p: Pose, now: number): void {
    const last = this.snaps.at(-1), lag = now - p[0];
    if (last && p[0] <= last[0]) return;
    this.lag = !last || Math.abs(lag - this.lag) > 500 ? lag : this.lag + (lag - this.lag) * 0.1;
    this.snaps.push(p);
    if (this.snaps.length > KEEP) this.snaps.shift();
  }

  /** Where they are now. False while nothing is known. */
  at(now: number, out: Seen): boolean {
    const { snaps } = this;
    if (!snaps.length) return false;
    const t = now - this.lag - DELAY;
    let i = snaps.findIndex((p) => p[0] > t);
    if (i < 0) i = snaps.length - 1;
    const b = snaps[i], a = snaps[Math.max(0, i - 1)], span = b[0] - a[0];
    const k = span ? Math.min(Math.max(0, (t - a[0]) / span), 1 + HOLD / span) : 0;
    out.down = a[7] > 0; out.hearts = b[6];
    const way = b[7] || a[7] ? Math.min(k, 1) : k; // nobody is carried on through a fall
    out.x = lerp(a[1], b[1], way); out.y = lerp(a[2], b[2], way); out.z = lerp(a[3], b[3], way);
    out.yaw = a[4] + wrapAngle(b[4] - a[4]) * Math.min(k, 1); out.lean = lerp(a[5], b[5], Math.min(k, 1));
    out.speed = span ? (Math.hypot(b[1] - a[1], b[3] - a[3]) / span) * 1000 : 0;
    return true;
  }
}
