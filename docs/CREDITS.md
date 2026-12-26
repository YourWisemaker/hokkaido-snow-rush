# Credits

## Recorded instruments

The songs are original. They and the musical effects (coins, tricks, challenges) are played by `tools/music/render.mjs` with the recordings below. Every set is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain dedication), checked in the licence file of its repository on 2026-12-25. CC0 asks for no credit. We give it anyway.

| Used for | Set | Author | Licence file |
|---|---|---|---|
| Drums and cymbals | [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums) | Karoryfer Samples | [CC0 1.0](https://github.com/sfzinstruments/karoryfer.big-rusty-drums/blob/HEAD/LICENSE) |
| Electric guitars in the maps | [Emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar) | Karoryfer Samples | [CC0 1.0](https://github.com/sfzinstruments/karoryfer.emilyguitar/blob/HEAD/LICENSE) |
| Rhythm guitars in the avalanche song | [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars) | Karoryfer Samples | [CC0 1.0](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars/blob/HEAD/LICENSE) |
| Clean guitar in the menu | [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) | Karoryfer Samples | [CC0 1.0](https://github.com/sfzinstruments/karoryfer.shinyguitar/blob/HEAD/LICENSE) |
| Electric bass | [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) | Karoryfer Samples | [CC0 1.0](https://github.com/sfzinstruments/karoryfer.growlybass/blob/HEAD/LICENSE) |
| Violins, violas, cellos, solo violin, horn, trumpet, trombone | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/HEAD/LICENSE) |
| Grand piano, electric piano, glockenspiel, cymbal swell, pipe organ, harpsichord, tubular bells, wine glasses | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | Versilian Studios and contributors | [CC0 1.0](https://github.com/sgossner/VCSL/blob/HEAD/LICENSE) |

The recordings are not in this repository. To render the songs again, clone the seven repositories into one folder, each under its own repository name, and pass that folder as `--samples`.

## Yuki

Her painting was made with an OpenAI image model and split into layers with [See-through](https://github.com/shitagaki-lab/see-through) (Apache 2.0). She is rigged with [Iki](https://github.com/zeikar/iki) by Zeikar and played by its `@ikijs/engine` (MIT). The files in `src/yuki/` are packed by `tools/yuki/pack.py`.

## Yuki's voice

Her short words in the game (`apps/web/src/audio/music/yuki.m4a`) and her lines in the trailer were made with [Voicebox](https://github.com/jamiepine/voicebox) (MIT) and Qwen3-TTS VoiceDesign (Apache 2.0). The voice is an original design, not a copy of a real person. `apps/web/tools/voice/build.py` packs the words into one file.
