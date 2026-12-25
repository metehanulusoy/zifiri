import { STRUCTURES } from '../data/structures.ts';
import { Edge, MAP, TILE, type Building } from '../world/grid.ts';
import { Ev } from './bus.ts';
import { isLull } from './glare.ts';
import { edgeCentre, edgeKind, edgeStops, TILES, tilesOf, Who } from './gridmap.ts';
import { KIND_LIST } from './hurt.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { DT, isNight } from './time.ts';

const BREACH = {
  /** Seconds before the same place is told again while the wave goes on. */
  again: 45,
  /** Further from the bed than this nobody knows what goes on at home. */
  heard: 400,
  /** Places named in one pause, and ticks between two looks. */
  most: 2,
  every: 30,
} as const;

/** Name of a place as a text key, and at the same time the flag with the tick at which it was told last. */
const PLACE = 'gap.';
/** Flag of a border that gave way since the last pause. */
const HOLE = 'hole.';

const PANES = new Set<number>([Edge.Window, Edge.WindowBroken, Edge.Shop, Edge.ShopBroken]);
const SHUTTERS = new Set<number>([Edge.Garage, Edge.GarageOpen]);

function houseOf({ s, world }: Sim): Building | undefined {
  const id = world.building[Math.floor(s.base.y / TILE) * MAP + Math.floor(s.base.x / TILE)];
  return id === 0 ? undefined : world.buildings.find(b => b.id === id);
}

/** What the player calls a hole in the outer wall of his house; empty when nobody gets in there. */
function holeAt(sim: Sim, house: Building, key: number): string {
  const { world: w } = sim;
  const [a, b] = tilesOf(key);
  const mine = w.building[a] === house.id;
  if (b < 0 || mine === (w.building[b] === house.id) || edgeStops(sim, key, Who.Zombie)) return '';
  const kind = edgeKind(w, key);
  if (SHUTTERS.has(kind)) return PLACE + 'garage';
  const pane = PANES.has(kind);
  // The fire station has its garage door in front, and beside it and behind it a door for people.
  if (house.kind === 'station' && !pane) return PLACE + (mine ? 'back' : 'front');
  const room = w.rooms.find(r => r.id === w.room[mine ? a : b])?.kind ?? 'hall';
  return `${PLACE}${pane ? 'window' : 'door'}.${room}`;
}

/** Key of the border whose middle lies at a point. */
const borderAt = (x: number, y: number): number =>
  Math.floor(y / TILE) * MAP + Math.floor(x / TILE) + (x % TILE === 0 ? TILES : 0);

const isHere = ({ player: p, base }: GameState): boolean =>
  (p.x - base.x) ** 2 + (p.y - base.y) ** 2 < BREACH.heard ** 2;

/** Something gave way on this border: says where, unless something else still shuts it. */
function tell(sim: Sim, key: number, text: string): void {
  const { s } = sim;
  const house = houseOf(sim);
  const name = house ? holeAt(sim, house, key) : '';
  if (name === '') return;
  const { flags } = s.story;
  // Remembered even from afar: whoever comes home in the pause still wants to know.
  flags[HOLE + key] = 1;
  const last = flags[name];
  if (!isHere(s) || (last !== undefined && (s.tick - last) * DT < BREACH.again)) return;
  flags[name] = s.tick;
  say(sim, text, { what: '@' + name });
}

/** Is this point inside the house with the bed? */
export function isInHouse(sim: Sim, x: number, y: number): boolean {
  const id = sim.world.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)];
  return id !== 0 && id === houseOf(sim)?.id;
}

/** Name of the place nearest to a point where they get into the house right now; empty when it is shut. */
export function nearestHole(sim: Sim, x: number, y: number): string {
  const house = houseOf(sim);
  if (!house) return '';
  const { x: x0, y: y0, w, l } = house;
  const keys: number[] = [];
  for (let k = 0; k < w; k++) keys.push(y0 * MAP + x0 + k, (y0 + l) * MAP + x0 + k);
  for (let k = 0; k < l; k++) keys.push((y0 + k) * MAP + x0 + TILES, (y0 + k) * MAP + x0 + w + TILES);
  let best = '';
  let near = Infinity;
  for (const key of keys) {
    const [ex, ey] = edgeCentre(key);
    const d = (ex - x) ** 2 + (ey - y) ** 2;
    const name = d < near ? holeAt(sim, house, key) : '';
    if (name === '') continue;
    near = d;
    best = name;
  }
  return best;
}

/** In the pause after a wave there is time to shut what it has opened. */
function remind(sim: Sim): void {
  const { flags } = sim.s.story;
  const holes = Object.keys(flags).filter(k => k.startsWith(HOLE));
  const house = holes.length > 0 ? houseOf(sim) : undefined;
  if (!house) return;
  const open = new Set(holes.map(k => holeAt(sim, house, Number(k.slice(HOLE.length)))));
  open.delete('');
  for (const name of [...open].slice(0, BREACH.most)) say(sim, 'say.gap.still', { what: '@' + name });
  for (const k of Object.keys(flags)) if (k.startsWith(HOLE) || k.startsWith(PLACE)) delete flags[k];
}

/** Tells where the house stands open. Otherwise the first to know it is whoever gets bitten from behind. */
export const breach: System = {
  name: 'breach',
  step(sim) {
    const { s } = sim;
    if (s.tick % BREACH.every !== 0 || s.player.mode === 'dead') return;
    if (isNight(s) && isLull(s) && isHere(s)) remind(sim);
  },
  on: {
    [Ev.Door](sim, e) {
      if (sim.bus.a(e) === 2) tell(sim, borderAt(sim.bus.x(e), sim.bus.y(e)), 'say.gap.broke');
    },
    [Ev.Glass](sim, e) {
      tell(sim, borderAt(sim.bus.x(e), sim.bus.y(e)), 'say.gap.broke');
    },
    [Ev.StructureBroken](sim, e) {
      const { bus } = sim;
      if (STRUCTURES[KIND_LIST[bus.b(e)]].place !== 'edge') return;
      const tile = Math.floor(bus.y(e) / TILE) * MAP + Math.floor(bus.x(e) / TILE);
      tell(sim, tile, 'say.gap.wall');
      tell(sim, tile + TILES, 'say.gap.wall');
    },
  },
};
