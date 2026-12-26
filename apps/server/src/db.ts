import { status } from 'elysia';

const PATIENCE = 5000; // ms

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
