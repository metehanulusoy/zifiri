import { LAB, TOWER } from '../../data/happenings.ts';
import type { ItemId } from '../../data/items.ts';
import { TICKS } from '../../data/game.ts';
import { POPULATION } from '../../data/regions.ts';
import { Edge } from '../../world/grid.ts';
import { canPay, countIn, makeStack, pay, takeFrom } from '../bag.ts';
import { Ev } from '../bus.ts';
import { handOver } from '../economy/drops.ts';
import { edgeKind, setEdgeKind } from '../gridmap.ts';
import { spotsOf } from '../happenings/place.ts';
import { withinReach } from '../interact.ts';
import { From, makeNoise } from '../noise.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { GameState, Slots } from '../state.ts';

export const SAMPLES = ['sample1', 'sample2', 'sample3'] as const satisfies readonly ItemId[];

/** How many of the three have been found and not been lost again. */
export const samplesFound = (s: GameState): number => SAMPLES.filter(id => s.story.flags[id]).length;

/** Work that can be heard: once a second by everybody around, twice by the player. */
function hammer(sim: Sim, noise: number): boolean {
  const { player: p, tick } = sim.s;
  if (tick % TICKS === 0) makeNoise(sim, p.x, p.y, noise, From.Work);
  if (tick % (TICKS / 2) === 0) sim.bus.emit(Ev.Repairing, p.x, p.y);
  return true;
}

export const towerDeed: Deed = {
  kind: 'tower',
  find(sim, _x, _y, reach) {
    const { s, world } = sim;
    const at = spotsOf(world, 'tower')[0];
    if (!at || s.story.flags.tower || !withinReach(sim, at.x, at.y, reach + 8)) return null;
    const ok = canPay(s, TOWER.cost);
    const label = ok ? 'event.do.tower' : 'event.do.towerNeed';
    return { kind: 'tower', id: 0, x: at.x, y: at.y, label, arg: '', hold: ok ? TOWER.hold : 0, rank: 1 };
  },
  during: sim => hammer(sim, TOWER.noise),
  done(sim) {
    const { s } = sim;
    if (s.story.flags.tower) return;
    if (!canPay(s, TOWER.cost)) {
      say(sim, 'event.do.towerNeed');
      return;
    }
    pay(s, TOWER.cost);
    s.story.flags.tower = 1;
    tally(sim, 'tower');
    say(sim, 'event.tower.done');
    sim.bus.emit(Ev.Radio, s.player.x, s.player.y);
  },
};

export const sampleDeed: Deed = {
  kind: 'sample',
  find(sim, _x, _y, reach) {
    const { s, world } = sim;
    for (const q of spotsOf(world, 'sample')) {
      if (s.story.flags['sample' + q.n] || !withinReach(sim, q.x, q.y, reach)) continue;
      const { x, y, n } = q;
      return { kind: 'sample', id: n, x, y, label: 'event.do.sample', arg: '', hold: LAB.sampleHold, rank: 1 };
    }
    return null;
  },
  done(sim, id) {
    const { flags } = sim.s.story;
    const item = SAMPLES[id - 1];
    if (!item || flags[item]) return;
    flags[item] = 1;
    handOver(sim, makeStack(item));
    say(sim, 'event.sample.got', { n: samplesFound(sim.s) });
  },
};

export const labDeed: Deed = {
  kind: 'lab',
  find(sim, _x, _y, reach) {
    const { s, world } = sim;
    const at = spotsOf(world, 'lab')[0];
    if (!at || s.story.flags.antidote || !withinReach(sim, at.x, at.y, reach + 4)) return null;
    const ok = SAMPLES.every(id => countIn(s.player.slots, id) > 0);
    const label = ok ? 'event.do.lab' : 'event.do.labNeed';
    // Below a cupboard that can be searched there, so that both stay within reach.
    const rank = ok ? 1 : 4;
    return { kind: 'lab', id: 0, x: at.x, y: at.y, label, arg: '', hold: ok ? LAB.hold : 0, rank };
  },
  during: sim => hammer(sim, LAB.noise),
  done(sim) {
    const { s } = sim;
    const { slots } = s.player;
    if (s.story.flags.antidote) return;
    if (!SAMPLES.every(id => countIn(slots, id) > 0)) {
      say(sim, 'event.do.labNeed');
      return;
    }
    for (const id of SAMPLES) takeFrom(slots, id, 1);
    s.story.flags.antidote = 1;
    handOver(sim, makeStack('cure'));
    tally(sim, 'cure');
    say(sim, 'event.lab.done');
  },
};

/** Its lock runs on a battery that lasts eight days. */
export function openLab(sim: Sim): void {
  const { s, world } = sim;
  if (s.day < POPULATION.labOpens || s.story.flags.labOpen) return;
  s.story.flags.labOpen = 1;
  for (const q of spotsOf(world, 'labDoor')) {
    const kind = edgeKind(world, q.n);
    if (kind === Edge.Bars || kind === Edge.DoorLocked) setEdgeKind(sim, q.n, Edge.Door);
  }
  if (spotsOf(world, 'labDoor').length > 0) say(sim, 'event.lab.open');
}

/** A sample that went lost with a bag nobody can find again stands in its place the next morning. */
export function mindSamples(sim: Sim): void {
  const { s } = sim;
  if (s.story.flags.antidote) return;
  const places: Slots[] = [s.player.slots, s.drops.map(d => d.stack)];
  for (const st of s.structures) if (st?.store) places.push(st.store);
  for (const v of s.vehicles) places.push(v.store);
  for (const b of s.boxes.values()) places.push(b.items);
  for (const r of s.relics) places.push(r.slots);
  for (const id of SAMPLES)
    if (s.story.flags[id] && !places.some(slots => countIn(slots, id) > 0)) delete s.story.flags[id];
}
