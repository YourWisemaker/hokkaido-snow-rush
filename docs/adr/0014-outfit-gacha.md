# ADR 14: Outfit gacha, paid with coins from skiing

**Context.** Arief wants a gacha for the skier's outfits, in three rarities, paid with the coins collected on the hill, in pulls of 1 and 10. It should make players want another run.

**Decision.**

| | R (Rare) | SR (Super Rare) | SSR (Super Super Rare) |
|---|---|---|---|
| Chance per pull | 78 % | 17 % | 5 % |
| Also sold in the shop | yes | no | no |
| Look | plain colours | printed Japanese pattern or picture | animated or glowing effect, or a full costume |
| Coins back for a duplicate | ¥6,000 | ¥18,000 | ¥100,000 |

- 1 pull costs ¥30,000, 10 pulls cost ¥300,000 and always hold an SR or better.
- An SSR comes on the 50th pull at the latest. The counter is saved. An SSR never repeats while another is missing.
- When every outfit is owned, pulling closes.
- A pull is paid, drawn and saved before its animation starts, so closing the page loses nothing.
- Outfits change looks only. Skis, which change how you ski, stay out of the gacha.
- Two SR outfits come from a challenge and are not in the pool: Yoru Shinobi, and Snow Friends for overtaking the Yeti. The pool holds 20 outfits: 6 R, 6 SR and 8 SSR.
- Manga Page and Snow Friends (SR) wear a picture instead of a pattern. Each is one webp of at most 150 KB, drawn by `tools/prints` and loaded only when that outfit is worn. Every picture is original.

**Prices.** Measured on the real sim, two minutes on autopilot earn about ¥2,600 to ¥14,000, ¥7,000 on average, and a player who aims for coins earns more. Pulls first cost ¥1,500 and ¥13,500, which gave four pulls for one casual run. Arief raised them to ¥30,000 and ¥300,000, so a pull is now four or five casual runs and a ten-pull is a long goal.

**What brings players back.** The run itself: the results screen shows how close the next pull is, and duplicates pay coins back.

**Limits we keep.** No real money, now or later, without a new decision: paid random rewards are regulated in several countries. The chances and the SSR counter are always visible. No countdowns, no limited-time outfits, no daily login pressure, no fake near misses. Children may play this.

**Rejected.** Selling SR and SSR for a high price: Arief wants them to be gacha only. Better skis in the pool: luck would decide the leaderboard.

**Cost.** The save is in the browser, so a player can edit their coins. Fine for a game with no server and no money.
