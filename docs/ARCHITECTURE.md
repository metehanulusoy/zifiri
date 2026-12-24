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

## Picture (`render/`)

Everything is drawn in software into a low-resolution buffer (about 480 x 270) and scaled up by a whole number.

- Models are small voxel volumes written in code (`vox.ts`), turned and flattened by `bake.ts` into sprites with colour index and height
  per pixel. Colours come only from `data/palette.ts`; shades are derived.
- View plane: `U = x cos a - y sin a`, `V = (x sin a + y cos a) * 0.72`, screen = (U, V - z). A higher z on the same screen pixel is always
  nearer, so a height test replaces sorting.
- Static scenery is cached in 128 px chunks with a base layer and an upper layer (roofs, outer walls) that dissolves when the player is
  inside. `lightmap.ts` collects light on a 4 px grid, `composite.ts` combines colour, light, fog, rain and snow per pixel.

## Texts (`i18n/`)

Flat keys, one file per area and language (`tr/ui.ts`, `en/ui.ts`, ...). Turkish defines the keys, English must have exactly the same;
the compiler checks it. Prefixes: `ui.` `menu.` `set.` (ui), `item.` `build.` `do.` `say.` (things), `region.` `bld.` `room.` (town),
`role.` `who.` `job.` `skill.` (people), `note.` `event.` `ending.` `quest.` `tip.` `death.` `ach.` (story), `sub.` (sound). A long text
adds `.d` to the key of its title.

## Tests

`npm test` runs Vitest without a browser; `tests/helpers.ts` gives a small meadow with one house. `npm run e2e` plays the built game in a
browser. `npm run sim` lets bots play ten nights many times.
