# ADR 27: The chat is saved

Decided 2026-12-27. Replaces "Lines live in memory" and "both must be in the game" in ADR 21.

**Context.** Lines were kept in the memory of the race server: 50 for each hall, gone with every restart, and every release restarts it. A friend who was not in the game could not be written to at all. Arief wants the history kept.

**Decision.**
- **One table, `chat_lines`, in the Postgres we have.** World, region and private lines, told apart by `talk`.
- **Saved first, heard after.** A line that cannot be saved is heard by nobody, and its sender is told. What one player saw is what everybody finds later.
- **Friends can be away.** The line waits, and the game shows a mark on Multiplayer, on Friends and on the friend. What somebody has read is a number in `friends`, so the mark is right on every device and after a restart.
- **The database says who is a friend**, in the same step that saves the line. After removing a friend neither can write to or see the other's lines, and they are back if both say yes again.
- **On opening** the game gets the last 50 lines of World and of the region, and the last 20 with every friend. "Show earlier messages" brings 50 more each time.
- **The newest 1,000 lines of each talk stay.** Without a limit one script could fill the free database.
- **Room chat is not saved.** It belongs to a room, and the room is gone when everybody has left.
- **Deleting the online copy deletes the lines** of that player, everywhere.

```mermaid
sequenceDiagram
  participant A as Aki's game
  participant S as Race server
  participant D as Supabase
  participant B as Beni's game
  A->>S: a line for Beni
  S->>S: too fast, silenced, a link, swear words
  S->>D: chat_save
  D->>D: are they friends? save, keep the newest 1,000
  D-->>S: the number of the line
  S-->>A: the line
  alt Beni is in the game
    S-->>B: the line
  else Beni comes back later
    B->>S: opens the game
    S->>D: the last lines, and which are not read
    S-->>B: lines and unread marks
  end
  B->>S: opens the chat with Aki
  S->>D: chat_read
```

**No queue.** The line is in the table before anybody hears it, so there is nothing to try again later: the table is the queue. A queue comes with messages to a closed game (ADR 22).

**No NoSQL.** It would be a second service to pay for, watch and delete from, and it could not check the friendship or remove the lines of a deleted player in the same step. A chat of this size is a few short rows with one index.

**Cost.** A line waits for the database, a fraction of a second. While the database is down there is no chat. Children's private lines are now stored, so the privacy page and the chat itself say so.
