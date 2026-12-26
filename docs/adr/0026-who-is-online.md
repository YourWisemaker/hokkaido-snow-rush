# ADR 26: Who is online

Decided 2026-12-27.

**Context.** Whoever wants to race needs to know whether anybody is there: which friends, and how many strangers in casual and ranked.

**Decision.**
- **A friend is online while their game is open.** The game of every linked player keeps the chat line open for invitations (ADR 21), so the server knows this already and saves nothing for it.
- **Last online** is the moment the last tab of a player was closed, written into `players.last_login`, which was only written on arrival before. The list says Online, Recently online (under an hour), hours, then days. Offline without a time means that the server does not know.
- **Friends only.** A request that waits for its answer shows no status, or anybody could watch a stranger by asking.
- **Numbers for casual and ranked** are players in the rooms and matches of that kind, and those with its list on screen. An account counts once, and the room counts before the list. `/here` gives two numbers and no names.
- **Asked for every ten seconds** by the screens that show it, and not while the tab is hidden.

```mermaid
sequenceDiagram
  participant A as Aki's game
  participant S as Race server
  participant D as Supabase
  participant B as Beni's game
  B->>S: /chat opens with the game
  S->>D: Beni is here
  B->>S: looks at ranked
  loop every 10 seconds, on screen
    A->>S: /here
    S-->>A: casual 0, ranked 1
    A->>S: /online/friends
    S->>D: friends, and when they were last there
    S-->>A: Beni is online
  end
  B-xS: closes the game
  S->>D: Beni left now
  A->>S: /online/friends
  S-->>A: Beni was there recently
```

**Rejected.**
- Sending every change to every friend at once: needs a list of who watches whom, for ten seconds of difference.
- Counting everybody who has the game open: it promises opponents who are skiing alone.

**Cost.** One short write to the database when somebody leaves. After a crash of the server the time is that of their arrival. A player cannot hide from a friend except by removing them.
