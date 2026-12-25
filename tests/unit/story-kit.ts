import { HAPPENING, HAPPENINGS, type Happening } from '../../src/data/happenings.ts';
import type { ItemId } from '../../src/data/items.ts';
import { TILE, type Spot, type World } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { countIn } from '../../src/sim/bag.ts';
import { clock } from '../../src/sim/clock.ts';
import { createState, openSim, type NewGame } from '../../src/sim/create.ts';
import { fields } from '../../src/sim/fields.ts';
import { happenings } from '../../src/sim/happenings.ts';
import { entry, type Entry } from '../../src/sim/happenings/plan.ts';
import { step, wire } from '../../src/sim/index.ts';
import { Btn, idleInput, type Command, type InputFrame } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import type { GameState } from '../../src/sim/state.ts';
import { place } from '../helpers.ts';

export const SECOND = 60;

/** Something that was announced on the bus, with the tick of the day. */
export interface Seen {
  type: number;
  x: number;
  y: number;
  a: number;
  b: number;
  day: number;
  t: number;
}

/** A game in the real town, beside the bed. Every game gets a town of its own, because it changes it. */
export function inTown(
  systems: readonly System[],
  options: Partial<NewGame> = {},
  prepare: (s: GameState, world: World) => void = () => {},
): Sim {
  const seed = options.seed ?? 4;
  const world = generateTown(seed);
  wire(systems);
  const s = createState({ seed, mode: 'story', difficulty: 'normal', ...options });
  const at = spotIn(world, 'start');
  s.player.x = s.player.px = s.base.x = at.x;
  s.player.y = s.player.py = s.base.y = at.y;
  prepare(s, world);
  const sim = openSim(s, world, systems, true);
  sim.debug.god = true;
  return sim;
}

export function spotIn(w: World, kind: string, n = 0): Spot {
  const found = w.spots.filter(q => q.kind === kind)[n];
  if (!found) throw new Error(`The town has no spot ${kind} ${n}`);
  return found;
}

/** Writes the calendar by hand: only this happens on that day. */
export function only(s: GameState, day: number, ...kinds: Happening[]): void {
  for (let d = 1; d <= day + 1; d++) s.story.flags['cal.' + d] ??= 0;
  const [a, b] = kinds.map(k => HAPPENINGS.indexOf(k) + 1);
  s.story.flags['cal.' + day] = (a ?? 0) + 16 * (b ?? 0);
}

/** Runs and empties the bus after every tick, so that long runs stay small. */
export function play(
  sim: Sim,
  ticks: number,
  systems: readonly System[],
  input: Partial<InputFrame> = {},
  look: (seen: readonly Seen[]) => boolean | void = () => {},
): Seen[] {
  const { bus, s } = sim;
  const all: Seen[] = [];
  bus.clear();
  for (let i = 0; i < ticks; i++) {
    sim.input = { ...idleInput(), ...input, cmds: i === 0 ? (input.cmds ?? []) : [] };
    step(sim, systems);
    const now: Seen[] = [];
    for (let e = 0; e < bus.n; e++)
      now.push({
        type: bus.type[e],
        x: bus.x(e),
        y: bus.y(e),
        a: bus.a(e),
        b: bus.b(e),
        day: s.day,
        t: s.t,
      });
    bus.clear();
    all.push(...now);
    if (look(now) === true) break;
  }
  return all;
}

export const tell = (sim: Sim, cmd: Command, systems: readonly System[]): Seen[] =>
  play(sim, 1, systems, { cmds: [cmd] });

/** Jumps to a second of the day. */
export function skipTo(sim: Sim, second: number, day = sim.s.day): void {
  sim.s.day = day;
  sim.s.t = Math.round(second * SECOND);
}

export function put(sim: Sim, x: number, y: number): void {
  const { player: p } = sim.s;
  p.x = p.px = x;
  p.y = p.py = y;
}

/** Stands on that side of a thing from which the hands reach a deed of this kind. */
export function reach(
  sim: Sim,
  kind: string,
  at: { x: number; y: number },
  systems: readonly System[],
  gap = 16,
): void {
  for (const [dx, dy] of [
    [0, gap],
    [gap, 0],
    [0, -gap],
    [-gap, 0],
  ]) {
    put(sim, at.x + dx, at.y + dy);
    play(sim, 5, systems, { ax: -dx, ay: -dy });
    if (sim.s.player.focus?.kind === kind) return;
  }
  throw new Error(`Nothing to do here: ${kind}`);
}

/** Holds the key until the deed is done, and lets go. Whoever does that looks at what he is doing. */
export function use(sim: Sim, seconds: number, systems: readonly System[]): Seen[] {
  const { focus, x, y } = sim.s.player;
  const aim = focus ? { ax: focus.x - x, ay: focus.y - y } : {};
  const seen = play(sim, Math.round(seconds * SECOND) + 2, systems, { ...aim, buttons: Btn.Interact });
  return [...seen, ...play(sim, 1, systems, aim)];
}

/** Keys of the last lines of news. */
export const news = (sim: Sim): string[] => sim.s.news.map(n => n.key);

export const SMALL: readonly System[] = [clock, happenings];
export const HANDS: readonly System[] = [clock, interact, happenings];
/** Groups only set out from ground that hangs together with the base. */
export const GROUPS: readonly System[] = [clock, interact, fields, happenings];
export const DUSK = 390 * SECOND;

/** A generator that runs beside the bed. */
export function power(sim: Sim): void {
  const { x, y } = sim.s.base;
  place(sim, 'generator', Math.floor(x / TILE) + 2, Math.floor(y / TILE), 0, { fuel: 1e6 });
}

/** A day on which only this happens, a moment before it is announced. */
export function dayOf(kind: Happening, day: number, systems = SMALL, seed = 4): { sim: Sim; e: Entry } {
  const sim = inTown(systems, { seed, day }, s => only(s, day, kind));
  const e = entry(sim.s, kind);
  if (!e) throw new Error(`${kind} found no place`);
  sim.s.t = Math.max(1, e.at - HAPPENING[kind].lead * SECOND - 3);
  return { sim, e };
}

/** Runs until the entry has reached a stage. */
export function until(sim: Sim, e: Entry, stage: number, systems = SMALL, most = 200 * SECOND): Seen[] {
  return play(sim, most, systems, {}, () => e.state >= stage);
}

/** How much of a thing the player holds or has at his feet. */
export const items = (sim: Sim, id: ItemId): number =>
  countIn(sim.s.player.slots, id) +
  countIn(
    sim.s.drops.map(d => d.stack),
    id,
  );
