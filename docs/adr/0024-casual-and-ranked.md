# ADR 24: Casual and ranked rooms

Decided 2026-12-27.

**Context.** Since ADR 23 every multiplayer race moves the rank. Arief wants a way to race where the rank cannot fall, for playing with friends, for beginners and for a phone on a bad connection.

**Decision.**
- **The room has the kind, not the race.** It is chosen when the room is made and stays, so nobody joins for fun and finds EXP gone. The host cannot switch it. The lobby says "Casual" or "Ranked" beside the code.
- **Casual changes nothing that lasts except Bitcoin.** No EXP, no win, no loss, also for whoever leaves. Bitcoin is paid as in a ranked race, so that casual is not the poor choice.
- **Asked every time.** Opening Multiplayer shows both with one line each. After that there are only rooms and matches of that kind. Tabs above the rooms switch, and whoever leaves a room sees rooms like it. In v0.1.46 it asked once and remembered: Arief wants the choice to stay visible.
- **Two lists.** Ranked shows only ranked rooms, casual only casual ones. The server filters (`/rooms?ranked=1`), because an answer holds 30 rooms and one kind could push the other out.
- **Codes and invitations open both kinds.** A friend with a code gets in whatever their tab says. An invitation also goes before the first question.
- **Without the word `ranked` a room is casual**, so a game from before can never cost anybody EXP by accident.
- **Saved results** have a column `ranked`, empty for races from before.

**Rejected.**
- A switch in the lobby: somebody could turn it on a second before the start.
- Separate casual ranks or hidden numbers: casual means nothing is counted.
- Only public rooms for ranked: it would stop friends from trading wins, but also from racing each other for real. Again when a rank buys something, see ADR 23.

**Cost.** Two lists split the few players there are, so either can look empty when the other is not. If that happens often, the empty list should say how many rooms wait on the other side.
