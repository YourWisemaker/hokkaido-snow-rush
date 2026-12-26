import { createHash } from 'node:crypto';
import { status } from 'elysia';

export const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');

const PATIENCE = 5000; // ms

/** Whose token this is: the player and whether reports have silenced them, or null when it no longer belongs to anybody. Undefined when the database does not say. */
export const owner = (url: string, key: string, send: typeof fetch = fetch) => async (token: string): Promise<{ id: string; muted: boolean } | null | undefined> => {
  try {
    const r = await send(`${url}/rest/v1/players?select=id,muted_until&token_hash=eq.${hash(token)}`, { headers: { apikey: key }, signal: AbortSignal.timeout(PATIENCE) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    const [p] = await r.json() as { id: string; muted_until: string | null }[];
    return p ? { id: p.id, muted: !!p.muted_until && Date.parse(p.muted_until) > Date.now() } : null;
  } catch (e) { console.error('database', 'owner', e); }
};

/** Calls a function of the database, see supabase/migrations. */
export type Rpc = <T>(name: string, args: Record<string, unknown>) => Promise<T>;

export const rpc = (url: string, key: string, send: typeof fetch = fetch): Rpc => async (name, args) => {
  try {
    // The secret keys are no JWTs: they go in this header only.
    const r = await send(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(PATIENCE) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return await r.json() as never;
  } catch (e) {
    console.error('database', name, e); // the reason stays in here
    throw status(503, 'database');
  }
};
