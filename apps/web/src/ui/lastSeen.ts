import type { Friend } from '@snow/sim/wire';

const HOUR = 3600, DAY = 24 * HOUR; // s
const some = (n: number, what: string) => `Last online ${n} ${what}${n === 1 ? '' : 's'} ago`;

/** Is a friend there, and if not, since when. */
export function lastSeen({ online, ago }: Pick<Friend, 'online' | 'ago'>): string {
  if (online) return 'Online';
  if (ago === undefined || ago === null) return 'Offline';
  if (ago < HOUR) return 'Recently online';
  return ago < DAY ? some(Math.floor(ago / HOUR), 'hour') : some(Math.floor(ago / DAY), 'day');
}
/** Whoever is there first, then whoever was there last. */
export const byPresence = (a: Friend, b: Friend): number => Number(b.online ?? false) - Number(a.online ?? false) || (a.ago ?? Infinity) - (b.ago ?? Infinity) || 0;
