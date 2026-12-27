<p align="center"><img src="docs/images/logo.png" alt="Hokkaido Snow Rush, with Yuki the snow spirit mascot" width="640"></p>

# Hokkaido Snow Rush (北海道スノーラッシュ)

**English** | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-Hant.md)

A 3D skiing game that runs in the browser. Carve down an endless Hokkaido mountain, land tricks, collect yen and get away from avalanches, a Yeti, a bear, a blue oni and a ghost on skis. No install, and no account unless you race friends.

**[▶ Play in your browser](https://hokkaido-snow-rush.biz.id)**, or run it at home with [Docker](#run-it-with-docker) and open http://localhost:8080:

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

<p align="center">
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4"><img src="docs/images/trailer.webp" alt="Play the trailer" width="98%"></a><br>
  <a href="https://hokkaido-snow-rush.biz.id/trailer.mp4">▶ Watch the 49 second trailer with sound</a>
</p>

<p align="center">
  <img src="docs/images/menu.jpg" alt="Main menu with Yuki" width="49%">
  <img src="docs/images/teine.jpg" alt="Aurora over Sapporo Teine" width="49%">
  <img src="docs/images/yeti.jpg" alt="A Yeti on skis to overtake" width="49%">
  <img src="docs/images/avalanche.jpg" alt="Boulders from an avalanche" width="49%">
  <img src="docs/images/tomamu.jpg" alt="The four towers of Tomamu above a frosted forest" width="49%">
  <img src="docs/images/kurodake.jpg" alt="A steep run at Sounkyo Kurodake" width="49%">
</p>

## Play
| Key | Action |
|---|---|
| A / D or ← / → | Steer |
| W or ↑ | Tuck, go faster |
| S or ↓ | Brake |
| Space | Hold and release to jump |
| Shift | Boost, or grab in the air |
| Tab | Hide or show the leaderboard, against rivals |
| Esc | Pause, with the controls under How to play |

In the air, A and D spin, W and S flip.

### With a gamepad
<p align="center"><img src="docs/images/gamepad.jpg" alt="The gamepad drawing in How to play" width="60%"></p>

| Button | On the snow | In the air |
|---|---|---|
| Left stick or D-pad ← → | Steer | Spin |
| RT / R2 or D-pad ↑ | Tuck, go faster | Front flip |
| LT / L2 or D-pad ↓ | Brake | Backflip |
| A / ✕ | Hold and release to jump |  |
| X / □ or RB / R1 | Boost | Grab |
| Start / Options | Pause |  |
| Back / Create | Hide or show the leaderboard |  |

Connect it by cable or Bluetooth and press any button. In the menus the stick or D-pad moves, A chooses and B goes back.

### On a phone
<p align="center"><img src="docs/images/touch.jpg" alt="The touch controls: a stick on the left, Jump with Tuck, Boost and Brake around it on the right" width="80%"></p>

| Touch | On the snow | In the air |
|---|---|---|
| Left side, drag sideways | Steer | Spin |
| **Jump** | Hold until the gold ring is full, then let go | |
| **Tuck** | Hold to go faster | Front flip |
| **Boost** | Hold to use it, its ring shows how much is left | Grab |
| **Brake** | Hold to slow down | Backflip |

The buttons change their symbol as you take off. How to play in the menu shows the same buttons: tap one to see what it does.

## Race your friends
Choose **Multiplayer** on the home screen. Two to six people race to the finish line, each on their own computer or phone. Rooms need a linked account, with Google or a transfer code, so that whoever is reported or removed stays out.

- **Casual or ranked:** you choose every time you open Multiplayer, and then see only rooms and matches of that kind. **Change** above the rooms lets you pick again. Casual is for fun and leaves your rank, wins and losses alone. Ranked races count. A room is one or the other for as long as it is open, and each kind has its own list. Both pay Bitcoin.
- **Find a match** puts you into a race with other players who are looking. It starts by itself, 20 seconds after two are there, or after four seconds once all six are.
- **Parties:** the people in your room are your party. The host taps **Find a match** and everybody goes into the same race, never split up. After the race the party is back in its own room.
- **Public rooms** are in a list that everybody can join from. A new room is public and called after its host, unless you give it another name.
- **Private rooms** are not in the list. They open with their code, their link or an invitation.
- **The lobby** shows everybody side by side in their own gear, with the flag of their region. Inside a room there is only the room: its chat, inviting friends, the mountain and the start. The host picks and starts, and the room stays open for a rematch.
- **Friends** are added by UID, a number of nine digits. An invitation reaches them on any screen of the game. The list shows who is online, and when the others last were: "Recently online", "Last online 2 hours ago", "Last online 3 days ago". Only friends see that.
- **How many are there:** Casual and Ranked each show how many players are online in it, in rooms and matches or looking for one.
- **Bitcoin** is play money of this game. Finishing a room race pays 30, 60, 120, 200, 320 or 500, by how many players you beat: a hundredth of the yen prize against rivals.
- **Chat** with the room, your region, the world or one friend. World, region and friend chats are saved (the newest 1,000 messages of each), and a friend who is away finds yours when they come back. Room chat ends with the room. Links and phone numbers are refused. Anybody can be hidden or reported, and three reports silence somebody for a day, in every chat and room. The host can remove a player from the room.

Yuki explains all of it under **Ask Yuki**.

If the race server was asleep, the first room can take up to a minute to open. Names and times of finished races are saved on the server.

### How a race goes
1. Open **Multiplayer**, pick **Casual** or **Ranked**, then tap **Find a match**, create a room or join one.
2. In a match the race starts by itself. In a room the host picks the mountain and taps **Start race**. Two players are enough, six is full.
3. Everybody skis the same hill to a finish line about two kilometres down. You have three hearts, and a fall costs one.
4. The first over the line wins. The others have one more minute to finish.
5. The results show places, Bitcoin and, after a ranked race, EXP, and everybody goes back to the room for a rematch.

### Ranks
<img src="apps/web/src/assets/ranks.webp" width="700" alt="The seven rank badges: Snowflake, Hare, Fox, Crane, Eagle, Bear and Aurora">

| Rank | Snowflake | Hare | Fox | Crane | Eagle | Bear | Aurora |
|---|---|---|---|---|---|---|---|
| From | 0 EXP | 300 | 600 | 900 | 1,200 | 1,500 | 1,800 |

Every rank before Aurora has three steps of 100 EXP: III, II and I. Only ranked rooms count. A race there brings **10 EXP for every player behind you**, takes **10 for every player ahead of you**, and gives the winner **10 more**:

| Players | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- First place is a win, every other place a loss. Leaving, or losing all hearts, counts as last.
- A rank you have reached is yours to keep. A loss only takes steps inside it.
- A race that nobody finishes changes nothing.
- Your badge, EXP, wins, losses and win rate are in your profile under **Multiplayer Status**. Tap a player in a room to see theirs, and open **Ranking** for the world and your region.

Why it works this way: [ADR 23](docs/adr/0023-ranked-multiplayer.md).

## Boards and your account
**Records** shows the best runs of the world and of your region. Your region is guessed from your address the first time you open the game, only the country is kept, and you can change or hide it under **Settings**. Your flag and your results on the boards change with it.

What you earn stays in your browser until you link an account under **Settings**, with Google or a transfer code. From then on items, costumes, yen, challenges and records are saved while you play and can move to another device. Your name, region, best results, multiplayer rank, wins and losses then appear on the boards. A Google account can be unlinked and another one linked, and the progress stays. **Delete my online copy** removes everything from the server. Playing alone needs no server.

No graphics card? The game notices and switches to **Very low** quality. Expect a loading time of up to two minutes and a choppy picture. On a slow computer it can also be picked under **Settings**. Too dark or too bright? **Settings** has a brightness slider.

## Places
| Place | What to expect |
|---|---|
| Niseko Grand Hirafu | Clear morning, groomed runs, the town in the valley and Mount Yōtei ahead |
| Furano Powder Forest | Deep snow between birch trees |
| Tomamu | Wide sunny runs above four tall towers in a frosted forest |
| Rusutsu Adventure | Steep and fast at golden hour |
| Hokkaido Midnight | Moonlight, lanterns and falling snow |
| Sapporo Teine | Opens once you have skied Hirafu, Furano, Rusutsu and Midnight. Aurora, thundersnow, ghosts, the Yuki-onna and a shrine in the forest |
| Sounkyo Kurodake | Opens after one run at Sapporo Teine. Steep and lonely: crags beside the piste, one lift, and a snow storm |

## Ways to ski
- **Unlimited:** ski as far as you can and collect yen on the way.
- **Finish line:** two kilometres, no coins. The prize grows with every rival you beat, from ¥3,000 to ¥50,000. Boost fills by itself, and dangers come more often.
- **A coloured arrow marks every rival,** green, blue, yellow, purple or cyan, and their name on the leaderboard has the same colour, so you never mistake them for anybody else on the hill. Japanese rivals have their names in Japanese, such as 弘樹 or 隼人, and Michael stays Michael. Now and then (5% of runs) one of them is a YETI. The rest dress at random, from plain clothes to SSR costumes.
- **The hill stays open:** men, women, boys and girls ski there too, race or not. They have no arrow, and rivals ski around them.
- **Rivals play by your rules:** they pick up coins, hearts, shields and boosts, so whoever gets there first has them. The bear, the oni, the avalanche and the snowmen go for them too, and Huri knocks down whoever is in her way. The Yeti and the Yuki-onna race one person at a time.
- Alone or against up to five computer skiers, in both. They fall too, and are out after three falls.

<p align="center"><img src="docs/images/race.jpg" alt="A race against five rivals: the speed dial, and the leaderboard with 弘樹, 翼, 圭太, Michael and 隼人" width="80%"></p>

Finish first over the line to win a race. In an Unlimited run you win by being the farthest down when it ends, after 1,000 m or more. Records keeps the two apart, with the best scores, the fastest times and the hours you have skied.

Hearts, shields and boosts lie on the piste to help. Yuki rides along in the corner and talks you through it. She has a voice too: short Japanese words when you tap her, when she greets you and at the big moments of a run. The effects volume sets how loud she is.

<p align="center"><img src="docs/images/yuki-tea.jpg" alt="Yuki in a warm cabin, holding a cup of hot green tea while it snows outside" width="320"><br><sub>Yuki (ユキ), your guide, on her tea break</sub></p>

## Enemies
All of them turn up on every map, one at a time, except the Yuki-onna, who haunts Sapporo Teine alone, the snow storm, which belongs to Sounkyo Kurodake, and the two hidden bosses. Get away from one and you score extra points, and a full boost from all but the avalanche and the storm. A hit costs a heart, unless a shield takes it.

| | Enemy | When | How to win | First win |
|---|---|---|---|---|
| <img src="docs/images/enemy-avalanche.jpg" alt="Boulders thrown by an avalanche" width="180"> | **Avalanche** 雪崩 | In turn, every 1,500 to 2,500 m | Stay ahead of the snow and steer round the boulders | ¥2,000. Two in one run: Ballistic goggles (SR) |
| <img src="docs/images/enemy-storm.jpg" alt="A skier in a whiteout" width="180"> | **Snow storm** 猛吹雪 | In turn, Sounkyo Kurodake only | Hardly any view, and gusts that shove you sideways. Lean against the wind and keep your speed up | ¥8,000 |
| <img src="docs/images/enemy-yeti.jpg" alt="The Yeti on skis" width="180"> | **Yeti** イエティ | In turn | Overtake him within 30 seconds | ¥2,000 and the Snow Friends outfit |
| <img src="docs/images/enemy-bear.jpg" alt="The bear leaping at you" width="180"> | **Bear** 熊 | In turn | He rears up, then charges three times. Turn away each time | ¥4,000 and the Higuma 羆 bear hat (SR) |
| <img src="docs/images/enemy-snowmen.jpg" alt="A snowman with glowing eyes" width="180"> | **Jumping snowmen** 雪だるま | In turn | Get through the pack without touching one | ¥5,000 and the Night Vision goggles (SSR) |
| <img src="docs/images/enemy-oni.jpg" alt="The blue oni with his iron club" width="180"> | **Blue oni** 青鬼 | Every 5,000 m, Unlimited only | Three charges with an iron club, dodged like the bear's | ¥5,000 and the Boss glasses (SR) |
| <img src="docs/images/enemy-onna.jpg" alt="The Yuki-onna, a ghost in a white kimono" width="180"> | **Yuki-onna** 雪女 | In turn, Sapporo Teine only | Overtake her within 30 seconds | ¥5,000 and the Yozakura sakura skis (SSR) |
| <img src="docs/images/enemy-wolf.jpg" alt="The Spirit Wolf, a see-through ghost of a wolf" width="180"> | **Spirit Wolf** 狼の霊 | Hidden Boss, Midnight Hokkaido only | He gets low, then leaps three times. Turn away each time | ¥8,000 and the Roningasa 浪人笠, a bamboo hat (SSR) |
| <img src="docs/images/enemy-huri.jpg" alt="Huri, a giant red bird, diving with her claws out" width="180"> | **Huri** フリ | Hidden Boss, Finish Line only | The red giant bird of Ainu folklore dives from the sky three times. Get out of her shadow each time | ¥8,000 and the Red Giant Bird jacket (SSR) |

In a race they come every 450 to 600 m.

## Santa's sleigh
<img src="docs/images/santa.jpg" alt="Santa's sleigh and reindeer over the forest" width="180">

Every 10,000 m of an Unlimited run Santa crosses the sky. He is no enemy. Pause, open the photo mode and catch his sleigh in the picture: the first photo pays ¥5,000 and the Red Nose reindeer skis (SSR).

## Outfits
Yen buys skis, goggles, hats and outfits, or a pull of the outfit gacha. There is no real money in the game. The chances are always shown, and duplicates pay yen back. A pull is a throw of dice: the cup shakes, and each die flickers through the colours and stops on blue for R, purple for SR or gold for SSR.

<p align="center"><img src="docs/images/gacha.jpg" alt="The gacha: a red cup of glowing dice, the throw, and a gold die in a pillar of light" width="100%"></p>

<p align="center"><img src="docs/images/outfits.jpg" alt="Night Circuit armour and Susukino Neon glowing at night, Kogarashi Ronin, Snow Guide Yuki, Snow Samurai, Red Giant Bird, Topknot Ronin, Gakuran, the Ainu robe Ruunpe and Santa" width="100%"></p>
<p align="center"><img src="docs/images/gear.jpg" alt="Hats and goggles, and the Night Circuit helmet, among them the Shima Enaga, Fish Owl, Ezo Deer and Salmon Run knits, and the Diamond Dust, Sunset Ridge, Black Lily and Neo Susukino goggles" width="100%"></p>

**Male or female skier:** choose in your profile, the badge at the top left of the menu. Every outfit has both versions, except Yuki's, and you buy it once. It changes looks only, never speed, and other players see it.

<p align="center"><img src="docs/images/skiers.jpg" alt="The same outfits on the male and the female skier: Gakuran, Santa, Snow Samurai and Snowflake Haori" width="100%"></p>

The best gear is won. The enemies above give some of it, and these missions give the rest:

| Reward | Mission |
|---|---|
| **Snow Guide Yuki** 雪の案内人ユキ (SSR outfit, with her hair and scarf) | Beat all eight enemies: Avalanche, Yeti, Bear, Jumping snowmen, Blue oni, Yuki-onna, Spirit Wolf and Huri |
| **Night Circuit** 電脳夜行 (SSR armour from helmet to boots, glows in the dark) | Beat five rivals to the finish line, 3 times |
| **Neo Susukino** ネオ・ススキノ (SSR glasses) | Beat five rivals to the finish line |
| **Oni Kanabo** 鬼に金棒 (SSR skis for long runs, glow in the dark) | Collect ¥60,000 in one run |
| **Chikarkarpe** チカㇻカㇻペ (SSR outfit) | At Hirafu, Furano, Rusutsu, Midnight and Teine: reach the finish line, and ski 1,000 m unlimited |
| **Topknot Ronin** 丁髷浪人 (SSR outfit) | Land 5 flips in one run, in 5 different runs |
| **Gakuran** 学ラン (SSR outfit) | Shake off 5 bears in total |
| **Chonmage** 丁髷 (hat) | Land 5 flips in one run |
| **Shounen** 少年ゴーグル (SR goggles) | Reach a ×3 combo |

Attus, Ruunpe, Kaparamip and Chikarkarpe are robes of the Ainu, the indigenous people of Hokkaido. Their patterns are our own drawings in the traditional manner.

## Run it with Docker
The whole game and its race server are in one image, for Intel and ARM machines. With [Docker](https://www.docker.com) installed:

```bash
docker run --rm -p 8080:8080 ghcr.io/yourwisemaker/hokkaido-snow-rush
```

Then open http://localhost:8080. Ctrl+C stops it. Your progress stays in the browser. Single player and rooms work without an account. There is no database in the image, so the online boards, friends, world chat and linked accounts are missing, and rooms are gone when it stops.

For another port or for other devices at home, say at which address the game is opened: `-p 9000:8080 -e ORIGINS=http://192.168.1.20:9000`. Without it, rooms refuse to open. To build the image from the source yourself:

```bash
docker build -t hokkaido-snow-rush .
```

## Develop
You need Node.js 24, and [Bun](https://bun.sh) 1.4 for the race server and its tests.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # output in apps/web/dist/
npm run dev -w server   # race server on http://localhost:3000
```

The race server runs without any settings. To save results, copy `apps/server/.env.example` to `apps/server/.env` and fill in your Supabase project. Git ignores `.env`, so keys stay on your machine. `apps/web/.env.example` holds the port of the game.

### Stack
| Part | Built with |
|---|---|
| Game | TypeScript, React 19, Vite, Three.js on WebGPU with a WebGL2 fallback, shaders in TSL |
| Rules and physics | Plain TypeScript in `packages/sim`, shared by the game and the server |
| Race server and chat | Elysia 2 on Bun, WebSockets |
| Database | Supabase (Postgres), reached by the server only |
| Login | Google OpenID Connect, or a transfer code |
| Hosting | Vercel for the game, Render for the server |
| Docker image | One for the game and the server, on [GitHub Packages](https://github.com/YourWisemaker/hokkaido-snow-rush/pkgs/container/hokkaido-snow-rush) |
| Repository | Turborepo, npm workspaces, GitHub Actions |
| Tests | Vitest for the game and the rules, `bun test` for the server |
| 3D models | Blender, driven by Python scripts in `apps/web/tools/blender` |

The songs are original scores rendered with recorded instruments, and most sound effects are generated in code. Credits: `docs/CREDITS.md`.

### Folders
The repository is a Turborepo with npm workspaces. `npm test` and `npm run build` cover all of it and skip what has not changed.

| Path | What |
|---|---|
| `apps/web/` | The game: graphics, sound, menus and its tools |
| `apps/server/` | The race server: rooms of two to six friends, chat, live positions, time and results |
| `packages/sim/` | The rules both share: terrain, tracks, ski physics, scoring. It knows nothing about rendering, so it is tested without a browser |
| `api/` | One Vercel function that tells the game the visitor's country |
| `supabase/` | The database, as SQL |
| `docs/` | Scope, decisions, art direction and credits |

### How the parts talk to each other
```mermaid
flowchart LR
  G[Game in the browser] -->|"page, music, models"| V[Vercel]
  G -->|"/play: rooms, matchmaking, room chat, race"| S[Race server on Render]
  G -->|"/chat: world, region, friends, invitations"| S
  G -->|"/rooms: list of public rooms"| S
  G -->|"/here: how many are in casual and ranked"| S
  G -->|"/online: boards, progress, friends"| S
  S -->|"results, players, ranks"| D[(Supabase)]
```

`/chat` stays open while a linked player has the game open, so that invitations arrive. Everything the server saves is one short call to the database, so there is no job queue.

### How a chat message travels
```mermaid
flowchart TD
  W[You write] --> C{Allowed? No link, not too fast, not silenced}
  C -->|no| T[You are told why]
  C -->|yes| D[(Saved in Supabase)]
  D -->|"could not be saved"| T
  D -->|"world, region"| E[Everybody there hears it]
  D -->|"friend in the game"| F[Your friend hears it]
  D -->|"friend away"| U[Unread mark when they come back]
```

### How players get into a room
```mermaid
flowchart TD
  M[Multiplayer] --> Q{Casual or ranked}
  Q --> F[Find a match]
  Q --> L[Public list]
  Q --> C[Create room]
  Q --> K[Enter a code]
  C -->|"public"| L
  C -->|"private"| P[Code, link or invitation]
  F -->|"alone, with a private room of your own behind it"| W
  L --> R[Lobby: your room, your party]
  K --> R
  P --> R
  R -->|"host starts, two or more"| X[Race]
  R -->|"host taps Find a match, the whole party goes"| W[Match of the same kind]
  W -->|"back to my room"| R
  W -->|"20 s after two are there, 4 s after six"| X
  X -->|"results"| R
  R -->|"leave"| Q
```

### How a race against friends runs
```mermaid
sequenceDiagram
  participant H as Host's game
  participant S as Race server
  participant F as Friend's game
  participant D as Supabase
  H->>S: create a room, public or private
  S-->>H: code
  F->>S: join from the list, by code or by invitation
  S-->>H: who is here, with outfit and flag
  S-->>F: who is here, with outfit and flag
  alt race in this room
    H->>S: start
  else find a match
    H->>S: find a match
    S-->>H: everybody in the match, and when it starts
    S-->>F: everybody in the match, and when it starts
  end
  S-->>H: seed of the hill
  S-->>F: seed of the hill
  H->>S: hill is ready
  F->>S: hill is ready
  S-->>H: go in 3 seconds
  S-->>F: go in 3 seconds
  loop 15 times a second
    H->>S: my position
    F->>S: my position
    S-->>H: everybody's position
    S-->>F: everybody's position
  end
  S-->>H: places and times
  S-->>F: places and times
  S->>D: one row a player, Bitcoin, and in ranked the EXP
  S-->>H: back in the room of the party
  S-->>F: back in the room of the party
```

Everybody skis on their own machine, so steering never waits for the network. The server picks the hill, gives the start signal, keeps the time and decides the places. Only the server can write to the database.

### Documents
- Scope: `docs/PRD.md`
- Decisions and why: `docs/adr/`
- Working rules for people and coding agents: `AGENTS.md`, for the game `apps/web/AGENTS.md`, for the server `apps/server/AGENTS.md`

## Contributing
Everyone is welcome, in English or Japanese. Read [CONTRIBUTING.md](CONTRIBUTING.md) ([日本語](CONTRIBUTING.ja.md), [简体中文](CONTRIBUTING.zh-CN.md), [繁體中文](CONTRIBUTING.zh-Hant.md)) first. Questions and ideas go to [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions), bugs to [Issues](https://github.com/YourWisemaker/hokkaido-snow-rush/issues).

## Deploy
GitHub Actions tests, type-checks and builds everything on every push and pull request.

- **Game, on Vercel:** import the repo at vercel.com/new. `vercel.json` already holds the settings and there are no environment variables. Every push to `main` then goes live, and every pull request gets a preview.
- **Race server, on Render:** `render.yaml` holds the settings. Set `ORIGINS` to the address of your game, as only pages from there may connect, and `VITE_SERVER` for the build of the game to the address of your server. It is replaced when its own code or the shared rules change on `main` and CI has passed.
- **Results, in Supabase (optional):** run the files in `supabase/migrations/`, then `supabase/items.sql`, in the SQL editor of a project, then give the race server `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Without them races are played but not saved, and there are no boards or accounts. For Google login, put your own OAuth client ID in `packages/sim/src/wire.ts`.

## Note
This is an independent fan project. It is not affiliated with or endorsed by any ski resort. The slopes are invented and do not map real runs.

## Licence
[MIT](LICENSE) (translations: [日本語](docs/LICENSE.ja.md), [简体中文](docs/LICENSE.zh-CN.md), [繁體中文](docs/LICENSE.zh-Hant.md)). The bundled fonts, Shippori Mincho and Zen Kaku Gothic New, keep their own SIL Open Font License.
