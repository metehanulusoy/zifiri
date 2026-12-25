import { angleDiff } from '../../core/dmath.ts';
import type { ItemId } from '../../data/items.ts';
import { HELPERS, STEP, type QuestId } from '../../data/quests.ts';
import { TRUCK } from '../../data/vehicles.ts';
import { sees } from '../../world/cast.ts';
import { Edge, MAP, TILE, type World } from '../../world/grid.ts';
import { countIn, inBase } from '../bag.ts';
import { household, isHome, midX, midY } from '../economy/places.ts';
import { edgeCentre, edgeKind, edgeStructure } from '../gridmap.ts';
import { regionOf, spotsOf } from '../happenings/place.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, ZState, type GameState, type Person, type Structure, type Vehicle } from '../state.ts';
import { isNight } from '../time.ts';
import { canCall, canStay, hasOperator, isOutThere } from './endings.ts';
import { chores, isReady, rim } from './evening.ts';
import { inStore, whereIs } from './only.ts';
import { SAMPLES, samplesFound } from './tower.ts';

export interface Point {
  x: number;
  y: number;
}

export interface Step {
  done(sim: Sim): boolean;
  /** The hint only counts the seconds while this holds. */
  when?(sim: Sim): boolean;
  /** Nobody can do it: there is no such thing in this game any more, or its time has not come yet. */
  skip?(sim: Sim): boolean;
  /** Done once, it can still be done again. */
  again?(sim: Sim): boolean;
  /** Where it leads; without one the goal has no place. */
  target?(sim: Sim): Point | null;
  /** How far it has come: so many out of so many. */
  count?(sim: Sim): readonly [number, number];
}

/** Running counts of the current step, saved with the story. */
export const LOW = 'q.low';
export const WON = 'q.won';
/** So many have to have joined, set when the player goes looking for one more. */
export const WANT = 'q.want';

const spot = (sim: Sim, kind: string): Point | null => spotsOf(sim.world, kind)[0] ?? null;

const far = (s: GameState, at: Point | null): number =>
  at === null ? 0 : Math.sqrt((s.player.x - at.x) ** 2 + (s.player.y - at.y) ** 2);

const toBase = (s: GameState, at: Point): number => (s.base.x - at.x) ** 2 + (s.base.y - at.y) ** 2;

const houseAt = (w: World, x: number, y: number): number =>
  w.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)];

const outdoors = (sim: Sim): boolean => houseAt(sim.world, sim.s.player.x, sim.s.player.y) === 0;

/** Is there a zombie of this sort within so many pixels of the player? */
function anyNear(s: GameState, r: number, ok: (i: number) => boolean): boolean {
  const { zombies: z, player: p } = s;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < r * r && ok(i)) return true;
  return false;
}

/** The nearest zombie in the house in which the first one stood, or null when it is clear. */
function intruder(sim: Sim): Point | null {
  const { zombies: z } = sim.s;
  const at = spot(sim, 'firstZombie');
  const home = at === null ? 0 : houseAt(sim.world, at.x, at.y);
  let best: Point | null = null;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || home === 0 || houseAt(sim.world, z.x[i], z.y[i]) !== home) continue;
    if (!best || far(sim.s, { x: z.x[i], y: z.y[i] }) < far(sim.s, best)) best = { x: z.x[i], y: z.y[i] };
  }
  return best;
}

const asleep =
  (s: GameState) =>
  (i: number): boolean =>
    s.zombies.state[i] === ZState.Sleep;

/** Somebody sleeps so near that a loud step would wake him. */
export const sleeperNear = (s: GameState): boolean => anyNear(s, STEP.sleeper, asleep(s));

/** Such a one the player can see. Words about somebody behind a wall only make him look for a riddle. */
export function sleeperInSight({ s, world }: Sim): boolean {
  const { zombies: z, player: p } = s;
  const sleeps = asleep(s);
  return anyNear(s, STEP.sleeper, i => sleeps(i) && sees(world, p.x, p.y, z.x[i], z.y[i]));
}

const kills = (s: GameState): number => s.player.stats.kills ?? 0;
const leftStation = (sim: Sim): boolean => far(sim.s, spot(sim, 'start')) > STEP.left;

const gifts = new WeakMap<World, Map<ItemId, number[]>>();

/** Cupboards in which the town keeps this thing for sure. */
function hiding(w: World, id: ItemId): readonly number[] {
  let by = gifts.get(w);
  if (!by) gifts.set(w, (by = new Map()));
  let list = by.get(id);
  if (!list) {
    list = [];
    for (const [prop, found] of w.gifts) if (found.some(g => g.id === id)) list.push(prop);
    by.set(id, list);
  }
  return list;
}

/**
 * The one of them nearest to the base that nobody has opened yet, or in which it was left behind. Measured from the
 * player it would change under his feet between two places.
 */
function hideout(sim: Sim, id: ItemId): Point | null {
  const { s, world } = sim;
  let best: Point | null = null;
  let score = Infinity;
  for (const prop of hiding(world, id)) {
    const box = s.boxes.get(prop);
    if (box && box.day > 0 && countIn(box.items, id) === 0) continue;
    const d = toBase(s, world.props[prop]);
    if (d >= score) continue;
    score = d;
    best = world.props[prop];
  }
  return best;
}

/** Middle of the house in which a cupboard stands: the arrow leads to the house, searching is left to the player. */
function houseOf(w: World, at: Point | null): Point | null {
  const b = at && w.buildings.find(q => q.id === houseAt(w, at.x, at.y));
  return b ? { x: (b.x + b.w / 2) * TILE, y: (b.y + b.l / 2) * TILE } : at;
}

const holds = (s: GameState, id: ItemId): boolean => countIn(s.player.slots, id) > 0 || inStore(s, id) !== null;

/** Where the part of the truck is to be had: where it was left, or in the house in which one is hidden. */
const partAt = (sim: Sim, id: ItemId): Point | null => whereIs(sim, id) ?? houseOf(sim.world, hideout(sim, id));

const own = (s: GameState, ok: (st: Structure) => boolean): Structure | null =>
  s.structures.find((st): st is Structure => st !== null && ok(st) && isHome(s, st)) ?? null;

const middle = (st: Structure | null): Point | null => st && { x: midX(st), y: midY(st) };

const truck = (s: GameState): Vehicle | null => s.vehicles.find(v => v.kind === 'truck') ?? null;

/** The house with the shop, 0 when this town has none. */
const shopHouse = (w: World): number => {
  const prop = hiding(w, 'pistol')[0];
  return prop === undefined ? 0 : w.props[prop].building;
};
const inShop = (sim: Sim): boolean => {
  const home = shopHouse(sim.world);
  return home !== 0 && houseAt(sim.world, sim.s.player.x, sim.s.player.y) === home;
};

const shelves = new WeakMap<World, readonly number[]>();

/** Has he looked into a shelf over there? A drawer at home is no answer to that. */
function searchedShop({ s, world: w }: Sim): boolean {
  let list = shelves.get(w);
  if (!list) {
    const home = shopHouse(w);
    list = w.props.flatMap((q, i) => (home !== 0 && q.building === home ? [i] : []));
    shelves.set(w, list);
  }
  return list.some(i => (s.boxes.get(i)?.day ?? 0) > 0);
}
const shop = (sim: Sim): Point | null => {
  const prop = hiding(sim.world, 'pistol')[0];
  return prop === undefined ? null : houseOf(sim.world, sim.world.props[prop]);
};
const noShop = (sim: Sim): boolean => hiding(sim.world, 'pistol').length === 0;

/** The door out of this house that is nearest to the shop, for that is where the day goes on. */
function wayOut(sim: Sim): Point | null {
  const { world: w, s } = sim;
  const b = w.buildings.find(q => q.id === houseAt(w, s.player.x, s.player.y));
  const to = shop(sim);
  if (!b || !to) return null;
  let best: Point | null = null;
  let score = Infinity;
  for (const key of rim(b)) {
    const kind = edgeKind(w, key);
    if (kind !== Edge.Door && kind !== Edge.DoorOpen) continue;
    const [x, y] = edgeCentre(key);
    const d = (x - to.x) ** 2 + (y - to.y) ** 2;
    if (d >= score) continue;
    score = d;
    best = { x, y };
  }
  return best;
}

const comes = (p: Person): boolean => p.state === 'follow' || p.state === 'carried';

/** Home with whoever is already coming along, otherwise to the one nearest to the base who still waits out there. */
function guest(s: GameState, ok: (p: Person) => boolean): Point | null {
  let best: Person | null = null;
  for (const p of s.people) {
    if (!isOutThere(p) || !ok(p)) continue;
    if (comes(p)) return s.base;
    if (!best || toBase(s, p) < toBase(s, best)) best = p;
  }
  return best && { x: best.x, y: best.y };
}

const brokenWindow = (sim: Sim): number => spotsOf(sim.world, 'brokenWindow')[0]?.n ?? -1;

function hole(sim: Sim): Point | null {
  const key = brokenWindow(sim);
  if (key < 0) return null;
  const [x, y] = edgeCentre(key);
  return { x, y };
}

/** Has the floodlight been turned from where the crew had left it? */
function isAimed(sim: Sim): boolean {
  const was = spotsOf(sim.world, 'projector')[0]?.angle ?? 0;
  return own(sim.s, st => st.kind === 'projector' && Math.abs(angleDiff(st.angle, was)) > 0.06) !== null;
}

const engine = (s: GameState): Structure | null => own(s, st => st.kind === 'generator');

/** The first sample nobody has taken yet, as long as the door to it is not shut. */
function nextSample({ s, world }: Sim): Point | null {
  const { flags } = s.story;
  const shut = !flags.labOpen;
  return (
    spotsOf(world, 'sample').find(q => !flags['sample' + q.n] && !(shut && regionOf(world, q.x, q.y) === 'lab')) ??
    null
  );
}

/** A thing the hands need at that place: first to where it lies, then there. */
const bring = (sim: Sim, ids: readonly ItemId[], to: Point | null): Point | null => {
  const missing = ids.find(id => countIn(sim.s.player.slots, id) === 0 && whereIs(sim, id));
  return (missing && whereIs(sim, missing)) ?? to;
};

export const STEPS: Record<QuestId, Step> = {
  move: {
    skip: sim => spot(sim, 'start') === null,
    done: sim => far(sim.s, spot(sim, 'start')) > STEP.moved,
  },
  light: {
    // Whoever has struck first without a light, or has gone, is not asked for it any more.
    skip: sim => kills(sim.s) > 0 || leftStation(sim) || !anyNear(sim.s, STEP.left, () => true),
    done({ s }) {
      const { player: p, zombies: z } = s;
      const lit = (p.light.owned && p.light.on && p.light.charge > 0) || p.torch > 0;
      return lit && anyNear(s, STEP.beam, i => (z.flags[i] & ZFlag.Bright) !== 0);
    },
    target: sim => spot(sim, 'firstZombie'),
  },
  hit: {
    skip: sim => leftStation(sim) || (kills(sim.s) === 0 && !anyNear(sim.s, STEP.left, () => true)),
    when: sim => anyNear(sim.s, STEP.sleeper, () => true),
    // Another one may have come in and died first. Then the one of the garage is still there.
    done: sim => kills(sim.s) > 0 && intruder(sim) === null,
    target: intruder,
  },
  door: { done: sim => outdoors(sim) || leftStation(sim), target: wayOut },
  grocery: { skip: noShop, done: inShop, target: shop },
  sneak: {
    // On the way a lesson tells how it is done. Here it is a goal only while somebody sleeps beside the shelves.
    skip: sim => !sleeperInSight(sim) || searchedShop(sim),
    when: ({ s }) => !s.player.crouch,
    done: ({ s }) => (s.story.flags[LOW] ?? 0) >= STEP.low,
    target: shop,
  },
  search: { skip: noShop, when: inShop, done: searchedShop, target: shop },
  pistol: {
    skip: sim => hideout(sim, 'pistol') === null && !holds(sim.s, 'pistol'),
    when: inShop,
    done: sim => holds(sim.s, 'pistol'),
    target: sim => hideout(sim, 'pistol'),
  },
  board: {
    skip(sim) {
      const key = brokenWindow(sim);
      return key < 0 || (edgeKind(sim.world, key) !== Edge.WindowBroken && edgeStructure(sim, key) === null);
    },
    // The step begins in the shop across the street, where nobody can use the name of the key yet.
    when: sim => far(sim.s, hole(sim)) < STEP.window,
    done(sim) {
      const key = brokenWindow(sim);
      return key >= 0 && edgeStructure(sim, key) !== null;
    },
    target: hole,
  },
  power: {
    skip: sim => engine(sim.s) === null,
    when: sim => inBase(sim.s),
    done: sim => own(sim.s, st => st.kind === 'generator' && st.on && st.fuel > 0) !== null,
    target: sim => middle(engine(sim.s)),
  },
  beam: {
    skip: sim => own(sim.s, st => st.kind === 'projector') === null,
    when: sim => inBase(sim.s),
    done: isAimed,
    target: sim => middle(own(sim.s, st => st.kind === 'projector')),
  },
  night: {
    // Until dark the list of the evening stands in the place of the hint.
    when: sim => isNight(sim.s),
    done: sim => (sim.s.story.flags[WON] ?? 0) > 0,
    // A job that can be done anywhere has no star: it would only lead home.
    target: sim => {
      const next = isNight(sim.s) ? undefined : chores(sim).find(c => !isReady(c));
      return next ? next.at : sim.s.base;
    },
  },
  battery: {
    skip: sim => truck(sim.s) === null,
    done: ({ s }) => truck(s)?.hasBattery === true || holds(s, 'carBattery'),
    target: sim => partAt(sim, 'carBattery'),
  },
  tyre: {
    skip: sim => truck(sim.s) === null,
    done: ({ s }) => truck(s)?.hasTyre === true || holds(s, 'tyre'),
    target: sim => partAt(sim, 'tyre'),
  },
  drive: {
    skip: sim => truck(sim.s) === null || !STEPS.battery.done(sim) || !STEPS.tyre.done(sim),
    done: ({ s }) => (s.story.flags.truckRuns ?? 0) > 0,
    target(sim) {
      const v = truck(sim.s);
      const parts = ([v?.hasBattery || 'carBattery', v?.hasTyre || 'tyre'] as const).filter(q => q !== true);
      return bring(sim, parts, v);
    },
    // What is in the bag does not turn a wheel: battery, tyre and fuel count once they are in the truck.
    count: ({ s }) => {
      const v = truck(s);
      return [[v?.hasBattery, v?.hasTyre, (v?.fuel ?? 0) >= TRUCK.needsFuel].filter(Boolean).length, 3];
    },
  },
  people: {
    skip: ({ s }) => !s.people.some(isOutThere),
    done: ({ s }) => household(s) > 0 && (s.player.stats.joined ?? 0) >= (s.story.flags[WANT] ?? 0),
    again: () => true,
    target: ({ s }) => guest(s, () => true),
  },
  radio: {
    done: ({ s }) => own(s, st => st.kind === 'radio') !== null,
    target: ({ s }) => s.base,
  },
  tower: {
    skip: sim => spot(sim, 'tower') === null || !canCall(sim.s),
    done: ({ s }) => (s.story.flags.tower ?? 0) > 0,
    target: sim => spot(sim, 'tower'),
  },
  operator: {
    skip: ({ s }) => !s.people.some(p => p.role === 'radio' && isOutThere(p)),
    done: ({ s }) => hasOperator(s),
    target: ({ s }) => guest(s, p => p.role === 'radio'),
  },
  samples: {
    skip: sim => spotsOf(sim.world, 'sample').length < HELPERS.samples || nextSample(sim) === null,
    done: ({ s }) => (s.story.flags.antidote ?? 0) > 0 || samplesFound(s) >= HELPERS.samples,
    target: nextSample,
    count: ({ s }) => [samplesFound(s), HELPERS.samples],
  },
  lab: {
    skip: sim => spot(sim, 'lab') === null || !sim.s.story.flags.labOpen || samplesFound(sim.s) < HELPERS.samples,
    done: ({ s }) => (s.story.flags.antidote ?? 0) > 0,
    target: sim => bring(sim, SAMPLES, spot(sim, 'lab')),
  },
  home: {
    skip: ({ s }) => !canStay(s),
    done: ({ s }) => s.base.level >= HELPERS.base && household(s) >= HELPERS.people,
    count: ({ s }) => [household(s), HELPERS.people],
  },
  last: { skip: ({ s }) => s.mode === 'endless', done: () => false },
  onward: { done: () => false },
};
