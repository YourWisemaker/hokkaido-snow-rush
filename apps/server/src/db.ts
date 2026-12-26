import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { Tally } from '@snow/sim/wire';
import { status } from 'elysia';

export const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');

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

/** Where a visitor comes from. Cloudflare sets this header in front of Render and a visitor cannot, unlike x-forwarded-for. Null without Cloudflare. */
export const address = (headers: Record<string, string | undefined>): string | null => { const ip = headers['cf-connecting-ip'] ?? ''; return isIP(ip) ? ip : null; };

export interface Owner extends Tally { id: string; muted: boolean; banned: boolean }
/** Whose token this is, and notes the visit. Null when it no longer belongs to anybody, undefined when the database does not say. */
export const seen = (db: Rpc) => async (token: string, ip: string | null): Promise<Owner | null | undefined> => {
  try { return (await db<Owner[]>('player_seen', { p_token: hash(token), p_ip: ip }))[0] ?? null; } catch { return undefined; } // rpc has logged it
};
