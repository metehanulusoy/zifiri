import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import type { Plan } from '../render/ghost.ts';
import { canPay, owned } from '../sim/bag.ts';
import { canBuild, costOf } from '../sim/build.ts';
import { edgeCentre, edgeKind, edgeStops, edgeStructure, TILES, Who } from '../sim/gridmap.ts';
import { Btn, type InputFrame } from '../sim/input.ts';
import { canBeLit } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { castRay } from '../world/cast.ts';
import { Edge, EDGE_BLOCKS, inMap, MAP, TILE } from '../world/grid.ts';

/** Without a mouse the structure stands this far in front of the player, or at the wall before that. */
const ARM = 34;
/** Checking a place is cheap, but not free. */
const CHECK_EVERY = 0.1;

/**
 * Without a mouse a wall goes to the hole that is most likely meant. All numbers are pixels: the hole that seems
 * nearest wins, and one beside the player, or one that is still shut, seems further away than it is.
 */
const HOLE = { near: 6, far: 44, aside: 32, shut: 16, stay: 6 } as const;
const OPEN = new Set<number>([
  Edge.WindowBroken,
  Edge.ShopBroken,
  Edge.DoorOpen,
  Edge.DoorBroken,
  Edge.GarageOpen,
  Edge.GateOpen,
]);
const SHUT = new Set<number>([
  Edge.Window,
  Edge.Shop,
  Edge.Door,
  Edge.DoorLocked,
  Edge.Garage,
  Edge.Gate,
  Edge.Boarded,
]);

/** A lack of material, or somebody who will walk on, says nothing against the place. */
const isPlace = (why: string): boolean => !why || /material|bench|somebody/.test(why);

/** Calls for a wall: whatever stands open, a wall of one's own that may be a weaker one, and a gap of one tile. */
function isOpen(sim: Sim, key: number): boolean {
  const under = edgeKind(sim.world, key);
  if (OPEN.has(under) || edgeStructure(sim, key)) return true;
  const along = key < TILES ? 1 : MAP;
  return under === Edge.None && edgeStops(sim, key - along, Who.Zombie) && edgeStops(sim, key + along, Who.Zombie);
}

/** Around a turret, in 32 steps: true where it will see nobody, because no lamp of the base reaches there. */
function blindSides(sim: Sim, tx: number, ty: number): boolean[] {
  return Array.from({ length: 32 }, (_, k) => {
    const a = ((k + 0.5) / 32) * Math.PI * 2;
    return ![0.4, 0.65, 0.9].some(q => {
      const r = BUILD.turretRange * q;
      return canBeLit(sim, (tx + 0.5) * TILE + Math.cos(a) * r, (ty + 0.5) * TILE + Math.sin(a) * r);
    });
  });
}

/**
 * A structure in the hand. Walls snap to the nearest border between two tiles, everything else to a tile.
 * While it is held the fire button builds and the reload button turns.
 */
export class Placer {
  kind: StructureKind | null = null;
  rot = 0;
  /** The player turned it himself; until then walls choose the nearer border on their own. */
  private forced = false;
  private held = 0;
  /** The hammer is swinging. */
  private works = false;
  private wait = 0;
  private sign = '';
  private readonly plan: Plan = {
    kind: 'barricade',
    x: 0,
    y: 0,
    rot: 0,
    reason: '',
    cost: {},
    has: () => 0,
    blind: [],
  };

  start(kind: StructureKind | null): void {
    this.kind = kind;
    this.forced = false;
    this.rot = 0;
    this.wait = 0;
    // The click that chose it in the menu must not build it as well.
    this.held = Btn.Fire;
  }

  /** Takes the buttons it needs out of the frame and sends the order to build. */
  take(sim: Sim, f: InputFrame): void {
    const worked = this.works;
    this.works = sim.s.player.action?.kind === 'build';
    // With the last of the material gone there is nothing left to place, and the hands are needed elsewhere.
    if (this.kind && worked && !this.works && !canPay(sim.s, costOf(sim.s, this.kind))) this.start(null);
    if (!this.kind) {
      // Whoever still holds the button that built it does not strike with it as well.
      this.held &= f.buttons;
      f.buttons &= ~this.held;
      return;
    }
    const down = f.buttons & ~this.held;
    this.held = f.buttons;
    f.buttons &= ~(Btn.Fire | Btn.Alt | Btn.Reload);
    if (down & Btn.Reload) {
      this.forced = true;
      this.rot = STRUCTURES[this.kind].place === 'edge' ? this.plan.rot ^ 1 : (this.rot + 1) & 3;
    }
    const { player: p } = sim.s;
    if (p.mode === 'dead' || p.vehicle >= 0) {
      this.start(null);
      return;
    }
    if (down & Btn.Fire && !p.action) {
      const { kind, x, y, rot } = this.plan;
      f.cmds.push({ type: 'build', kind, x, y, rot });
    }
  }

  /** What to draw for an aim point given relative to the player. */
  look(sim: Sim, ax: number, ay: number, exact: boolean, dt: number): Plan | null {
    const { kind, plan } = this;
    if (!kind) return null;
    const { player: p } = sim.s;
    if (exact) this.snap(kind, p.x + ax, p.y + ay);
    else {
      const d = Math.sqrt(ax * ax + ay * ay) || 1;
      this.ahead(sim, kind, ax / d, ay / d);
    }
    this.wait -= dt;
    const sign = `${kind} ${plan.x} ${plan.y} ${plan.rot}`;
    if (sign !== this.sign || this.wait <= 0) {
      this.sign = sign;
      this.wait = CHECK_EVERY;
      plan.kind = kind;
      plan.cost = costOf(sim.s, kind);
      plan.has = id => owned(sim.s, id);
      plan.reason = p.action ? '' : canBuild(sim, kind, plan.x, plan.y, plan.rot);
      plan.blind = kind === 'turret' ? blindSides(sim, plan.x, plan.y) : [];
    }
    return plan;
  }

  /** The place in front of the player when nothing points at one. */
  private ahead(sim: Sim, kind: StructureKind, ux: number, uy: number): void {
    const { player: p } = sim.s;
    const key = STRUCTURES[kind].place === 'edge' ? this.hole(sim, kind, ux, uy) : -1;
    if (key < 0) {
      const free = castRay(sim.world, p.x, p.y, ux, uy, ARM + 1, EDGE_BLOCKS) - 1;
      this.snap(kind, p.x + ux * free, p.y + uy * free);
      return;
    }
    const i = key % TILES;
    this.plan.x = i % MAP;
    this.plan.y = Math.floor(i / MAP);
    this.plan.rot = key < TILES ? 0 : 1;
  }

  /** The hole, or the weaker wall, in front of the player on which this wall may go; -1 for none. */
  private hole(sim: Sim, kind: StructureKind, ux: number, uy: number): number {
    const { player: p } = sim.s;
    const { plan } = this;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    let best = -1;
    let least: number = HOLE.far;
    for (let y = ty - 3; y <= ty + 3; y++)
      for (let x = tx - 3; x <= tx + 3; x++)
        for (const rot of [0, 1]) {
          if (!inMap(x, y) || (this.forced && rot !== (this.rot & 1))) continue;
          const key = y * MAP + x + rot * TILES;
          const open = isOpen(sim, key);
          if (!open && !SHUT.has(edgeKind(sim.world, key))) continue;
          const [cx, cy] = edgeCentre(key);
          const d = Math.sqrt((cx - p.x) ** 2 + (cy - p.y) ** 2);
          if (d < HOLE.near) continue;
          const straight = ((cx - p.x) * ux + (cy - p.y) * uy) / d;
          const same = plan.x === x && plan.y === y && plan.rot === rot;
          const seems = d + HOLE.aside * (1 - straight) + (open ? 0 : HOLE.shut) - (same ? HOLE.stay : 0);
          if (seems >= least || !isPlace(canBuild(sim, kind, x, y, rot))) continue;
          least = seems;
          best = key;
        }
    return best;
  }

  private snap(kind: StructureKind, px: number, py: number): void {
    const { plan } = this;
    const x = px / TILE;
    const y = py / TILE;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (STRUCTURES[kind].place === 'tile') {
      plan.x = tx;
      plan.y = ty;
      plan.rot = this.rot;
      return;
    }
    const fx = x - tx;
    const fy = y - ty;
    const north = Math.min(fy, 1 - fy);
    const west = Math.min(fx, 1 - fx);
    const rot = this.forced ? this.rot & 1 : west < north ? 1 : 0;
    plan.rot = rot;
    plan.x = rot === 1 && fx > 0.5 ? tx + 1 : tx;
    plan.y = rot === 0 && fy > 0.5 ? ty + 1 : ty;
  }
}
