import { GOOGLE_CLIENT } from '@snow/sim/wire';

const KEY = 'hokkaido-snow-rush/google';
export const hasGoogle = GOOGLE_CLIENT !== '';

/** Leaves for Google's own page, which sends the player back here with a signed login. It asks for no name and no address, only who it is. */
export function askGoogle(): void {
  const state = crypto.randomUUID();
  sessionStorage.setItem(KEY, state);
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: GOOGLE_CLIENT, redirect_uri: `${location.origin}/`, response_type: 'id_token', scope: 'openid', prompt: 'select_account', state, nonce: state,
  })}`);
}

/** The login the player just came back with. Without our own state it is somebody else's, slipped into a link. */
function comeBack(): string | null {
  const back = new URLSearchParams(location.hash.slice(1)), state = back.get('state');
  if (!state) return null;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const ours = state === sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return ours ? back.get('id_token') : null;
  } catch { return null; }
}
let login = comeBack();
export const cameBack = login !== null;
/** Hands the login out once. */
export const takeLogin = (): string | null => { const l = login; login = null; return l; };
