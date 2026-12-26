import type { ChatLine, FromChat, Hall, Invite, Note, ToChat } from '@snow/sim/wire';
import { createStore } from '../core/store';
import { online } from './online';
import { awake, SERVER } from './server';

const KEY = 'hokkaido-snow-rush/blocked';
const AGAIN = 3000; // ms before a broken line is tried again
const KEEP = 50;

export interface ChatState { stage: 'out' | 'joining' | 'in'; world: ChatLine[]; region: ChatLine[]; mates: Record<number, ChatLine[]>; unread: number[]; note: Note | null; invite: Invite | null; blocked: number[] }
const read = (): number[] => { try { const b = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(b) ? b.filter((n) => Number.isInteger(n)) : []; } catch { return []; } };
export const chat = createStore<ChatState>({ stage: 'out', world: [], region: [], mates: {}, unread: [], note: null, invite: null, blocked: read() });

export const block = (uid: number): void => { chat.set({ blocked: [...new Set([...chat.get().blocked, uid])] }); keep(); };
export const unblockAll = (): void => { chat.set({ blocked: [] }); keep(); };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(chat.get().blocked)); } catch { /* storage blocked: it holds for this session */ } };

let socket: WebSocket | null = null, attempt = 0;
export const tell = (m: FromChat): void => { chat.set({ note: null }); if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m)); };
/** Which kind of race the player looks at, so that others see how many are there. */
export const look = (ranked: boolean | null): void => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ t: 'look', ranked } satisfies FromChat)); };
export function hangUp(): void { attempt++; const old = socket; socket = null; old?.close(); chat.set({ stage: 'out', note: null }); }

/** Open as long as the game is, so that invitations arrive. Linked players only. */
export async function listen(): Promise<void> {
  hangUp();
  const { token } = online.get(), mine = attempt;
  if (!token) return;
  chat.set({ stage: 'joining' });
  const up = await awake(() => mine === attempt);
  if (mine !== attempt) return;
  const again = () => { if (mine === attempt) { chat.set({ stage: 'joining' }); setTimeout(() => { if (mine === attempt) void listen(); }, AGAIN); } };
  if (!up) { again(); return; }
  const ws = socket = new WebSocket(`${SERVER.replace('http', 'ws')}/chat`);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'me', token } satisfies FromChat));
  ws.onmessage = (e) => { if (ws === socket) hear(JSON.parse(e.data as string) as ToChat); };
  ws.onclose = () => { if (ws === socket) again(); };
}

function hear(m: ToChat): void {
  const s = chat.get();
  if (m.t === 'in') chat.set({ stage: 'in', world: m.world, region: m.region, mates: m.mates });
  else if (m.t === 'line') chat.set({ [m.to]: [...s[m.to], m.line].slice(-KEEP) } as Pick<ChatState, Hall>);
  else if (m.t === 'mate') {
    if (!s.blocked.includes(m.uid)) chat.set({ mates: { ...s.mates, [m.uid]: [...(s.mates[m.uid] ?? []), m.line].slice(-KEEP) }, unread: m.line.uid === m.uid ? [...new Set([...s.unread, m.uid])] : s.unread });
  } else if (m.t === 'invite') { if (!s.blocked.includes(m.uid)) chat.set({ invite: { uid: m.uid, name: m.name, code: m.code } }); }
  else if (m.why === 'moved') { hangUp(); online.set({ token: null, moved: true, google: false }); }
  else if (m.why === 'banned') { hangUp(); chat.set({ note: 'banned' }); } // and does not ask again
  else chat.set({ note: m.why });
}
