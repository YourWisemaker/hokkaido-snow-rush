import type { LocationId } from './types';

/** What the game and the race server say to each other. Change both sides together. */

/** Race clock in ms, x, y, z, yaw, lean, hearts, 1 while down. Downhill is -z. No hearts: out of the race. */
export type Pose = [number, number, number, number, number, number, number, number];
/** gear: the ids of what they wear, joined with dots. */
export type Guest = { id: number; name: string; gear: string };
export type Result = { id: number; name: string; time: number }; // ms, 0 = did not finish

export type ToPlayer =
  | { t: 'room'; code: string; you: number; host: number; loc: LocationId; players: Guest[] }
  | { t: 'start'; seed: number; finish: number }
  | { t: 'go'; in: number }
  | { t: 'at'; at: Record<number, Pose> }
  | { t: 'finish'; id: number; place: number; time: number }
  | { t: 'over'; results: Result[] };
export type FromPlayer = { t: 'start' } | { t: 'ready' } | { t: 'loc'; loc: LocationId } | { t: 'at'; at: Pose };

/** Why the door stays shut. Sent as the close code, because a browser hides the HTTP status of a refused WebSocket. */
export const BUSY = 4003, GONE = 4004, SHUT = 4009;
