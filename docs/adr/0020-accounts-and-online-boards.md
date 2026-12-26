# ADR 20: Linking an account, and boards by region

**Context.** Arief wants a leaderboard by region, with the region taken from the address the first time and changeable, and progress that is saved online through Google or a code. Playing alone must not depend on any of it.

**Decision.**
- **The browser stays in charge.** Progress lives in localStorage as before. A linked player's copy is sent after five quiet seconds, never during a run, at once when the page is left with something unsent, and again when the game opens. The call can be repeated safely, so nothing queues up: whatever did not arrive goes along the next time.
- **Nobody is linked by surprise.** Joining the board, linking Google or asking for a transfer code creates the player on the server, and the game says first what becomes public.
- **What is saved.** Everything in the profile: items, costumes, yen, challenges, gacha count, records. Next to it the best score and the best time of each mountain, which the boards are made of.
- **Region.** A small function next to the game on Vercel returns the country it sees behind the address. The race server is no good for this, it may be asleep. Only the country is kept, never the address. Without an answer the language decides. The player can change it or hide it.
- **One device at a time.** The device holds a random token, the database its hash. Taking the progress over with a code or with Google gives the new device a new token, and the old one is told that its progress has moved.
- **Transfer code.** Twelve random letters, stored as a hash, good for one use. The game shows both saves before it replaces one.
- **One race at a time.** A linked player shows the token to the race server in the first message, not in the address, which ends up in logs. The server asks the database whose it is and gives an account one seat. A second device is refused, the same device replaces its own seat, because its line may have broken. When the database does not answer, the player gets in as a guest. Somebody who logs out can race as a guest next to their account: a guest has nothing to tell them by.
- **Google.** The game asks for nothing but the account number (`openid`), no name and no email, and the server stores only its hash. The login comes back in the address of the page, is accepted only with the state this browser made up (kept in localStorage, because phones may come back in a new tab; without it the game says what to do), and the server checks Google's signature.

```
Game                         Race server                    Supabase
 |-- join: name, region ------>|-- new player, hash(token) -->|
 |<-- token -------------------|                              |
 |-- progress, best results -->|-- only better ones count --->|
 |-- give me a code ---------->|-- hash(code) --------------->|
 other device
 |-- code, or Google login --->|-- whose is it? ------------->|
 |<-- both saves side by side -|<-- name, region, progress ---|
 |-- take it ----------------->|-- new token, old one ends -->|
```

**Rejected.** Supabase Auth: it brings a client library and sessions for one button. Replaying runs on the server to check them: the arithmetic differs between browsers, so honest runs would fail.

**Cost.** The boards believe the game within limits (nobody is faster than 60 m/s), so a determined cheater can get on. Two devices cannot play the same progress side by side. Google login works only on the live address, the one its client is registered for. An empty `GOOGLE_CLIENT` in `packages/sim/src/wire.ts` hides it.
