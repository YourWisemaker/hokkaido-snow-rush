<p align="center"><img src="docs/images/logo.png" alt="Hokkaido Snow Rush, with Yuki the snow spirit mascot" width="640"></p>

# Hokkaido Snow Rush (北海道スノーラッシュ)

**English** | [日本語](README.ja.md)

A 3D skiing game that runs in the browser. Carve down an endless Hokkaido mountain, land tricks, collect yen and outrun avalanches, a Yeti and a bear. No install, no account, no backend.

<p align="center">
  <img src="docs/images/menu.jpg" alt="Main menu with Yuki" width="49%">
  <img src="docs/images/teine.jpg" alt="Aurora and lightning over Sapporo Teine" width="49%">
  <img src="docs/images/yeti.jpg" alt="A Yeti on skis to overtake" width="49%">
  <img src="docs/images/avalanche.jpg" alt="Boulders from an avalanche" width="49%">
</p>

## Play
| Key | Action |
|---|---|
| A / D or ← / → | Steer |
| W or ↑ | Tuck, go faster |
| S or ↓ | Brake |
| Space | Hold and release to jump |
| Shift | Boost, or grab in the air |
| Tab | Leaderboard, in a race |
| Esc | Pause, with the controls under How to play |

On a phone, use the on-screen controls. In the air, steer to spin, and tuck or brake to flip.

## Places
| Place | What to expect |
|---|---|
| Niseko Grand Hirafu | Clear morning, groomed runs, Mount Yōtei ahead |
| Furano Powder Forest | Deep snow between birch trees |
| Rusutsu Adventure | Steep and fast at golden hour |
| Hokkaido Midnight | Moonlight, lanterns and falling snow |
| Sapporo Teine | Opens once you have skied the other four. Aurora, thundersnow, a bear, ghosts and a shrine in the forest |

## Ways to ski
- **Unlimited:** ski as far as you can and collect yen on the way.
- **Finish line:** two kilometres, no coins. The prize grows with every rival you beat, from ¥500 to ¥9,000. Boost fills by itself, and dangers come more often.
- Alone or against up to five computer skiers, in both. They fall too, and are out after three falls.

Avalanches, the Yeti, the bear and jumping snowmen take turns. Hearts, shields and boosts lie on the piste to help.

## Outfits
Yen buys skis, goggles, hats and outfits, or a pull of the outfit gacha. There is no real money in the game. The chances are always shown, and duplicates pay yen back. Some gear is only won by a challenge, such as the pumpkin head.

<p align="center"><img src="docs/images/costumes.jpg" alt="Santa, Snow Samurai, Reindeer Mascot, and Snow Haori with the pumpkin head" width="70%"></p>

## Develop
You need Node.js 24.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # output in dist/
```

Built with React, TypeScript, Vite and Three.js, on WebGPU with a WebGL2 fallback. The game rules live in `src/sim/` and know nothing about rendering, so they can be tested without a browser. The songs are original scores rendered with recorded instruments, and most sound effects are generated in code. Credits: `docs/CREDITS.md`.

- Scope: `docs/PRD.md`
- Decisions and why: `docs/adr/`
- Working rules for people and coding agents: `AGENTS.md`

## Deploy
Import the repo at vercel.com/new. `vercel.json` already holds the settings and there are no environment variables. Every push to `main` then goes live, and every pull request gets a preview.

## Note
This is an independent fan project. It is not affiliated with or endorsed by any ski resort. The slopes are invented and do not map real runs.

## Licence
[MIT](LICENSE). The bundled fonts, Shippori Mincho and Zen Kaku Gothic New, keep their own SIL Open Font License.
