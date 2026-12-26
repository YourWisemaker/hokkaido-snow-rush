# ADR 19: Racing friends, and saving the results

**Context.** Arief wants friends to race each other from the menu, results kept in a database, and single player left as it is.

**Decision.**
- **A door of its own.** One tile, Friends, on the home screen. Nothing talks to the server before a room is opened or joined there, so a run alone works offline as before.
- **The same race.** A friend is a rival whose place comes from the network, so the hill, the arrows, the leaderboard and the results are the ones players know. The game shows friends 120 ms in the past on their own race clock, which hides uneven arrival. Friends pass through each other: at 20 m/s they are metres off by the time they are drawn.
- **Each machine has its own dangers.** Avalanche, Yeti and finds are worked out locally, friends only show their own falls.
- **No pause.** Friends do not wait. Escape asks whether to leave while the skiing goes on, and losing the window's focus stops nothing.
- **Money.** The prize is that of a race alone, whoever else came down. Wins and challenges against rivals do not count friends.
- **Who decides what.** The server picks the seed, gives the start signal, keeps the time, orders the places and saves. The game draws, steers and sends its position.

```
Host              Race server (Elysia, Render)        Friend            Supabase
 |-- open a room ------>|                               |                  |
 |<-- code -------------|                               |                  |
 |   sends the link . . . . . . . . . . . . . . . . . ->|                  |
 |                      |<-------------- join by code --|                  |
 |-- start ------------>|                               |                  |
 |<-- seed -------------|------------------- seed ----->|                  |
 |-- ready (hill built)>|<------- ready (hill built) ---|                  |
 |<-- go, 3 seconds ----|------------- go, 3 seconds -->|                  |
 |<== positions, 15 times a second, both ways =========>|                  |
 |                      |<------------- over the line --|                  |
 |<-- place and time ---|------------ place and time -->|                  |
 |-- over the line ---->|                               |                  |
 |<-- results ----------|------------------ results --->|                  |
 |                      |-- one row a player ----------------------------->|
 |   back to the room: the host can start again         |                  |
```

- **Nobody holds up a race.** The start waits 20 seconds for a slow machine. A race ends when everybody is down or out, a minute after the winner, or after ten minutes.
- **A code outlives a dropped line.** Phones cut the connection while the link is sent in another app. An empty room waits five minutes and the game goes back in by itself.
- **Refusals come as close codes** (4003 busy, 4004 no such room, 4009 full or racing), because a browser hides the HTTP status of a refused WebSocket.

**What is saved.** Table `race_results`: race, mountain, seed, name, place, time. All rows of a race go in one request, after the players have their results, so a slow or missing database delays nobody. Only the server has the key. The table has row level security without policies and no grants for public keys. A race faster than 60 m/s is not saved.

**Rejected.** Browsers writing to Supabase themselves: anybody could write anything. Supabase Realtime for positions: the room needs a referee anyway. A database driver: one `fetch` does it.

**Cost.** The server still believes the positions it gets. If the database is down at the end of a race, that race is not saved. Supabase pauses a free project after a quiet week, and it then has to be resumed by hand.
