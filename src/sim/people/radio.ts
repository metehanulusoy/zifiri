import { angleDiff, datan2 } from '../../core/dmath.ts';
import { BEARING } from '../../data/who.ts';
import { TILE } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';
import { Bite, chalk, house, LEAVING, nameKey } from './roster.ts';

/** Whoever can sit at the radio tonight. */
const operator = (s: GameState): Person | undefined =>
  s.people.find(p => p.role === 'radio' && p.state === 'base' && p.bite !== Bite.Shut && p.region !== LEAVING);

/** The quarter that lies this way from the base. Nobody here says north, people name places. */
function quarter(sim: Sim, way: number): string {
  const { base } = sim.s;
  let best = 'station';
  let least = Infinity;
  for (const a of sim.world.areas) {
    const dx = a.x + a.w / 2 - base.x / TILE;
    const dy = a.y + a.l / 2 - base.y / TILE;
    if (Math.abs(dx) < a.w / 2 && Math.abs(dy) < a.l / 2) continue;
    const off = Math.abs(angleDiff(way, datan2(dy, dx))) + Math.sqrt(dx * dx + dy * dy) * BEARING.far;
    if (off >= least) continue;
    least = off;
    best = a.key;
  }
  return `@region.${best}`;
}

/**
 * Long before the howling starts, the operator tells where the next wave gathers. The first one is told as soon
 * as the night is planned, every other one when the wave before it is at the walls.
 */
export function listen(sim: Sim): void {
  const { s } = sim;
  const p = operator(s);
  // Whoever draws the warnings may show the next wave earlier as well.
  s.story.flags.radioHint = p ? 1 : 0;
  if (!p) return;
  const { waves } = s.night;
  const k = waves.findIndex(w => w.state === 0);
  if (k < 0 || (k > 0 && waves[k - 1].state !== 2)) return;
  const told = house(s, 'wave');
  const mark = s.day * 10 + k + 1;
  if (told >= mark) return;
  chalk(s, 'wave', mark);
  const { ways } = waves[k];
  const name = nameKey(p);
  const places = [...new Set(ways.map(way => quarter(sim, way)))];
  if (places.length > BEARING.most) {
    // From everywhere is news only once a night.
    if (told < s.day * 10) say(sim, 'people.wave.all', { name });
    else return;
  } else if (places.length === 2) {
    // At dusk nobody has come yet, so there are no next ones either.
    say(sim, k === 0 ? 'people.wave.firstTwo' : 'people.wave.two', { name, place: places[0], other: places[1] });
  } else say(sim, k === 0 ? 'people.wave.firstOne' : 'people.wave.one', { name, place: places[0] });
  sim.bus.emit(Ev.Talk, p.x, p.y, p.id);
}
