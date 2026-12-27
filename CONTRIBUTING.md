# Contributing

**English** | [日本語](CONTRIBUTING.ja.md) | [简体中文](CONTRIBUTING.zh-CN.md) | [繁體中文](CONTRIBUTING.zh-Hant.md)

Thanks for wanting to help. English and Japanese are both fine.

## Where to go
- **Question or idea:** [Discussions](https://github.com/YourWisemaker/hokkaido-snow-rush/discussions).
- **Bug:** open an [issue](https://github.com/YourWisemaker/hokkaido-snow-rush/issues) with the track, your browser and your graphics card. A screenshot helps.
- **Small fix:** send a pull request straight away.
- **New feature, enemy, track or outfit:** open a discussion first, so nobody builds something that will not fit.

## Set up
You need Node.js 24, and [Bun](https://bun.sh) 1.4 for the tests of the race server.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

Read `AGENTS.md` before you write code: it has the map of the project and the rules that bite. `docs/PRD.md` holds the scope, `docs/ART.md` the look, and `docs/adr/` the reasons behind the big decisions.

## Pull requests
1. Fork the repo and branch from `main`.
2. Do one thing per pull request, and keep it small.
3. Run `npm test` and `npm run build`. CI runs both and they must pass.
4. If you change anything visible, add before and after pictures, and check it on WebGPU and on WebGL2 (open the game with `?webgl` at the end of the address).
5. Add a test for new game rules. They live in `packages/sim/`, which must not import Three.js, React or the DOM.
6. Say in the description what changed and why.

The maintainer reviews, may ask for changes, and squashes the pull request when it is merged. A pull request can be declined if it does not fit the game. That is no judgement of your work.

## Code
- Plain and short beats clever. No unused options.
- No new dependencies without asking first.
- Nothing is loaded from another host: bundle it or generate it.
- Shaders are TSL only. GLSL does not run on WebGPU.
- Keep it at 60 FPS. Do not allocate memory in the frame loop.
- Every item, challenge and message has an English and a Japanese name.

## Art, sound and text
- Only send what you made yourself, or what has a licence that allows it here. Name the source and the licence in `docs/CREDITS.md`.
- No characters, logos, music or designs from other games, films or brands.
- If a tool generated it, say so in the pull request.
- The game is for all ages. Yuki is a teenager and is always drawn fully dressed and in a friendly way.
- Treat Ainu culture and Japanese folklore with respect, and check facts before you add them.
- No real money, ads or tracking.

## Be kind
Talk about the work, never the person. Harassment, insults and discrimination are not accepted, and the maintainer can remove comments or block accounts for it.

## Licence
What you contribute is published under the [MIT licence](LICENSE) (translations: [日本語](docs/LICENSE.ja.md), [简体中文](docs/LICENSE.zh-CN.md), [繁體中文](docs/LICENSE.zh-Hant.md)) of this project.
