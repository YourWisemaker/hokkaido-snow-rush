# ADR 28: Attacks and floods

Decided 2026-12-27, after a review of the website, the race server and the database.

**Context.** The game is public, free and small: one race server with 512 MB and a free database. One script must not be able to stop it for everybody.

**Decision.**
- **The hosts take the big floods.** Vercel and Cloudflare (in front of Render) stop network attacks before they reach us. What we add is against one visitor who sends requests that look normal.
- **Limits for one address**, in `apps/server/src/flood.ts`: 600 requests a minute, 50 open lines each for races and chat, 10 new accounts a minute. They are high because phones of one mobile network share an address. Counted in memory, never stored.
- **Limits for one line:** 40 messages a second in a race, 20 in the chat, 512 bytes each. A line that does not say who it is within 10 seconds is closed. One account has at most 8 chat lines.
- **A request body** has at most 512 KB. Positions in a race have limits, since other games draw them.
- **Reports count by home, not by account.** Three accounts from one address could silence anybody for a day.
- **Names** go through `clean()` on the boards and in the friends list too, as they already did in chat and rooms.
- **The website cannot be put in a frame** on another site, runs only its own scripts and talks only to itself and the race server. The headers are in `vercel.json`. Whoever adds a new host, such as ads, adds it there.

**What was fine.** No SQL is put together from text: every value is an argument of a database function, and only the server's key may call them. The game never writes HTML from text, so there is nothing for XSS or DOM clobbering to hold on to. There are no cookies, so no other site can act for a player. WebSockets check the origin, and tokens are stored as hashes.

**What it costs.** Limits by address do not stop an attack from thousands of addresses. Then Vercel's Attack Challenge Mode helps the website, and a paid plan with Cloudflare rules the server. The best runs are still what the game says they are (see `players.ts`), so a cheater can invent one.
