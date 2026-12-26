import { GEAR, type GearItem, type GearSlot, type Rarity } from '../../config/gear';
import { hash } from '../../core/math';
import { gearLook } from '../../state/profile';
import type { Outfit } from './material';

const TIERS: (Rarity | undefined)[] = [undefined, 'r', 'sr', 'ssr'];

/** What a rival wears in this run: common, rare, SR and SSR outfits are equally likely, and no two wear the same one. Null: plain clothes off the hill. */
export function rivalLook(variant: number, seed: number): Outfit | null {
  const roll = (n: number, k: number) => Math.floor(hash(n, 150 + k, seed) * 1e6);
  const tier = TIERS[roll(variant, 0) % TIERS.length];
  if (!tier) return null;
  const any = (slot: GearSlot, k: number, from: GearItem[] = GEAR.filter((g) => g.slot === slot)) => from[roll(variant, k) % from.length].id;
  const outfits = GEAR.filter((g) => g.slot === 'outfit' && g.rarity === tier);
  return gearLook({ equipped: { outfit: outfits[(roll(0, 1) + variant) % outfits.length].id, hat: any('hat', 2), goggles: any('goggles', 3), skis: any('skis', 4) } });
}
