import { FISHING, WATER } from '../../data/nature.ts';
import { ITEMS } from '../../data/items.ts';
import { PLAYER } from '../../data/player.ts';
import { Ground, MAP, TILE, type World } from '../../world/grid.ts';
import { countIn, makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { handOver } from '../economy/drops.ts';
import { receive } from '../economy/slots.ts';
import { withinReach } from '../interact.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { hand, handOn, handReaches, watchHands, watchWork } from './hand.ts';
import { mark, timesToday } from './marks.ts';

/** A place that gives clean water: a prop, or a marked spot without one. */
interface Source {
  x: number;
  y: number;
  prop: number;
  perDay: number;
}
/** A place to fish and where the float lies. */
interface Pool {
  x: number;
  y: number;
  floatX: number;
  floatY: number;
}
interface Places {
  sources: Source[];
  pools: Pool[];
}

const known = new WeakMap<World, Places>();

/** Where the float lands: towards the middle of all water around, as far out as there is water. */
function floatFor(w: World, x: number, y: number): Pool {
  let sx = 0;
  let sy = 0;
  let n = 0;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  for (let j = Math.max(0, ty - 3); j <= Math.min(MAP - 1, ty + 3); j++)
    for (let i = Math.max(0, tx - 3); i <= Math.min(MAP - 1, tx + 3); i++)
      if (w.ground[j * MAP + i] === Ground.Water) {
        sx += (i + 0.5) * TILE - x;
        sy += (j + 0.5) * TILE - y;
        n++;
      }
  const l = Math.sqrt(sx * sx + sy * sy);
  if (n === 0 || l < 1) return { x, y, floatX: x, floatY: y };
  let far: number = FISHING.cast;
  const wet = (d: number): boolean =>
    w.ground[Math.floor((y + (sy / l) * d) / TILE) * MAP + Math.floor((x + (sx / l) * d) / TILE)] === Ground.Water;
  while (far > FISHING.castLeast && !(wet(far) && wet(far + 6))) far -= 4;
  return { x, y, floatX: x + (sx / l) * far, floatY: y + (sy / l) * far };
}

/** All wells, springs and fishing places, looked up once per world. */
export function placesOf(w: World): Places {
  let p = known.get(w);
  if (p) return p;
  const sources: Source[] = [];
  w.props.forEach((q, i) => {
    if (q.kind === 'well' || q.kind === 'spring') sources.push({ x: q.x, y: q.y, prop: i, perDay: WATER[q.kind] });
  });
  for (const q of w.spots)
    if (q.kind === 'well' && !sources.some(o => (o.x - q.x) ** 2 + (o.y - q.y) ** 2 < 48 * 48))
      sources.push({ x: q.x, y: q.y, prop: -1, perDay: WATER.well });
  p = { sources, pools: w.spots.filter(q => q.kind === 'fish').map(q => floatFor(w, q.x, q.y)) };
  known.set(w, p);
  return p;
}

/** Id of the water deed at an open bank; wells and springs use their place in the list. */
const BANK = -1;

/** Nearest open water, result in `hand`. */
function nearestWater(w: World, x: number, y: number, r: number): boolean {
  hand.d = r;
  for (let ty = Math.max(0, Math.floor((y - r) / TILE)); ty <= Math.min(MAP - 1, Math.floor((y + r) / TILE)); ty++)
    for (
      let tx = Math.max(0, Math.floor((x - r) / TILE));
      tx <= Math.min(MAP - 1, Math.floor((x + r) / TILE));
      tx++
    ) {
      if (w.ground[ty * MAP + tx] !== Ground.Water) continue;
      const qx = Math.max(tx * TILE + 3, Math.min(tx * TILE + 13, x));
      const qy = Math.max(ty * TILE + 3, Math.min(ty * TILE + 13, y));
      const d = Math.sqrt((qx - x) ** 2 + (qy - y) ** 2);
      if (d >= hand.d) continue;
      hand.x = qx;
      hand.y = qy;
      hand.d = d;
    }
  return hand.d < r;
}

export const water: Deed = {
  kind: 'water',
  find(sim, x, y) {
    const { s, world } = sim;
    const at = (id: number, rank: number): ReturnType<Deed['find']> => {
      if (!handReaches(sim)) return null;
      return { kind: 'water', id, x: hand.x, y: hand.y, label: 'act.water', arg: '', hold: WATER.time, rank };
    };
    const { sources } = placesOf(world);
    for (let i = 0; i < sources.length; i++) {
      const o = sources[i];
      if (o.prop >= 0) handOn(world, o.prop, x, y);
      else {
        hand.x = o.x;
        hand.y = o.y;
        hand.d = Math.sqrt((o.x - x) ** 2 + (o.y - y) ** 2);
      }
      if (hand.d < WATER.reach && timesToday(s, `well${i}`) < o.perDay) return at(i, 4.6);
    }
    if (timesToday(s, 'bank') >= WATER.shore || !nearestWater(world, x, y, WATER.reach)) return null;
    return at(BANK, 5.8);
  },
  during: watchHands,
  done(sim, id) {
    const { s } = sim;
    const { player: p } = s;
    if (receive(sim, makeStack('water')) > 0) {
      // No room for a bottle: then at least a good swig.
      if (p.water > 95) {
        say(sim, 'say.bagFull');
        return;
      }
      p.water = Math.min(100, p.water + ITEMS.water.water!);
      sim.bus.emit(Ev.Ate, p.x, p.y, 1);
    }
    tally(sim, 'water');
    if (id === BANK) {
      if (mark(s, 'bank') >= WATER.shore) say(sim, 'say.bankMuddy');
    } else if (mark(s, `well${id}`) >= placesOf(sim.world).sources[id].perDay) say(sim, 'say.wellLow');
  },
};

export const fish: Deed = {
  kind: 'fish',
  find(sim, x, y) {
    const { s, world } = sim;
    const { pools } = placesOf(world);
    if (pools.length === 0 || countIn(s.player.slots, 'rod') === 0) return null;
    for (let i = 0; i < pools.length; i++) {
      const q = pools[i];
      if ((q.x - x) ** 2 + (q.y - y) ** 2 > PLAYER.reach * PLAYER.reach) continue;
      if (timesToday(s, `fish${i}`) >= FISHING.perDay || !withinReach(sim, q.x, q.y)) continue;
      return { kind: 'fish', id: i, x: q.x, y: q.y, label: 'act.fish', arg: '', hold: FISHING.time, rank: 4.4 };
    }
    return null;
  },
  during(sim, id) {
    const { floatX, floatY } = placesOf(sim.world).pools[id];
    return watchWork(sim, floatX, floatY);
  },
  done(sim, id) {
    const { s } = sim;
    const { table } = FISHING;
    let left = sim.rng.loot.float() * table.reduce((a, b) => a + b.weight, 0);
    const got = table.find(e => (left -= e.weight) < 0) ?? table[0];
    if (got.item) handOver(sim, makeStack(got.item, got.n));
    if (got.what === 'fish' || got.what === 'big') tally(sim, 'fish');
    say(sim, `say.fish.${got.what}`);
    if (mark(s, `fish${id}`) >= FISHING.perDay) say(sim, 'say.fishGone');
  },
};

/** The float while the player fishes, for the picture: it dips when something bites. Null at other times. */
export function floatOf(sim: Sim): { x: number; y: number; bite: boolean } | null {
  const a = sim.s.player.action;
  const q = a?.kind === 'deed:fish' ? placesOf(sim.world).pools[a.id] : undefined;
  return a && q ? { x: q.floatX, y: q.floatY, bite: a.total - a.t < FISHING.bite } : null;
}

/** Tells somebody without a rod, once, what the bank is good for. */
export function hintAtPools(sim: Sim): void {
  const { s, world } = sim;
  const { player: p } = s;
  if (s.story.flags.rodTip || p.mode !== 'free' || p.vehicle >= 0) return;
  const near = placesOf(world).pools.some(q => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < FISHING.hint ** 2);
  if (!near || countIn(p.slots, 'rod') > 0) return;
  s.story.flags.rodTip = 1;
  say(sim, 'say.needRod');
}
