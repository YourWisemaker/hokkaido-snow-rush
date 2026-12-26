# ADR 22: What we do when more people play

Decided 2026-12-27. A plan, not work in progress: a step is taken when its sign shows, not before.

**Context.** Arief wants to know how the game grows, and when it needs a worker, a queue or more servers. Today everything online is one Bun process on Render's free plan (0.1 CPU, 512 MB, 5 GB of traffic a month, asleep after 15 quiet minutes) and one free Supabase project. The game itself comes from Vercel's network and playing alone never touches our server, so only multiplayer has to grow.

**What a race costs.** Measured on one core of an M3 with rooms of six who all ski:

| Racing at once | CPU | Memory | To each player | Positions arrive every |
|---|---|---|---|---|
| 6 | 1.9 % | 25 MB | 5.6 KB/s | 67 ms |
| 60 | 6.9 % | 26 MB | 5.6 KB/s | 67 ms |
| 180 | 12.7 % | 29 MB | 5.6 KB/s | 67 ms |
| 360 | 16.2 % | 31 MB | 5.6 KB/s | 67 ms |

A cloud core is slower and we have a tenth of one, so we count on about 30 racing at once on the free plan. That is an estimate, the table is not. A race of two minutes sends about 0.7 MB to each player, so 5 GB last for about 7,000 seats in races a month, or 240 a day. **Traffic runs out first, then CPU. Memory never does.**

**Decision.** In this order:

| Step | Sign that it is time | What we do |
|---|---|---|
| 0. Now | | One process, rooms in memory, no queue |
| 1. Smaller messages | Half of the monthly traffic used by the 15th, or about 100 seats a day | Send positions as binary instead of JSON, and leave out the player's own. Costs nothing and should cut traffic to about a fifth |
| 2. A bigger machine | Regularly over 20 racing at once, positions later than 150 ms, or players complain about the minute of waking up | Render's smallest paid plan: no sleep and about five times the CPU. No code changes |
| 3. A job queue | The first job that must survive a restart or be tried again, see below | A `jobs` table in Postgres, emptied by `pg_cron` or a small worker |
| 4. Several race servers | One full core busy, or over 1,000 connections | Split by room, see below |
| 5. More database | Over 400 MB stored, or calls slower than 200 ms | Supabase's paid plan first. Then delete `race_results` older than 90 days, and keep the boards in memory for a minute |

**Worker and queue.** Nothing we do today needs one. Every save is one short call, a chat line is saved before anybody hears it ([ADR 27](0027-saved-chat.md)), and an invitation is only worth something while both are online. These would need one:
- Messages to somebody whose game is closed (web push): many receivers, slow services, second tries.
- Seasons: closing a ranking and paying prizes, exactly once.
- Paying Bitcoin again after the database was down. Today that race is not paid.
- Cleaning up old rows at night. `pg_cron` alone does this.

The queue starts as a table in the Postgres we have (`for update skip locked`, a number of tries, a unique key so that nobody is paid twice). Redis or a hosted queue comes only if that table cannot keep up, which is far beyond this plan. Positions of skiers never go through a queue: late ones are worthless.

**Several servers.** A room lives in one process, and that stays so: everybody in it must reach the same one. So the first letter of the code says which server has the room, and the game connects there. Four things are shared by all rooms today and have to move:
- Matchmaking ([ADR 25](0025-matchmaking-and-parties.md)): one server puts the parties together and says where the match is.
- The list of public rooms: every server writes its own into one table every few seconds.
- One seat for each account: a row with an expiry time instead of the map in memory.
- World chat, invitations, silencing: one server stays the chat server, the race servers only race.

Servers can then also stand near the players, one for Asia and one for Europe. Cloudflare Durable Objects, one for each room, are the alternative. They fit well and need no fleet, but Elysia and the 15 ticks a second would have to be written anew, and each tick is billed time. We compare the two when step 4 comes near.

**Limits that are already in the code.** 200 rooms, 500 in the chat, 60 new accounts a minute, 40 messages a second from one player. They turn people away politely instead of letting the server fall over. Raise them with step 2, not before.

**How we notice.** `/health` says how many rooms and players there are right now, Render's dashboard shows CPU and traffic, Supabase's shows size and slow calls. Look once a week. An alarm comes with step 2.

**Rejected.** Kubernetes, microservices, Redis and several regions from the start: each has to be watched and paid for, and none of them helps thirty players.

**Cost.** Until step 4 a deploy or a crash ends every race that is on. Until step 2 the server would sleep after 15 quiet minutes, so since 27 December 2026 a `pg_cron` job in our Supabase project (`keep-race-server-awake`) calls `/health` every ten minutes. One service awake all month uses about 744 of the 750 free hours in the Render workspace, so a second free service there does not fit. To stop it: `select cron.unschedule('keep-race-server-awake');`. It is no migration, because it belongs to our server and not to the game.
