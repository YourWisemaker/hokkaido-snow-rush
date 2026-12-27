# Race server: agent guide

**English** | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | [繁體中文](AGENTS.zh-Hant.md)

The backend of Hokkaido Snow Rush. Elysia 2 on Bun, one process, rooms in memory, results and players in Supabase. The root `AGENTS.md` applies too. The flows are drawn in `docs/adr/`: `0019` a race with friends, `0020` accounts, `0025` matchmaking, `0026` who is online, `0027` chat.

## Commands
From the root. Bun's version is in `.bun-version`.
- `npm run dev -w server` on port 3000. The game's dev server on 5173 connects to it by itself. On another port, start it with `ORIGINS=http://localhost:<port>`.
- `npm test -w server` (about 4 s, one race runs in real time), `npm run typecheck -w server`.

## Map
| Path | What |
|---|---|
| `src/room.ts` | One race: lobby, loading, racing. No network and no real clock, so tests drive it. |
| `src/app.ts` | Routes, codes, limits, who may connect. No race rules. |
| `src/players.ts` | Online boards, saved progress, transfer codes, Google linking. |
| `src/chat.ts` | World and region chat, reports, invitations. Linked players only. A line is saved before anybody hears it. |
| `src/words.ts` | What a line of chat may hold. |
| `src/flood.ts` | How much one address and one line may ask for. |
| `src/google.ts` | Checks that Google signed a login for this game. |
| `src/db.ts` | Calls a database function, and finds the account behind a token. |
| `src/save.ts` | Finished races to Supabase, with `fetch`. |
| `src/index.ts` | Reads the environment and starts. Nothing else reads it. |
| `packages/sim/src/wire.ts` | Every message between game and server. Change both sides together. |
| `supabase/migrations/` | The database, as SQL. |
| `supabase/items.sql` | The items of the game for the `items` table, made from `gear.ts`. |

## What belongs here
The seed, the start signal, the time, the places, saving, and anything a player could cheat with. Drawing, input and physics stay in the browser: a round trip is 60 ms and a frame is 16.

## Rules that bite
- Elysia is pinned to a release candidate. Its website partly describes version 1. Read the types in `node_modules/elysia/dist`.
- `beforeHandle` runs again for every WebSocket message, `upgrade` once. Checks of the visitor go in `upgrade`, checks of the room in `open`, with a close code.
- Game and server are deployed apart, so for some minutes an old one talks to a new one. Add messages and optional fields, do not change what is there.
- Nothing may wait for the database. Without `SUPABASE_URL` and `SUPABASE_SECRET_KEY` the server plays and saves nothing.
- The secret key lives in Render's environment, and for local work in `apps/server/.env`, which git ignores. A new setting goes into `.env.example` too, without its value. Never in the repository, the browser, a log or a chat. It goes in the `apikey` header, not in `Authorization`.
- Every new table: row level security on, no grants for `anon` and `authenticated`, explicit grants for `service_role`.
- Render's proxy does not pass on a close code, the browser only sees the line break 20 s later. Whatever a player must know goes out as a message first.
- The proxy also passes a player's leaving on ten seconds late, so the game says `bye` first.
- Every text a player writes goes through `clean()` before anybody else sees it.
- A match is a `Room` with `match`: no host, no code opens it, one race. `home` in a seat is the room of the party, and `done` in `app.ts` brings everybody back there. Why: `docs/adr/0025-matchmaking-and-parties.md`.
- Wins, losses and EXP are written by `race_ranked` only, Bitcoin by it and, after a casual race, by `race_paid`. The save in `players.save` comes from the browser and is worth nothing.
- An IP address goes into `players.register_ip` and `ip_ban_list` and nowhere else, never into a log. `flood.ts` counts by address in memory and forgets. It comes from `address()`: `x-forwarded-for` can be forged.
- To ban somebody by UID, in the SQL editor: `insert into ip_ban_list (ip, reason) select register_ip, 'why' from players where uid = 123456789;` To lift it, delete the row. Phones on one mobile network often share an address, so look first who else has it: `select uid, name from players where register_ip = (select register_ip from players where uid = 123456789);`
- Tokens, transfer codes and Google account numbers reach the database as hashes only.
- New SQL is a new file in `supabase/migrations/`: try it on a local Postgres, then run it in the SQL editor before the server that needs it is deployed. PostgREST matches functions by argument names.
- An item was added or changed: `npx vitest run tests/items.test.ts -u` in `apps/web` writes `supabase/items.sql` anew, then run that file in the SQL editor. Who owns what: `select * from owned_items`.
- In Elysia 2 the schema comes before the handler: `.get(path, schema, handler)`.
- Validate everything a client sends in the route's schema, and give it a maximum length, a number its limits.
- A new WebSocket route counts its lines and messages with `lines()` from `flood.ts`, like `/play` and `/chat`. Why these limits: `docs/adr/0028-security.md`.
- One instance only, because rooms are in memory. What we do when that is too small, and why there is no queue: `docs/adr/0022-scaling-plan.md`. A deploy ends the races that are on.
- `render.yaml` describes the service, but the running one was made by hand: repeat changes in the dashboard.
