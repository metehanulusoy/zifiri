import { NOISE, PLAYER } from '../data/player.ts';
import { sees } from '../world/cast.ts';
import { Edge, EDGE_BLOCKS, EDGE_IS_GLASS, EDGE_VAULT, MAP, TILE, WALL_T } from '../world/grid.ts';
import { countIn } from './bag.ts';
import { Ev } from './bus.ts';
import { isFree } from './collide.ts';
import { edgeCentre, edgeKind, edgeStructure, setEdgeKind, TILES, Who } from './gridmap.ts';
import { hurtEdge } from './hurt.ts';
import { isBeset } from './near.ts';
import { From, makeNoise } from './noise.ts';
import { ahead } from './reach.ts';
import { say } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import type { Focus, Vehicle } from './state.ts';
import { distanceTo } from './vehicle/body.ts';

const OPENS: Partial<Record<number, number>> = {
  [Edge.Door]: Edge.DoorOpen,
  [Edge.DoorOpen]: Edge.Door,
  [Edge.Garage]: Edge.GarageOpen,
  [Edge.GarageOpen]: Edge.Garage,
  [Edge.Gate]: Edge.GateOpen,
  [Edge.GateOpen]: Edge.Gate,
};

const isShut = (kind: number): boolean => kind === Edge.Door || kind === Edge.Garage || kind === Edge.Gate;

/** Best edge near the player for which `ok` holds: near and in front wins. -1 when there is none. */
function findEdge(sim: Sim, reach: number, ok: (kind: number, key: number) => boolean): number {
  const { player: p } = sim.s;
  const cx = Math.floor(p.x / TILE);
  const cy = Math.floor(p.y / TILE);
  let best = -1;
  let score = Infinity;
  for (let ty = Math.max(1, cy - 2); ty <= Math.min(MAP - 1, cy + 2); ty++)
    for (let tx = Math.max(1, cx - 2); tx <= Math.min(MAP - 1, cx + 2); tx++)
      for (const key of [ty * MAP + tx, TILES + ty * MAP + tx]) {
        const kind = edgeKind(sim.world, key);
        if ((kind === Edge.None && sim.grid.edge[key] === 0) || !ok(kind, key)) continue;
        const [x, y] = edgeCentre(key);
        const d = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
        if (d > reach) continue;
        const v = d + PLAYER.turn * (1 - ahead(sim, x, y));
        if (v < score) {
          score = v;
          best = key;
        }
      }
  return best;
}

/** Is there nothing between the player and his side of this door? A wall next to it ends every reach. */
function atHand(sim: Sim, key: number, reach: number): boolean {
  const { player: p } = sim.s;
  const [x, y] = edgeCentre(key);
  if ((x - p.x) ** 2 + (y - p.y) ** 2 > reach * reach) return false;
  const off = 4;
  const north = key < TILES;
  const to = north ? { x, y: y + (p.y < y ? -off : off) } : { x: x + (p.x < x ? -off : off), y };
  return sees(sim.world, p.x, p.y, to.x, to.y, EDGE_BLOCKS);
}

/** A shutter is several edges wide and moves as one. */
function together(sim: Sim, key: number): number[] {
  const kind = edgeKind(sim.world, key);
  if (kind !== Edge.Garage && kind !== Edge.GarageOpen) return [key];
  const along = key < TILES ? 1 : MAP;
  const keys = [key];
  for (const dir of [-along, along])
    for (let k = key + dir; edgeKind(sim.world, k) === kind && keys.length < 8; k += dir) keys.push(k);
  return keys;
}

/** Does any part of a vehicle reach into the doorway? One that is parked along the wall is not in the way. */
function blocks(v: Vehicle, key: number): boolean {
  const [x, y] = edgeCentre(key);
  const north = key < TILES;
  return [-6, 0, 6].some(k => distanceTo(v, north ? x + k : x, north ? y : y + k) < WALL_T / 2);
}

/** Does somebody or something stand in the doorway, so that the door cannot fall shut? */
function occupied(sim: Sim, key: number): boolean {
  const [x, y] = edgeCentre(key);
  const { player: p, zombies: z, people, vehicles } = sim.s;
  const near = (ax: number, ay: number): boolean => Math.abs(ax - x) < 11 && Math.abs(ay - y) < 11;
  if (near(p.x, p.y) || vehicles.some(v => blocks(v, key))) return true;
  if (people.some(q => (q.state === 'base' || q.state === 'follow') && near(q.x, q.y))) return true;
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && near(z.x[i], z.y[i])) return true;
  return false;
}

function hasBar(sim: Sim): boolean {
  const { slots } = sim.s.player;
  return countIn(slots, 'crowbar') + countIn(slots, 'spiked') + countIn(slots, 'axe') > 0;
}

const focusOn = (key: number, kind: string, label: string, rank: number, hold = 0): Focus & { rank: number } => {
  const [x, y] = edgeCentre(key);
  return { kind, id: key, x, y, label, arg: '', hold, rank };
};

const LABEL: Partial<Record<number, string>> = {
  [Edge.Door]: 'act.open',
  [Edge.DoorOpen]: 'act.close',
  [Edge.Garage]: 'act.garage',
  [Edge.GarageOpen]: 'act.shut',
  [Edge.Gate]: 'act.gate',
  [Edge.GateOpen]: 'act.gateShut',
};

const door: Deed = {
  kind: 'door',
  find(sim, _x, _y, reach) {
    // A shut door behind his own boards keeps his blows in as well: he may open it, and strikes over the boards.
    const usable = (kind: number, k: number): boolean =>
      OPENS[kind] !== undefined && (sim.grid.edge[k] === 0 || isShut(kind)) && atHand(sim, k, reach);
    const key = findEdge(sim, reach, usable);
    if (key < 0) return null;
    const kind = edgeKind(sim.world, key);
    // An open door is only offered when nobody stands in it, and a shutter when nothing is built below it.
    const open = !isShut(kind);
    if (open && (occupied(sim, key) || together(sim, key).some(k => sim.grid.edge[k] !== 0))) return null;
    const heavy = kind === Edge.Garage || kind === Edge.GarageOpen;
    return focusOn(key, 'door', LABEL[kind]!, open ? 2 : 1, heavy ? 0.7 : 0);
  },
  done(sim, key) {
    const kind = edgeKind(sim.world, key);
    const next = OPENS[kind];
    if (next === undefined) return;
    const keys = together(sim, key);
    const closing = !isShut(kind);
    if (closing && keys.some(k => occupied(sim, k) || edgeStructure(sim, k))) {
      say(sim, 'act.blocked');
      return;
    }
    for (const k of keys) setEdgeKind(sim, k, next);
    const [x, y] = edgeCentre(key);
    const heavy = kind === Edge.Garage || kind === Edge.GarageOpen;
    sim.bus.emit(Ev.Door, x, y, closing ? 0 : 1, heavy ? 1 : 0);
    makeNoise(sim, x, y, heavy ? NOISE.garage : NOISE.door, From.World);
  },
};

const lock: Deed = {
  kind: 'lock',
  find(sim, _x, _y, reach) {
    const key = findEdge(sim, reach, kind => kind === Edge.DoorLocked);
    if (key < 0) return null;
    return hasBar(sim) ? focusOn(key, 'lock', 'act.force', 1, 1.6) : focusOn(key, 'lock', 'act.locked', 1);
  },
  done(sim, key) {
    const [x, y] = edgeCentre(key);
    if (!hasBar(sim)) {
      sim.bus.emit(Ev.Door, x, y, 3);
      say(sim, 'act.needBar');
      return;
    }
    setEdgeKind(sim, key, Edge.DoorOpen);
    sim.bus.emit(Ev.Door, x, y, 4);
    makeNoise(sim, x, y, NOISE.build, From.World);
  },
};

const smash: Deed = {
  kind: 'smash',
  find(sim, _x, _y, reach) {
    const key = findEdge(sim, reach, kind => EDGE_IS_GLASS[kind] === 1);
    // It wakes the street and cannot be undone: first whatever else lies there.
    return key < 0 ? null : focusOn(key, 'smash', 'act.smash', 5.8);
  },
  done(sim, key) {
    hurtEdge(sim, key, 999);
  },
};

/** Free spot on the other side of an edge, or null. */
function landing(sim: Sim, key: number): { x: number; y: number } | null {
  const { player: p } = sim.s;
  const [ex, ey] = edgeCentre(key);
  const north = key < TILES;
  const side = north ? (p.y < ey ? 1 : -1) : p.x < ex ? 1 : -1;
  for (const out of [11, 15])
    for (const off of [0, 4, -4]) {
      const x = north ? ex + off : ex + side * out;
      const y = north ? ey + side * out : ey + off;
      if (isFree(sim, x, y, PLAYER.radius, Who.Friend)) return { x, y };
    }
  return null;
}

const climb: Deed = {
  kind: 'climb',
  find(sim, _x, _y, reach) {
    const key = findEdge(sim, reach, (kind, k) => {
      const st = edgeStructure(sim, k);
      if (st && st.kind !== 'barricade') return false;
      return EDGE_VAULT[kind] === 1 || (st !== null && EDGE_BLOCKS[kind] === 0);
    });
    if (key < 0 || sim.s.player.carrying >= 0) return null;
    const kind = edgeKind(sim.world, key);
    const window = kind === Edge.WindowBroken || kind === Edge.ShopBroken;
    // Repairing a barricade comes first, so climbing over one's own walls ranks low. It hides the window behind it.
    const own = edgeStructure(sim, key) !== null;
    // With the horde behind it nobody means to jump over it, but a thumb that was mending a moment ago would.
    if (own && isBeset(sim.s, ...edgeCentre(key))) return null;
    return focusOn(key, 'climb', window && !own ? 'act.climbWindow' : 'act.climb', own ? 6 : 3);
  },
  done(sim, key) {
    const { player: p } = sim.s;
    const to = landing(sim, key);
    if (!to) {
      say(sim, 'act.blocked');
      return;
    }
    p.vault = { x0: p.x, y0: p.y, x1: to.x, y1: to.y, t: 0 };
    p.mode = 'vault';
    p.reload = 0;
    sim.bus.emit(Ev.Vault, p.x, p.y);
    makeNoise(sim, p.x, p.y, NOISE.vault, From.Step);
  },
};

export const doors: System = { name: 'doors', deeds: [door, lock, smash, climb] };
