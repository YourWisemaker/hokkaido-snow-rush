# PRD: Hokkaido Snow Rush (北海道スノーラッシュ)

**English** | [日本語](#ja) | [简体中文](#zh-cn) | [繁體中文](#zh-hant)

Owner: Arief Fitranto. Status: in build, 2026-12-25.

## What it is
A free browser game that feels like a relaxing winter holiday in Hokkaido with an exciting downhill in the middle. Open the page, ski within ten seconds, stay for "one more run".

## Who plays
Someone with five minutes and a laptop or phone. No install, no account, no tutorial wall.

## What good looks like
- A first-time player links carves within 30 seconds and grins at the first big plume.
- Any paused frame is worth a screenshot.
- 60 FPS at 1280x720 on an M-series laptop, 30+ on a mid-range phone.
- No console errors in a five-minute run in any location.

## Requirements
| # | Requirement | Owner area | How it is checked |
|---|---|---|---|
| R1 | Third-person chase camera, tilts in carves | render/camera | screenshot in a turn |
| R2 | Momentum, carving, drifting, jumping | sim | tests, real key input |
| R3 | Endless procedural hill | sim | soak tests |
| R4 | Hazards: trees, rocks, snowbanks, other skiers | sim, forest, skier | tests, screenshots |
| R5 | Yen coins, aerial tricks (spins, flips, grabs) | sim, props | tests |
| R6 | Hidden forest shortcuts | sim, props | test, screenshot of a trail mouth |
| R7 | Avalanche chases | sim, fx, audio | `__game.avalanche()` |
| R8 | Challenges that unlock skis and outfits | config, state, ui | test, UI walkthrough |
| R9 | Seven distinct locations. Sapporo Teine opens after Hirafu, Furano, Rusutsu and Midnight, Sounkyo Kurodake after one run at Teine | config, all render | side-by-side screenshots |
| R10 | Mount Yōtei on the horizon | sky | screenshot |
| R11 | Pines and white birches, deep powder | forest, snow | screenshot |
| R12 | Villages, trail signs, cabins, lanterns | props | screenshot |
| R13 | Lifts, resort, outdoor onsen with steam | props | screenshot |
| R14 | Snowfall, morning, sunset and night light, drifting weather and fog | sky | screenshots over time |
| R15 | Spray, plume, persistent ski tracks | fx, snow | screenshot |
| R16 | Speed effects | fx, post | screenshot at 100+ km/h |
| R17 | Animated skier with believable body, outfits show | skier | orbit screenshots |
| R18 | Physical crash body | sim/ragdoll, skier | orbit screenshots, test |
| R19 | WASD and arrows, Space, Shift, ESC | game/input | real key presses |
| R20 | Touch controls | ui | mobile viewport |
| R21 | Original Japanese-inspired music, ski, wind, village sound, separate volumes | audio | offline render, listen |
| R22 | Animated main menu over Yōtei | ui, engine | screenshot |
| R23 | Speed, distance, altitude, score, coins | ui | screenshot |
| R24 | Shop and customisation | ui, state | buy, equip, reload |
| R25 | Local leaderboard and records | ui, state | reload |
| R26 | Photo mode | ui, engine | capture an image |
| R27 | Japanese and English type | ui | screenshot |
| R28 | Saves in localStorage, survives bad data | state | test |
| R29 | 60 FPS: instancing, pooling | all | profile run |
| R30 | Skier detail: moving cloth, distinct materials, hair, believable falls | skier | `docs/ART.md` skier bar, orbit screenshots |
| R31 | Detailed moon that lights the scene | sky | `docs/ART.md` moon bar, close-up |
| R32 | Sun and moon reflection on snow: glare path, sparkle, sheen | snow, sky | `docs/ART.md` light bar, screenshots into the sun |
| R33 | Lake Tōya below Rusutsu with a sun path on the water | sky | screenshot |
| R34 | Outfit gacha: R, SR, SSR, pulls of 1 and 10, paid with run coins (ADR 14) | ui, state, skier | `tests/gacha.test.ts`, pull and reload, screenshot per SR and SSR outfit |
| R35 | Skis, hats, goggles and four costumes change the 3D model (ADR 16) | skier | contact sheet of every item, layer check |
| R36 | Yuki the mascot: menu, gacha, shop, results, preset dialogue, icons (ADR 15) | ui | screenshots, lines checked against the config |
| R37 | One metal song for every danger: avalanche, Yeti, bear, snowmen, oni, Yuki-onna | audio | switching test, by ear |
| R38 | README in English and Japanese with screenshots of menu, gameplay, shop and gacha | docs | read on GitHub |
| R39 | Hearts (one more fall, five in hand at most), shields (no falls for 15 seconds, or until the skier leaves the piste) and bolts (a full boost bar), all rare: a find about every 300 m | sim, fx, ui | `tests/rescue.test.ts`, screenshots |
| R40 | The avalanche throws snowy boulders that land ahead and knock the skier down | sim, fx | `tests/rescue.test.ts`, survival test in `tests/play.test.ts` |
| R41 | Auto quality is Medium from an RTX 4060 or its equal, Low below. High is only for who picks it | game | `tests/gpu.test.ts` |
| R42 | Sapporo Teine's night has no moon: the aurora lights it, and burns on while thundersnow comes and goes with a few gentle flashes | sky, audio | `src/render/sky/timeline.test.ts`, screenshots |
| R43 | Skiing 500 m on Sapporo Teine earns a pumpkin head | config, skier | `tests/gear.test.ts`, `tests/profile.test.ts` |
| R44 | With a finish line, boost fills by itself, earned boost counts double, and dangers follow about every 500 m | sim | `tests/race.test.ts` |
| R45 | Yuki greets by the player's clock, and the pause screen opens How to play | ui | `src/ui/yukiMotion.test.ts`, screenshots |
| R46 | Rivals stay on the piste, fall like the player, and are out after three falls | sim, skier, ui | `tests/race.test.ts` |
| R47 | Every danger that is dodged says so with a sign | sim, game | `tests/wild.test.ts` |
| R48 | Every 5,000 m of an endless run a blue oni charges three times, like the bear | sim, skier, ui, audio | `tests/wild.test.ts`, screenshots |
| R49 | Every danger on every map, but two. The snow storm belongs to Kurodake, and the Yuki-onna races on Sapporo Teine only, first win gives sakura skis (SSR) | sim, skier, ui | `tests/yeti.test.ts`, `tests/wild.test.ts`, screenshots |
| R50 | Santa's sleigh every 10,000 m of an endless run. Photographing it gives reindeer skis (SSR) | sim, sky, ui, audio | `tests/wild.test.ts`, photo run on both backends |
| R51 | Records: hours played, race times, wins kept apart for Finish line and Unlimited. Leaderboard open from the start | state, ui | `tests/profile.test.ts`, `tests/race.test.ts` |
| R52 | Yuki talks more while skiing: combos, distance, places won and lost, small talk for each map | ui | `src/ui/buddy.test.ts` |
| R53 | Four goggles won by missions: Night Vision (SSR), Ballistic, Shounen and Boss (SR) | skier, config, ui | `tests/gear.test.ts`, `tests/profile.test.ts`, screenshots |
| R54 | Rivals take coins and finds, and share the bear, oni, avalanche and snowmen with the player. Yeti and Yuki-onna duels are one person at a time, rivals included | sim, fx, ui | `tests/share.test.ts` |
| R55 | Huri, the red giant bird, dives three times in races only. Escaping her pays ¥8,000 and an SSR jacket | sim, skier, ui | `tests/wild.test.ts` |
| R56 | Ordinary skiers stay on the hill when there are rivals: men, women, boys and girls | sim, skier | `tests/race.test.ts` |
| R57 | Replaced by R76 | engine | |
| R58 | Three Rare goggles for sale: Black Lily, Sunset Ridge, Diamond Dust. Beating five rivals wins the Neo Susukino glasses (SSR), doing it three times the Night Circuit jacket (SSR), which glows in the dark | skier, config, sim | `tests/gear.test.ts`, `tests/race.test.ts`, screenshots |
| R59 | Every item in the shop shows its Japanese name on its card | ui | shop at three screen sizes |
| R60 | Beating a fixed list of eight enemies, in any runs, wins the Snow Guide Yuki outfit (SSR) with her hair, clips and scarf. Enemies added later do not join the list | config, state, skier | `tests/profile.test.ts`, screenshots |
| R61 | Fireworks over the hill for winning a race against rivals | fx | screenshots by day and night, both backends |
| R62 | Kogarashi Ronin (SSR, gacha): torn bamboo hat, straw cape, indigo robe, striped hakama, two swords | config, skier | `tests/gacha.test.ts`, screenshots |
| R63 | Long hair hangs, trails in the wind, swings in turns and lies on the back | skier | `tests/hair.test.ts`, screenshots |
| R64 | A rival's name on the leaderboard has the colour of the arrow over their head. Japanese names are written in Japanese, foreign ones in their own alphabet | race, ui | screenshots |
| R65 | How to play lists the controls in English and Japanese; the rest is in the full guide | ui | screenshots |
| R66 | Night Circuit is a full suit of powered armour, helmet to boots, with light in its seams that shows by day and glows at night | config, skier | screenshots by day and night, both backends |
| R67 | Trying outfits on in the shop: the one picked is made ready before any other, and the last five tried go back on at once | engine, skier | real clicks in the shop with a cold shader cache |
| R68 | No late frame after the start of a run on any map, with five rivals and every danger: a skier who comes close no longer has their shader written again | skier | frame times of 42 s runs, WebGPU |
| R69 | Every Rare outfit has a print of its own, so it never looks like a Common one in other colours | config, skier, ui | `tests/gear.test.ts`, screenshots |
| R70 | A run waits behind the curtain, at most 2.5 s, until the rivals are dressed, so its first seconds have no late frames | game, ui, skier | frame timing from a click on Start |
| R71 | Oni Kanabo: SSR skis tuned for long runs, won by collecting ¥60,000 in one run. They glow at night | config, skier, ui | `tests/profile.test.ts`, `tests/gear.test.ts`, screenshots |
| R72 | Lake Toya's mirror is only worked out where there is water | sky | GPU time, screenshots on both backends |
| R73 | A race pays ¥3,000 to ¥50,000 by rivals beaten | sim | `tests/race.test.ts` |
| R74 | The six richest prints (Aurora Veil, Kintsugi, Meteor Night, Diamond Dust, Susukino Neon, Red Giant Bird) go on down the trousers and glow at night. The first four also carry one large motif on the back | skier | screenshots by day and night, on both backends |
| R75 | Every outfit's shop icon shows what is special about it: costumes have a drawing of their own, jackets a hood, zip, pockets and cuffs | ui | screenshots |
| R76 | No stutter comes before sharpness: when frames fall behind for a second and a half and the graphics chip is the cause, the picture softens a step in the middle of the run (15% a step, two at most), on every quality setting. It sharpens again only between runs. A frame that is nearly on time moves the hill by whole steps | engine | `tests/pace.test.ts`, frame traces with and without extra graphics load |
| R77 | The engine, the libraries and the baked models are files of their own, fetched beside each other behind the loading screen. An update of the UI leaves every other file in the player's cache | build | two builds with one line changed, a first visit at 20 Mbit/s |
| R78 | One repository for the game, the race server and the rules they share. A change in the rules re-runs the checks of both | build | CI, `turbo.json` |
| R79 | Race server: rooms of two to six friends by code. It passes positions on 15 times a second, keeps the time and says who won | server | `apps/server/tests` |
| R80 | Multiplayer: open a room from the home screen, pass on its code or link, and race two to six to the finish line, each on their own screen with their own name and outfit. Rematch in the same room | net, ui, server | two browsers, `apps/server/tests` |
| R81 | Everybody starts together: the signal comes when every hill is built, at the latest after 20 seconds, then three, two, one | server, engine | `room.test.ts`, two browsers |
| R82 | Friends move evenly and are no obstacle. Falls, hearts, leaving and a lost connection show on the leaderboard | sim, net | `friends.test.ts`, `trail.test.ts` |
| R83 | Single player stays as it is: same home screen, pause, retry and prizes, and it needs no server. A race against friends asks before leaving instead of pausing, and pays the prize of a race alone | ui, engine | screenshots at 1280x720, 844x390 and 390x844 |
| R84 | Finished races are saved in Supabase by the server, never by the browser. Without the database everything still plays | server | `save.test.ts` |
| R85 | Leaderboards of the world and of the player's region, by score and by time, for every mountain. The best 50, and the player wherever they stand | server, ui | `players.test.ts`, two browsers on a real Postgres |
| R86 | The region is guessed from the address when the game first opens. It can be changed or hidden, and the address is not kept | net, `api/region.js` | `online.test.ts` |
| R87 | Link account, with a transfer code, and with Google: name, items, costumes, yen, challenges and records are saved while playing, never during a run, and move to another device. Both saves are shown before one is replaced | net, ui, server | `players.test.ts`, `google.test.ts`, two browsers |
| R88 | A player who never links plays as before, and nothing about them is stored | net | `online.ts` sends only with a token |
| R89 | A linked account races on one device at a time: the second one is turned away, in the same room and in any other, until the first has left. A device the account has moved away from is logged out and has to link again to race | server, net | `app.test.ts`, two browsers |
| R93 | Multiplayer has four pages: Race, Chat, Friends and Ranking. Chat has the player's region and the world. Inside a room there is only the room: its people, its own chat, inviting, the mountain and the start | ui, net, server | `social.test.ts`, two browsers |
| R94 | Chat is safe to open for children: links, addresses and phone numbers are refused, swear words are starred out, anybody can be blocked or reported, and three reports silence somebody for a day, in every chat and room | server, ui | `social.test.ts`, the SQL on a real Postgres |
| R98 | Friends can write to each other in private, and a room talks on the results screen as well | server, ui | `social.test.ts`, two browsers |
| R99 | The lobby shows everybody in the room side by side in their own gear, on the mountain of the race, with a + for each free place | engine, ui | `lobby.test.ts`, browsers at three sizes |
| R95 | Friends by UID: ask, accept, remove, and invite to the room you are in. The invitation shows on every menu, during a run, and as a system message while the tab is hidden if the player allowed it | server, ui | two browsers |
| R100 | A room is public or private and has a name. New ones are public and called after their host. Public rooms with a free place are in a list to join from, a private one opens with its code only | server, ui | `app.test.ts`, two browsers |
| R102 | Everybody in a room has the flag of their region beside their name, in the lobby, during the race and on its results. Not shown when the player hides the region | server, ui | `app.test.ts`, two browsers |
| R105 | For linked players the server keeps the address they registered from (`players.register_ip`, for older accounts the one of their next visit) and their last login. Whoever comes from an address or network in `ip_ban_list`, or registered from one, gets no room and no chat | server, SQL | `app.test.ts`, `social.test.ts`, the SQL on a real Postgres |
| R104 | Rooms are for linked players: without an account the list is visible, the buttons are off and a card offers Google or a transfer code. An invitation link survives the way to Google and back. A server without a database lets everybody in | server, net, ui | `app.test.ts`, `google.test.ts`, two browsers |
| R103 | A tap on a name in a room hides, reports or, for the host, removes that player. Whoever was removed cannot come back to that room. Not during a race | server, ui | `app.test.ts`, `room.test.ts`, two browsers |
| R101 | Yuki stands beside the Multiplayer pages with a word for each, and answers questions about playing with others, friends and Bitcoin | ui | screenshots at three sizes |
| R96 | Bitcoin, play money of this game: a hundredth of the prize against rivals for the same number beaten, 30 to 500 for everybody who finishes a race with another linked player, given by the server. The shop shows it beside the yen. What it buys comes later | server, ui | `room.test.ts`, `social.test.ts` |
| R97 | Multiplayer ranking by EXP with rank, wins and losses, for the world and the region | server, ui | the SQL on a real Postgres, two browsers |
| R106 | Every race in a ranked room with at least two linked players at the start and somebody over the line is a win for the first and a loss for the others, also for whoever left. It brings or takes EXP, see ADR 23 | server, SQL | `room.test.ts`, `rank.test.ts`, the SQL on a real Postgres |
| R107 | Seven ranks with a badge each: Snowflake, Hare, Fox, Crane, Eagle, Bear, Aurora. The first six have three steps | sim, ui | `rank.test.ts`, screenshots |
| R108 | The player profile has a tab Multiplayer Status with badge, EXP, wins, losses and win rate. A tap on somebody in a room shows the same. The lobby shows badges, the results what the race changed | ui | two browsers, screenshots at three sizes |
| R109 | A room is casual or ranked for as long as it is open. A casual race pays the same Bitcoin and leaves rank, wins and losses alone. Saved results say which it was | server, SQL | `app.test.ts`, two browsers |
| R110 | Opening Multiplayer asks for casual or ranked every time, and then shows only that kind. Change above the rooms asks again. Rooms and matches are of that kind only, and each list shows only its own kind. An invitation or a code opens either kind, and the lobby says which it is | server, ui | `app.test.ts`, two browsers, screenshots at three sizes |
| R111 | Find a match puts a player, or everybody in the room of a host, into a race with others who are looking: never split up, casual and ranked apart, in ranked the closest level first | server | `app.test.ts`, three browsers |
| R112 | A match has no host. It starts 20 seconds after the second player came, or 4 seconds after the sixth. Until then anybody can take their party back | server, ui | `room.test.ts`, `app.test.ts` |
| R113 | After the race of a match every party is back in its own room, with the same host and code. While it is away nobody can join it | server | `app.test.ts`, three browsers |
| R114 | The list of friends, also when inviting, shows who is online and how long ago the others were, those who are there first. Nobody but friends sees it, not even whoever has only asked | server, SQL, ui | `social.test.ts`, `lastSeen.test.ts` |
| R115 | Casual and ranked each say how many players are online in it: in rooms and matches, or looking at its list. One account counts once | server, ui | `social.test.ts`, two browsers |
| R116 | World, region and private chat are saved, the newest 1,000 lines of each, and earlier ones can be loaded. A line that could not be saved is heard by nobody | server, SQL, ui | `social.test.ts`, `chat_lines` on a real Postgres |
| R117 | A friend who is away gets private lines later, with an unread mark that is the same on every device | server, SQL, ui | two browsers |
| R118 | A gamepad plays the whole game: the run and the menus, with its own page in How to play | game/pad, ui | `pad.test.ts`, a simulated pad |
| R119 | A male or a female skier, chosen with icons on the profile, with a female version of every costume except Yuki's. Looks only, one item for both, seen by the others in a race and kept in the database | render/skier, ui, SQL | `skier.test.ts` and `profile.test.ts`, screenshots of both, the SQL on a real Postgres |
| R120 | The game and its race server run at home from one Docker image, for Intel and ARM, published with every release | Dockerfile, server | `site.test.ts`, the image started and a room opened in it |
| R121 | Without a graphics card the game loads and plays in Very low quality, chosen by itself. The same quality can be picked in Settings on a slow computer | game, render | `gpu.test.ts`, `plain.test.ts`, a race to the results with software drawing |
| R122 | The website has terms of use, linked beside the privacy page, and an address without a page leads back to the game | ui | `pages.test.ts` |
| R123 | Brightness can be set from 50 to 150 in Settings, changes the picture at once, also in a run, and is remembered | ui, render, state | `profile.test.ts` |
| R124 | Every loading screen shows changing, playful words for what is going on, and a fact about the game or Hokkaido, in English and Japanese | ui | `loading.test.ts` |
| R125 | Hirafu looks down on its town, with streets, hotels and snowy roofs, under a wide smooth Mount Yōtei | sky | screenshot |
| R126 | Tomamu: a wide morning run above two mosaic towers and two dark ones in a frosted forest, with lodges and an ice village at their feet and a ski mountain behind | config, sky, audio | `soak-tomamu.test.ts`, screenshots |
| R127 | Sounkyo Kurodake: steep, crags beside the piste, one lift, hardly anybody | sim, sky, audio | `soak-kurodake.test.ts`, screenshots |
| R128 | A snow storm on Kurodake hides the view, shoves the skier sideways and hunts like the avalanche. First win ¥8,000 | sim, fx, sky, audio, ui | `storm.test.ts`, `__game.storm()` |
| R129 | A map loads in small steps behind the loading screen, so the browser never calls the page unresponsive | game | longest block of the page while loading |
| R90 | A linked player is on the boards without pressing anything. A device that was logged out is offered to log in, never to start a second account with the same progress | ui, net | two browsers |
| R92 | A Google account can be unlinked and another one linked, and the progress stays: the player gets a transfer code before the unlinking. Deleting the online copy is a button of its own | ui, server | `players.test.ts` |
| R91 | Every player has a UID, a public number of nine digits. It opens nothing | server | the migration on a real Postgres |

Tests named here are in the `tests/` folder of `packages/sim` or `apps/web`.

## Not in scope
Checked results on the boards, voice chat, private messages from strangers, things to buy for Bitcoin, level editor.

---

<a id="ja"></a>

# PRD: Hokkaido Snow Rush（北海道スノーラッシュ）

オーナー：Arief Fitranto。状況：制作中、2026-12-25。

## どんなゲームか
北海道でのんびり過ごす冬休みのような雰囲気の中に、胸の躍る滑降がある、無料のブラウザゲーム。ページを開けば10秒以内に滑り出せて、「もう1本」とつい続けたくなる。

## だれが遊ぶか
5分の空き時間と、ノートパソコンかスマートフォンがある人。インストールもアカウントも、最初に立ちはだかるチュートリアルもない。

## 目指す品質
- 初めてのプレイヤーが30秒以内にカービングターンをつなげ、最初の大きな雪煙に思わず笑顔になる。
- どこで一時停止しても、スクリーンショットにしたくなる。
- Mシリーズのノートパソコンで1280x720・60 FPS、中級のスマートフォンで30 FPS以上。
- どのコースで5分間滑っても、コンソールにエラーが出ない。

## 要件
| # | 要件 | 担当領域 | 確認方法 |
|---|---|---|---|
| R1 | 三人称の追従カメラ。カービング中は傾く | render/camera | ターン中のスクリーンショット |
| R2 | 慣性、カービング、ドリフト、ジャンプ | sim | テスト、実際のキー入力 |
| R3 | 自動生成される、果てしなく続く斜面 | sim | 長時間テスト |
| R4 | 障害物：木、岩、雪の吹きだまり、ほかのスキーヤー | sim, forest, skier | テスト、スクリーンショット |
| R5 | 円のコイン、空中トリック（スピン、フリップ、グラブ） | sim, props | テスト |
| R6 | 森に隠された近道 | sim, props | テスト、隠しコース入口のスクリーンショット |
| R7 | 雪崩からの逃走 | sim, fx, audio | `__game.avalanche()` |
| R8 | 板とウェアが手に入るチャレンジ | config, state, ui | テスト、UIをひととおり操作 |
| R9 | 特色の異なる7つのコース。サッポロテイネはヒラフ、富良野、ルスツ、ミッドナイトを滑ると、層雲峡 黒岳はテイネを一度滑ると開く | config、すべてのrender | 並べて比べるスクリーンショット |
| R10 | 地平線にそびえる羊蹄山 | sky | スクリーンショット |
| R11 | 松と白樺、深いパウダースノー | forest, snow | スクリーンショット |
| R12 | 村、コースの標識、山小屋、灯籠 | props | スクリーンショット |
| R13 | リフト、リゾート、湯気の立つ露天風呂 | props | スクリーンショット |
| R14 | 降雪、朝・夕暮れ・夜の光、移り変わる天気と霧 | sky | 時間を追ったスクリーンショット |
| R15 | 雪しぶき、雪煙、残り続けるシュプール | fx, snow | スクリーンショット |
| R16 | スピード感を出すエフェクト | fx, post | 100 km/h以上でのスクリーンショット |
| R17 | 説得力のある体で動くスキーヤー。ウェアが見た目に反映される | skier | 周囲を回るスクリーンショット |
| R18 | 物理演算で動く転倒時の体 | sim/ragdoll, skier | 周囲を回るスクリーンショット、テスト |
| R19 | WASDと矢印キー、Space、Shift、ESC | game/input | 実際のキー操作 |
| R20 | タッチ操作 | ui | モバイルのビューポート |
| R21 | 日本に着想を得たオリジナル音楽、スキー、風、村の音。音量は個別に調整 | audio | オフラインでレンダリングして聴く |
| R22 | 羊蹄山を望む、動きのあるメインメニュー | ui, engine | スクリーンショット |
| R23 | 速度、距離、標高、スコア、コイン | ui | スクリーンショット |
| R24 | ショップとカスタマイズ | ui, state | 購入、装備、再読み込み |
| R25 | ローカルのランキングと記録 | ui, state | 再読み込み |
| R26 | 写真モード | ui, engine | 画像を撮影 |
| R27 | 日本語と英語の文字 | ui | スクリーンショット |
| R28 | localStorageに保存し、壊れたデータでも動く | state | テスト |
| R29 | 60 FPS：インスタンシング、プーリング | すべて | プロファイルを取りながら滑走 |
| R30 | スキーヤーのディテール：動く布、質感の異なる素材、髪、自然な転倒 | skier | `docs/ART.md` のスキーヤーの基準、周囲を回るスクリーンショット |
| R31 | シーンを照らす、細部まで描かれた月 | sky | `docs/ART.md` の月の基準、アップ |
| R32 | 雪に映る太陽と月の光：光の道、きらめき、つや | snow, sky | `docs/ART.md` の光の基準、太陽に向けたスクリーンショット |
| R33 | ルスツの眼下に広がる洞爺湖と、水面に伸びる太陽の光の道 | sky | スクリーンショット |
| R34 | ウェアのガチャ：R、SR、SSR、1回と10回、滑走で集めたコインで支払う（ADR 14） | ui, state, skier | `tests/gacha.test.ts`、引いて再読み込み、SRとSSRのウェアごとのスクリーンショット |
| R35 | 板、帽子、ゴーグル、4つのコスチュームで3Dモデルが変わる（ADR 16） | skier | 全アイテムの一覧画像、レイヤー検査 |
| R36 | マスコットのユキ：メニュー、ガチャ、ショップ、結果、決まったセリフ、アイコン（ADR 15） | ui | スクリーンショット、設定と照らし合わせたセリフの確認 |
| R37 | すべての危険に共通のメタル曲を1曲：雪崩、イエティ、クマ、雪だるま、青鬼、雪女 | audio | 切り替えのテスト、耳で確認 |
| R38 | 英語と日本語のREADME。メニュー、ゲームプレイ、ショップ、ガチャのスクリーンショット付き | docs | GitHubで読む |
| R39 | ハート（転べる回数が1回増える。持てるのは最大5つ）、シールド（15秒間、または圧雪コースから外れるまで転ばない）、稲妻（ブーストが満タンになる）。どれも珍しく、約300 mごとに1つ | sim, fx, ui | `tests/rescue.test.ts`、スクリーンショット |
| R40 | 雪崩が雪まみれの岩を飛ばし、前方に落ちてスキーヤーを転倒させる | sim, fx | `tests/rescue.test.ts`、`tests/play.test.ts` の生存テスト |
| R41 | 自動画質はRTX 4060または同等品以上で「中」、それより下で「低」。「高」は自分で選んだときだけ | game | `tests/gpu.test.ts` |
| R42 | サッポロテイネの夜には月がない。オーロラが照らし、雷雪が穏やかな稲光を数回見せて行き来する間も輝き続ける | sky, audio | `src/render/sky/timeline.test.ts`、スクリーンショット |
| R43 | サッポロテイネで500 m滑ると「かぼちゃ頭」がもらえる | config, skier | `tests/gear.test.ts`、`tests/profile.test.ts` |
| R44 | 「ゴール」ではブーストが自然にたまり、自分で稼いだブーストは2倍に数え、危険が約500 mごとに続く | sim | `tests/race.test.ts` |
| R45 | ユキがプレイヤーの時計に合わせてあいさつし、一時停止画面から「遊び方」を開ける | ui | `src/ui/yukiMotion.test.ts`、スクリーンショット |
| R46 | ライバルは圧雪コースから外れず、プレイヤーと同じように転び、3回転ぶと脱落する | sim, skier, ui | `tests/race.test.ts` |
| R47 | 危険をかわすと、必ず表示で知らせる | sim, game | `tests/wild.test.ts` |
| R48 | 「無限」では5,000 mごとに青鬼が現れ、クマと同じように3回突進する | sim, skier, ui, audio | `tests/wild.test.ts`、スクリーンショット |
| R49 | 危険は二つを除いてすべてのコースに現れる。猛吹雪は黒岳だけ、雪女が競走するのはサッポロテイネだけで、初めて勝つと桜の板（SSR）がもらえる | sim, skier, ui | `tests/yeti.test.ts`、`tests/wild.test.ts`、スクリーンショット |
| R50 | 「無限」では10,000 mごとにサンタのソリが現れ、撮影するとトナカイの板（SSR）がもらえる | sim, sky, ui, audio | `tests/wild.test.ts`、両方のバックエンドで撮影まで滑走 |
| R51 | 記録：プレイ時間、レースのタイム、「ゴール」と「無限」を分けた勝利数。順位表は最初から開いている | state, ui | `tests/profile.test.ts`、`tests/race.test.ts` |
| R52 | 滑走中のユキがもっと話す：コンボ、距離、順位の上下、コースごとの雑談 | ui | `src/ui/buddy.test.ts` |
| R53 | ミッションで手に入る4つのゴーグル：「暗視ゴーグル」（SSR）、「防弾ゴーグル」「少年ゴーグル」「ボスの丸眼鏡」（SR） | skier, config, ui | `tests/gear.test.ts`、`tests/profile.test.ts`、スクリーンショット |
| R54 | ライバルもコインと落ちているアイテムを取り、クマ、青鬼、雪崩、雪だるまにはプレイヤーと一緒に襲われる。イエティと雪女との勝負は、ライバルも含めて1人ずつ | sim, fx, ui | `tests/share.test.ts` |
| R55 | 赤い巨鳥フリが、レースでだけ3回急降下する。逃げ切ると¥8,000とSSRのウェアがもらえる | sim, skier, ui | `tests/wild.test.ts` |
| R56 | ライバルがいるときも、斜面には一般のスキーヤーがいる：男性、女性、男の子、女の子 | sim, skier | `tests/race.test.ts` |
| R57 | R76に置き換え | engine | |
| R58 | 販売するレアのゴーグル3種：「黒百合」「夕焼け」「ダイヤモンドダスト」。ライバル5人に勝つと「ネオ・ススキノ」のグラス（SSR）、それを3回達成すると、暗闇で光る「電脳夜行」のウェア（SSR）がもらえる | skier, config, sim | `tests/gear.test.ts`、`tests/race.test.ts`、スクリーンショット |
| R59 | ショップのすべてのアイテムで、カードに日本語名を表示する | ui | 3つの画面サイズでショップを確認 |
| R60 | 決まった8種の敵すべてに勝つと、何回の滑走にまたがっても、髪、ヘアクリップ、マフラー付きの「雪の案内人ユキ」（SSR）がもらえる。後から加わる敵は、この一覧に入らない | config, state, skier | `tests/profile.test.ts`、スクリーンショット |
| R61 | ライバルとのレースに勝つと、斜面の上に花火が上がる | fx | 昼と夜のスクリーンショット、両方のバックエンド |
| R62 | 「木枯らし浪人」（SSR、ガチャ）：破れた竹の笠、蓑、藍色の着物、縞の袴、2本の刀 | config, skier | `tests/gacha.test.ts`、スクリーンショット |
| R63 | 長い髪が垂れ、風になびき、ターンで揺れ、背中に沿う | skier | `tests/hair.test.ts`、スクリーンショット |
| R64 | 順位表のライバルの名前は、頭上の矢印と同じ色にする。日本人の名前は日本語で、外国人の名前はアルファベットで書く | race, ui | スクリーンショット |
| R65 | 「遊び方」には操作方法を英語と日本語で載せる。それ以外は完全版のガイドにある | ui | スクリーンショット |
| R66 | 「電脳夜行」は、ヘルメットからブーツまで全身のパワードアーマー。継ぎ目の光は昼でも見え、夜には輝く | config, skier | 昼と夜のスクリーンショット、両方のバックエンド |
| R67 | ショップでの試着：選んだウェアをほかより先に準備し、直近に試した5着はすぐに着直せる | engine, skier | シェーダーのキャッシュが空の状態で、ショップを実際にクリック |
| R68 | ライバル5人とすべての危険があっても、どのコースでも、滑走開始後に遅れるフレームがない。近づいてきたスキーヤーのシェーダーを作り直すことはもうない | skier | 42秒の滑走のフレーム時間、WebGPU |
| R69 | レアのウェアにはそれぞれ専用のプリントがあり、コモンの色違いには決して見えない | config, skier, ui | `tests/gear.test.ts`、スクリーンショット |
| R70 | ライバルの服装が整うまで、最大2.5秒、幕の後ろで滑走の開始を待つ。最初の数秒に遅れるフレームが出ない | game, ui, skier | スタートをクリックしてからのフレーム時間 |
| R71 | 「鬼に金棒」：長距離向けに調整したSSRの板。一滑走で¥60,000集めるともらえ、夜に光る | config, skier, ui | `tests/profile.test.ts`、`tests/gear.test.ts`、スクリーンショット |
| R72 | 洞爺湖の水面の反射は、水のある部分だけ計算する | sky | GPU時間、両方のバックエンドのスクリーンショット |
| R73 | レースの賞金は抜いたライバルの数に応じて¥3,000〜¥50,000 | sim | `tests/race.test.ts` |
| R74 | 特に手の込んだ6つのプリント（「極光」「金継ぎ」「流星」「細氷」「すすきのネオン」「赤い巨鳥フリ」）は、柄がパンツまで続き、夜に光る。最初の4つは、背中にも大きな絵柄が1つ入る | skier | 昼と夜のスクリーンショット、両方のバックエンド |
| R75 | ショップのウェアのアイコンは、それぞれの特徴を見せる：コスチュームには専用の絵、ジャケットにはフード、ジッパー、ポケット、袖口 | ui | スクリーンショット |
| R76 | 鮮明さより、カクつかないことを優先する。1秒半にわたってフレームが遅れ、原因がグラフィックチップにあるときは、滑走中に画像を1段階粗くする（1段階15%、最大2段階）。これはすべての画質設定で行う。元の鮮明さに戻すのは、滑走と滑走の間だけ。わずかに遅れたフレームでは、斜面を整数ステップ分だけ動かす | engine | `tests/pace.test.ts`、グラフィックに余分な負荷をかけた場合とかけない場合のフレームトレース |
| R77 | エンジン、ライブラリ、ベイク済みモデルはそれぞれ別のファイルにし、読み込み画面の裏で並行して取得する。UIを更新しても、ほかのファイルはすべてプレイヤーのキャッシュに残る | build | 1行だけ変えた2つのビルド、20 Mbit/sでの初回アクセス |
| R78 | ゲーム、レースサーバー、両者が共有するルールを1つのリポジトリに置く。ルールを変えると、両方の検査が再実行される | build | CI、`turbo.json` |
| R79 | レースサーバー：コードで入る2〜6人のルーム。位置を1秒に15回中継し、計時し、勝者を伝える | server | `apps/server/tests` |
| R80 | マルチプレイ：ホーム画面からルームを作り、コードかリンクを渡して、2〜6人でゴールまで競走する。それぞれ自分の画面で、自分の名前とウェアで滑る。同じルームで再戦できる | net, ui, server | 2つのブラウザ、`apps/server/tests` |
| R81 | 全員が同時にスタートする：全員の斜面ができたとき、遅くとも20秒後に合図が出て、3、2、1と続く | server, engine | `room.test.ts`、2つのブラウザ |
| R82 | 友達は滑らかに動き、障害物にはならない。転倒、ハート、退出、接続切れは順位表に表示する | sim, net | `friends.test.ts`、`trail.test.ts` |
| R83 | ひとり用のモードは今のまま：ホーム画面、一時停止、やり直し、賞金は同じで、サーバーも要らない。友達とのレースでは、一時停止の代わりに抜けるかどうかを確認し、賞金はひとりのレースと同じ | ui, engine | 1280x720、844x390、390x844のスクリーンショット |
| R84 | 終わったレースは、ブラウザではなく必ずサーバーがSupabaseに保存する。データベースがなくても、すべて遊べる | server | `save.test.ts` |
| R85 | 世界とプレイヤーの地域のランキング。コースごとに得点とタイムで並べる。上位50人と、何位であっても本人を表示する | server, ui | `players.test.ts`、実際のPostgresと2つのブラウザ |
| R86 | 地域は、ゲームを初めて開いたときに接続元のアドレスから推定する。変更も非表示もでき、アドレスは残さない | net、`api/region.js` | `online.test.ts` |
| R87 | 引き継ぎコードまたはGoogleによるアカウント連携：名前、アイテム、コスチューム、円、チャレンジ、記録をプレイ中に保存し（滑走中には決して行わない）、別の端末へ移せる。どちらかを置き換える前に、両方のセーブデータを表示する | net, ui, server | `players.test.ts`、`google.test.ts`、2つのブラウザ |
| R88 | 連携しないプレイヤーはこれまでどおり遊べ、その人の情報は何も保存しない | net | `online.ts` はトークンがあるときだけ送信する |
| R89 | 連携したアカウントが競走できるのは、一度に1台の端末だけ。1台目が抜けるまで、2台目は同じルームでも別のルームでも断られる。アカウントの移動元になった端末はログアウトされ、競走するには連携し直す必要がある | server, net | `app.test.ts`、2つのブラウザ |
| R93 | マルチプレイには「レース」「チャット」「フレンド」「ランキング」の4ページがある。チャットは、プレイヤーの地域と世界。ルームの中ではルームのことだけを表示する：参加者、ルームチャット、招待、コース、スタート | ui, net, server | `social.test.ts`、2つのブラウザ |
| R94 | 子どもに開放しても安全なチャット：リンク、アドレス、電話番号は拒否し、汚い言葉は伏せ字にする。だれでもブロックや通報ができ、3人から通報された人は、すべてのチャットとルームで1日書き込めなくなる | server, ui | `social.test.ts`、実際のPostgresでSQLを実行 |
| R98 | フレンド同士で個人メッセージを送り合え、ルームのチャットは結果画面でも使える | server, ui | `social.test.ts`、2つのブラウザ |
| R99 | ロビーでは、レースをするコースを背景に、ルームの全員が自分の装備で横に並ぶ。空いている場所にはそれぞれ+を出す | engine, ui | `lobby.test.ts`、3つのサイズのブラウザ |
| R95 | UIDで追加するフレンド：申請、承認、削除、今いるルームへの招待。招待はすべてのメニューと滑走中に表示し、タブが非表示の間は、プレイヤーが許可していればシステム通知で知らせる | server, ui | 2つのブラウザ |
| R100 | ルームは公開か非公開で、名前がある。新しいルームは公開で、ホストの名前がつく。空きのある公開ルームは一覧から参加でき、非公開ルームにはコードでだけ入れる | server, ui | `app.test.ts`、2つのブラウザ |
| R102 | ルームの全員の名前の横に、ロビー、レース中、結果画面で地域の旗を出す。地域を非表示にしているプレイヤーの旗は出さない | server, ui | `app.test.ts`、2つのブラウザ |
| R105 | 連携プレイヤーについては、登録時のアドレス（`players.register_ip`、古いアカウントでは次に訪れたときのもの）と最後のログインをサーバーが保存する。`ip_ban_list` にあるアドレスやネットワークから来た人、またはそこから登録した人は、ルームもチャットも使えない | server, SQL | `app.test.ts`、`social.test.ts`、実際のPostgresでSQLを実行 |
| R104 | ルームは連携プレイヤー専用。アカウントがなければ、一覧は見えるがボタンは無効で、Googleか引き継ぎコードを案内するカードを出す。招待リンクは、Googleへ移動して戻ってきても有効なまま残る。データベースのないサーバーは、だれでも入れる | server, net, ui | `app.test.ts`、`google.test.ts`、2つのブラウザ |
| R103 | ルームで名前をタップすると、そのプレイヤーを非表示にしたり通報したりでき、ホストなら外すこともできる。外された人は、そのルームには戻れない。レース中は行えない | server, ui | `app.test.ts`、`room.test.ts`、2つのブラウザ |
| R101 | マルチプレイの各ページの横にユキが立ち、ページごとにひとこと話す。ほかの人との遊び方、フレンド、ビットコインについての質問にも答える | ui | 3つのサイズのスクリーンショット |
| R96 | ビットコイン。このゲームだけの遊びの通貨。別の連携プレイヤーがいるレースを完走した全員に、同じ人数に勝ったライバル戦の賞金の100分の1、30〜500をサーバーが与える。ショップでは円の横に表示する。使い道は後で用意する | server, ui | `room.test.ts`、`social.test.ts` |
| R97 | EXP順のマルチプレイランキング。ランク、勝ち、負けを添えて、世界と地域ごとに表示する | server, ui | 実際のPostgresでSQLを実行、2つのブラウザ |
| R106 | ランク戦のルームで、スタート時に連携プレイヤーが2人以上いて、だれかがゴールしたレースは、すべて1位が勝ち、途中で抜けた人も含めてほかは負けになる。EXPが増減する。ADR 23を参照 | server, SQL | `room.test.ts`、`rank.test.ts`、実際のPostgresでSQLを実行 |
| R107 | それぞれバッジを持つ7つのランク：雪の結晶、ユキウサギ、キタキツネ、タンチョウ、オオワシ、ヒグマ、オーロラ。最初の6つは3段階に分かれる | sim, ui | `rank.test.ts`、スクリーンショット |
| R108 | プレイヤーのプロフィールに「対戦成績」タブがあり、バッジ、EXP、勝ち、負け、勝率を表示する。ルームで人をタップしても同じものが見られる。ロビーにはバッジ、結果画面にはレースによる変化を表示する | ui | 2つのブラウザ、3つのサイズのスクリーンショット |
| R109 | ルームは、開いている間ずっとカジュアルかランク戦のどちらか一方。カジュアルのレースでは同じだけビットコインがもらえ、ランク、勝ち、負けは変わらない。保存した結果には、どちらだったかを残す | server, SQL | `app.test.ts`、2つのブラウザ |
| R110 | マルチプレイを開くたびに、カジュアルかランク戦かをたずね、その後は選んだ種類だけを表示する。ルームの上の「Change（変更）」で選び直せる。ルームとマッチは選んだ種類だけになり、それぞれの一覧にも同じ種類だけが出る。招待とコードではどちらの種類にも入れ、ロビーにはどちらなのかを表示する | server, ui | `app.test.ts`、2つのブラウザ、3つのサイズのスクリーンショット |
| R111 | 「対戦相手を探す」で、1人のプレイヤー、またはホストのルームにいる全員が、同じように探している人たちとのレースに入る。決して分けず、カジュアルとランク戦は別々にし、ランク戦ではレベルの近い相手を優先する | server | `app.test.ts`、3つのブラウザ |
| R112 | マッチにはホストがいない。2人目が来てから20秒後、または6人目が来てから4秒後に始まる。それまでは、だれでも自分のパーティーを連れて戻れる | server, ui | `room.test.ts`、`app.test.ts` |
| R113 | マッチのレースが終わると、どのパーティーも、同じホストと同じコードのまま自分たちのルームに戻る。離れている間、そのルームにはだれも入れない | server | `app.test.ts`、3つのブラウザ |
| R114 | フレンドの一覧には、招待するときも含めて、オンラインの人と、ほかの人がどれくらい前にいたかを表示し、今いる人を先に並べる。見られるのはフレンドだけで、申請しただけの人にも見えない | server, SQL, ui | `social.test.ts`、`lastSeen.test.ts` |
| R115 | カジュアルとランク戦のそれぞれに、オンラインの人数を表示する：ルームやマッチにいる人と、一覧を見ている人。1つのアカウントは1回だけ数える | server, ui | `social.test.ts`、2つのブラウザ |
| R116 | 世界、地域、個人のチャットを、それぞれ新しい1,000件保存し、以前のものを読み込める。保存できなかったメッセージは、だれにも届かない | server, SQL, ui | `social.test.ts`、実際のPostgres上の `chat_lines` |
| R117 | 不在のフレンドには個人メッセージが後から届き、どの端末でも同じ未読の印が付く | server, SQL, ui | 2つのブラウザ |
| R118 | ゲームパッドで、滑走からメニューまですべて遊べる。「遊び方」に専用のページがある | game/pad, ui | `pad.test.ts`、模擬のゲームパッド |
| R119 | 男性か女性のスキーヤーを、プロフィールでアイコンから選べる。Yukiを除くすべてのコスチュームに女性版がある。変わるのは見た目だけで、アイテムは共通。レースのほかの人にも見え、データベースにも残る | render/skier, ui, SQL | `skier.test.ts` と `profile.test.ts`、両方のスクリーンショット、実際のPostgresでのSQL |
| R120 | ゲームとレースサーバーを、1つのDockerイメージで手元のマシンで動かせる。IntelとARMに対応し、リリースごとに公開する | Dockerfile, server | `site.test.ts`、イメージを起動してルームを開く |
| R121 | グラフィックカードがなくても、自動で最低画質（Very low）になり、読み込んで遊べる。遅いパソコンでは設定から同じ画質を選べる | game, render | `gpu.test.ts`, `plain.test.ts`、ソフトウェア描画で結果画面まで滑る |
| R122 | サイトに利用規約があり、プライバシーのページと並んでリンクされている。存在しないアドレスからもゲームに戻れる | ui | `pages.test.ts` |
| R123 | 設定で明るさを50から150まで変えられる。滑走中でもすぐ反映され、次回も保たれる | ui, render, state | `profile.test.ts` |
| R124 | どのロード画面にも、変わっていく遊び心のある言葉と、ゲームや北海道の豆知識が英語と日本語で出る | ui | `loading.test.ts` |
| R125 | ヒラフのふもとに、通りやホテル、雪の屋根が並ぶ街が見え、その奥になだらかで大きな羊蹄山がそびえる | sky | スクリーンショット |
| R126 | トマム：霧氷の森に立つモザイク柄の2本と黒い2本のタワーを見下ろす、朝の広いコース。足元にロッジと氷の村、背後にスキー場の山 | config, sky, audio | `soak-tomamu.test.ts`、スクリーンショット |
| R127 | 層雲峡 黒岳：急斜面で、コースのわきは岩だらけ。リフトは1本、人はほとんどいない | sim, sky, audio | `soak-kurodake.test.ts`、スクリーンショット |
| R128 | 黒岳の猛吹雪は視界を奪い、横から押し、雪崩のように追ってくる。初めて抜けると¥8,000 | sim, fx, sky, audio, ui | `storm.test.ts`、`__game.storm()` |
| R129 | マップはロード画面の裏で少しずつ準備し、ブラウザに「応答なし」と表示させない | game | ロード中にページが止まる最長時間 |
| R90 | 連携プレイヤーは、何も押さなくてもランキングに載る。ログアウトされた端末にはログインを案内し、同じ進行状況で2つ目のアカウントを作ることは決して勧めない | ui, net | 2つのブラウザ |
| R92 | Googleアカウントを解除して別のものを連携でき、進行状況は残る。解除の前に、プレイヤーに引き継ぎコードを渡す。オンラインの写しの削除は、別のボタンにする | ui, server | `players.test.ts` |
| R91 | すべてのプレイヤーに、公開の9桁の番号であるUIDがある。これで何かを開けるわけではない | server | 実際のPostgresでマイグレーションを実行 |

ここに挙げたテストは、`packages/sim` または `apps/web` の `tests/` フォルダにある。

## 対象外
ランキングの結果の検証、ボイスチャット、知らない人からの個人メッセージ、ビットコインで買えるもの、レベルエディター。

---

<a id="zh-cn"></a>

# PRD：Hokkaido Snow Rush (北海道スノーラッシュ)

负责人：Arief Fitranto。状态：开发中，2026-12-25。

## 这是什么
一款免费的浏览器游戏，感觉像在北海道度过一个放松的冬日假期，中间穿插一段刺激的速降。打开页面，十秒内开始滑雪，然后忍不住“再来一趟”。

## 谁来玩
有五分钟空闲时间，手边有笔记本电脑或手机的人。无需安装，无需账号，也没有冗长的教程挡在前面。

## 怎样才算好
- 第一次玩的人能在 30 秒内连续刻滑转弯，并在第一次扬起大片雪雾时露出笑容。
- 任何一帧暂停下来都值得截图。
- 在 M 系列笔记本电脑上以 1280x720 达到 60 FPS，在中端手机上达到 30 以上。
- 在任何雪场滑行五分钟，控制台都没有错误。

## 需求
| 编号 | 需求 | 负责部分 | 检查方式 |
|---|---|---|---|
| R1 | 第三人称追踪镜头，刻滑时倾斜 | render/camera | 转弯时的截图 |
| R2 | 惯性、刻滑、侧滑、跳跃 | sim | 测试，真实按键输入 |
| R3 | 没有尽头的程序化山坡 | sim | 长时间运行测试 |
| R4 | 障碍：树木、岩石、雪堆、其他滑雪者 | sim, forest, skier | 测试、截图 |
| R5 | 日元金币，空中特技（转体、空翻、抓板） | sim, props | 测试 |
| R6 | 隐藏的森林捷径 | sim, props | 测试，小径入口的截图 |
| R7 | 雪崩追逐 | sim, fx, audio | `__game.avalanche()` |
| R8 | 可解锁滑雪板和服装的挑战 | config, state, ui | 测试，走查 UI |
| R9 | 七个各具特色的雪场。滑过 Hirafu、富良野、留寿都和午夜后开放札幌手稻，在手稻滑过一次后开放层云峡黑岳 | config, all render | 并排对比截图 |
| R10 | 地平线上的羊蹄山 | sky | 截图 |
| R11 | 针叶树和白桦，厚厚的粉雪 | forest, snow | 截图 |
| R12 | 村庄、雪道标志、小屋、灯笼 | props | 截图 |
| R13 | 缆车、度假村、冒着热气的露天温泉 | props | 截图 |
| R14 | 降雪，早晨、日落和夜晚的光线，变化的天气和雾 | sky | 不同时间的截图 |
| R15 | 雪花飞溅、扬起的雪雾、持久的滑雪痕迹 | fx, snow | 截图 |
| R16 | 速度效果 | fx, post | 100+ km/h 时的截图 |
| R17 | 身体动作可信的动态滑雪者，能看出所穿的服装 | skier | 环绕截图 |
| R18 | 摔倒时的物理身体 | sim/ragdoll, skier | 环绕截图、测试 |
| R19 | WASD 和方向键、空格、Shift、ESC | game/input | 真实按键 |
| R20 | 触屏操作 | ui | 手机视口 |
| R21 | 受日本音乐启发的原创音乐，滑雪、风和村庄的声音，音量分别调节 | audio | 离线渲染，试听 |
| R22 | 以羊蹄山为背景的动态主菜单 | ui, engine | 截图 |
| R23 | 速度、距离、海拔、分数、金币 | ui | 截图 |
| R24 | 商店和自定义外观 | ui, state | 购买、装备、重新加载 |
| R25 | 本地排行榜和记录 | ui, state | 重新加载 |
| R26 | 照片模式 | ui, engine | 拍一张图片 |
| R27 | 日语和英语字体 | ui | 截图 |
| R28 | 保存在 localStorage 中，数据损坏时仍能运行 | state | 测试 |
| R29 | 60 FPS：实例化、对象池 | all | 滑行时的性能分析 |
| R30 | 滑雪者细节：会动的布料、不同的材质、头发、可信的摔倒 | skier | `docs/ART.md` 滑雪者标准，环绕截图 |
| R31 | 照亮场景的精细月亮 | sky | `docs/ART.md` 月亮标准，特写 |
| R32 | 太阳和月亮在雪面上的反射：眩光路径、闪烁、光泽 | snow, sky | `docs/ART.md` 光照标准，朝向太阳的截图 |
| R33 | 留寿都下方的洞爷湖，水面上有太阳光路 | sky | 截图 |
| R34 | 服装扭蛋：R、SR、SSR，抽 1 次和 10 次，用滑行获得的金币支付（ADR 14） | ui, state, skier | `tests/gacha.test.ts`，抽取后重新加载，每件 SR 和 SSR 服装的截图 |
| R35 | 滑雪板、帽子、护目镜和四套特殊装扮会改变 3D 模型（ADR 16） | skier | 所有物品的对照图，衣物层次检查 |
| R36 | 吉祥物 Yuki：菜单、扭蛋、商店、结算画面、预设对话、图标（ADR 15） | ui | 截图，对照配置检查台词 |
| R37 | 所有危险共用一首金属乐：雪崩、雪怪、棕熊、雪人、蓝鬼、雪女 | audio | 切换测试，试听 |
| R38 | 英语和日语 README，附有菜单、游戏过程、商店和扭蛋的截图 | docs | 在 GitHub 上阅读 |
| R39 | 心（多一次摔倒机会，最多同时持有五颗）、护盾（15 秒内不会摔倒，或到滑雪者离开雪道为止）和闪电（充满冲刺能量条），都很稀有：大约每 300 m 一个道具 | sim, fx, ui | `tests/rescue.test.ts`、截图 |
| R40 | 雪崩抛出覆着雪的巨石，落在前方并把滑雪者撞倒 | sim, fx | `tests/rescue.test.ts`，`tests/play.test.ts` 中的生存测试 |
| R41 | RTX 4060 或同等水平及以上时自动画质为 Medium（中），低于此为 Low（低）。High（高）只在玩家自己选择时使用 | game | `tests/gpu.test.ts` |
| R42 | 札幌手稻的夜晚没有月亮：由极光照亮，雷雪来去时极光始终不灭，只有几次柔和的闪光 | sky, audio | `src/render/sky/timeline.test.ts`、截图 |
| R43 | 在札幌手稻滑行 500 m 可获得南瓜头 | config, skier | `tests/gear.test.ts`、`tests/profile.test.ts` |
| R44 | 有终点时，冲刺能量自动恢复，赚取的冲刺能量加倍，大约每 500 m 出现一次危险 | sim | `tests/race.test.ts` |
| R45 | Yuki 根据玩家的时钟问候，暂停画面可以打开 How to play（玩法说明） | ui | `src/ui/yukiMotion.test.ts`、截图 |
| R46 | 对手留在雪道上，像玩家一样摔倒，摔三次后出局 | sim, skier, ui | `tests/race.test.ts` |
| R47 | 每次躲开危险，都会显示提示标志 | sim, game | `tests/wild.test.ts` |
| R48 | 无限模式中每 5,000 m，蓝鬼会像棕熊那样冲三次 | sim, skier, ui, audio | `tests/wild.test.ts`、截图 |
| R49 | 除两种外，每个雪场都有各种危险。暴风雪只属于黑岳，雪女只在札幌手稻比赛，首次获胜可得樱花滑雪板（SSR） | sim, skier, ui | `tests/yeti.test.ts`、`tests/wild.test.ts`、截图 |
| R50 | 无限模式中每 10,000 m 出现圣诞老人的雪橇。拍下它可获得驯鹿滑雪板（SSR） | sim, sky, ui, audio | `tests/wild.test.ts`，在两种后端上实际拍照 |
| R51 | 记录：游玩时数、比赛时间，终点模式和无限模式的胜场分开统计。排名从一开始就展开 | state, ui | `tests/profile.test.ts`、`tests/race.test.ts` |
| R52 | Yuki 在滑行中说更多话：连击、距离、名次升降、每个雪场的闲聊 | ui | `src/ui/buddy.test.ts` |
| R53 | 四款通过任务获得的护目镜：夜视（SSR），防弹、少年和 Boss（SR） | skier, config, ui | `tests/gear.test.ts`、`tests/profile.test.ts`、截图 |
| R54 | 对手会拿走金币和道具，并与玩家共同面对棕熊、蓝鬼、雪崩和雪人。与雪怪和雪女的对决一次只有一个人，对手也包括在内 | sim, fx, ui | `tests/share.test.ts` |
| R55 | 红色巨鸟 Huri 只在比赛中出现，俯冲三次。躲开她可得 ¥8,000 和一件 SSR 外套 | sim, skier, ui | `tests/wild.test.ts` |
| R56 | 有对手时，山坡上仍有普通滑雪者：男女老少 | sim, skier | `tests/race.test.ts` |
| R57 | 已被 R76 取代 | engine | |
| R58 | 出售三款稀有护目镜：黑百合、夕阳、钻石星尘。战胜五名对手可获得 Neo Susukino 眼镜（SSR），做到三次可获得 Night Circuit 外套（SSR），它会在黑暗中发光 | skier, config, sim | `tests/gear.test.ts`、`tests/race.test.ts`、截图 |
| R59 | 商店中的每件物品都在卡片上显示日语名称 | ui | 在三种屏幕尺寸下查看商店 |
| R60 | 在任意几次滑行中战胜固定名单上的八种敌人，可获得 Snow Guide Yuki 服装（SSR），含她的发型、发夹和围巾。以后新增的敌人不加入名单 | config, state, skier | `tests/profile.test.ts`、截图 |
| R61 | 在有对手的比赛中获胜后，山坡上空会燃放烟花 | fx | 白天和夜晚的截图，两种后端 |
| R62 | 木枯浪人（SSR，扭蛋）：破竹笠、蓑衣、靛蓝长袍、条纹袴、两把刀 | config, skier | `tests/gacha.test.ts`、截图 |
| R63 | 长发会自然垂下、随风飘扬、在转弯时摆动，并贴在背上 | skier | `tests/hair.test.ts`、截图 |
| R64 | 排名上对手名字的颜色与其头上的箭头相同。日本名字用日文书写，外国名字用字母书写 | race, ui | 截图 |
| R65 | How to play 用英语和日语列出操作方法；其余内容在完整指南中 | ui | 截图 |
| R66 | Night Circuit 是从头盔到雪靴的全身动力护甲，接缝里有灯光，白天可见，夜晚发亮 | config, skier | 白天和夜晚的截图，两种后端 |
| R67 | 在商店试穿服装：选中的那件最先准备好，最近试过的五件可以立刻再穿上 | engine, skier | 在着色器缓存为空时，在商店里真实点击 |
| R68 | 在任何雪场，即使有五名对手和所有危险，滑行开始后也没有迟到的帧：滑雪者靠近时，不再需要重新生成其着色器 | skier | 42 s 滑行的帧时间，WebGPU |
| R69 | 每件稀有服装都有自己的印花，因此绝不会看起来像换了颜色的普通服装 | config, skier, ui | `tests/gear.test.ts`、截图 |
| R70 | 滑行会在幕布后等待对手穿好服装，最多 2.5 s，因此最初几秒没有迟到的帧 | game, ui, skier | 从点击 Start 起的帧计时 |
| R71 | Oni Kanabo：为长距离滑行调校的 SSR 滑雪板，一次滑行收集 ¥60,000 即可获得。夜晚会发光 | config, skier, ui | `tests/profile.test.ts`、`tests/gear.test.ts`、截图 |
| R72 | 只在有水的地方计算洞爷湖的镜面反射 | sky | GPU 时间，两种后端的截图 |
| R73 | 比赛按战胜的对手人数支付 ¥3,000 到 ¥50,000 | sim | `tests/race.test.ts` |
| R74 | 六款最华丽的印花（极光、金缮、流星夜、钻石星尘、薄野霓虹、红色巨鸟）会延伸到裤子上，并在夜晚发光。前四款的背后还有一个大图案 | skier | 白天和夜晚的截图，两种后端 |
| R75 | 每件服装的商店图标都展现它的特别之处：特殊装扮有自己的图画，外套则画出兜帽、拉链、口袋和袖口 | ui | 截图 |
| R76 | 流畅优先于清晰：如果帧率落后持续一秒半，并且原因在显卡，画面会在滑行途中降低一级清晰度（每级 15%，最多两级），适用于所有画质设置。只有在两次滑行之间才会恢复清晰度。只差一点就准时的帧，山坡也按完整步进移动 | engine | `tests/pace.test.ts`，有无额外图形负载时的帧跟踪 |
| R77 | 引擎、库和烘焙模型各自是独立文件，在加载画面后面并行获取。更新 UI 时，其他文件都会留在玩家的缓存中 | build | 改动一行后的两次构建，以 20 Mbit/s 首次访问 |
| R78 | 游戏、比赛服务器和共用规则放在同一个仓库。规则有改动时，会重新运行双方的检查 | build | CI、`turbo.json` |
| R79 | 比赛服务器：两到六名好友用房间码进入房间。它每秒转发 15 次位置，负责计时并宣布谁获胜 | server | `apps/server/tests` |
| R80 | 多人游戏：从主页创建房间，分享房间码或链接，两到六人比谁先到终点，每个人在自己的屏幕上，使用自己的名字和服装。可以在同一个房间再比一场 | net, ui, server | 两个浏览器，`apps/server/tests` |
| R81 | 所有人一起出发：所有山坡都生成后发出信号，最迟 20 秒，然后倒数三、二、一 | server, engine | `room.test.ts`，两个浏览器 |
| R82 | 好友移动平滑，也不会成为障碍。摔倒、心、离开和断线都显示在排名上 | sim, net | `friends.test.ts`、`trail.test.ts` |
| R83 | 单人游戏保持原样：主页、暂停、重试和奖金都不变，也不需要服务器。与好友的比赛不能暂停，而是在离开前询问，奖金与独自比赛相同 | ui, engine | 1280x720、844x390 和 390x844 下的截图 |
| R84 | 已完成的比赛由服务器保存到 Supabase，绝不由浏览器保存。没有数据库时一切仍能正常游玩 | server | `save.test.ts` |
| R85 | 世界和玩家所在地区的排行榜，按分数和时间排列，涵盖每个雪场。显示前 50 名，以及玩家自己，不论排在第几 | server, ui | `players.test.ts`，两个浏览器连接真实的 Postgres |
| R86 | 第一次打开游戏时，根据网络地址推测地区。可以更改或隐藏，地址不会保留 | net, `api/region.js` | `online.test.ts` |
| R87 | 用转移码或 Google 绑定账号：名字、物品、服装、日元、挑战和记录会在游玩过程中保存，但滑行中绝不保存，并且可以转移到其他设备。替换其中一份之前，会先显示两份存档 | net, ui, server | `players.test.ts`、`google.test.ts`，两个浏览器 |
| R88 | 从不绑定的玩家和以前一样游玩，不会保存任何与其有关的内容 | net | `online.ts` 只在有令牌时发送 |
| R89 | 已绑定的账号一次只能在一台设备上比赛：在第一台离开之前，第二台无论在同一个房间还是其他房间都会被拒绝。账号已经转移走的设备会退出登录，必须重新绑定才能比赛 | server, net | `app.test.ts`，两个浏览器 |
| R93 | Multiplayer 有四个页面：Race（比赛）、Chat（聊天）、Friends（好友）和 Ranking（排行）。聊天有玩家所在地区和世界两种。在房间内只有房间的内容：成员、房间聊天、邀请、雪场和开始 | ui, net, server | `social.test.ts`，两个浏览器 |
| R94 | 聊天对孩子足够安全：链接、地址和电话号码会被拒绝，脏话用星号遮住，任何人都可以被屏蔽或举报，三次举报会让某人在所有聊天和房间中被禁言一天 | server, ui | `social.test.ts`，在真实的 Postgres 上运行 SQL |
| R98 | 好友可以互相私聊，房间成员在结算画面上也能聊天 | server, ui | `social.test.ts`，两个浏览器 |
| R99 | 大厅显示房间里的所有人，穿着自己的装备并排站在比赛所用的雪场上，每个空位显示一个 + | engine, ui | `lobby.test.ts`，三种尺寸的浏览器 |
| R95 | 通过 UID 添加好友：申请、接受、删除，以及邀请到自己所在的房间。邀请会显示在所有菜单和滑行过程中；如果标签页被隐藏，且玩家允许，则显示为系统通知 | server, ui | 两个浏览器 |
| R100 | 房间分公开和私人，并有名字。新房间是公开的，以房主的名字命名。有空位的公开房间会出现在可加入的列表中，私人房间只能用房间码进入 | server, ui | `app.test.ts`，两个浏览器 |
| R102 | 房间里每个人的名字旁都有所在地区的旗帜，在大厅、比赛中和结算画面上都会显示。玩家隐藏地区时不显示 | server, ui | `app.test.ts`，两个浏览器 |
| R105 | 对已绑定的玩家，服务器会保存其注册时的地址（`players.register_ip`，较早的账号则保存下次访问时的地址）和上次登录时间。当前来自或注册时来自 `ip_ban_list` 中某个地址或网段的人，不能进入房间，也不能聊天 | server, SQL | `app.test.ts`、`social.test.ts`，在真实的 Postgres 上运行 SQL |
| R104 | 房间仅限已绑定的玩家：没有账号时可以看到列表，但按钮不可用，并有一张卡片提供 Google 或转移码。前往 Google 再返回后，邀请链接仍然有效。没有数据库的服务器允许所有人进入 | server, net, ui | `app.test.ts`、`google.test.ts`，两个浏览器 |
| R103 | 在房间里点击名字可以隐藏、举报该玩家，房主还可以将其移出。被移出的人不能再回到那个房间。比赛中不可用 | server, ui | `app.test.ts`、`room.test.ts`，两个浏览器 |
| R101 | Yuki 站在 Multiplayer 的各个页面旁，每页都有一句话，并回答有关与他人一起玩、好友和比特币的问题 | ui | 三种尺寸的截图 |
| R96 | 比特币是本游戏的虚拟货币：数额是战胜同样人数的对手所得奖金的百分之一，与另一名已绑定的玩家一起比赛并完成的人都能得到 30 到 500，由服务器发放。商店在日元旁显示它。能买什么以后再定 | server, ui | `room.test.ts`、`social.test.ts` |
| R97 | 多人游戏排行按 EXP 排列，显示段位、胜场和负场，分为世界和地区 | server, ui | 在真实的 Postgres 上运行 SQL，两个浏览器 |
| R106 | 在排位房间中，只要起跑时至少有两名已绑定的玩家，并且有人冲线，每场比赛都给第一名记胜，给其他人记负，中途离开的人也一样。比赛会增加或扣除 EXP，见 ADR 23 | server, SQL | `room.test.ts`、`rank.test.ts`，在真实的 Postgres 上运行 SQL |
| R107 | 七个段位，各有徽章：雪花、雪兔、狐狸、丹顶鹤、海雕、棕熊、极光。前六个各分三级 | sim, ui | `rank.test.ts`、截图 |
| R108 | 玩家个人资料中有 Multiplayer Status（多人战绩）标签页，显示徽章、EXP、胜场、负场和胜率。在房间里点击某人会显示同样的内容。大厅显示徽章，结算画面显示比赛带来的变化 | ui | 两个浏览器，三种尺寸的截图 |
| R109 | 房间在开放期间始终是休闲或排位。休闲赛发放同样多的比特币，不影响段位和胜负。保存的成绩会注明是哪一类 | server, SQL | `app.test.ts`，两个浏览器 |
| R110 | 每次打开 Multiplayer 都会询问休闲或排位，之后只显示所选的一类，点房间列表上方的 Change（更改）可以重新选择。房间和对局只属于该类，每个列表只显示自己的一类。邀请或房间码对两类都有效，大厅会说明是哪一类 | server, ui | `app.test.ts`，两个浏览器，三种尺寸的截图 |
| R111 | Find a match（寻找对局）让一名玩家，或房主房间里的所有人，与其他正在寻找的人一起比赛：绝不拆开，休闲和排位分开，排位优先匹配水平最接近的 | server | `app.test.ts`，三个浏览器 |
| R112 | 对局没有房主。它在第二名玩家加入 20 秒后，或第六名玩家加入 4 秒后开始。在此之前，任何人都可以把自己的队伍带回去 | server, ui | `room.test.ts`、`app.test.ts` |
| R113 | 对局的比赛结束后，每支队伍都回到自己的房间，房主和房间码不变。队伍离开期间，没有人可以加入 | server | `app.test.ts`，三个浏览器 |
| R114 | 好友列表（包括邀请时）显示谁在线，以及其他人多久之前在线，在线的人排在前面。除好友外没有人能看到，只发出申请的人也看不到 | server, SQL, ui | `social.test.ts`、`lastSeen.test.ts` |
| R115 | 休闲和排位分别显示各有多少玩家在线：在房间和对局中，或正在查看该类列表。每个账号只算一次 | server, ui | `social.test.ts`，两个浏览器 |
| R116 | 保存世界、地区和私聊，各保留最新的 1,000 条消息，并可以加载更早的消息。无法保存的消息不会有任何人看到 | server, SQL, ui | `social.test.ts`，真实 Postgres 上的 `chat_lines` |
| R117 | 不在的好友稍后会收到私聊消息，并有在每台设备上都一致的未读标记 | server, SQL, ui | 两个浏览器 |
| R118 | 手柄可用于整个游戏：滑行和菜单，玩法说明中有专门的页面 | game/pad, ui | `pad.test.ts`，模拟手柄 |
| R119 | 可在个人资料中通过图标选择男性或女性滑雪者，除 Yuki 外每套服装都有女性版本。只影响外观，两种版本共用一件物品，比赛中的其他人看得到，并保存在数据库中 | render/skier, ui, SQL | `skier.test.ts` 和 `profile.test.ts`，两种版本的截图，在真实的 Postgres 上运行 SQL |
| R120 | 游戏和比赛服务器可用一个 Docker 镜像在自己的电脑上运行，支持 Intel 和 ARM，随每次发布一起提供 | Dockerfile, server | `site.test.ts`，启动镜像并在其中打开房间 |
| R121 | 没有显卡的电脑也能加载并游玩，游戏会自动使用最低画质（Very low）。较慢的电脑也可以在设置中选择这一画质 | game, render | `gpu.test.ts`, `plain.test.ts`，用软件渲染滑到结算画面 |
| R122 | 网站有使用条款，链接在隐私页面旁边。访问不存在的地址时，页面会引导玩家回到游戏 | ui | `pages.test.ts` |
| R123 | 可以在设置中把亮度调到 50 至 150，滑行中也会立即生效，并会被记住 | ui, render, state | `profile.test.ts` |
| R124 | 每个加载画面都会显示不断变换的俏皮话，以及关于游戏或北海道的小知识，使用英语和日语 | ui | `loading.test.ts` |
| R125 | 从 Hirafu 能俯瞰小镇的街道、酒店和积雪屋顶，后面是宽阔平缓的羊蹄山 | sky | 截图 |
| R126 | Tomamu：早晨的宽阔雪道，俯瞰雾凇森林中两座马赛克高塔和两座深色高塔，塔下有小屋和冰之村，背后是滑雪山 | config, sky, audio | `soak-tomamu.test.ts`、截图 |
| R127 | 层云峡黑岳：坡陡，雪道旁是岩壁，只有一条缆椅，几乎没有人 | sim, sky, audio | `soak-kurodake.test.ts`、截图 |
| R128 | 黑岳的暴风雪遮住视野，把滑雪者推向两侧，并像雪崩一样追赶。首次通过可得 ¥8,000 | sim, fx, sky, audio, ui | `storm.test.ts`、`__game.storm()` |
| R129 | 地图在加载画面后面分小步准备，浏览器不会提示页面无响应 | game | 加载时页面停顿的最长时间 |
| R90 | 已绑定的玩家无需按任何按钮就会出现在排行榜上。已退出登录的设备会提供登录选项，绝不会让人用同一份进度创建第二个账号 | ui, net | 两个浏览器 |
| R92 | 可以解绑 Google 账号并绑定另一个，进度会保留：解绑之前玩家会得到一个转移码。删除在线副本是单独的按钮 | ui, server | `players.test.ts` |
| R91 | 每名玩家都有一个 UID，即公开的九位数字。它不能用来打开任何东西 | server | 在真实的 Postgres 上运行迁移 |

这里提到的测试位于 `packages/sim` 或 `apps/web` 的 `tests/` 文件夹中。

## 不在范围内
核实排行榜上的成绩、语音聊天、来自陌生人的私聊消息、可用比特币购买的东西、关卡编辑器。

---

<a id="zh-hant"></a>

# PRD：Hokkaido Snow Rush（北海道スノーラッシュ）

負責人：Arief Fitranto。狀態：開發中，2026-12-25。

## 這是什麼
一款免費的瀏覽器遊戲，感覺就像在北海道度過放鬆的冬日假期，中間來一段刺激的滑降。開啟頁面，十秒內開始滑雪，然後為了「再滑一次」留下來。

## 誰會玩
有五分鐘空閒、手邊有筆電或手機的人。不用安裝、不用帳號、沒有擋在前面的教學。

## 怎樣算好
- 第一次玩的人在 30 秒內就能連續刻滑，並在第一次揚起大片雪煙時露出笑容。
- 任何一個暫停的畫面都值得截圖。
- 在 M 系列筆電上以 1280x720 達到 60 FPS，在中階手機上達到 30 以上。
- 在任何雪場滑行五分鐘，主控台都沒有錯誤。

## 需求
| # | 需求 | 負責領域 | 檢查方式 |
|---|---|---|---|
| R1 | 第三人稱追尾鏡頭，刻滑時會傾斜 | render/camera | 轉彎時的螢幕截圖 |
| R2 | 慣性、刻滑、甩尾、跳躍 | sim | 測試、真實按鍵輸入 |
| R3 | 程序化產生的無盡山坡 | sim | 長時間測試 |
| R4 | 障礙：樹木、岩石、雪堆、其他滑雪者 | sim, forest, skier | 測試、螢幕截圖 |
| R5 | 日圓金幣、空中特技（轉體、翻轉、抓板） | sim, props | 測試 |
| R6 | 隱藏的森林捷徑 | sim, props | 測試、小徑入口的螢幕截圖 |
| R7 | 雪崩追逐 | sim, fx, audio | `__game.avalanche()` |
| R8 | 可解鎖滑雪板和服裝的挑戰 | config, state, ui | 測試、介面走查 |
| R9 | 七個各具特色的雪場。滑過 Hirafu、富良野、留壽都和午夜後開放札幌手稻，在手稻滑過一次後開放層雲峽黑岳 | config，所有 render | 並列比較的螢幕截圖 |
| R10 | 地平線上的羊蹄山 | sky | 螢幕截圖 |
| R11 | 松樹和白樺、厚厚的粉雪 | forest, snow | 螢幕截圖 |
| R12 | 村莊、雪道標誌、小屋、燈籠 | props | 螢幕截圖 |
| R13 | 纜車、度假村、冒著蒸氣的露天溫泉 | props | 螢幕截圖 |
| R14 | 降雪，早晨、夕陽和夜晚的光線，飄移的天氣和霧 | sky | 不同時間的螢幕截圖 |
| R15 | 雪花飛濺、雪煙、持續留存的滑行痕跡 | fx, snow | 螢幕截圖 |
| R16 | 速度效果 | fx, post | 時速 100 km/h 以上的螢幕截圖 |
| R17 | 有動畫、身形可信的滑雪者，看得出所穿的服裝 | skier | 環繞螢幕截圖 |
| R18 | 物理模擬的摔倒身體 | sim/ragdoll, skier | 環繞螢幕截圖、測試 |
| R19 | WASD 和方向鍵、空白鍵、Shift、ESC | game/input | 真實按鍵 |
| R20 | 觸控操作 | ui | 行動裝置檢視區 |
| R21 | 以日本為靈感的原創音樂，滑雪、風和村莊的聲音，各自獨立的音量 | audio | 離線算繪、試聽 |
| R22 | 以羊蹄山為背景的動態主選單 | ui, engine | 螢幕截圖 |
| R23 | 速度、距離、海拔、分數、金幣 | ui | 螢幕截圖 |
| R24 | 商店和自訂外觀 | ui, state | 購買、裝備、重新載入 |
| R25 | 本機排行榜和紀錄 | ui, state | 重新載入 |
| R26 | 拍照模式 | ui, engine | 拍下一張圖片 |
| R27 | 日文和英文字體排版 | ui | 螢幕截圖 |
| R28 | 存檔在 localStorage，遇到損壞的資料也能正常執行 | state | 測試 |
| R29 | 60 FPS：執行個體化、物件池 | 全部 | 效能分析 |
| R30 | 滑雪者細節：會動的布料、各不相同的材質、頭髮、可信的摔倒 | skier | `docs/ART.md` 的滑雪者標準、環繞螢幕截圖 |
| R31 | 能照亮場景的精細月亮 | sky | `docs/ART.md` 的月亮標準、特寫 |
| R32 | 太陽和月亮在雪上的反射：眩光路徑、閃爍、光澤 | snow, sky | `docs/ART.md` 的光線標準、逆光螢幕截圖 |
| R33 | 留壽都下方的洞爺湖，水面上有陽光路徑 | sky | 螢幕截圖 |
| R34 | 服裝轉蛋：R、SR、SSR，抽 1 次和 10 次，用滑行所得的金幣支付（ADR 14） | ui, state, skier | `tests/gacha.test.ts`、抽取後重新載入、每件 SR 和 SSR 服裝的螢幕截圖 |
| R35 | 滑雪板、帽子、護目鏡和四套變裝服會改變 3D 模型（ADR 16） | skier | 所有物品的總覽圖、圖層檢查 |
| R36 | 吉祥物 Yuki：選單、轉蛋、商店、結算、預設對話、圖示（ADR 15） | ui | 螢幕截圖、台詞與設定核對 |
| R37 | 所有危險共用一首金屬樂：雪崩、雪怪、棕熊、雪人、藍鬼、雪女 | audio | 切換測試、用耳朵聽 |
| R38 | 英文和日文的 README，附選單、遊戲過程、商店和轉蛋的螢幕截圖 | docs | 在 GitHub 上閱讀 |
| R39 | 心（多一次摔倒機會，手上最多五顆）、護盾（15 秒內或離開雪道之前不會摔倒）和閃電（充滿衝刺條），全都少見：大約每 300 m 有一個道具 | sim, fx, ui | `tests/rescue.test.ts`、螢幕截圖 |
| R40 | 雪崩會拋出覆雪的巨石，落在前方並撞倒滑雪者 | sim, fx | `tests/rescue.test.ts`、`tests/play.test.ts` 中的存活測試 |
| R41 | RTX 4060 或同級以上的顯示卡，自動畫質為 Medium，低於此為 Low。High 只在玩家自己選擇時使用 | game | `tests/gpu.test.ts` |
| R42 | 札幌手稻的夜晚沒有月亮：極光照亮它，雷雪來去並伴隨幾次柔和的閃光時，極光依然持續 | sky, audio | `src/render/sky/timeline.test.ts`、螢幕截圖 |
| R43 | 在札幌手稻滑行 500 m 可獲得南瓜頭 | config, skier | `tests/gear.test.ts`、`tests/profile.test.ts` |
| R44 | 有終點線時，衝刺能量會自動充滿，賺到的衝刺能量加倍計算，危險大約每 500 m 出現一次 | sim | `tests/race.test.ts` |
| R45 | Yuki 依玩家的時鐘打招呼，暫停畫面可開啟 How to play | ui | `src/ui/yukiMotion.test.ts`、螢幕截圖 |
| R46 | 對手留在雪道上，像玩家一樣會摔倒，摔三次就出局 | sim, skier, ui | `tests/race.test.ts` |
| R47 | 每次躲開危險都會以標示告知 | sim, game | `tests/wild.test.ts` |
| R48 | 無盡滑行中每 5,000 m，藍鬼會像棕熊一樣衝撞三次 | sim, skier, ui, audio | `tests/wild.test.ts`、螢幕截圖 |
| R49 | 除兩種外，每個雪場都有每種危險。暴風雪只屬於黑岳，雪女只在札幌手稻比賽，首次獲勝可得到櫻花滑雪板（SSR） | sim, skier, ui | `tests/yeti.test.ts`、`tests/wild.test.ts`、螢幕截圖 |
| R50 | 無盡滑行中每 10,000 m 出現聖誕老人的雪橇。拍下它可得到馴鹿滑雪板（SSR） | sim, sky, ui, audio | `tests/wild.test.ts`、在兩種後端上實際拍照 |
| R51 | 紀錄：遊玩時數、比賽時間、終點和無限模式分開統計的勝場。排名從一開始就展開 | state, ui | `tests/profile.test.ts`、`tests/race.test.ts` |
| R52 | Yuki 在滑雪時說更多話：連擊、距離、名次升降、每個雪場的閒聊 | ui | `src/ui/buddy.test.ts` |
| R53 | 四副透過任務贏得的護目鏡：Night Vision（SSR）、Ballistic、Shounen 和 Boss（SR） | skier, config, ui | `tests/gear.test.ts`、`tests/profile.test.ts`、螢幕截圖 |
| R54 | 對手會撿金幣和道具，並與玩家共同面對棕熊、藍鬼、雪崩和雪人。雪怪和雪女的對決一次一個人，對手也包括在內 | sim, fx, ui | `tests/share.test.ts` |
| R55 | 紅色巨鳥 Huri 只在比賽中俯衝三次。躲開她可獲得 ¥8,000 和一件 SSR 外套 | sim, skier, ui | `tests/wild.test.ts` |
| R56 | 有對手時，山上仍有一般滑雪者：男人、女人、男孩和女孩 | sim, skier | `tests/race.test.ts` |
| R57 | 已被 R76 取代 | engine | |
| R58 | 三副販售的稀有（R）護目鏡：Black Lily、Sunset Ridge、Diamond Dust。戰勝五名對手可贏得 Neo Susukino 眼鏡（SSR），做到三次可贏得 Night Circuit 外套（SSR），它會在黑暗中發光 | skier, config, sim | `tests/gear.test.ts`、`tests/race.test.ts`、螢幕截圖 |
| R59 | 商店中每件物品的卡片上都顯示日文名稱 | ui | 在三種螢幕尺寸下檢視商店 |
| R60 | 戰勝固定清單上的八種敵人，不限在哪幾次滑行，可贏得 Snow Guide Yuki 服裝（SSR），附帶她的髮型、髮夾和圍巾。之後新增的敵人不會加入清單 | config, state, skier | `tests/profile.test.ts`、螢幕截圖 |
| R61 | 在與對手的比賽中獲勝時，山上會放煙火 | fx | 日間和夜間的螢幕截圖，兩種後端 |
| R62 | Kogarashi Ronin（SSR，轉蛋）：破損的竹笠、蓑衣、靛藍長袍、條紋袴、兩把刀 | config, skier | `tests/gacha.test.ts`、螢幕截圖 |
| R63 | 長髮會垂下、隨風飄動、轉彎時擺動，並落在背上 | skier | `tests/hair.test.ts`、螢幕截圖 |
| R64 | 排名上對手名字的顏色與他們頭上箭頭的顏色相同。日本名字用日文書寫，外國名字用字母書寫 | race, ui | 螢幕截圖 |
| R65 | How to play 以英文和日文列出操作方式；其餘內容在完整指南中 | ui | 螢幕截圖 |
| R66 | Night Circuit 是從頭盔到雪靴的全套動力護甲，接縫中有光，白天看得見，夜裡會發光 | config, skier | 日間和夜間的螢幕截圖，兩種後端 |
| R67 | 在商店試穿服裝：選中的那件會先於其他服裝準備好，最近試穿的五件可以立即換回 | engine, skier | 在著色器快取為空時於商店中實際點擊 |
| R68 | 在任何雪場，即使有五名對手和所有危險，滑行開始後也沒有延遲的幀：靠近的滑雪者不再需要重新產生著色器 | skier | 42 s 滑行的幀時間，WebGPU |
| R69 | 每件稀有（R）服裝都有自己的印花，絕不會看起來像換了顏色的普通服裝 | config, skier, ui | `tests/gear.test.ts`、螢幕截圖 |
| R70 | 滑行會在布幕後等待對手穿好服裝，最多 2.5 s，讓最初幾秒沒有延遲的幀 | game, ui, skier | 從點選 Start 開始的幀計時 |
| R71 | Oni Kanabo：為長距離滑行調校的 SSR 滑雪板，一次滑行中收集 ¥60,000 可贏得。夜裡會發光 | config, skier, ui | `tests/profile.test.ts`、`tests/gear.test.ts`、螢幕截圖 |
| R72 | 洞爺湖的鏡面反射只在有水的地方計算 | sky | GPU 時間、兩種後端的螢幕截圖 |
| R73 | 比賽依贏過的對手人數支付 ¥3,000 到 ¥50,000 | sim | `tests/race.test.ts` |
| R74 | 六種最華麗的印花（Aurora Veil、Kintsugi、Meteor Night、Diamond Dust、Susukino Neon、Red Giant Bird）會延伸到褲子，並在夜裡發光。前四種的背後還有一個大型圖案 | skier | 日間和夜間的螢幕截圖，兩種後端 |
| R75 | 每件服裝的商店圖示都表現出它的特別之處：變裝服有自己的圖畫，外套有兜帽、拉鍊、口袋和袖口 | ui | 螢幕截圖 |
| R76 | 不卡頓優先於清晰度：當幀落後達一秒半，而且原因出在圖形晶片時，畫面會在滑行途中降低一級清晰度（每級 15%，最多兩級），適用於所有畫質設定。只在兩次滑行之間恢復清晰。差一點準時的幀，以整數步數移動山坡 | engine | `tests/pace.test.ts`、有無額外圖形負載時的幀追蹤 |
| R77 | 引擎、函式庫和烘焙模型各自成為獨立檔案，在載入畫面後方並行擷取。更新介面時，玩家快取中的其他檔案都保持不變 | build | 兩次只改一行的建置、以 20 Mbit/s 首次造訪 |
| R78 | 遊戲、比賽伺服器和它們共用的規則放在同一個儲存庫。規則改動時會重新執行兩邊的檢查 | build | CI、`turbo.json` |
| R79 | 比賽伺服器：二到六名好友用代碼進入房間。它每秒轉送位置 15 次、計時並宣布誰獲勝 | server | `apps/server/tests` |
| R80 | 多人遊戲：從主畫面開啟房間，分享它的代碼或連結，二到六人比賽滑向終點線，各自在自己的螢幕上，使用自己的名字和服裝。可在同一個房間再比一場 | net, ui, server | 兩個瀏覽器、`apps/server/tests` |
| R81 | 所有人一起出發：每個人的山坡都建好時發出訊號，最晚在 20 秒後，接著是三、二、一 | server, engine | `room.test.ts`、兩個瀏覽器 |
| R82 | 好友移動平順，而且不會成為障礙。摔倒、心、離開和斷線都顯示在排名上 | sim, net | `friends.test.ts`、`trail.test.ts` |
| R83 | 單人遊戲維持原樣：同樣的主畫面、暫停、重試和獎勵，而且不需要伺服器。與好友比賽時沒有暫停，而是在離開前詢問，並支付與獨自比賽相同的獎金 | ui, engine | 1280x720、844x390 和 390x844 的螢幕截圖 |
| R84 | 完成的比賽由伺服器存入 Supabase，絕不由瀏覽器儲存。沒有資料庫時，一切仍可遊玩 | server | `save.test.ts` |
| R85 | 世界和玩家所在地區的排行榜，依分數和時間排名，涵蓋每個雪場。顯示前 50 名，以及玩家自己，不論排在哪裡 | server, ui | `players.test.ts`、在真正的 Postgres 上用兩個瀏覽器測試 |
| R86 | 第一次開啟遊戲時根據位址推測地區。可以更改或隱藏，位址不會保留 | net, `api/region.js` | `online.test.ts` |
| R87 | 用轉移碼以及用 Google 連結帳號：名字、物品、變裝服、日圓、挑戰和紀錄會在遊玩時儲存，絕不在滑行期間儲存，並可轉移到其他裝置。取代其中一份存檔前會先顯示兩份 | net, ui, server | `players.test.ts`、`google.test.ts`、兩個瀏覽器 |
| R88 | 從未連結帳號的玩家和以前一樣遊玩，不會儲存任何關於他們的資料 | net | `online.ts` 只在有權杖時傳送 |
| R89 | 已連結的帳號一次只能在一台裝置上比賽：第二台會被拒絕，不論在同一個房間或任何其他房間，直到第一台離開。帳號已移走的裝置會被登出，必須重新連結才能比賽 | server, net | `app.test.ts`、兩個瀏覽器 |
| R93 | 多人遊戲有四個頁面：比賽、聊天、好友和排行。聊天有玩家所在地區和世界。房間內只有房間的內容：成員、自己的聊天、邀請、雪場和開始 | ui, net, server | `social.test.ts`、兩個瀏覽器 |
| R94 | 聊天對兒童開放也安全：拒絕連結、地址和電話號碼，髒話以星號遮蔽，任何人都可以被封鎖或檢舉，三次檢舉會讓某人在所有聊天和房間中禁言一天 | server, ui | `social.test.ts`、在真正的 Postgres 上執行 SQL |
| R98 | 好友可以私下互傳訊息，房間在結算畫面上也能聊天 | server, ui | `social.test.ts`、兩個瀏覽器 |
| R99 | 大廳顯示房間裡所有人穿著自己的裝備，並排站在比賽的雪場上，每個空位顯示一個 + | engine, ui | `lobby.test.ts`、三種尺寸的瀏覽器 |
| R95 | 透過 UID 加好友：請求、接受、移除，以及邀請到你所在的房間。邀請會顯示在每個選單和滑行期間，如果玩家允許，分頁隱藏時會以系統訊息顯示 | server, ui | 兩個瀏覽器 |
| R100 | 房間分為公開或私人，並有名稱。新房間預設公開，以房主的名字命名。有空位的公開房間會列在清單中供人加入，私人房間只能用代碼開啟 | server, ui | `app.test.ts`、兩個瀏覽器 |
| R102 | 房間裡每個人的名字旁都有所在地區的旗幟，在大廳、比賽中和結算時都會顯示。玩家隱藏地區時不顯示 | server, ui | `app.test.ts`、兩個瀏覽器 |
| R105 | 對於已連結帳號的玩家，伺服器會保留他們註冊時的位址（`players.register_ip`，較舊的帳號則是下次造訪時的位址）和最後登入時間。來自 `ip_ban_list` 中的位址或網路，或從那裡註冊的人，不能使用房間和聊天 | server, SQL | `app.test.ts`、`social.test.ts`、在真正的 Postgres 上執行 SQL |
| R104 | 房間供已連結帳號的玩家使用：沒有帳號時看得到清單，但按鈕停用，並有一張卡片提供 Google 或轉移碼選項。邀請連結在前往 Google 再返回後仍然有效。沒有資料庫的伺服器讓所有人進入 | server, net, ui | `app.test.ts`、`google.test.ts`、兩個瀏覽器 |
| R103 | 在房間裡點選名字可以隱藏或檢舉該玩家，房主還可以移出該玩家。被移出的人無法再回到那個房間。比賽中不能使用 | server, ui | `app.test.ts`、`room.test.ts`、兩個瀏覽器 |
| R101 | Yuki 站在多人遊戲各頁面旁，每頁都有一句話，並回答關於與他人遊玩、好友和比特幣的問題 | ui | 三種尺寸的螢幕截圖 |
| R96 | 比特幣是本遊戲的虛擬貨幣：贏過相同人數時，為對戰電腦對手獎金的百分之一，與另一名已連結帳號玩家一起完成比賽的每個人可得 30 到 500 枚，由伺服器發放。商店會把它顯示在日圓旁邊。能買什麼以後再說 | server, ui | `room.test.ts`、`social.test.ts` |
| R97 | 依 EXP 排列的多人排行，含段位、勝場和負場，分世界和地區 | server, ui | 在真正的 Postgres 上執行 SQL、兩個瀏覽器 |
| R106 | 排名房間中的每場比賽，只要起跑時至少有兩名已連結帳號的玩家，而且有人衝線，第一名就算勝，其他人算負，離開的人也一樣。它會增加或扣除 EXP，見 ADR 23 | server, SQL | `room.test.ts`、`rank.test.ts`、在真正的 Postgres 上執行 SQL |
| R107 | 七個段位，各有一枚徽章：雪花、雪兔、狐狸、丹頂鶴、海雕、棕熊、極光。前六個各有三級 | sim, ui | `rank.test.ts`、螢幕截圖 |
| R108 | 玩家個人資料有 Multiplayer Status 分頁，顯示徽章、EXP、勝場、負場和勝率。在房間裡點選某人會顯示同樣的內容。大廳顯示徽章，結算顯示這場比賽帶來的變化 | ui | 兩個瀏覽器、三種尺寸的螢幕截圖 |
| R109 | 房間從開啟到關閉都是休閒或排名其中一種。休閒比賽發放同樣的比特幣，但不影響段位和勝負場數。儲存的成績會註明是哪一種 | server, SQL | `app.test.ts`、兩個瀏覽器 |
| R110 | 每次開啟多人遊戲都會詢問休閒或排名，之後只顯示所選的一種，點房間清單上方的 Change（變更）可以重新選擇。房間和對戰只屬於該類型，每份清單只顯示自己的類型。邀請或代碼可以開啟任一種，大廳會註明是哪一種 | server, ui | `app.test.ts`、兩個瀏覽器、三種尺寸的螢幕截圖 |
| R111 | 尋找對戰會把一名玩家，或房主房間裡的所有人，與其他正在尋找的人安排進同一場比賽：絕不拆散，休閒和排名分開，排名時優先選擇實力最接近的 | server | `app.test.ts`、三個瀏覽器 |
| R112 | 對戰沒有房主。第二名玩家加入後 20 秒開始，或第六名加入後 4 秒開始。在那之前，任何人都可以把自己的隊伍帶回去 | server, ui | `room.test.ts`、`app.test.ts` |
| R113 | 對戰的比賽結束後，每支隊伍都會回到自己的房間，房主和代碼不變。隊伍不在時沒有人可以加入 | server | `app.test.ts`、三個瀏覽器 |
| R114 | 好友清單（邀請時也一樣）顯示誰在線上，以及其他人多久之前在線上，在線上的排在最前面。只有好友看得到，連剛送出好友請求的人也看不到 | server, SQL, ui | `social.test.ts`、`lastSeen.test.ts` |
| R115 | 休閒和排名各自顯示有多少玩家在線上：在房間和對戰中，或正在檢視該清單。一個帳號只算一次 | server, ui | `social.test.ts`、兩個瀏覽器 |
| R116 | 世界、地區和私人聊天都會儲存，各保留最新的 1,000 則，並可載入較早的訊息。無法儲存的訊息沒有人會收到 | server, SQL, ui | `social.test.ts`、真正的 Postgres 上的 `chat_lines` |
| R117 | 不在的好友之後會收到私人訊息，並有在每台裝置上都一致的未讀標記 | server, SQL, ui | 兩個瀏覽器 |
| R118 | 手把可用於整個遊戲：滑行和選單，玩法說明中有專屬頁面 | game/pad, ui | `pad.test.ts`、模擬手把 |
| R119 | 可在個人資料中用圖示選擇男性或女性滑雪者，除了 Yuki，每套服裝都有女性版本。只影響外觀，兩種版本共用一件物品，比賽中的其他人看得到，並保存在資料庫中 | render/skier, ui, SQL | `skier.test.ts` 和 `profile.test.ts`、兩種版本的截圖、在真正的 Postgres 上執行 SQL |
| R120 | 遊戲和比賽伺服器可用一個 Docker 映像檔在自己的電腦上執行，支援 Intel 和 ARM，隨每次發行一起提供 | Dockerfile, server | `site.test.ts`、啟動映像檔並在其中開啟房間 |
| R121 | 沒有顯示卡的電腦也能載入並遊玩，遊戲會自動使用最低畫質（Very low）。較慢的電腦也可以在設定中選擇這一畫質 | game, render | `gpu.test.ts`, `plain.test.ts`、用軟體算繪滑到結算畫面 |
| R122 | 網站有使用條款，連結在隱私權頁面旁邊。造訪不存在的網址時，頁面會引導玩家回到遊戲 | ui | `pages.test.ts` |
| R123 | 可以在設定中把亮度調到 50 至 150，滑行中也會立即生效，並會被記住 | ui, render, state | `profile.test.ts` |
| R124 | 每個載入畫面都會顯示不斷變換的俏皮話，以及關於遊戲或北海道的小知識，使用英語和日語 | ui | `loading.test.ts` |
| R125 | 從 Hirafu 能俯瞰小鎮的街道、飯店和積雪屋頂，後面是寬闊平緩的羊蹄山 | sky | 螢幕截圖 |
| R126 | Tomamu：早晨的寬闊雪道，俯瞰霧淞森林中兩座馬賽克高塔和兩座深色高塔，塔下有小屋和冰之村，背後是滑雪山 | config, sky, audio | `soak-tomamu.test.ts`、螢幕截圖 |
| R127 | 層雲峽黑岳：坡陡，雪道旁是岩壁，只有一條纜椅，幾乎沒有人 | sim, sky, audio | `soak-kurodake.test.ts`、螢幕截圖 |
| R128 | 黑岳的暴風雪遮住視野，把滑雪者推向兩側，並像雪崩一樣追趕。首次通過可得 ¥8,000 | sim, fx, sky, audio, ui | `storm.test.ts`、`__game.storm()` |
| R129 | 地圖在載入畫面後面分小步準備，瀏覽器不會提示頁面沒有回應 | game | 載入時頁面停頓的最長時間 |
| R90 | 已連結帳號的玩家不用按任何東西就會列入排行榜。被登出的裝置會看到登入選項，絕不會用同一份進度建立第二個帳號 | ui, net | 兩個瀏覽器 |
| R92 | Google 帳號可以解除連結並換成另一個，進度會保留：解除連結前，玩家會先得到轉移碼。刪除線上副本是另外一個按鈕 | ui, server | `players.test.ts` |
| R91 | 每名玩家都有 UID，一個九位數的公開號碼。它不能用來開啟任何東西 | server | 在真正的 Postgres 上執行遷移 |

這裡提到的測試位於 `packages/sim` 或 `apps/web` 的 `tests/` 資料夾。

## 不在範圍內
排行榜成績的驗證、語音聊天、陌生人傳來的私人訊息、可用比特幣購買的東西、關卡編輯器。
