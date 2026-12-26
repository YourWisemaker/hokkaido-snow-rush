# ADR 25: Matchmaking and parties

Decided 2026-12-27.

**Context.** To race somebody, a player had to pick a room from a list or know a code, and then wait for its host. Arief wants one button that finds a race, and friends who stay together when they use it.

**Decision.**
- **The room is the party.** There is no second kind of group. Friends meet in a room as before, public or private, and its host taps Find a match. Somebody alone is a party of one, in a private room of their own.
- **A match is a room without a host.** The server opens it, no list shows it and no code opens it. It takes six and starts by itself: 20 seconds after the second player, or 4 seconds after the sixth. Whoever is there then races, also when that is only one party.
- **A party is never split.** It goes into a match that has a place for all of it, or a new one is opened.
- **Which match.** Casual: the fullest, so that races start with many. Ranked: the one whose average EXP is closest to the party's. The gap has no limit, because with few players a far opponent is better than none.
- **The mountain** is the one of the party that came first.
- **One match is one race.** Then everybody is back in the room of their party, with the same host and code, and can look again with one tap. While a party is away its room stays reserved and nobody can join.
- **Rank and Bitcoin** as in any other room, see ADR 23 and 24. Leaving a ranked match after its start is a loss.

```mermaid
flowchart TD
  F[Find a match, alone] -->|"a private room is opened for them"| P[Party: everybody in the room]
  R[Host of a room taps Find a match] --> P
  P --> Q{A waiting match of the same kind with room for all?}
  Q -->|"casual: the fullest, ranked: the closest level"| M[Match]
  Q -->|"none"| N[New match] --> M
  M -->|"somebody taps Back to my room"| H[The party in its own room]
  M -->|"20 s after two, 4 s after six"| X[Race]
  X -->|"over"| H
  H --> R
```

**No worker and no queue.** Every room lives in the memory of one race server, so looking for a match is one pass over at most a few hundred rooms when somebody taps the button, and the clock that already runs 15 times a second starts it. A queue outside, in Redis or Postgres, and a worker that empties it are needed once there is more than one race server (step 4 in [ADR 22](0022-scaling-plan.md)): then two players can be on different machines.

**Rejected.**
- A party as a thing of its own beside rooms: two lists of people, two chats, two invitations.
- Staying together with strangers after the race: a party would have to choose between them and its room.
- Filling up with computer rivals: they would have to ski on every device in the same way, and in ranked they would give away EXP.

**Cost.** With few players somebody alone may wait for a long time. They see that they are still looking and can go back. What strangers wrote before the start cannot be reported after the race, because the match is gone by then.
