# ADR 7: Local save, validated on load

**Context.** No backend. Players edit localStorage, and old saves outlive old code.

**Decision.** One versioned key, parsed field by field. Bad fields fall back to defaults instead of throwing.

**Cost.** Coins and scores can be edited by the player. It is a single-player game, so that is fine.
