import { achievements } from './achievements.ts';
import { animals } from './animals.ts';
import { breach } from './breach.ts';
import { build } from './build.ts';
import { clock } from './clock.ts';
import { combat } from './combat.ts';
import { craft } from './craft.ts';
import { death } from './death.ts';
import { director } from './director.ts';
import { doors } from './doors.ts';
import { ease } from './ease.ts';
import { fields } from './fields.ts';
import { glare } from './glare.ts';
import { happenings } from './happenings.ts';
import { home } from './home.ts';
import type { Command } from './input.ts';
import { collectDeeds, interact } from './interact.ts';
import { items } from './items.ts';
import { loot } from './loot.ts';
import { nature } from './nature.ts';
import { needs } from './needs.ts';
import { noise } from './noise.ts';
import { people } from './people.ts';
import { player } from './player.ts';
import { population } from './population.ts';
import { power } from './power.ts';
import { quest } from './quest.ts';
import { shots } from './shots.ts';
import type { Sim, System } from './sim.ts';
import { skills } from './skills.ts';
import { sky } from './sky.ts';
import type { GameState } from './state.ts';
import { DT } from './time.ts';
import { traps } from './traps.ts';
import { vehicle } from './vehicle.ts';
import { waves } from './waves.ts';
import { zombies } from './zombies.ts';

/**
 * Order matters: time first, then what the player does, then the world's answer.
 * Every system lives in its own file and may only talk to the others through the bus.
 */
export const SYSTEMS: readonly System[] = [
  ease,
  clock,
  sky,
  player,
  needs,
  interact,
  items,
  doors,
  loot,
  craft,
  build,
  power,
  home,
  vehicle,
  nature,
  animals,
  combat,
  shots,
  fields,
  zombies,
  traps,
  people,
  skills,
  noise,
  population,
  director,
  glare,
  waves,
  breach,
  happenings,
  quest,
  death,
  // Counts what happened in this tick, so it comes last.
  achievements,
];

type AnyHandler = (sim: Sim, cmd: Command) => void;
type Reaction = (sim: Sim, e: number) => void;

const reactions: Reaction[][] = Array.from({ length: 256 }, () => []);
const orders = new Map<string, AnyHandler[]>();

/** Fills the lookup tables; runs once when the module loads and again in tests with their own list. */
export function wire(systems: readonly System[]): void {
  for (const r of reactions) r.length = 0;
  orders.clear();
  for (const sys of systems) {
    for (const [code, fn] of Object.entries(sys.on ?? {})) reactions[Number(code)].push(fn as Reaction);
    for (const [type, fn] of Object.entries(sys.commands ?? {}))
      orders.set(type, [...(orders.get(type) ?? []), fn as AnyHandler]);
  }
  collectDeeds(systems);
}
wire(SYSTEMS);

/** Lets the systems answer everything that is new on the bus, including what they cause themselves. */
function settleEvents(sim: Sim): void {
  const { bus } = sim;
  while (bus.done < bus.n) {
    const e = bus.done++;
    for (const r of reactions[bus.type[e]]) r(sim, e);
  }
}

/** Keeps the positions of the last step, so the picture can glide between two steps. */
function remember(s: GameState): void {
  const { player: p, zombies: z } = s;
  p.px = p.x;
  p.py = p.y;
  for (let i = 0; i < z.n; i++) {
    z.px[i] = z.x[i];
    z.py[i] = z.y[i];
  }
  for (const list of [s.shots, s.people, s.vehicles])
    for (const o of list) {
      o.px = o.x;
      o.py = o.y;
    }
}

/** Carries out orders. On its own only for those that take no time, while the game stands still. */
export function obey(sim: Sim, cmds: readonly Command[]): void {
  for (const cmd of cmds) for (const h of orders.get(cmd.type) ?? []) h(sim, cmd);
}

/** One sixtieth of a second. The bus keeps growing until its reader clears it. */
export function step(sim: Sim, systems: readonly System[] = SYSTEMS): void {
  const { s, input } = sim;
  if (s.over !== '') return;
  s.tick++;
  remember(s);
  sim.pressed = input.buttons & ~sim.held;
  sim.held = input.buttons;
  if (sim.later.length > 0) obey(sim, sim.later.splice(0));
  obey(sim, input.cmds);
  settleEvents(sim);
  for (const sys of systems) {
    if (!sys.step) continue;
    sys.step(sim);
    settleEvents(sim);
  }
}

export { DT };
