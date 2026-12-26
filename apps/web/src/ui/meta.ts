import { CHALLENGES } from '../config/challenges';
import { GEAR, type GearItem } from '../config/gear';
import { LOCATIONS } from '@snow/sim/locations';
import type { LocationId } from '../contracts';
import { createStore } from '../core/store';
import type { Profile } from '../state/profile';

/** Frame colour and place in the shop, 2 to 5. */
export const rarity = (g: GearItem): 2 | 3 | 4 | 5 => (g.rarity ? ({ r: 3, sr: 4, ssr: 5 } as const)[g.rarity] : 2);

export type Rank = 'S' | 'A' | 'B' | 'C';
export const rankOf = (score: number): Rank => (score >= 10000 ? 'S' : score >= 5000 ? 'A' : score >= 2000 ? 'B' : 'C');

/** Harder hills pay a higher score multiplier, so that is the difficulty. */
export const difficulty = (id: LocationId) => Math.round(2 + (LOCATIONS[id].scoreMul - 1) * 5);

export const clock = (hour: number) => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
export function weather(id: LocationId): { icon: 'snow' | 'wind' | 'sun'; en: string; jp: string } {
  const w = LOCATIONS[id].weather;
  if (w.snow > 0.3) return { icon: 'snow', en: 'Snow', jp: '雪' };
  if (w.wind > 0.4) return { icon: 'wind', en: 'Windy', jp: '強風' };
  return { icon: 'sun', en: 'Clear', jp: '快晴' };
}

const TITLES: [number, string, string][] = [[12, 'Snow Legend', '雪の伝説'], [8, 'Ace', 'エース'], [5, 'Carver', 'カービング師'], [3, 'Cruiser', 'クルーザー'], [1, 'Rookie', 'ルーキー']];
const STEP = 200;
/** Player level from things that never go down: runs, finished challenges, gear owned. Nothing extra is saved. */
export function levelOf(p: Pick<Profile, 'runs' | 'challenges' | 'owned'>) {
  const done = CHALLENGES.filter((c) => p.challenges[c.id]?.done).length;
  const exp = p.runs * 100 + done * 400 + Math.max(0, p.owned.length - 4) * 200;
  const level = Math.floor((1 + Math.sqrt(1 + (8 * exp) / STEP)) / 2); // level n starts at STEP * n(n-1)/2
  const [, en, jp] = TITLES.find(([from]) => level >= from)!;
  return { level, into: exp - (STEP * level * (level - 1)) / 2, need: STEP * level, en, jp };
}

/** UI-only memory: what the player has already looked at, and the motion switch. Losing it costs nothing. */
const KEY = 'hokkaido-snow-rush/ui';
export type Mode = 'casual' | 'ranked';
interface UiState { seen: string[]; calm: boolean; mode: Mode | null } // mode: which rooms to look for, null until the player has chosen
export function parseUi(raw: string | null): UiState {
  try {
    const p = JSON.parse(raw ?? '{}');
    return { seen: Array.isArray(p?.seen) ? p.seen.filter((x: unknown) => typeof x === 'string') : [], calm: p?.calm === true, mode: p?.mode === 'casual' || p?.mode === 'ranked' ? p.mode : null };
  } catch { return { seen: [], calm: false, mode: null }; }
}
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const ui = createStore<UiState>(parseUi(read()));
ui.subscribe(() => { try { localStorage.setItem(KEY, JSON.stringify(ui.get())); } catch { /* storage blocked */ } });

export const isCalm = () => ui.get().calm || matchMedia('(prefers-reduced-motion:reduce)').matches;
export function markSeen(ids: string[]): void {
  const { seen } = ui.get(), add = ids.filter((id) => !seen.includes(id));
  if (add.length) ui.set({ seen: [...seen, ...add] });
}

/** What earns a dot: gear you can now afford or have won, and challenges you have finished. */
export const news: Record<'shop' | 'challenges', (p: Profile) => string[]> = {
  shop: (p) => GEAR.filter((g) => (g.challenge ? p.owned.includes(g.id) : g.price > 0 && !p.owned.includes(g.id) && p.coins >= g.price)).map((g) => g.id),
  challenges: (p) => CHALLENGES.filter((c) => p.challenges[c.id]?.done).map((c) => c.id),
};

/** Costumes that cover the head. `ownHat` arrives in gear.ts with the first costume. */
export const hidesHat = (g: GearItem) => (g as GearItem & { ownHat?: boolean }).ownHat === true;
