import { expect, test } from 'vitest';
import type { Friend } from '@snow/sim/wire';
import { byPresence, lastSeen } from './lastSeen';

test('says since when a friend is away', () => {
  const ago = (s?: number | null) => lastSeen({ ago: s });
  expect(lastSeen({ online: true, ago: 9999 })).toBe('Online');
  expect([undefined, null, 0, 3599, 3600, 7200, 86_399, 86_400, 3 * 86_400, 200 * 86_400].map(ago)).toEqual(['Offline', 'Offline', 'Recently online', 'Recently online', 'Last online 1 hour ago', 'Last online 2 hours ago', 'Last online 23 hours ago', 'Last online 1 day ago', 'Last online 3 days ago', 'Last online 200 days ago']);
});
test('whoever is there comes first', () => {
  const f = (name: string, online?: boolean, ago?: number): Friend => ({ uid: 1, name, state: 'friend', online, ago });
  expect([f('old', false, 900), f('unknown'), f('here', true, 5000), f('new', false, 10)].sort(byPresence).map((x) => x.name)).toEqual(['here', 'new', 'old', 'unknown']);
});
