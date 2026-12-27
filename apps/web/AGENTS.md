# The game: agent guide

**English** | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | [繁體中文](AGENTS.zh-Hant.md)

The front end. The root `AGENTS.md` holds the rules for graphics, axes and performance, this one what touches the network. The backend has its own guide in `apps/server/AGENTS.md`.

- Only `src/net/` talks to the server: `room.ts` friend races, `trail.ts` smooths their positions, `online.ts` boards, friends and linked progress, `chat.ts` world and region chat, `google.ts` the Google login, `notify.ts` messages from the system, `server.ts` its address and waking it up. What is said is described once, in `packages/sim/src/wire.ts`.
- Single player must work without the server and never wait for it. Nothing connects before the player opens Multiplayer or an online board, or has linked an account: then `/chat` stays open, for invitations.
- localStorage is the progress, the server has a copy. A new field in the profile is saved online by itself, but `parseProfile` must accept saves without it. The copy may hold 60,000 characters.
- Say what becomes public before sending it.
- A friend is an entry of `sim.npcs` with `rival.friend`. `follow()` moves it, the simulation leaves it alone.
- `setup.friends` in `src/game/engine.ts` tells a race against friends from the others: no pause, no restart, the server's clock counts.
- The lobby is the menu scene standing still: `api.lobby()` in `engine.ts`, places and camera in `src/game/lobby.ts`, the screen in `src/ui/Lobby.tsx`.
- New screens are checked at 1280x720, 844x390 and 390x844. A new feature for friends gets its own place and does not crowd Start run.
