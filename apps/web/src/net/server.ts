const at: string = import.meta.env.VITE_SERVER || (import.meta.env.DEV ? 'http://localhost:3000' : 'https://hokkaido-snow-rush-server.onrender.com');
export const SERVER = at === '/' ? location.origin : at; // '/': the same address as the game, in the Docker image
/** On playertwo.plus there is no multiplayer: the race server only lets our own sites in, and Google's login does not open inside a frame. */
export const hasOnline = !('PlayerTwo' in globalThis);
const PATIENCE = 90_000; // ms. A sleeping server needs about a minute

/** Wakes the server up. False when it does not answer, or nobody wants to know any more. */
export async function awake(wanted: () => boolean = () => true): Promise<boolean> {
  for (const from = performance.now(); wanted() && performance.now() - from < PATIENCE;) {
    try { if ((await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(15_000) })).ok) return true; } catch { /* still asleep */ }
    await new Promise((done) => setTimeout(done, 2000));
  }
  return false;
}
