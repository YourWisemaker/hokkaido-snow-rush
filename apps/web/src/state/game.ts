import type { Charger, FrameCtx, LocationId } from '../contracts';
import { createStore } from '../core/store';
import type { Standing } from '@snow/sim/race';
import type { RunStats } from '@snow/sim/sim';

export interface Toast { id: number; kind: 'trick' | 'near' | 'shortcut' | 'avalanche' | 'challenge' | 'info'; en: string; jp: string; points?: number }
export interface GameState {
  screen: FrameCtx['screen'];
  ready: boolean;
  covered: boolean; built: boolean; settled: boolean; // a wipe hides the hill: a run waits behind it until everybody is dressed
  failed: boolean; // neither WebGPU nor WebGL2 could start
  light: boolean; // no graphics card: the processor draws a lighter version
  loc: LocationId;
  // HUD numbers, refreshed ~12 times a second by the engine
  kmh: number; altitude: number; distance: number; score: number; coins: number; boost: number;
  fallsLeft: number; shield: number; /* seconds left */ combo: number; comboTime: number; airborne: boolean; avalanche: number; // 0 none .. 1 on top of you
  storm: boolean; // that avalanche is a snow storm
  yeti: number; // share of the time left to overtake him, 0 = he is not here
  yetis: number; // overtaken so far
  onna: boolean; onnas: number; // it is the Yuki-onna who races, and how many were beaten
  bear: number; // charges still to come, 0 = he is not here
  bears: number; // shaken off so far
  charger: Charger; onis: number; wolves: number; huris: number; // who charges, and how many of the others were shaken off
  santa: boolean; // his sleigh is in the sky
  toGo: number; // m to the finish line, 0 = none
  place: number; standings: Standing[]; // 0 and empty when nobody else is racing
  stands: { x: number; top: number; mid: number; foot: number }[]; // the places in the lobby, in percent of the window: above the head, the chest, the snow. Empty: no lobby
  count: number; // before a race against friends: seconds to the start, -1 = waiting for somebody, 0 = off you go
  leaving: boolean; // asked whether to leave the friends
  toasts: Toast[];
  /** place is the position on the score board, -1 = not on it. race is there after a run to a finish line, with place 0 for whoever did not get there. */
  result: { stats: RunStats; place: number; reason: 'falls' | 'quit' | 'finish'; race: { place: number; prize: number; standings: Standing[]; friends: boolean } | null; opened?: LocationId; won: boolean } | null; // won: farthest of all in an endless run with rivals. opened: the mountain this run unlocked
  fps: number;
}
export const game = createStore<GameState>({
  screen: 'menu', ready: false, covered: false, built: false, settled: true, failed: false, light: false, loc: 'hirafu', kmh: 0, altitude: 0, distance: 0, score: 0, coins: 0, boost: 0,
  fallsLeft: 3, shield: 0, combo: 1, comboTime: 0, airborne: false, avalanche: 0, storm: false, yeti: 0, yetis: 0, onna: false, onnas: 0, bear: 0, bears: 0, charger: 'bear', onis: 0, wolves: 0, huris: 0, santa: false, toGo: 0, place: 0, standings: [], stands: [], count: 0, leaving: false, toasts: [], result: null, fps: 60,
});
let id = 0;
export function toast(t: Omit<Toast, 'id'>): void {
  const item = { ...t, id: ++id };
  game.set({ toasts: [...game.get().toasts, item].slice(-4) });
  setTimeout(() => game.set({ toasts: game.get().toasts.filter((x) => x.id !== item.id) }), 2600);
}
