import { SEARCH } from '../../data/loot.ts';
import type { Prop, World } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { tileOf, touchPoint } from '../happenings/place.ts';
import { withinReach } from '../interact.ts';
import { say } from '../say.ts';
import type { Deed } from '../sim.ts';
import { possibleEndings } from './endings.ts';

/** The board over the door of the hydro plant. */
const BOARD = 'SU SANTRALİ';

const switches = new WeakMap<World, number>();

/** The switch of the whole town: the console in the hall of the turbine, as the number of its prop. -1 without a plant. */
export function townSwitch(w: World): number {
  const known = switches.get(w);
  if (known !== undefined) return known;
  const plant = w.buildings.find(b => b.signs.some(q => q.text === BOARD))?.id;
  const inside = w.props.filter(p => p.building === plant);
  const roomOf = (p: Prop | undefined): number => (p ? w.room[tileOf(p.x, p.y)] : 0);
  const hall = roomOf(inside.find(p => p.kind === 'turbine'));
  const consoles = inside.filter(p => p.kind === 'console');
  const found = consoles.find(p => roomOf(p) === hall) ?? consoles[0];
  const at = found ? w.props.indexOf(found) : -1;
  switches.set(w, at);
  return at;
}

/** Everybody who has read the notes of the plant wants to try it. It answers why it stays down. */
export const plantDeed: Deed = {
  kind: 'plant',
  find(sim, x, y) {
    const { s, world } = sim;
    const i = townSwitch(world);
    const at = world.props[i];
    if (!at || Math.abs(at.x - x) > 64 || Math.abs(at.y - y) > 64) return null;
    // Not through the wall of the room behind it.
    if (world.room[tileOf(x, y)] !== world.room[tileOf(at.x, at.y)]) return null;
    const q = touchPoint(world, i, x, y);
    if (!withinReach(sim, q.x, q.y, SEARCH.reach)) return null;
    // Tried once a day, it lets the hands go on to what lies in the console.
    const rank = s.story.flags.plant === s.day ? 4 : 1;
    return { kind: 'plant', id: i, x: q.x, y: q.y, label: 'event.do.plant', arg: '', hold: 0, rank };
  },
  done(sim, id) {
    const { s, world } = sim;
    const at = world.props[id];
    if (!at) return;
    s.story.flags.plant = s.day;
    sim.bus.emit(Ev.LightSwitch, at.x, at.y, 0, 1);
    const enough = s.mode !== 'endless' && possibleEndings(s).includes('stay');
    say(sim, enough ? 'event.plant.ready' : 'event.plant.alone');
  },
};
