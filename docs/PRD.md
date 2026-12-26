# PRD: Hokkaido Snow Rush (北海道スノーラッシュ)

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
| R9 | Five distinct locations, Sapporo Teine opens after the other four | config, all render | side-by-side screenshots |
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
| R41 | Auto quality is Low below an RTX 4060 or its equal | game | `tests/gpu.test.ts` |
| R42 | Sapporo Teine's night has no moon: the aurora lights it, and burns on while thundersnow comes and goes with a few gentle flashes | sky, audio | `src/render/sky/timeline.test.ts`, screenshots |
| R43 | Skiing 500 m on Sapporo Teine earns a pumpkin head | config, skier | `tests/gear.test.ts`, `tests/profile.test.ts` |
| R44 | With a finish line, boost fills by itself, earned boost counts double, and dangers follow about every 500 m | sim | `tests/race.test.ts` |
| R45 | Yuki greets by the player's clock, and the pause screen opens How to play | ui | `src/ui/yukiMotion.test.ts`, screenshots |
| R46 | Rivals stay on the piste, fall like the player, and are out after three falls | sim, skier, ui | `tests/race.test.ts` |
| R47 | Every danger that is dodged says so with a sign | sim, game | `tests/wild.test.ts` |
| R48 | Every 5,000 m of an endless run a blue oni charges three times, like the bear | sim, skier, ui, audio | `tests/wild.test.ts`, screenshots |
| R49 | Every danger on every map. The Yuki-onna races on Sapporo Teine only, first win gives sakura skis (SSR) | sim, skier, ui | `tests/yeti.test.ts`, `tests/wild.test.ts`, screenshots |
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
| R64 | A rival's name on the leaderboard has the colour of the arrow over their head | race, ui | screenshots |
| R65 | How to play lists the controls in English and Japanese; the rest is in the full guide | ui | screenshots |
| R66 | Night Circuit is a full suit of powered armour, helmet to boots, with light in its seams that shows by day and glows at night | config, skier | screenshots by day and night, both backends |
| R67 | Trying outfits on in the shop: the one picked is made ready before any other, and the last five tried go back on at once | engine, skier | real clicks in the shop with a cold shader cache |
| R68 | No late frame after the start of a run on any map, with five rivals and every danger: a skier who comes close no longer has their shader written again | skier | frame times of 42 s runs, WebGPU |
| R69 | Every Rare outfit has a print of its own, so it never looks like a Common one in other colours | config, skier, ui | `tests/gear.test.ts`, screenshots |
| R70 | A run waits behind the curtain, at most 2.5 s, until the rivals are dressed, so its first seconds have no late frames | game, ui, skier | frame timing from a click on Start |
| R71 | Oni Kanabo: SSR skis tuned for long runs, won by collecting ¥60,000 in one run. They glow at night | config, skier, ui | `tests/profile.test.ts`, `tests/gear.test.ts`, screenshots |
| R72 | Lake Toya's mirror is only worked out where there is water | sky | GPU time, screenshots on both backends |
| R73 | A race pays ¥3,000 to ¥50,000 by place | sim | `tests/race.test.ts` |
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
| R110 | Opening Multiplayer asks for casual or ranked every time, tabs above the rooms switch later. Rooms and matches are of that kind only, and each list shows only its own kind. An invitation or a code opens either kind, and the lobby says which it is | server, ui | `app.test.ts`, two browsers, screenshots at three sizes |
| R111 | Find a match puts a player, or everybody in the room of a host, into a race with others who are looking: never split up, casual and ranked apart, in ranked the closest level first | server | `app.test.ts`, three browsers |
| R112 | A match has no host. It starts 20 seconds after the second player came, or 4 seconds after the sixth. Until then anybody can take their party back | server, ui | `room.test.ts`, `app.test.ts` |
| R113 | After the race of a match every party is back in its own room, with the same host and code. While it is away nobody can join it | server | `app.test.ts`, three browsers |
| R114 | The list of friends, also when inviting, shows who is online and how long ago the others were, those who are there first. Nobody but friends sees it, not even whoever has only asked | server, SQL, ui | `social.test.ts`, `lastSeen.test.ts` |
| R115 | Casual and ranked each say how many players are online in it: in rooms and matches, or looking at its list. One account counts once | server, ui | `social.test.ts`, two browsers |
| R116 | World, region and private chat are saved, the newest 1,000 lines of each, and earlier ones can be loaded. A line that could not be saved is heard by nobody | server, SQL, ui | `social.test.ts`, `chat_lines` on a real Postgres |
| R117 | A friend who is away gets private lines later, with an unread mark that is the same on every device | server, SQL, ui | two browsers |
| R90 | A linked player is on the boards without pressing anything. A device that was logged out is offered to log in, never to start a second account with the same progress | ui, net | two browsers |
| R92 | A Google account can be unlinked and another one linked, and the progress stays: the player gets a transfer code before the unlinking. Deleting the online copy is a button of its own | ui, server | `players.test.ts` |
| R91 | Every player has a UID, a public number of nine digits. It opens nothing | server | the migration on a real Postgres |

Tests named here are in the `tests/` folder of `packages/sim` or `apps/web`.

## Not in scope
Checked results on the boards, voice chat, private messages from strangers, things to buy for Bitcoin, level editor, gamepad.
