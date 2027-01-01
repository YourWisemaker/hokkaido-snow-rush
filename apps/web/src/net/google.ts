import { GOOGLE_CLIENT } from '@snow/sim/wire';
import { createStore } from '../core/store';
import { HOME, onPlayerTwo } from './server';

const KEY = 'hokkaido-snow-rush/google';
export const hasGoogle = GOOGLE_CLIENT !== '';

const page = (back: string, state: string) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: GOOGLE_CLIENT, redirect_uri: back, response_type: 'id_token', scope: 'openid', prompt: 'select_account', state, nonce: state,
})}`;

/** Google refuses to be framed, so it gets a window of its own. public/login.js sends the login from there. */
function askInWindow(): void {
  const state = crypto.randomUUID(), win = window.open(page(`${HOME}/login.html`, state), 'google', 'popup,width=480,height=640');
  if (!win) { login.set({ token: null }); return; }
  const hear = (e: MessageEvent) => {
    if (e.origin !== HOME || e.source !== win || e.data?.state !== state) return;
    removeEventListener('message', hear);
    login.set({ token: typeof e.data.login === 'string' ? e.data.login : null });
  };
  addEventListener('message', hear);
}

/** Leaves for Google's own page, which sends the player back here with a signed login. It asks for no name and no address, only who it is. */
export function askGoogle(): void {
  if (onPlayerTwo) { askInWindow(); return; }
  const state = `${crypto.randomUUID()}.${new URLSearchParams(location.search).get('room') ?? ''}`; // an invitation to a room survives the way there and back
  try { localStorage.setItem(KEY, state); } catch { /* storage is blocked: the game explains on the way back */ } // not sessionStorage: phones may come back in a new tab
  location.assign(page(`${location.origin}/`, state));
}

/** The login the player just came back with. Undefined: not back from Google. Null: no login, or without our own state, so from another browser or slipped into a link. */
export function comeBack(): string | null | undefined {
  const back = new URLSearchParams(location.hash.slice(1)), state = back.get('state');
  if (!state) return undefined;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const ours = state === localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    const room = state.split('.')[1];
    if (ours && room) history.replaceState(null, '', `${location.pathname}?${new URLSearchParams({ room })}`);
    return ours ? back.get('id_token') : null;
  } catch { return null; }
}
export const login = createStore<{ token: string | null | undefined }>({ token: comeBack() });
export const cameBack = login.get().token !== undefined;
/** Hands the login out once. */
export const takeLogin = (): string | null | undefined => { const { token } = login.get(); if (token !== undefined) login.set({ token: undefined }); return token; };
