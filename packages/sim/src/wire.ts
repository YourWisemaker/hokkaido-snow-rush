import type { LocationId } from './types';

/** What the game and the race server say to each other. Change both sides together. */

/** Race clock in ms, x, y, z, yaw, lean, hearts, 1 while down. Downhill is -z. No hearts: out of the race. */
export type Pose = [number, number, number, number, number, number, number, number];
/** gear: the ids of what they wear, joined with dots. country: two letters, for the flag. Missing when the player does not show it. */
export type Guest = { id: number; name: string; gear: string; country?: string; tally?: Tally };
/** What multiplayer races have brought somebody. The rank follows from exp, see rank.ts. */
export type Tally = { exp: number; wins: number; losses: number };
/** A public room somebody may walk into. host: the name of whoever runs it. */
export type OpenRoom = { code: string; title: string; host: string; loc: LocationId; players: number; ranked?: boolean };
/** What a room is called as long as nobody gave it a name. */
export const roomTitle = (host: string): string => `${host}'s Room`;
export const TITLE = 24; // letters
export type Result = { id: number; name: string; time: number }; // ms, 0 = did not finish

export type ToPlayer =
  | { t: 'room'; code: string; you: number; host: number; loc: LocationId; players: Guest[]; listed?: boolean; title?: string; ranked?: boolean; match?: boolean; in?: number } // listed: a public room, anybody can find it. ranked: its races count for the rank. match: put together by the server, host is 0. in: ms until it starts, as soon as there are two
  | { t: 'start'; seed: number; finish: number }
  | { t: 'go'; in: number }
  | { t: 'at'; at: Record<number, Pose> }
  | { t: 'finish'; id: number; place: number; time: number }
  | { t: 'over'; results: Result[] }
  | { t: 'no'; code: number } // refused, see the codes below
  | { t: 'say'; id: number; name: string; text: string; line?: number } // line: its number, to report it by
  | { t: 'link' } // the line had a link or a number in it and was not passed on
  | { t: 'muted' } // silenced by reports, the line was not passed on
  | { t: 'report'; ok: boolean } // ok: noted. Otherwise whoever wrote it has no account that could be silenced
  | { t: 'won'; btc: number; got?: number; gain?: number; tally?: Tally }; // paid for a race: how many Bitcoin they have now, and got
/** me: only from a linked player, who says so with ?linked=1 and gets in once the server knows the account. */
export type FromPlayer = { t: 'me'; token: string } | { t: 'start' } | { t: 'ready' } | { t: 'loc'; loc: LocationId } | { t: 'at'; at: Pose } | { t: 'say'; text: string }
  | { t: 'kick'; id: number } // only from the host, and not during a race
  | { t: 'report'; line: number }
  | { t: 'find' } // only from the host: a match for everybody in the room
  | { t: 'home' } // no match after all, the whole party goes back to its room
  | { t: 'bye' }; // leaving. Render's proxy passes a closed line on ten seconds late

/** Why the door stays shut. Sent as a message and as the close code: Render's proxy swallows the code, and a browser hides the HTTP status of a refused WebSocket. */
export const BUSY = 4003, GONE = 4004, SHUT = 4009;
/** MOVED: the account went to another device. TWICE: it is already in a room. */
export const MOVED = 4001, TWICE = 4010;
/** The host sent this player away, for as long as the room is there. */
export const KICKED = 4011;
/** Rooms are for linked players. */
export const ACCOUNT = 4012;
/** The address is on the ban list. */
export const BANNED = 4013;

/** World and region chat, on a line of its own (/chat). */
export type Hall = 'world' | 'region';
/** at: seconds since 1970. */
export type ChatLine = { id: number; uid: number; name: string; text: string; at?: number };
/** Where a line belongs: a hall, or the private chat with the friend of this UID. */
export type Talk = Hall | number;
export type Invite = { uid: number; name: string; code: string };
export type Note = 'muted' | 'fast' | 'link' | 'reported' | 'away' | 'stranger' | 'invited' | 'moved' | 'busy' | 'broken' | 'banned';
export type ToChat = { t: 'in'; world: ChatLine[]; region: ChatLine[]; mates: Record<number, ChatLine[]>; unread?: number[] } | { t: 'line'; to: Hall; line: ChatLine }
  // mate: a private line. uid: the friend at the other end
  | { t: 'mate'; uid: number; line: ChatLine } | { t: 'past'; of: Talk; lines: ChatLine[] } | ({ t: 'invite' } & Invite) | { t: 'no'; why: Note };
export type FromChat = { t: 'me'; token: string } | { t: 'say'; to: Hall; text: string } | { t: 'mate'; uid: number; text: string } | { t: 'report'; id: number } | { t: 'invite'; uid: number }
  | { t: 'past'; of: Talk; before: number } | { t: 'read'; uid: number }
  | { t: 'look'; ranked: boolean | null }; // which kind of race they look at in Multiplayer, null: none
/** state: friend, asks (waits for the player's yes), asked (waits for theirs). online, ago: only of friends. ago: seconds since they were last there. */
export type Friend = { uid: number; name: string; state: 'friend' | 'asks' | 'asked'; online?: boolean; ago?: number | null };
/** How many players are in each kind of race: in its rooms and matches, or looking for one. */
export type Here = { casual: number; ranked: number };
/** google, code: what leads back to the account when this device is lost. */
export type Card = Tally & { uid: number; btc: number; google: boolean; code: boolean };

/** A line of the online board. value: points, ms to the finish line, or races won. */
export type BoardRow = { place: number; name: string; country: string | null; value: number; you: boolean; exp?: number; losses?: number };
/** Progress behind a transfer code or a Google account. google: one is linked. token: null as long as it was only looked at. */
export type Claimed = { name: string; country: string | null; save: string | null; google: boolean; token: string | null };
/** Which app asks Google who the player is. Public by design. Empty: the game offers no Google login. */
export const GOOGLE_CLIENT: string = '1063333166492-vsmci0dm1o68uvgd309pvfo6jt0npvp1.apps.googleusercontent.com';
