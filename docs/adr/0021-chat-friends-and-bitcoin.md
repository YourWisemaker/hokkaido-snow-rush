# ADR 21: Chat, friends and Bitcoin

**Context.** Arief wants chat for the world, a region and a room, friends by UID, a currency that only multiplayer wins pay, and a ranking. Children play this game, and nobody watches the chat all day.

**Decision.**
- **Two lines.** Room chat goes along the race connection, and shows in the lobby. World and region chat has a connection of its own (`/chat`), for linked players, open as long as the game is, so that an invitation finds them on any screen. Invitations to a hidden tab go through a small service worker, which caches nothing. With the game closed nothing arrives: that needs push keys and a stored address for every device.
- **Private lines between friends only.** Both must have said yes and be in the game, otherwise the sender is told that nothing was sent. They can be reported like any other.
- **Lines live in memory.** The last 50 of each hall, gone with a restart. The database keeps only what was reported.
- **Safety without a moderator.** Links, addresses and phone numbers are refused, swear words starred out. A player can block somebody on their own device and report a line. Three different players reporting within a day silence somebody for a day. The server stores the line it remembers, not the one the report claims.
- **Public and private rooms.** A room is public unless its host says otherwise, and `/rooms` lists it with name, host, mountain and head count while it has a free place. A private one is never in the list. Strangers can meet in a public room, so names and room names go through the same filter as chat, and a player can hide or report what somebody in the room writes. The host can remove a player before a race, never during one, or a host about to lose would.
- **UID.** Nine random digits, public. It finds a player and proves nothing: the token does that.
- **Bitcoin and wins are the server's.** Yen live in the save, which the browser writes. Bitcoin is a column that only `race_ranked` and `race_paid` change, by 30 to 500 a race for whoever finishes, so things can be sold for it one day. Races pay and wins count when another linked player was at the start, or two tabs of one person would print money. Whoever is over the line faster than the best skis allow is out.
- **Bans go by address.** `ip_ban_list` holds addresses or whole networks, filled by hand in the SQL editor. The address comes from Cloudflare's header, since anybody can write `x-forwarded-for` themselves. It is compared with where a player comes from and where they registered. It is stored for linked players only, and the privacy page and the link screen say so. A phone network shares one address among many people, so a ban can hit a neighbour, and a VPN gets around the first half of it.

**Rejected.** Supabase Realtime: it needs a key in the browser and policies on every table. Private messages from strangers.

**Cost.** Racing friends needs a linked account since v0.1.42, or reports and removing somebody would not hold: guests cannot be told apart. That costs a step before the first race. Anybody can still make a new account with an empty profile. While the database does not answer, linked players race without their account and cannot be told apart. One person with two accounts can still trade wins. The word list is short and will miss things.
