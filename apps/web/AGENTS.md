# The game: agent guide

The front end. The root `AGENTS.md` holds the rules for graphics, axes and performance, this one what touches the network. The backend has its own guide in `apps/server/AGENTS.md`.

- `src/net/room.ts` is the only file that talks to the race server, `src/net/trail.ts` smooths the friends' positions. Messages are described once, in `packages/sim/src/wire.ts`.
- Single player must work without the server. Nothing connects before the player opens Friends.
- A friend is an entry of `sim.npcs` with `rival.friend`. `follow()` moves it, the simulation leaves it alone.
- `setup.friends` in `src/game/engine.ts` tells a race against friends from the others: no pause, no restart, the server's clock counts.
- New screens are checked at 1280x720, 844x390 and 390x844. A new feature for friends gets its own place and does not crowd Start run.
