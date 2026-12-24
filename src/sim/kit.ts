import { PI } from '../core/dmath.ts';
import { LIGHTS } from '../data/player.ts';
import { LOADOUTS, type Loadout } from '../data/nights.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import { Edge, MAP, type Building } from '../world/grid.ts';
import { give, makeStack } from './bag.ts';
import { siteMiddle, tileReason } from './economy/site.ts';
import { setUp } from './economy/works.ts';
import { edgeKind, edgeStructure, setEdgeKind, TILES } from './gridmap.ts';
import { bringHome } from './people/roster.ts';
import type { Sim } from './sim.ts';

export const loadoutFor = (day: number): Loadout => LOADOUTS[Math.min(day, LOADOUTS.length) - 1];

/** Borders around a house where somebody could get in, as edge keys. */
export function openEdges(sim: Sim, b: Building): number[] {
  const { world: w } = sim;
  const out: number[] = [];
  const add = (key: number): void => {
    const k = edgeKind(w, key);
    if (k !== Edge.Wall && k !== Edge.None) out.push(key);
  };
  for (let x = b.x; x < b.x + b.w; x++) {
    add(b.y * MAP + x);
    add((b.y + b.l) * MAP + x);
  }
  for (let y = b.y; y < b.y + b.l; y++) {
    add(y * MAP + b.x + TILES);
    add(y * MAP + b.x + b.w + TILES);
  }
  return out;
}

/** Four sides of the house, the front with the garage first. */
const SIDES = [
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
] as const;

/** Sets a thing on the free tile nearest to a wished place outside. */
function plant(sim: Sim, kind: StructureKind, tx: number, ty: number, angle: number): boolean {
  for (let r = 0; r < 6; r++)
    for (let y = ty - r; y <= ty + r; y++)
      for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (sim.world.building[y * MAP + x] !== 0 || tileReason(sim, kind, x, y) !== '') continue;
        const at = siteMiddle(kind, x, y, 0);
        const { base } = sim.s;
        if ((at.x - base.x) ** 2 + (at.y - base.y) ** 2 > 360 ** 2) continue;
        const st = setUp(sim, kind, x, y, 0, { angle });
        if (kind === 'turret') st.fuel = BUILD.turretNails;
        if (kind === 'generator') {
          st.fuel = BUILD.generatorTank;
          st.on = true;
        }
        return true;
      }
  return false;
}

function walls(sim: Sim, b: Building, l: Loadout): void {
  for (const key of openEdges(sim, b)) {
    if (edgeStructure(sim, key)) continue;
    const west = key >= TILES;
    const tile = west ? key - TILES : key;
    const door = edgeKind(sim.world, key) === Edge.Door || edgeKind(sim.world, key) === Edge.DoorOpen;
    // Behind a wall doors and shutters stay open, so that somebody inside can shoot and strike over it.
    if (edgeKind(sim.world, key) === Edge.Garage) setEdgeKind(sim, key, Edge.GarageOpen);
    if (door) setEdgeKind(sim, key, Edge.DoorOpen);
    // The front door stays a door as long as a gate is not much weaker than the walls around it.
    const gate = door && !west && tile >= (b.y + b.l) * MAP && l.wall <= STRUCTURES.gate.hp * 2;
    const kind = gate ? 'gate' : l.wallKind;
    const st = setUp(sim, kind, tile % MAP, Math.floor(tile / MAP), west ? 1 : 0);
    st.hp = Math.min(STRUCTURES[kind].hp, l.wall);
    if (gate) st.on = false;
  }
}

/**
 * Gives a new game what an average player owns on that day: walls in every hole of the house, lamps, wire,
 * weapons and people. For the developer address and for the balance bot. `share` is for players who have
 * gathered more or less than that.
 */
export function equip(sim: Sim, day: number, share = 1): void {
  const { s, world } = sim;
  const { player: p, base } = s;
  const l = scaled(loadoutFor(day), share);
  const b = world.buildings.find(q => q.id === world.building[(base.y >> 4) * MAP + (base.x >> 4)]);
  if (!b) return;
  walls(sim, b, l);

  const mx = b.x + b.w / 2;
  const my = b.y + b.l / 2;
  const reach = (side: (typeof SIDES)[number], out: number, along: number): [number, number] => [
    Math.floor(mx + side.dx * (b.w / 2 + out) + side.dy * along),
    Math.floor(my + side.dy * (b.l / 2 + out) + side.dx * along),
  ];
  const angle = (side: (typeof SIDES)[number]): number =>
    side.dx !== 0 ? (side.dx > 0 ? 0 : PI) : side.dy * (PI / 2);
  const own = s.structures.filter(st => st?.kind === 'projector').length;
  for (let k = own; k < l.projectors; k++) {
    const side = SIDES[k % 4];
    plant(sim, 'projector', ...reach(side, 1, k < 4 ? 0 : 5), angle(side));
  }
  // The one that stood in the house goes out to the front.
  const first = s.structures.find(st => st?.kind === 'projector');
  if (first && world.building[first.y * MAP + first.x] !== 0) {
    s.structures[first.id] = null;
    plant(sim, 'projector', ...reach(SIDES[0], 1, 0), angle(SIDES[0]));
  }
  for (let k = 0; k < l.barbed; k++) plant(sim, 'barbed', ...reach(SIDES[k % 2], 4, (k >> 1) - 2), 0);
  for (let k = 0; k < l.turrets; k++) plant(sim, 'turret', ...reach(SIDES[k], 1, 3), angle(SIDES[k]));
  const power = l.projectors * STRUCTURES.projector.power + l.turrets * STRUCTURES.turret.power;
  const engines = s.structures.filter(st => st?.kind === 'generator');
  for (const st of engines) {
    st!.fuel = BUILD.generatorTank;
    st!.on = true;
  }
  for (let have = engines.length * BUILD.power; have < power; have += BUILD.power)
    plant(sim, 'generator', ...reach(SIDES[2], 2, 0), 0);

  for (const who of GUARDS.slice(0, l.guards)) bringHome(sim, who, base.x + 20, base.y + 8 * who, 'guard');
  const bar = p.slots.findIndex(q => q?.id === 'crowbar');
  if (bar >= 0) p.slots[bar] = makeStack(l.blade);
  // What the hand needs in a hurry comes first, so it lies in the quick slots.
  give(s, makeStack('pistol'));
  if (l.shells > 0) give(s, makeStack('shotgun'));
  if (l.molotovs > 0) give(s, makeStack('molotov', l.molotovs));
  give(s, makeStack('ammo9', l.ammo));
  if (l.shells > 0) give(s, makeStack('shells', l.shells));
  give(s, makeStack('bandage', l.bandages));
  p.light.charge = LIGHTS.flashlight.life;
}

function scaled(l: Loadout, share: number): Loadout {
  const n = (v: number): number => Math.round(v * share);
  return {
    ...l,
    wall: n(l.wall),
    barbed: n(l.barbed),
    ammo: n(l.ammo),
    shells: n(l.shells),
    bandages: n(l.bandages),
    molotovs: n(l.molotovs),
  };
}

/** Marksman first, then the mechanic and the farmer. */
const GUARDS = [4, 2, 1] as const;
