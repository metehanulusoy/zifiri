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
- Edition 2 has a laboratory and a room without a window in the tea factory, and granaries that can be searched. Ask `lootOf(world, kind)`
  in `rooms/spots.ts` what a piece of furniture holds, not `data/props.ts`: in edition 1 the granaries stay shut.
- Houses: `rooms/programs.ts` says which rooms a building needs, `rooms/plan.ts` cuts the floor into them, `rooms/doors.ts` links them,
  `rooms/works.ts` and its neighbours put in the furniture, `town/gifts.ts` adds the sure finds.

## Simulation (`sim/`)

- `state.ts` is the whole saved game as plain data. `sim.ts` wraps it with what can be rebuilt (lookup grid, flow fields, generators).
- The game is a list of **systems** (`sim/index.ts`). A system may have `init`, `step`, reactions to events (`on`), `commands` from the
  interface and `deeds` (things the player can do near something, held with the interact key).
- Systems do not call each other. They change their own part of the state and announce it on the **bus** (`bus.ts`); others react. Shared
  helpers without state (`bag.ts`, `time.ts`, `gridmap.ts`, `collide.ts`, `light.ts`) may be used by all.
- `Who` in `gridmap.ts` says who wants to pass an edge: `Friend` (the player and his people), `Zombie`, `Crawler`, `Wheels` (own gates and
  broken panes are open to them).
- `collide.ts` pushes circles out of walls, furniture and structures, first from the faces, then from the corners. The seam between two
  pieces of a wall is no corner, or a body pressed into a narrow gap would never get out. `vehicle/wedge.ts` frees a truck held by trees.
- `ease.ts` is the only place where the difficulty of a running game changes, as a command like any other.
- `population.ts` keeps the quarters far away as numbers and gives bodies to those in reach. On a stage that is too small for all, every
  quarter gets the same share and at most `POPULATION.most` of the places, so that a night always finds room for its horde.
- `makeNoise` (`noise.ts`) is the only way to be loud. Damage goes through `hurtZombie`, `hurtPlayer`, `hurtStructure`, `hurtPerson`
  (`hurt.ts`).
- Randomness: `sim.rng.ai`, `.loot`, `.wave`, `.story`. Never create other generators in `step`.
- No new objects per tick in hot paths. Zombies live in typed arrays (`ZombiePool`).
- Messages for the player: `say(sim, key, args)` in `sim/say.ts`. Texts never live in the simulation, only keys. `sayRarely` is for small
  things that keep happening, at most once in 75 seconds each.
- `breach.ts` names the holes in the outer wall of the base and tells of each once, and again in the pause between two waves. `sight.ts`
  tells how much of the ground before a turret is lit; it only reads.
- `zombie/racket.ts` knows what hums, rings or shines, and lets whoever was called by it strike it. The goal of a zombie at or below
  -60000 stands for a vehicle (`carGoal`, `carOf` in `zombie/steer.ts`), above that for a structure.
- `people/ground.ts` tells which ground is foul: acid, fire and gobs about to land, under the feet of the player's people and on their way.
- `data/pack.ts` holds the shape of the eighth night: `waves.ts` plans it, `zombie/horde.ts` lets the pack wait at the edge of the light.
- Questions to the player: set `s.dialog = { kind, id, options, data }`; the answer arrives as the command `answer`. The system that opened
  a dialog checks `s.dialog.kind`, acts and sets it back to null.
- What the interact key does is found in `reach.ts` and `interact.ts`: every deed near the player is asked for its label, then the thing he
  looks at wins, then the more urgent one. A label from `REASONS` says why something is not possible and gets no key beside it. A deed that
  names a flag in `keeps` goes on where a blow broke it off.
- `economy/hand.ts` is the only place that changes what the player holds, `economy/larder.ts` names the food of a house without a new field
  in the save.

### Story (`sim/quest/`)

- `steps.ts` is the list of goals: when one is skipped, when it is done, where its star stands. `sim/quest.ts` leads the first day from one to
  the next (`firstDay`); those of the story stand side by side, and the command `goal` puts one of them in front (`follow`).
- `view.ts` turns the goals into what the display and the notebook show and says which others are open. `only.ts` knows where a thing lies of
  which there is only one, `chain.ts` names what led to a death.
- `evening.ts` works out what is still to do before the first night. It looks at what stands now and keeps nothing, so it does not matter
  who did the work.
- `lessons.ts` teaches what the goals do not say (`data/lessons.ts`): each once, at the first moment in which it helps, never two at a time.
- `notes.ts` owns the papers, `radio.ts` and `tower.ts` the voices, `plant.ts` the switch of the whole town. `endings.ts` has the ways out and
  tells when one of them has closed (`closedWays`).
- Small numbers of the story live in `s.story.flags` and need no new version of the save. `camp` holds the tile where a called group waits,
  counted from 1, only until it arrives.

### Light, sight and glare

- `light.ts` answers how bright a place is: `lightAt` for the rules, `lightSeen` for whoever only looks on (pictures, bots, hints), so that
  a question cannot change the game. A lamp gives `peak * (1 - 0.85 * (distance / range)^2)`; lamps add up, fires do not.
- From 0.5 upwards the dead are slow and take more damage, below 0.15 they are fast (`LIGHT_RULE` in `data/zombies.ts`). The picture draws
  the same curve: the edge the player sees is the edge the rules use.
- `glare.ts` is the price: light over an empty yard makes the next wave bigger. With the horde at the wall light is free.

### Ways of the dead

- `flow.ts` spreads costs from a goal over the whole map. Every zombie reads the same field, so three hundred cost little more than one.
  Walls cost by their health: a crowd finds the weak spot by itself.
- `fields.ts` keeps them up to date in slices of some thousand tiles per step: to the player, to the base and to the last loud noise. The
  fourth one (`flow.trail`) is only aimed when somebody needs it: at night by the hunters to the trail of the player, by day by
  `director.ts` to the place that has called a group.
- A gap too narrow for a body costs thirty tiles (`pinch` in `flow.ts`), so nobody is led into it while there is another way.
- What one of them does is decided in `zombie/`: `senses` (what does it notice), `steer` (where to), `crowd` (who stands in the way), `fight`,
  `special` and `horde` (how a wave gathers in the dark around the base and how its hunters follow `night.trail`). A new way for the player to
  give himself away calls `leaveTrail`.
- `director.ts` chooses the camp of a called group before the scream and keeps it only while the game runs; a game that is loaded in between
  looks for a new one.

### Saving

- `core/save.ts` packs the state: magic, version, content, checksum. `core/schema.ts` reads every field back with its limits, in the order
  of the state object; whatever does not fit falls back or makes the file "damaged", it never throws.
- An old save climbs one version at a time through `LIFTS`.
- `app/keeper.ts` writes at dawn and when the player asks for it. `app/suspend.ts` puts the running game aside every ten seconds and when
  the page goes away, so that closing the tab costs nothing. It is not a save to go back to: death removes it.
- `app/open.ts` opens new, saved and continued games. `onward` turns an ending into an endless game, which is then opened like a saved one, so
  that every system starts afresh.
- `app/claim.ts`: a game goes on in the tab that opened it last. The other one goes to its menu, or it would write older moments over newer.

## Picture (`render/`)

Everything is drawn in software into a low-resolution buffer (about 480 x 270) and scaled up by a whole number.

- Models are small voxel volumes written in code (`vox.ts`), turned and flattened by `bake.ts` into sprites with colour index and height
  per pixel. Colours come only from `data/palette.ts`; shades are derived.
- View plane: `U = x cos a - y sin a`, `V = (x sin a + y cos a) * 0.72`, screen = (U, V - z). A higher z on the same screen pixel is always
  nearer, so a height test replaces sorting.
- Static scenery is cached in 128 px chunks with a base layer and an upper layer (roofs, outer walls) that dissolves when the player is
  inside. `builder.ts` draws the chunks of the next side in small steps while the camera stands still, so that turning it costs nothing.
  `lightmap.ts` collects light on a 4 px grid, `composite.ts` combines colour, light, fog, rain and snow per pixel, `water.ts` knows
  shores and waves, `boards.ts` writes the sign boards so that no letter loses a column.
- The old side of the scenery stays in the picture until the new one is ready, 0.8 seconds at the most. `scenery.ts` keeps up to 200
  finished chunks of all eight sides; those nobody has looked at for the longest time go first.
- `flares.ts` counts everything that lights up all of a sudden, two flashes in 1.05 seconds at the most. Whatever is new and flashes has to
  ask it first (`ask`, `blink`).
- `fx/prints.ts` keeps prints and wheel tracks in the snow in world coordinates and presses them into the ground of every finished picture.
  `fx/blows.ts` works out from which side a blow came that nobody could see. The Shepherd of the ninth night (`sim/happenings/omen.ts`) is
  no body in the pool: the picture reads him through `omenOf(sim)`.
- `actors/behind.ts` draws a flat shape of whoever a roof, a wall or a tree hides. It only looks up how much is hidden; who may be shown is
  decided by `horde.ts`, `stage.ts` and `actors/things.ts`.
- `mood.ts` `shine` is the daylight for the eye and follows the clock, `daylight` in `sim/time.ts` is the rule.
- `size.ts` works out how many pixels the picture and the display get from the window, its dots and the chosen size of the text.
- The display is drawn, news and captions are HTML over it. `hud/places.ts` works out the boxes where words have room beside the bars, the
  thumbs and the player. `ui/messages.ts` fills them and tells which it uses; the goal, the star and the prompts then give way.
- `Perch` in the same file moves words that belong to something in the world out of everybody's way, `freeMiddle` is the middle of what the
  thumbs leave free: there stands the player on a phone held sideways. `hud/edges.ts` puts the signs of the rim over everything else.
- `hud/morning.ts` writes for seven seconds which night has been held. The goal stands back for it.
- `hud/bars.ts` has health, breath and the signs of need, `hud/art.ts` their small pictures. `hud/way.ts` looks for the next door on the way
  to the goal, so that the star hangs over it. `threshold.ts` marks the corners of the door or window in reach.
- One frame: chunks, then everything that moves (`actors/`), then light and weather, then the figure of the player on a layer of its own that
  may stand between two pixels, then the display (`hud/`). `stage.ts` puts it together and also runs in Node: the tools draw with it.
- `app/governor.ts` watches the milliseconds and lowers the quality of light and particles before the picture stutters.
- The bus is emptied after every picture, not after every step: whoever reacts to events in the picture or the sound gets all of them once.

## Sound (`audio/`)

Nothing is recorded. `make-*.ts` compute every sound as numbers, a worker bakes them in the background, `bank.ts` says how often,
how loud and on which bus they play. `events-*.ts` turn events of the bus into sounds; an event without one stands in the silent list, or a
test fails. `score.ts`, `compose.ts` and `conductor.ts` make the music. Every sound that matters has words for the captions:
`captions.ts` keeps a line for each source and moves it along, `ui/captions.ts` only draws them.

## Interface (`ui/`)

- `interface.ts` keeps a stack of screens. A screen is a function that gets `ui` and returns `{ el, live, frame, back, key, closed }`;
  `live` compares and updates about eight times a second. `PAUSING` lists the screens that stop the game, all others are panels over it.
- It reads `sim` and never writes: everything the player wants goes through `ui.app.send(command)`, so a recorded game stays complete.
  Commands are carried out by the next step. Only a change of the difficulty is done at once, because it is made while the game stands still.
- `ring.ts` names the pages between LB and RB while a pad is used.
- Every button has a `data-key`. `focus.ts` moves between them by geometry, which is how the pad and the arrow keys work on every page.
- `more.ts` marks every list that goes on below its lower edge (class `more`); `base.css` lets it fade there with the tile `--fade`
  from `ui/art/patterns.ts`.
- The style sheets measure columns of words in `--fp` (a dot of the typeface), drawings in `--px`; `--g` grows with the size of the text.
  `left.css` comes last and repeats the layouts of bag, plan and map for the left hand: a change to one of these needs its twin there.
- `auto.ts` decides which page opens by itself. Such a page waits for a quiet moment (`CARDS.quiet`) and sleeps until the hand has come to
  rest (`REST` in `interface.ts`). `Alarm` in the same file puts the map and the notebook away when somebody hunts the reader.
- `tests/unit/page-kit.ts` is as much of a web page as the interface needs, so whole screens are tested in Node.

`public/boot.js` runs before everything else. It asks once more for a file that did not arrive and says what to do when it stays away.

## Hands (`input/`)

- `names.ts` names every control on the device in the hand (`nameFor`). Hints, prompts and the notebook take their caps from there; a text
  never names a key itself. On glass a hint may have words of its own, under the same key with `.touch`.
- `layout.ts` places the sticks and buttons, `thumbRoom()` in `view.ts` tells the display how much room the thumbs need.
- `thin.ts` lets the picture through where one of the dead stands under a control of a phone lying down.
- `app/placer.ts` holds the structure in the hand. With a mouse it stands where the pointer is and a wall jumps into the hole beside it,
  without one a wall looks for the hole in front of the player.
- `scene.ts` reads what the hands are for at the moment. `thumbs.ts` gives the buttons their meaning from it and lets them sleep for a
  moment after it has changed.

## Texts (`i18n/`)

Flat keys, one file per area and language (`tr/ui.ts`, `en/ui.ts`, ...). Turkish defines the keys, English must have exactly the same;
the compiler checks it. Prefixes: `ui.` `menu.` `set.` (ui), `item.` `build.` `do.` `say.` (things), `region.` `bld.` `room.` (town),
`ui.power.` (fuse board, in `ui-power.ts`), `role.` `who.` `job.` `skill.` (people), `note.` `event.` `ending.` `quest.` `tip.` `death.` `ach.` (story), `sub.` (sound). A long text
adds `.d` to the key of its title.

## Tests and tools

`npm test` runs Vitest without a browser; `tests/helpers.ts` gives a small meadow with one house. `npm run e2e` builds the game and plays it
in Chromium, on a phone and in WebKit, on GitHub in Firefox as well (`FIREFOX=1` does it here). Everything in `tools/` runs with plain `node`; the head of each file explains its words.

| Tool | What it answers |
|---|---|
| `sim.ts`, `goals.ts` | how often do bots of different skill live through ten nights, and are the goals of the balance met |
| `play.ts` | can the first day be played from the menu to the next morning with keys, with a pad and by touch |
| `story.ts` | can the rest of the story be played with real keys: truck, rescue, tower, samples, laboratory, the four endings, the last night once more, the endless mode |
| `towns.ts` | are a hundred towns still what `tests/towns.json` says, in Node and in every browser |
| `perf.ts`, `budget.ts`, `drive.ts` | milliseconds per picture with a horde, the whole table of limits, and the truck at full speed |
| `look.ts`, `cover.ts`, `film.ts` | pictures and films of the game without a browser |
| `shot.ts`, `rooms.ts`, `sheet.ts`, `map.ts` | scenery, furniture, figures and the plan of a town |
| `audio-check.ts` | loudness, clicks and spectrograms of all sounds |
| `icons.ts`, `font.py`, `size.ts` | icons and link picture, the font with every letter in use, size of the finished game |

The player of `sim.ts` lives in `tools/bot/`. `skill.ts` says how well he aims and how fast he thinks, `brain.ts` decides, `ground.ts`,
`harm.ts` and `feet.ts` find the way around walls, fire and acid, `roll.ts` and `bottle.ts` get him out of a corner, `lamps.ts` has the
hand on the master switch. He presses the same buttons as a person.
