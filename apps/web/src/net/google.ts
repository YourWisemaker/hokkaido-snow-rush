import { GOOGLE_CLIENT } from '@snow/sim/wire';

const KEY = 'hokkaido-snow-rush/google';
export const hasGoogle = GOOGLE_CLIENT !== '';

/** Leaves for Google's own page, which sends the player back here with a signed login. It asks for no name and no address, only who it is. */
export function askGoogle(): void {
  const state = `${crypto.randomUUID()}.${new URLSearchParams(location.search).get('room') ?? ''}`; // an invitation to a room survives the way there and back
  try { localStorage.setItem(KEY, state); } catch { /* storage is blocked: the game explains on the way back */ } // not sessionStorage: phones may come back in a new tab
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: GOOGLE_CLIENT, redirect_uri: `${location.origin}/`, response_type: 'id_token', scope: 'openid', prompt: 'select_account', state, nonce: state,
  })}`);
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
let login = comeBack();
export const cameBack = login !== undefined;
/** Hands the login out once. */
export const takeLogin = (): string | null | undefined => { const l = login; login = undefined; return l; };
