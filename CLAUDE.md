# ZİFİRİ

Pixel zombie survival in the browser. TypeScript, own software renderer, no runtime dependencies.
Rules of the game: `SPEC.md` (Turkish). Decisions beyond it: `docs/KARARLAR.md`. Map of the code: `docs/ARCHITECTURE.md`.

## Commands

```
npm run dev            # http://localhost:5173, ?seed=1234&day=5&hour=20&debug=1 jumps into a game
npm run lint           # eslint + prettier
npm run typecheck
npm test               # unit tests, headless
npm run e2e            # builds, then plays in Chromium and WebKit (FIREFOX=1: there too)
npm run sim -- --days 10 --runs 200 --difficulty normal   # the balance bot
node tools/goals.ts --runs 200    # the seven goals of the balance, as tables for docs/DENGE.md
npm run build          # dist/, 5 MB at most
node tools/look.ts out.png "at=133,126 hour=22 hud"       # a picture of the running game without a browser
node tools/perf.ts     # milliseconds per picture with 300 zombies
node tools/play.ts     # plays to the second morning with keys, with a pad and by touch
node tools/budget.ts   # every row of the performance table; tools/drive.ts: the truck at full speed
node tools/towns.ts --check       # a hundred towns against tests/towns.json
```

## Layout

`data` numbers · `core` rng, loop, saving · `world` town · `sim` rules, 60 steps a second · `render` picture · `audio` sound from code ·
`input` · `ui` menus as HTML · `app` glue · `i18n` texts · `tools` run with plain `node`

## Rules

- Every balance number lives in `src/data/`. After touching nights, zombies, weapons or light, run the bot and note it in `docs/DENGE.md`.
- `src/sim` and `src/world` stay headless and deterministic: no DOM, `Math.random`, `Date` or `Math.sin` (use `core/dmath.ts`).
- Systems never call each other; they change state and announce it on the bus.
- Texts only through `t('key')`, always in `tr` and `en`. A test names missing keys.
- Files stay below 400 lines of code. English code and comments, Turkish letters written properly in texts.
- The game loads nothing from other addresses. No tracking, no cookies, no advertising, no copied art, sound or text.
- Nothing half finished: no dead buttons, no notes for later in the code.

## Traps

- Node strips types: no `enum`, no parameter properties, no namespaces; imports carry `.ts`.
- A new field in `sim/state.ts` needs a reader in `core/schema.ts`, `SAVE_VERSION` + 1 and a line in `LIFTS` (`core/save.ts`).
- A new event in `sim/bus.ts` needs a sound or a line in the silent list of `audio/events.ts`.
- Whatever moves a wall, a door or a cupboard of the town needs `TOWN_PLAN` + 1 and a question for `world.plan`, or old games break.
- `World` changes only through `editWorld` / `setEdgeKind`; otherwise paths and saves miss it.
- Turkish capitals: `İ` and `I` differ. Use `toLocaleUpperCase('tr')`, never CSS `text-transform`.
- Safari loses IndexedDB writes when a page closes; the suspend save therefore also goes to `localStorage`.
- Ctrl is never a default key: Ctrl + W closes the tab.
- Pages serves under `/zifiri/`: paths stay relative, `--base` comes from the workflow.

## Work

Branch `feat/…`, `fix/…`, `docs/…`; small Conventional Commits; squash into `main`. A push to `main` publishes.
