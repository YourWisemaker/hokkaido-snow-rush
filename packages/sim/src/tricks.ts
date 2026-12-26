export interface Trick { nameEn: string; nameJp: string; points: number; flips: number }

/** Names and scores a landing. Rotation counts to the nearest half spin or full flip. */
export function scoreTrick(l: { airTime: number; flip: number; spin: number; grab: number; natural?: boolean }): Trick | null {
  const half = Math.round(Math.abs(l.spin) / Math.PI);
  const flips = Math.round(Math.abs(l.flip) / (Math.PI * 2));
  // Rolling off a bump is not a trick unless the skier turns it into one.
  if (l.natural && !flips && half < 2) return null;
  const grab = l.grab > 0.5;
  const en: string[] = [], jp: string[] = [];
  let points = 0;
  if (flips) {
    const times = flips > 1 ? ['', '', 'Double ', 'Triple '][Math.min(flips, 3)] : '';
    en.push(`${times}${l.flip > 0 ? 'Backflip' : 'Frontflip'}`);
    jp.push(`${flips > 1 ? `${flips}回転` : ''}${l.flip > 0 ? 'バックフリップ' : 'フロントフリップ'}`);
    points += 400 * flips * flips;
  }
  if (half >= 2) {
    en.push(`${half * 180}`); jp.push(`${half * 180}`);
    points += 90 * half * (1 + half / 6);
  }
  if (grab && (l.airTime > 0.5)) { en.push('Grab'); jp.push('グラブ'); points += 120; }
  if (!en.length) {
    if (l.airTime < 1.1) return null;
    return { nameEn: 'Big Air', nameJp: 'ビッグエア', points: Math.round(100 * l.airTime), flips };
  }
  return { nameEn: en.join(' '), nameJp: jp.join(' '), points: Math.round(points + 60 * l.airTime), flips };
}
