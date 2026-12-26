import { GEAR, type GearItem, type Rarity } from './gear';

/** Prices in yen earned on the hill. A casual two minute run pays about 7,000. See ADR 14. */
export const PULL_COST = { 1: 30000, 10: 300000 } as const;
export type PullCount = keyof typeof PULL_COST;
/** Chances in percent, shown to the player as they are. */
export const RATES: Record<Rarity, number> = { r: 78, sr: 17, ssr: 5 };
/** The SSR comes on this pull at the latest. */
export const PITY = 50;
/** Yen back for an outfit that is already owned. */
export const REFUND: Record<Rarity, number> = { r: 6000, sr: 18000, ssr: 100000 };

export const POOL = GEAR.filter((g): g is GearItem & { rarity: Rarity } => g.slot === 'outfit' && !!g.rarity && !g.challenge);

export interface Pulled { item: GearItem & { rarity: Rarity }; isNew: boolean; refund: number }

/** Pure draw. `rand` returns 0..1. An SSR is always one the player lacks until all are owned. */
export function draw(count: PullCount, pity: number, owned: readonly string[], rand: () => number): { pulled: Pulled[]; pity: number } {
  const have = new Set(owned), pulled: Pulled[] = [];
  for (let i = 0; i < count; i++) {
    const roll = rand() * 100;
    const promised = count === 10 && i === 9 && pulled.every((p) => p.item.rarity === 'r'); // ten at once always holds an SR or better
    const rarity: Rarity = pity + 1 >= PITY || roll < RATES.ssr ? 'ssr' : promised || roll < RATES.ssr + RATES.sr ? 'sr' : 'r';
    pity = rarity === 'ssr' ? 0 : pity + 1;
    const all = POOL.filter((g) => g.rarity === rarity), missing = all.filter((g) => !have.has(g.id));
    const from = rarity === 'ssr' && missing.length ? missing : all;
    const item = from[Math.min(from.length - 1, Math.floor(rand() * from.length))], isNew = !have.has(item.id);
    have.add(item.id);
    pulled.push({ item, isNew, refund: isNew ? 0 : REFUND[rarity] });
  }
  return { pulled, pity };
}
