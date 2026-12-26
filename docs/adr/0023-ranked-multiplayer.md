# ADR 23: Ranks for multiplayer

Decided 2026-12-27. Since [ADR 24](0024-casual-and-ranked.md), the same day, only ranked rooms count.

**Context.** Arief wants every win and loss saved, ranks with badges like the big competitive games have, EXP that lifts a player from one rank to the next, and a tab in the player profile that shows it all. Races are for two to six players, many of them children, and the ranking so far only counted wins.

**Decision.**
- **Win and loss.** First over the line is a win, everybody else has lost. A race counts when at least two linked players were at the start and somebody finished. Whoever leaves or falls out has lost to everybody who finished and to the rest, so leaving never saves EXP.
- **EXP by place.** 10 for every linked player behind you, minus 10 for every one ahead, 10 more for the winner:

| Players | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 2 | +20 | -10 | | | | |
| 3 | +30 | 0 | -20 | | | |
| 4 | +40 | +10 | -10 | -30 | | |
| 5 | +50 | +20 | 0 | -20 | -40 | |
| 6 | +60 | +30 | +10 | -10 | -30 | -50 |

- **Seven ranks.** Snowflake, Hare, Fox, Crane, Eagle, Bear, Aurora, 300 EXP each, in three steps of 100. Aurora starts at 1,800 and has no end, so the best still have something to race for. From the bottom that is 30 wins against five others, or 90 duels.
- **A rank stays.** A loss takes steps but never a rank. A child who had a bad evening keeps the badge.
- **The server decides.** `race_ranked` writes Bitcoin, EXP, win and loss in one statement, only the server may call it, and the game shows what comes back. Rules and names are in `packages/sim/src/rank.ts`, which both sides read. The 300 is in the SQL as well: change both.
- **Only totals are stored**, `wins`, `losses` and `exp` on the player. The ranking sorts by EXP, then wins.
- **Everybody sees it.** Badge and rank in the lobby, the numbers after a tap on a player, in the ranking and in the profile under Multiplayer Status. The privacy page and the link screens say so.
- **Badges** are our own drawings, generated as one sheet, cut and packed into one strip of 89 KB (`ranks.webp`).

**Rejected.**
- A skill rating such as Elo or TrueSkill: fairer when strangers are matched, but we match nobody, and a number that goes up and down for hidden reasons is hard to explain to a child.
- Stars, one for a win and minus one for a loss: with six in a race five would lose one, and second place would be worth as much as last.
- Seasons with a reset: needs a job that closes them exactly once, see ADR 22. Later, if the ranking gets stale.
- Yen, skis or anything else for a rank.

**Cost.** Private rooms count too, so friends can lose to each other on purpose and one person with two accounts can climb alone. It costs a full race each time and buys nothing but a place in the ranking. Before a rank or Bitcoin is worth something, only public rooms should count, or repeated pairs should bring less. A lost connection is a loss, because the server cannot tell it from leaving. Wins from before have no EXP.
