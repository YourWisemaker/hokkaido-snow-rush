# ADR 21: Chat, friends and Bitcoin

**Context.** Arief wants chat for the world, a region and a room, friends by UID, a currency that only multiplayer wins pay, and a ranking. Children play this game, and nobody watches the chat all day.

**Decision.**
- **Two lines.** Room chat goes along the race connection, so guests can use it: they came by a code from somebody they know. World and region chat has a connection of its own (`/chat`), for linked players, open only while Multiplayer is on screen.
- **Private lines between friends only.** Both must have said yes and have Multiplayer open, otherwise the sender is told that nothing was sent. They can be reported like any other.
- **Lines live in memory.** The last 50 of each hall, gone with a restart. The database keeps only what was reported.
- **Safety without a moderator.** Links, addresses and phone numbers are refused, swear words starred out. A player can block somebody on their own device and report a line. Three different players reporting within a day silence somebody for a day. The server stores the line it remembers, not the one the report claims.
- **UID.** Nine random digits, public. It finds a player and proves nothing: the token does that.
- **Bitcoin and wins are the server's.** Yen live in the save, which the browser writes. Bitcoin is a column that only `race_won` changes, so things can be sold for it one day. A win counts when another linked player was at the start, or two tabs of one person would print money. Whoever is over the line faster than the best skis allow is out.

**Rejected.** Supabase Realtime: it needs a key in the browser and policies on every table. Private messages from strangers.

**Cost.** One person with two accounts can still trade wins. The word list is short and will miss things.
