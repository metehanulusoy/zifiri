# Architecture

ZİFİRİ is one TypeScript program without runtime dependencies. This page is the map: which part does what, what the parts may know about
each other, and the conventions that keep them fitting together.

## Layers

```
data/    numbers only: weapons, zombies, recipes, nights, palette     knows nothing
core/    seeded random numbers, exact trigonometry, loop, saving       knows data
world/   map generation and the static grid                            knows data, core
sim/     the rules of the game, 60 fixed steps per second, headless     knows data, core, world
render/  software renderer and the on-canvas display                    reads sim, never writes
audio/   all sounds, made from code                                     reads sim events
input/   keyboard, mouse, gamepad, touch -> one InputFrame per step      knows app contracts
ui/      menus as HTML                                                   reads sim, sends commands
app/     starts everything and owns the running game
i18n/    texts in Turkish and English
```

`sim/` and `world/` run in Node without a page. ESLint enforces it: no DOM, no `Math.random`, no `Date`, no `Math.sin` (use
`core/dmath.ts`; engines differ in the last bits and the daily seed must give everybody the same map).

Tools run directly with `node tools/x.ts`. Node strips the types, so: **no enums, no parameter properties, no namespaces**, and every
import carries its `.ts` ending. Use `const X = { ... } as const` for enumerations.

## Units and axes

- World positions are pixels. A tile is 16, the map 256 x 256 tiles (4096 px). x runs east, y south, z up.
- Angles are radians: 0 east, positive clockwise on the map (towards south).
- Time in the simulation: `s.tick` counts steps, `s.t` counts steps since dawn (06:00) of day `s.day`. Durations inside state objects are
  in seconds; subtract `DT` per step. `sim/time.ts` translates to parts of the day and the clock.
- Quarter turns `rot`: 0 east, 1 south, 2 west, 3 north. Models face +x.

## World (`world/grid.ts`)

- `ground[tile]` material, `edgeN[tile]` / `edgeW[tile]` what stands on the northern / western border of a tile (walls, doors, windows,
  fences), `solid` 8 px cells for furniture and trees, `building[tile]` and `room[tile]` ids (0 = outside).
- An **edge key** is the tile index for north edges and `TILES + tile index` for west edges (`sim/gridmap.ts`).
- Walls are 30 px high and 6 px thick, centred on the edge. A doorway is one whole edge.
- `props` are static things with a footprint in `data/props.ts` and a model in `render/models/props.ts`. A prop with a `loot` table can be
  searched. `gifts` puts fixed items into a prop.
- `spots` are marked positions. Kinds: `start` (where the player wakes), `bunk` (first bed), `door1` (door with the first zombie behind it),
  `firstZombie`, `brokenWindow` (n = edge key), `generator`, `projector`, `chest` (starting equipment of the station), `truck`, `bike`,
  `person:cook|farmer|mechanic|doctor|marksman|radio`, `note` (n = 1..20), `book` (n = 1..3), `sample` (n = 1..3), `tower`, `labDoor`, `lab`,
  `safe`, `nest` (zombies may stand or sleep here), `aid` (open place for the aid box), `trader` (where the trader stops), `well` (clean
  water), `fish` (lake shore), `game` (forest clearing for animals), `fire` (quarter that may burn), `crow`, `paper`, `smoke`.
- After generation the world only changes through `editWorld` / `setEdgeKind`, which record the change for the save and announce it.
- A save keeps the seed, the edition of the town (`TOWN_PLAN`) and those changes, never the map itself. So the same seed and edition must
  give the same town for ever. Whatever would move a wall, a door or a cupboard gets a new edition: raise `TOWN_PLAN` and let the generator
  ask `world.plan`. The unit tests compare a hundred towns with stored digests; when they fail without a new edition, old games break.

## Simulation (`sim/`)

- `state.ts` is the whole saved game as plain data. `sim.ts` wraps it with what can be rebuilt (lookup grid, flow fields, generators).
- The game is a list of **systems** (`sim/index.ts`). A system may have `init`, `step`, reactions to events (`on`), `commands` from the
  interface and `deeds` (things the player can do near something, held with the interact key).
- Systems do not call each other. They change their own part of the state and announce it on the **bus** (`bus.ts`); others react. Shared
  helpers without state (`bag.ts`, `time.ts`, `gridmap.ts`, `collide.ts`, `light.ts`) may be used by all.
- `makeNoise` (`noise.ts`) is the only way to be loud. Damage goes through `hurtZombie`, `hurtPlayer`, `hurtStructure`, `hurtPerson`
  (`hurt.ts`).
- Randomness: `sim.rng.ai`, `.loot`, `.wave`, `.story`. Never create other generators in `step`.
- No new objects per tick in hot paths. Zombies live in typed arrays (`ZombiePool`).
- Messages for the player: `say(sim, key, args)` in `sim/say.ts`. Texts never live in the simulation, only keys.
- Questions to the player: set `s.dialog = { kind, id, options, data }`; the answer arrives as the command `answer`. The system that opened
  a dialog checks `s.dialog.kind`, acts and sets it back to null.

### Light, sight and glare

- `light.ts` answers how bright a place is: `lightAt` for the rules, `lightSeen` for whoever only looks on (pictures, bots, hints), so that
  a question cannot change the game. A lamp gives `peak * (1 - 0.85 * (distance / range)^2)`; lamps add up, fires do not.
- From 0.5 upwards the dead are slow and take more damage, below 0.15 they are fast (`LIGHT_RULE` in `data/zombies.ts`). The picture draws
  the same curve: the edge the player sees is the edge the rules use.
- `glare.ts` is the price: light over an empty yard makes the next wave bigger. With the horde at the wall light is free.

### Ways of the dead

- `flow.ts` spreads costs from a goal over the whole map. Every zombie reads the same field, so three hundred cost little more than one.
  Walls cost by their health: a crowd finds the weak spot by itself.
- `fields.ts` keeps them up to date in slices of some thousand tiles per step: to the player, to the base, to the last loud noise and to the
  trail of the player.
- What one of them does is decided in `zombie/`: `senses` (what does it notice), `steer` (where to), `crowd` (who stands in the way), `fight`
  and `special`.

### Saving

- `core/save.ts` packs the state: magic, version, content, checksum. `core/schema.ts` reads every field back with its limits, in the order
  of the state object; whatever does not fit falls back or makes the file "damaged", it never throws.
- An old save climbs one version at a time through `LIFTS`.
- `app/keeper.ts` writes at dawn and when the player asks for it. `app/suspend.ts` puts the running game aside every ten seconds and when
  the page goes away, so that closing the tab costs nothing. It is not a save to go back to: death removes it.

## Picture (`render/`)

Everything is drawn in software into a low-resolution buffer (about 480 x 270) and scaled up by a whole number.

- Models are small voxel volumes written in code (`vox.ts`), turned and flattened by `bake.ts` into sprites with colour index and height
  per pixel. Colours come only from `data/palette.ts`; shades are derived.
- View plane: `U = x cos a - y sin a`, `V = (x sin a + y cos a) * 0.72`, screen = (U, V - z). A higher z on the same screen pixel is always
  nearer, so a height test replaces sorting.
- Static scenery is cached in 128 px chunks with a base layer and an upper layer (roofs, outer walls) that dissolves when the player is
  inside. `lightmap.ts` collects light on a 4 px grid, `composite.ts` combines colour, light, fog, rain and snow per pixel.

- One frame: chunks, then everything that moves (`actors/`), then light and weather, then the figure of the player on a layer of its own that
  may stand between two pixels, then the display (`hud/`). `stage.ts` puts it together and also runs in Node: the tools draw with it.
- `app/governor.ts` watches the milliseconds and lowers the quality of light and particles before the picture stutters.

## Sound (`audio/`)

Nothing is recorded. `make-*.ts` compute every sound as numbers, a worker bakes them in the background, `bank.ts` says how often,
how loud and on which bus they play. `events-*.ts` turn events of the bus into sounds; an event without one stands in the silent list, or a
test fails. `score.ts`, `compose.ts` and `conductor.ts` make the music. Every sound that matters has words for the captions.

## Interface (`ui/`)

- `interface.ts` keeps a stack of screens. A screen is a function that gets `ui` and returns `{ el, live, frame, back, key, closed }`;
  `live` compares and updates about eight times a second. `PAUSING` lists the screens that stop the game, all others are panels over it.
- It reads `sim` and never writes: everything the player wants goes through `ui.app.send(command)`, so a recorded game stays complete.
- Every button has a `data-key`. `focus.ts` moves between them by geometry, which is how the pad and the arrow keys work on every page.
- `tests/unit/page-kit.ts` is as much of a web page as the interface needs, so whole screens are tested in Node.

## Texts (`i18n/`)

Flat keys, one file per area and language (`tr/ui.ts`, `en/ui.ts`, ...). Turkish defines the keys, English must have exactly the same;
the compiler checks it. Prefixes: `ui.` `menu.` `set.` (ui), `item.` `build.` `do.` `say.` (things), `region.` `bld.` `room.` (town),
`role.` `who.` `job.` `skill.` (people), `note.` `event.` `ending.` `quest.` `tip.` `death.` `ach.` (story), `sub.` (sound). A long text
adds `.d` to the key of its title.

## Tests and tools

`npm test` runs Vitest without a browser; `tests/helpers.ts` gives a small meadow with one house. `npm run e2e` builds the game and plays it
in Chromium, on a phone and in WebKit. Everything in `tools/` runs with plain `node`; the head of each file explains its words.

| Tool | What it answers |
|---|---|
| `sim.ts`, `goals.ts` | how often do bots of different skill live through ten nights, and are the goals of the balance met |
| `play.ts` | can the first day be played from the menu to the next morning with keys, with a pad and by touch |
| `perf.ts`, `budget.ts`, `drive.ts` | milliseconds per picture with a horde, the whole table of limits, and the truck at full speed |
| `look.ts`, `cover.ts`, `film.ts` | pictures and films of the game without a browser |
| `shot.ts`, `rooms.ts`, `sheet.ts`, `map.ts` | scenery, furniture, figures and the plan of a town |
| `audio-check.ts` | loudness, clicks and spectrograms of all sounds |
| `icons.ts`, `font.py`, `size.ts` | icons and link picture, the font with every letter in use, size of the finished game |
