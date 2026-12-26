# Hokkaido Snow Rush: agent guide

**English** | [日本語](AGENTS.ja.md) | [简体中文](AGENTS.zh-CN.md) | [繁體中文](AGENTS.zh-TW.md)

3D browser skiing game. React + TypeScript + Vite + Three.js `WebGPURenderer` with its WebGL2 fallback. A Turborepo with npm workspaces: `apps/web` is the game, `apps/server` the race server, `packages/sim` the rules both share. Single player never waits for the server. Races against friends, the online boards and linked accounts use it. Read `docs/PRD.md` for scope, `docs/ART.md` before touching anything visible, `docs/adr/` for why things are the way they are.

| Working on | Read also |
|---|---|
| The game, front end | `apps/web/AGENTS.md` |
| The race server, the database, anything players could cheat with | `apps/server/AGENTS.md` |
| Both at once (a new message, a new saved field) | both, and `packages/sim/src/wire.ts` first |

## Commands
From the root: `npm test`, `npm run typecheck`, `npm run build` run every workspace through Turborepo and skip what has not changed. The other commands, and every `src/`, `tests/`, `scripts/` and `tools/` path in this file and in `docs/`, are relative to `apps/web`.
- `npx vite --port <port> --strictPort` dev server. Run it in the background and stop it by its own pid when done. Port 5173 belongs to the integrator.
- `npx tsc --noEmit` typecheck (about 1 s). `npx vitest run` tests (about 5 s, files run in parallel).
- `npm run build` typecheck plus production bundle.
- `npm run dev -w server` the race server on port 3000, `npm test -w server` its tests. Both need Bun, version in `.bun-version`.
- `node scripts/shot.mjs --port <port> --out shots/x.png --loc hirafu --sec 8` deterministic screenshot on the real GPU (about 5 s). Flags are listed at the top of the file: `--cam yaw,pitch,dist,fov`, `--eval`, `--after`, `--menu`, `--ui`, `--mobile`, `--seed`.
- Need several shots? Run two or three at once with `&` and `wait`, no more: the machine is an 8-core M3 with 16 GB, shared with other agents.
- Headless Blender for baked assets: `/Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/<x>.py`. Never use the live Blender MCP connection: that scene belongs to the user.

## Map
| Path | What | 
|---|---|
| `packages/sim/src/` | The game with no Three and no DOM: terrain, worldgen, skier physics, ragdoll, scoring, the locations and their types. 120 Hz fixed step. Import it as `@snow/sim/<file>`. |
| `packages/sim/src/wire.ts` | The messages between game and server. |
| `apps/server/src/` | The Elysia 2 race server, see its own guide. |
| `supabase/migrations/` | The database, as SQL. |
| `src/net/` | The game's side of friend races, online boards and accounts. |
| `api/` | One Vercel function: the visitor's country. |
| `src/contracts.ts` | All shared types, those of the simulation included. Integrator only. |
| `src/render/<area>/index.ts` | One `VisualFactory` each: snow, sky, forest, props, skier, fx. Plus `camera.ts`, `post.ts`, `atmosphere.ts`. |
| `src/game/engine.ts` | Loop, screens, module wiring, `window.__game` test hooks. Integrator only. |
| `src/state/` | `profile.ts` (localStorage), `game.ts` (HUD store). `src/config/` holds gear, gacha, challenges. |
| `src/audio/`, `src/ui/` | Recorded songs and sound effects, React UI. |

## Rules that bite
- Axes: +y up, downhill is **-z**, +x is the skier's right, `s = -z` metres down the hill. `yaw` + is right, `lean` + is right.
- `terrain.height(x, z)` is the only ground truth. Never invent a second height function.
- `packages/sim` must not import Three, React or the DOM. Its `tsconfig.json` knows no DOM, so most slips fail the typecheck.
- Nothing per-frame goes through React state. The HUD reads `src/state/game.ts`, written about 12 times a second.
- No allocation in `update()`: reuse vectors, pool objects, use `InstancedMesh`. Free everything in `dispose()`: modules are rebuilt on every run.
- `ctx.dt` is 0 while paused or in photo mode. `ctx.skier` is interpolated; `ctx.sim.skier` is raw.
- Shaders are **TSL only** (`three/webgpu`, `three/tsl`). `ShaderMaterial`, GLSL and `onBeforeCompile` do not work on WebGPU. Read the installed source in `node_modules/three/src/nodes` and `examples/jsm/tsl`, not memory.
- `ctx.atmos` holds TSL uniform nodes: use them directly in a node material, write `.value` from JS. Aerial fog comes from `scene.fogNode` and reaches every material. Opt out with `material.fog = false`, or call `applyAtmosphere` yourself.
- Everything must run on both backends: check with `shot.mjs` and again with `--webgl`. Keep a CPU or vertex path where a compute shader has no fallback.
- The hill is endless and never rebased (ADR 3). Keep vertex data local to a chunk group, and wrap any world coordinate you feed to shader noise.
- Obstacle and landmark positions come from `sim.chunks`. Draw exactly what is there: a drawn tree with no collider, or a collider with nothing drawn, is a bug.
- Baked models a run always needs are listed in `src/render/baked.ts` and fetched before the game starts. Never inline them in the code: every update would make players download them again.
- Never load anything from another host, except the race server through `src/net/`. Bundle it or generate it. No new dependencies.
- Performance budget at 1280x720 high quality on an M3: 60 FPS, under 250 draw calls, under 1.5 M triangles including shadows.

## Style
Plain, short code. No unused options. Comments say why, one line. No em dashes anywhere. A new branchy piece of logic gets one small test in `tests/`.

Documentation is in English, Japanese, Simplified and Traditional Chinese (Taiwan wording). Change all four together: below the English in `docs/`, in files of their own for the READMEs, `CONTRIBUTING.md` and the `AGENTS.md` guides. The English counts.

## Working in parallel
Edit only the paths you own. Work in your own worktree (run `npm ci` in it: a linked `node_modules` would bring the other checkout's `@snow/sim`), commit there, and report what you need from someone else's area instead of editing it.
