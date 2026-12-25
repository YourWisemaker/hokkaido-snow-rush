# ADR 11: Original songs played with recorded instruments

**Context.** The first music was synthesised in the browser and leaned on traditional Japan. Arief wanted upbeat rock and anime pop. Three rounds of better synthesis still sounded like DJ scratches and stutter, because short synthetic guitar notes and identical drum hits read that way.

**Decision.** Every song is an original score in `tools/music/`, rendered offline with CC0 recordings of real instruments (`docs/CREDITS.md`). Each ships as two AAC stems: the band always plays, the hype stem follows speed. The menu is lofi anime pop, the maps are upbeat rock with orchestra, Sapporo Teine adds pipe organ and bells, and every danger (avalanche, Yeti, bear, snowmen) brings in the same metal song. In an avalanche its hype stem follows the distance. Wind, snow and rumble stay synthesised.

**Rejected.** More work on the synthesiser: three tries were enough. Loops or songs from a library: licences are hard to prove, and other games would share them. Recorded instruments played live in the browser: hundreds of files to load.

**Cost.** 8.5 MB of audio in the repository, loaded one song at a time. Decoded music needs an estimated 120 MB of memory during a run. No scratches, tape stops, vinyl noise, glitches or stutters, in songs or effects.
