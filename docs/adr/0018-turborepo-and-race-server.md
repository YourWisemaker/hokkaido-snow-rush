# ADR 18: One repository for game and race server

**Context.** Arief wants friends to race each other later. That needs a server, and the server has to know the same hill as the game.

**Decision.**
- Turborepo with npm workspaces: `apps/web`, `apps/server`, `packages/sim`. The simulation already ran without a screen (ADR 2), so it moved as it was. It is used as TypeScript source, with no build step of its own.
- The server is Elysia 2 on Bun. Version 2 is still a release candidate, so its version is pinned exactly.
- Everybody skis on their own machine. A room passes positions on, picks the seed, and keeps the time with its own clock. Rooms live in memory and disappear with the last player.
- Hosting: the game stays on Vercel, the server is on Render in Singapore. `render.yaml` holds its settings; the running service was made by hand with the same ones, so a change there has to be made in the dashboard too. It is replaced only when its own code or the simulation changes, after CI has passed.

**Rejected.** Cloudflare Workers: Elysia calls its support for them experimental and its sockets rely on Bun. The full simulation on the server: honest results, but every turn would wait for the network, and there is nothing to win yet. A database: nothing needs to be kept. When accounts or an online leaderboard come, it will be Supabase.

**Cost.** The server believes the positions it is sent, so results are for fun until it checks them. A deploy ends the races that are on. One instance only, because rooms are in its memory. The free plan sleeps after 15 quiet minutes and takes about a minute to wake.
