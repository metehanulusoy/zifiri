# Contributing

Türkçe yazabilirsin, sorun değil. Issues and pull requests are welcome in Turkish and in English; code, comments and commit messages are in English.

## Set up

Node 24 is what the game is built with (`.nvmrc`); 22.18 or newer works.

```sh
npm ci
npm run dev
```

The browser test needs its browsers once: `npx playwright install chromium webkit`.

## Before you open a pull request

```sh
npm run lint
npm run typecheck
npm test
npm run e2e
```

GitHub runs the same checks, and also stops a build that grows over 5 MB or whose scripts grow over 500 KB compressed (`node tools/size.ts` after `npm run build`).

## Branches and commits

Work on a branch: `feat/short-name`, `fix/short-name`, `docs/short-name`. Commits are small and follow [Conventional Commits](https://www.conventionalcommits.org), for example `fix: keep the flashlight on after loading`. Pull requests are squashed into `main`, and everything on `main` is published.

## How the code is laid out

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) is the map. The rules that matter most:

- `src/sim` and `src/world` run without a browser and give the same result everywhere. No `Math.random`, no `Date`, no `Math.sin`: use `sim.rng` and `src/core/dmath.ts`.
- Systems do not call each other. They change their own part of the state and announce it on the bus.
- Every number that shapes the game lives in `src/data`. If you change nights, zombies or weapons, let the bots play: `npm run sim -- --days 10 --runs 200 --difficulty normal`.
- Node runs the tools and tests by stripping types, so there are no enums, namespaces or parameter properties, and imports end in `.ts`.
- Texts go into `src/i18n` in both languages. The compiler tells you when one is missing.
- A new field in `src/sim/state.ts` needs a reader in `src/core/schema.ts`. Once a version is out, raise `SAVE_VERSION` in `src/core/save.ts` as well and add a step to `LIFTS`, so that old saves still open.
- No runtime dependencies, and no request to any other address. The published page forbids it, and a test watches for it.

## Looking at things

`?day=1..99`, `&hour=0..23` and `&seed=1234` in the address jump to a moment in a town, and `&debug=1` shows measurements. The development server also opens three pages that try one part at a time: `/lab/audio.html`, `/lab/ui.html` and `/lab/input.html`. These tools draw pictures without a browser:

```sh
node tools/look.ts out.png "at=133,126 hour=22 hud"   # the running game
node tools/map.ts out.png 1234                        # a whole town from above
node tools/sheet.ts out.png dead                      # the figures
```

`node tools/icons.ts` draws the icons again. `python3 tools/font.py` builds the web font from `src/render/glyphs.ts` and needs `fonttools` and `brotli`.

## Pictures, sounds and words

Everything has to be made for this game. Please do not add names, characters, art, music or text from other games. Leave out flags, statesmen, real institutions, parties and brands, and religious texts or symbols. The first aid sign is a white cross on green, because the red cross on white is protected by law. The game is meant for ages 13 and up.
