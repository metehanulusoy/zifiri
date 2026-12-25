import { NIGHT_CANS } from '../../data/quests.ts';
import { Edge, MAP, TILE, type Building } from '../../world/grid.ts';
import { canPay, countIn } from '../bag.ts';
import { recipeOf } from '../economy/making.ts';
import { isHome, midX, midY } from '../economy/places.ts';
import { edgeCentre, edgeKind, edgeStructure, WEST } from '../gridmap.ts';
import { powerReport } from '../power.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Structure } from '../state.ts';
import { dayLength, DT } from '../time.ts';

/** One thing to get ready before the first night. */
export interface Chore {
  id: 'wood' | 'fuel' | 'bandage' | 'cloth' | 'shut';
  /** Action whose key does it, one of ACTIONS in app/settings.ts; empty when no single key does. */
  key: string;
  have: number;
  need: number;
  /** Where the next of it waits, null when it can be done anywhere. */
  at: { x: number; y: number } | null;
}

const WAYS_IN: ReadonlySet<number> = new Set([Edge.Door, Edge.DoorOpen, Edge.DoorLocked, Edge.DoorBroken]);
const OPEN: ReadonlySet<number> = new Set([Edge.DoorOpen, Edge.DoorBroken, Edge.GarageOpen, Edge.WindowBroken]);

/** Keys of all edges round a house. */
export function rim(b: Building): number[] {
  const out: number[] = [];
  for (let x = b.x; x < b.x + b.w; x++) out.push(b.y * MAP + x, (b.y + b.l) * MAP + x);
  for (let y = b.y; y < b.y + b.l; y++) out.push(WEST + y * MAP + b.x, WEST + y * MAP + b.x + b.w);
  return out;
}

const centre = (key: number | undefined): Chore['at'] => {
  if (key === undefined) return null;
  const [x, y] = edgeCentre(key);
  return { x, y };
};

const lies = (st: Structure | undefined): Chore['at'] => (st ? { x: midX(st), y: midY(st) } : null);

/** Will the light last until morning? Switched off it burns nothing yet, so then a night with every lamp on counts. */
function lasts(s: GameState, engine: Structure): boolean {
  return engine.on ? powerReport(s).seconds >= (dayLength(s) - s.t) * DT : engine.fuel >= NIGHT_CANS;
}

/**
 * What is worth doing until the first night falls: first what has to be fetched, and the doors when he is back for good.
 * It counts whatever stands now, whoever did it.
 */
export function chores(sim: Sim): Chore[] {
  const { s, world } = sim;
  const house = world.building[Math.floor(s.base.y / TILE) * MAP + Math.floor(s.base.x / TILE)];
  const b = world.buildings.find(q => q.id === house);
  const edges = b ? rim(b) : [];
  const bare = edges.filter(k => edgeStructure(sim, k) === null);
  const hole = bare.find(k => OPEN.has(edgeKind(world, k)));
  const doors = edges.filter(k => WAYS_IN.has(edgeKind(world, k)));
  const thin = bare.filter(k => WAYS_IN.has(edgeKind(world, k)));
  const own = (kind: Structure['kind']): Structure | undefined =>
    s.structures.find((st): st is Structure => st?.kind === kind && isHome(s, st));
  const engine = own('generator');
  const healing = countIn(s.player.slots, 'bandage') + countIn(s.player.slots, 'medkit');
  const hasCloth = canPay(s, recipeOf('bandage')!.cost);
  const list: Chore[] = [
    { id: 'wood', key: 'build', have: doors.length - thin.length, need: doors.length, at: centre(thin[0]) },
    { id: 'fuel', key: '', have: engine && lasts(s, engine) ? 1 : 0, need: engine ? 1 : 0, at: lies(engine) },
    {
      id: hasCloth ? 'bandage' : 'cloth',
      key: hasCloth ? 'bag' : '',
      have: Math.min(1, healing),
      need: 1,
      at: null,
    },
    { id: 'shut', key: '', have: hole === undefined ? 1 : 0, need: edges.length > 0 ? 1 : 0, at: centre(hole) },
  ];
  return list.filter(c => c.need > 0);
}

export const isReady = (c: Chore): boolean => c.have >= c.need;
