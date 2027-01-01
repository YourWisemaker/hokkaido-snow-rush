const at: string = import.meta.env.VITE_SERVER || (import.meta.env.DEV ? 'http://localhost:3000' : 'https://hokkaido-snow-rush-server.onrender.com');
export const SERVER = at === '/' ? location.origin : at; // '/': the same address as the game, in the Docker image
/** On playertwo.plus the game runs in a frame, and PlayerTwo puts its SDK into the page. */
export const onPlayerTwo = 'PlayerTwo' in globalThis;
export const HOME = 'https://hokkaido-snow-rush.biz.id';
const PATIENCE = 90_000; // ms. A sleeping server needs about a minute

/** Wakes the server up. False when it does not answer, or nobody wants to know any more. */
export async function awake(wanted: () => boolean = () => true): Promise<boolean> {
  for (const from = performance.now(); wanted() && performance.now() - from < PATIENCE;) {
    try { if ((await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(15_000) })).ok) return true; } catch { /* still asleep */ }
    await new Promise((done) => setTimeout(done, 2000));
  }
  return false;
}
