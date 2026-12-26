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
  | { t: 'over'; results: Result[] }
  | { t: 'no'; code: number }; // refused, see the codes below
/** me: only from a linked player, who says so with ?linked=1 and gets in once the server knows the account. */
export type FromPlayer = { t: 'me'; token: string } | { t: 'start' } | { t: 'ready' } | { t: 'loc'; loc: LocationId } | { t: 'at'; at: Pose };

/** Why the door stays shut. Sent as a message and as the close code: Render's proxy swallows the code, and a browser hides the HTTP status of a refused WebSocket. */
export const BUSY = 4003, GONE = 4004, SHUT = 4009;
/** MOVED: the account went to another device. TWICE: it is already in a room. */
export const MOVED = 4001, TWICE = 4010;

/** A line of the online board. value: points, or ms to the finish line. */
export type BoardRow = { place: number; name: string; country: string | null; value: number; you: boolean };
/** Progress behind a transfer code or a Google account. google: one is linked. token: null as long as it was only looked at. */
export type Claimed = { name: string; country: string | null; save: string | null; google: boolean; token: string | null };
/** Which app asks Google who the player is. Public by design. Empty: the game offers no Google login. */
export const GOOGLE_CLIENT: string = '1063333166492-vsmci0dm1o68uvgd309pvfo6jt0npvp1.apps.googleusercontent.com';
