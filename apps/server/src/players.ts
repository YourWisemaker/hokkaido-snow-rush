import { randomBytes, randomInt } from 'node:crypto';
import { LOCATION_IDS } from '@snow/sim/locations';
import type { BoardRow, Card, Claimed, Friend } from '@snow/sim/wire';
import { Elysia, status, t } from 'elysia';
import type { Me } from './chat';
import { address, hash, seen, type Rpc } from './db';
import { pace } from './flood';
import type { Whose } from './google';
import { clean } from './words';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike
const CODE = 12; // letters, 59 bits: nobody guesses one
const FASTEST = 33_000; // ms, two kilometres at 60 m/s
const HIGHEST = 10_000_000;
const NEW_A_MINUTE = 60; // players, from everybody together: keeps a script from filling the database
const NEW_FROM_ONE = 10; // of them from one address, so that one script does not keep everybody else out

const secret = () => randomBytes(32).toString('base64url');
export const newCode = () => Array.from({ length: CODE }, () => LETTERS[randomInt(LETTERS.length)]).join('');

/** The online board and moving progress to another device. origins: the sites whose pages may call. whose: reads a Google login. online: is the game of this UID open. */
export function players(origins: string[], db: Rpc, whose: Whose, now: () => number = Date.now, online: (uid: number) => boolean = () => false) {
  let minute = 0, made = 0;
  const joins = pace(NEW_FROM_ONE, now);
  /** Names as others may see them. */
  const tidy = <T extends { name: string }>(rows: T[]): T[] => rows.map((r) => ({ ...r, name: clean(r.name) ?? 'Skier' }));
  const loc = t.Union(LOCATION_IDS.map((id) => t.Literal(id))), kind = t.Union([t.Literal('score'), t.Literal('time')]);
  const name = t.String({ minLength: 1, maxLength: 16 }), country = t.Nullable(t.String({ pattern: '^[A-Z]{2}$' }));
  const uid = t.Integer({ minimum: 1, maximum: 999_999_999 });
  const token = (h: Record<string, string | undefined>) => hash(h.authorization?.replace('Bearer ', '') || secret());
  /** The database says whether the token still belongs to a player. */
  const mine = async (ok: Promise<boolean>) => { if (!(await ok)) throw status(401, 'moved'); return { ok: true }; };

  const login = t.String({ maxLength: 4000 });
  const google = async (token: string) => {
    const id = await whose(token);
    if (!id) throw status(403, 'google');
    return hash(`google ${id}`);
  };

  return new Elysia()
    .onRequest(({ request, set }) => {
      const origin = request.headers.get('origin');
      if (!origin || !origins.includes(origin)) return;
      set.headers['access-control-allow-origin'] = origin;
      set.headers['vary'] = 'origin';
      set.headers['access-control-allow-headers'] = 'authorization, content-type';
      set.headers['access-control-allow-methods'] = 'GET, POST, PUT, DELETE';
      set.headers['access-control-max-age'] = '86400';
    })
    .options('/online/*', ({ set }) => { set.status = 204; })
    .get('/online/board', { query: t.Object({ loc, kind, country: t.Optional(t.String({ pattern: '^[A-Z]{2}$' })) }) }, async ({ query: q, headers }) => ({
      rows: tidy(await db<BoardRow[]>('board', { p_loc: q.loc, p_kind: q.kind, p_country: q.country ?? null, p_token: token(headers) })),
    }))
    .get('/online/ranks', { query: t.Object({ country: t.Optional(t.String({ pattern: '^[A-Z]{2}$' })) }) }, async ({ query: q, headers }) => ({
      rows: tidy(await db<BoardRow[]>('ladder', { p_country: q.country ?? null, p_token: token(headers) })),
    }))
    .get('/online/me', async ({ headers }): Promise<Card> => {
      const [me] = await db<Me[]>('player_me', { p_token: token(headers) });
      if (!me) throw status(401, 'moved');
      const { uid, btc, exp, wins, losses, google, code } = me;
      return { uid, btc, exp, wins, losses, google, code };
    })
    .get('/online/friends', async ({ headers }) => ({ friends: tidy(await db<Friend[]>('friend_list', { p_token: token(headers) })).map((f) => (f.state === 'friend' ? { ...f, online: online(f.uid) } : f)) }))
    .post('/online/friends', { body: t.Object({ uid }) }, async ({ body, headers }) => {
      const said = await db<string>('friend_add', { p_token: token(headers), p_uid: body.uid });
      if (said === 'moved') throw status(401, said);
      if (said === 'nobody') throw status(404, said);
      if (said === 'full') throw status(409, said);
      return { said };
    })
    .delete('/online/friends/:uid', { params: t.Object({ uid }) }, ({ params, headers }) => mine(db('friend_drop', { p_token: token(headers), p_uid: params.uid })))
    .post('/online/me', { body: t.Object({ name, country }) }, async ({ body, headers }) => {
      if (!joins(address(headers))) throw status(429, 'busy');
      const m = Math.floor(now() / 60_000);
      if (m !== minute) { minute = m; made = 0; }
      if (++made > NEW_A_MINUTE) throw status(429, 'busy');
      const token = secret();
      await db('player_new', { p_token: hash(token), p_name: body.name, p_country: body.country });
      await seen(db)(token, address(headers));
      return { token };
    })
    .put('/online/me', {
      body: t.Object({ name, country, save: t.String({ maxLength: 60_000 }), bests: t.Array(t.Object({ loc, kind, value: t.Integer({ minimum: 1, maximum: 2 ** 31 - 1 }) }), { maxItems: 2 * LOCATION_IDS.length }) }),
    }, ({ body: b, headers }) => mine(db('player_sync', {
      p_token: token(headers), p_name: b.name, p_country: b.country, p_save: b.save,
      // shortcut: believes what the game sends within these limits, check runs properly before a board is worth anything
      p_bests: b.bests.filter((x) => (x.kind === 'time' ? x.value >= FASTEST : x.value <= HIGHEST)),
    })))
    .delete('/online/me', ({ headers }) => mine(db('player_gone', { p_token: token(headers) })))
    .post('/online/code', async ({ headers }) => {
      const code = newCode();
      await mine(db('player_code', { p_token: token(headers), p_code: hash(code) }));
      return { code };
    })
    .post('/online/google', { body: t.Object({ google: login }) }, async ({ body, headers }) => {
      // The game has just sent its progress with this token, so what is left is an account with other progress.
      if (!(await db<boolean>('player_link', { p_token: token(headers), p_google: await google(body.google) }))) throw status(409, 'taken');
      return { ok: true };
    })
    // The player and their progress stay. Another Google account can be linked after.
    .delete('/online/google', async ({ headers }) => {
      if (!(await db<boolean>('player_unlink', { p_token: token(headers) }))) throw status(409, 'no code');
      return { ok: true };
    })
    // take: false only looks, so that the player sees what replaces what before the old device is cut off.
    .post('/online/claim', { body: t.Object({ code: t.Optional(t.String({ minLength: CODE, maxLength: CODE })), google: t.Optional(login), take: t.Boolean() }) }, async ({ body }): Promise<Claimed> => {
      const token = secret(), [found] = await db<Omit<Claimed, 'token'>[]>('player_claim', { p_code: body.code ? hash(body.code) : null, p_google: body.google ? await google(body.google) : null, p_token: hash(token), p_take: body.take });
      if (!found) throw status(404, 'nothing there');
      return { ...found, token: body.take ? token : null };
    });
}
