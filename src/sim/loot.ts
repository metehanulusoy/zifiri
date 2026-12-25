import { DAY, TICKS } from '../data/game.ts';
import { LOOT, SEARCH } from '../data/loot.ts';
import type { ContainerKind } from '../data/loot-def.ts';
import { NOISE, PLAYER } from '../data/player.ts';
import { PROPS, type PropDef } from '../data/props.ts';
import type { World } from '../world/grid.ts';
import { lootOf } from '../world/rooms/spots.ts';
import { makeStack } from './bag.ts';
import { handOver } from './economy/drops.ts';
import { contents } from './economy/haul.ts';
import { tellFood } from './economy/larder.ts';
import { isOpenTo } from './economy/places.ts';
import { Ev } from './bus.ts';
import { propsNear } from './near.ts';
import { isWindowless } from './light.ts';
import { ahead } from './reach.ts';
import { From, makeNoise } from './noise.ts';
import { say } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import type { Box, Focus, Slots } from './state.ts';
import { Part } from './time.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

/** Loot table of a prop, or null when there is nothing to open. */
export function containerOf(w: World, prop: number): ContainerKind | null {
  const p = w.props[prop];
  return p ? lootOf(w, p.kind) : null;
}

const spot = { x: 0, y: 0, d: 0 };

/** Nearest point of a prop's footprint, drawn a little towards its middle. Result in `spot`. */
function touch(w: World, prop: number, x: number, y: number): void {
  const p = w.props[prop];
  const { foot } = defs[p.kind]!;
  const [fw, fl] = p.rot & 1 ? [foot[1], foot[0]] : foot;
  const qx = Math.max(p.x - fw / 2, Math.min(p.x + fw / 2, x));
  const qy = Math.max(p.y - fl / 2, Math.min(p.y + fl / 2, y));
  spot.d = Math.sqrt((qx - x) ** 2 + (qy - y) ** 2);
  const l = Math.sqrt((p.x - qx) ** 2 + (p.y - qy) ** 2);
  const k = l > 10 ? 10 / l : 1;
  spot.x = qx + (p.x - qx) * k;
  spot.y = qy + (p.y - qy) * k;
}

/** Was this place searched and not filled again since? */
const isKnown = (box: Box | undefined): box is Box => box !== undefined && box.day > 0;

/** Widest half footprint of anything that can be searched, so that no big one is missed. */
const WIDEST = 36;

/** A safe stays shut until somebody has worked out its number, see the story of the safe. */
const isLocked = (sim: Sim, kind: ContainerKind): boolean => kind === 'safe' && !sim.s.story.flags.safe;

/** The best place to search near the player, or -1. Things in front of him win over those behind. */
function nearestPlace(sim: Sim): number {
  const { s, world } = sim;
  const { player: p } = s;
  let best = -1;
  let score = Infinity;
  propsNear(sim, p.x, p.y, SEARCH.reach + WIDEST, i => {
    const kind = containerOf(world, i);
    if (!kind || isLocked(sim, kind)) return;
    const box = s.boxes.get(i);
    if (isKnown(box) && box.items.every(q => !q)) return;
    touch(world, i, p.x, p.y);
    if (spot.d > SEARCH.reach) return;
    const v = spot.d + PLAYER.turn * (1 - ahead(sim, spot.x, spot.y));
    if (v >= score || !isOpenTo(sim, world.props[i].x, world.props[i].y)) return;
    score = v;
    best = i;
  });
  return best;
}

/** A room without a window: dark, and nobody has cleared it out yet. */
export const isDarkRoom = (w: World, prop: number): boolean => isWindowless(w, w.props[prop].x, w.props[prop].y);

/** Rows in the window of an opened cupboard; there is always room to put something back. */
const ROOM = 8;

function searchPlace(sim: Sim, prop: number): void {
  const { s, world, bus } = sim;
  const kind = containerOf(world, prop);
  if (!kind) return;
  const old = s.boxes.get(prop);
  // Gifts are handed out once; a place that filled up again holds ordinary things.
  const found = contents(sim, kind, old ? [] : world.gifts.get(prop), isDarkRoom(world, prop));
  const items: Slots = [...found, ...(old?.items ?? []).filter(q => q !== null)];
  while (items.length < ROOM) items.push(null);
  s.boxes.set(prop, { items, day: s.day });
  const { x, y } = world.props[prop];
  bus.emit(Ev.SearchDone, x, y, found.length);
  if (found.some(q => q.id === 'food')) tellFood(sim, prop);
  if (items.some(q => q)) s.player.box = { kind: 'prop', id: prop };
  else say(sim, 'say.empty');
}

/** Rummaging is quiet, but not silent. */
function rustle(sim: Sim): boolean {
  const { s } = sim;
  const { player: p } = s;
  if (p.action!.t === 0 || s.tick % TICKS === 0) makeNoise(sim, p.x, p.y, NOISE.search, From.Work);
  return true;
}

const search: Deed = {
  kind: 'search',
  find(sim) {
    const { s, world } = sim;
    if (s.player.box) return null;
    const i = nearestPlace(sim);
    if (i < 0) return null;
    const kind = containerOf(world, i)!;
    const open = isKnown(s.boxes.get(i));
    touch(world, i, s.player.x, s.player.y);
    return {
      kind: 'search',
      id: i,
      x: spot.x,
      y: spot.y,
      label: open ? 'do.open' : `do.search.${kind}`,
      arg: `@box.${kind}`,
      hold: open ? 0 : LOOT[kind].time,
      rank: open ? 3 : 2,
    };
  },
  during: rustle,
  done(sim, id) {
    const box = sim.s.boxes.get(id);
    if (isKnown(box)) sim.s.player.box = { kind: 'prop', id };
    else searchPlace(sim, id);
  },
};

function nearestBody(sim: Sim, reach: number): number {
  const { player: p, bodies } = sim.s;
  let best = -1;
  let score = reach * reach;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const d2 = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
    if (b.searched || d2 > score || !isOpenTo(sim, b.x, b.y)) continue;
    score = d2;
    best = i;
  }
  return best;
}

/** The nearest pockets within `reach`. */
function pockets(sim: Sim, reach: number): (Focus & { rank: number }) | null {
  const i = nearestBody(sim, reach);
  if (i < 0) return null;
  const { x, y } = sim.s.bodies[i];
  return { kind: 'body', id: i, x, y, label: 'do.search.body', arg: '@box.body', hold: LOOT.body.time, rank: 5 };
}

/** Pockets are searched in passing: what they hold goes straight into the bag. */
const body: Deed = {
  kind: 'body',
  find: sim => pockets(sim, SEARCH.reach),
  during(sim) {
    const { player: p, bodies } = sim.s;
    // The interact key announces cupboards by itself, bodies are announced here.
    if (p.action!.t === 0)
      sim.bus.emit(Ev.SearchStart, bodies[p.action!.id]?.x ?? p.x, bodies[p.action!.id]?.y ?? p.y);
    return rustle(sim);
  },
  done(sim) {
    // The list of bodies may have moved on meanwhile, so look at the place instead of trusting the number.
    const { player: p, bodies } = sim.s;
    const b =
      bodies.find(q => !q.searched && q.x === p.focus?.x && q.y === p.focus.y) ??
      bodies[nearestBody(sim, SEARCH.next)];
    if (!b) return;
    b.searched = true;
    const found = contents(sim, 'body');
    sim.bus.emit(Ev.SearchDone, b.x, b.y, found.length);
    if (found.length === 0) say(sim, 'say.emptyBody');
    for (const stack of found) handOver(sim, stack);
  },
};

/** What hands that have searched one place go on with: the next of its kind, or else of the other. */
export function nextPlace(sim: Sim, kind: string): Focus | null {
  const { x, y } = sim.s.player;
  const found = [pockets(sim, SEARCH.next), search.find(sim, x, y, SEARCH.reach)];
  if (kind === 'search') found.reverse();
  // A drawer without any work to it stands open already.
  const f = found.find(q => q && q.hold > 0);
  if (!f) return null;
  const { rank: _rank, ...focus } = f;
  return focus;
}

/** Endless mode, and the morning from which a story may go on: every few days half of the emptied places hold something. */
function refill(sim: Sim): void {
  const { s, rng } = sim;
  const isEndless = s.mode === 'endless' || s.day > DAY.storyDays;
  if (!isEndless || s.day < 2 || (s.day - 1) % SEARCH.refillDays !== 0) return;
  const open = s.player.box?.kind === 'prop' ? s.player.box.id : -1;
  for (const [prop, box] of s.boxes)
    if (prop !== open && box.day > 0 && rng.loot.chance(SEARCH.refillShare)) box.day = 0;
}

/** Cupboards, trunks and pockets. */
export const loot: System = {
  name: 'loot',
  init({ s, world }, fresh) {
    // The handbooks lie open to view on somebody's desk; they are taken, not searched for.
    if (!fresh) return;
    for (const q of world.spots)
      if (q.kind === 'book') s.drops.push({ x: q.x, y: q.y, stack: makeStack('book'), t: 0 });
  },
  on: {
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === Part.Dawn) refill(sim);
    },
  },
  deeds: [search, body],
};
