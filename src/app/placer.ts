import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import { CHEST, TILT } from '../input/math.ts';
import type { Plan } from '../render/ghost.ts';
import { canPay, owned } from '../sim/bag.ts';
import { canBuild, costOf } from '../sim/build.ts';
import { edgeCentre, edgeKind, edgeStops, edgeStructure, TILES, Who } from '../sim/gridmap.ts';
import { Btn, type InputFrame } from '../sim/input.ts';
import { canBeLit } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { castRay } from '../world/cast.ts';
import { Edge, EDGE_BLOCKS, inMap, MAP, SUBS, TILE } from '../world/grid.ts';

/** Without a mouse the structure stands this far in front of the player, or at the wall before that. */
const ARM = 34;
/** Half the height of a wall, world pixels. */
const MIDDLE = 7;
/** Checking a place is cheap, but not free. */
const CHECK_EVERY = 0.1;

/**
 * Without a mouse a wall goes to the hole that is most likely meant. All numbers are pixels: the hole that seems
 * nearest wins, and one beside the player, or one that is still shut, seems further away than it is. Right beside him,
 * closer than `arm`, the direction counts for less.
 */
const HOLE = { near: 6, arm: 24, far: 58, tiles: 4, aside: 48, shut: 16, stay: 6 } as const;
/** A mouse points at a place itself. A hole this much further from the pointer than the nearest border still wins. */
const PULL = { open: 10, shut: 5 } as const;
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
const WINDOWS = new Set<number>([Edge.WindowBroken, Edge.ShopBroken, Edge.Window, Edge.Shop, Edge.Boarded]);

const keyOf = (x: number, y: number, rot: number): number => y * MAP + x + (rot & 1) * TILES;

/** A lack of material, or somebody who will walk on, says nothing against the place. */
const isPlace = (why: string): boolean => !why || /material|bench|somebody|you/.test(why);

/** Calls for a wall: whatever stands open, a wall of one's own that may be a weaker one, and a gap of one tile. */
function isOpen(sim: Sim, key: number): boolean {
  const under = edgeKind(sim.world, key);
  if (OPEN.has(under) || edgeStructure(sim, key)) return true;
  const along = key < TILES ? 1 : MAP;
  return under === Edge.None && edgeStops(sim, key - along, Who.Zombie) && edgeStops(sim, key + along, Who.Zombie);
}

/** Does another wall, a fence or something solid stand at this corner of the tiles? */
function isHeld(sim: Sim, x: number, y: number, key: number): boolean {
  const { solid } = sim.world;
  const cell = y * 2 * SUBS + x * 2;
  if (solid[cell] || solid[cell - 1] || solid[cell - SUBS] || solid[cell - SUBS - 1]) return true;
  return [keyOf(x, y, 0), keyOf(x - 1, y, 0), keyOf(x, y, 1), keyOf(x, y - 1, 1)].some(
    k => k !== key && edgeStops(sim, k, Who.Zombie),
  );
}

/** The words for what a wall on this border shuts, or that everybody walks round it. */
function shutBy(sim: Sim, x: number, y: number, rot: number): string {
  const key = keyOf(x, y, rot);
  if (edgeStructure(sim, key)) return '';
  const under = edgeKind(sim.world, key);
  if (under === Edge.None) {
    const held = [isHeld(sim, x, y, key), isHeld(sim, x + 1 - rot, y + rot, key)];
    return held[0] && held[1] ? 'build.shuts.gap' : held[0] || held[1] ? 'build.shuts.half' : 'build.shuts.none';
  }
  if (!OPEN.has(under) && !SHUT.has(under)) return '';
  return WINDOWS.has(under) ? 'build.shuts.window' : 'build.shuts.door';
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

const countOf = (sim: Sim, kind: StructureKind): number =>
  sim.s.structures.reduce((n, st) => n + (st?.kind === kind ? 1 : 0), 0);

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
  /** The hammer is swinging, and so many of the kind stood before. */
  private works = false;
  private stood = 0;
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
    shuts: '',
  };

  start(kind: StructureKind | null): void {
    this.kind = kind;
    this.forced = false;
    this.rot = 0;
    this.wait = 0;
    // The click that chose it in the menu must not build it as well.
    this.held = Btn.Fire;
  }

  /**
   * With the last of the material gone there is nothing left to place, and few want a second bed at once: then the
   * hands are free for something else. What stands in rows stays in the hand for the next hole.
   */
  private isDone(sim: Sim, kind: StructureKind): boolean {
    if (STRUCTURES[kind].single && countOf(sim, kind) > this.stood) return true;
    return !canPay(sim.s, costOf(sim.s, kind));
  }

  /** Takes the buttons it needs out of the frame and sends the order to build. */
  take(sim: Sim, f: InputFrame): void {
    const worked = this.works;
    this.works = sim.s.player.action?.kind === 'build';
    if (this.kind && worked && !this.works && this.isDone(sim, this.kind)) this.start(null);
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
    if (!this.works) this.stood = countOf(sim, this.kind);
    const { player: p } = sim.s;
    // With the hands full a door is all that opens. The words over the head say no more than that either.
    if (p.focus?.kind !== 'door') f.buttons &= ~Btn.Interact;
    if (p.mode === 'dead' || p.vehicle >= 0) {
      this.start(null);
      return;
    }
    if (down & Btn.Fire && !p.action) {
      const { kind, x, y, rot } = this.plan;
      f.cmds.push({ type: 'build', kind, x, y, rot });
    }
  }

  /** What to draw for an aim point given relative to the player. A mouse needs the angle of the camera as well. */
  look(sim: Sim, ax: number, ay: number, camera: number | null, dt: number): Plan | null {
    const { kind, plan } = this;
    if (!kind) return null;
    const { player: p } = sim.s;
    if (camera !== null) {
      // The aim lies as high as the chest. A wall is pointed at in its middle, everything else on the ground.
      const down = (CHEST - (STRUCTURES[kind].place === 'edge' ? MIDDLE : 0)) / TILT;
      this.point(sim, kind, p.x + ax - Math.sin(camera) * down, p.y + ay - Math.cos(camera) * down);
    } else {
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
      plan.shuts = STRUCTURES[kind].place === 'edge' ? shutBy(sim, plan.x, plan.y, plan.rot & 1) : '';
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
    this.onto(key);
  }

  private onto(key: number): void {
    const i = key % TILES;
    this.plan.x = i % MAP;
    this.plan.y = Math.floor(i / MAP);
    this.plan.rot = key < TILES ? 0 : 1;
  }

  /** The place under the pointer. A hole right beside it draws the wall to itself, unless it was turned by hand. */
  private point(sim: Sim, kind: StructureKind, px: number, py: number): void {
    this.snap(kind, px, py);
    if (this.forced || STRUCTURES[kind].place !== 'edge') return;
    const away = (key: number): number => {
      const [cx, cy] = edgeCentre(key);
      return Math.sqrt((cx - px) ** 2 + (cy - py) ** 2);
    };
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    let least = away(keyOf(this.plan.x, this.plan.y, this.plan.rot));
    let best = -1;
    for (let y = ty - 1; y <= ty + 2; y++)
      for (let x = tx - 1; x <= tx + 2; x++)
        for (const rot of [0, 1]) {
          if (!inMap(x, y)) continue;
          const key = keyOf(x, y, rot);
          const open = isOpen(sim, key);
          if (!open && !SHUT.has(edgeKind(sim.world, key))) continue;
          const seems = away(key) - (open ? PULL.open : PULL.shut);
          if (seems >= least || !isPlace(canBuild(sim, kind, x, y, rot))) continue;
          least = seems;
          best = key;
        }
    if (best >= 0) this.onto(best);
  }

  /** The hole, or the weaker wall, in front of the player on which this wall may go; -1 for none. */
  private hole(sim: Sim, kind: StructureKind, ux: number, uy: number): number {
    const { player: p } = sim.s;
    const { plan } = this;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    let best = -1;
    let least: number = HOLE.far;
    for (let y = ty - HOLE.tiles; y <= ty + HOLE.tiles; y++)
      for (let x = tx - HOLE.tiles; x <= tx + HOLE.tiles; x++)
        for (const rot of [0, 1]) {
          if (!inMap(x, y) || (this.forced && rot !== (this.rot & 1))) continue;
          const key = keyOf(x, y, rot);
          const open = isOpen(sim, key);
          if (!open && !SHUT.has(edgeKind(sim.world, key))) continue;
          const [cx, cy] = edgeCentre(key);
          const d = Math.sqrt((cx - p.x) ** 2 + (cy - p.y) ** 2);
          // Whoever stands in the gap himself hears that somebody is in the way, and steps back.
          const straight = d < HOLE.near ? 1 : ((cx - p.x) * ux + (cy - p.y) * uy) / d;
          const same = plan.x === x && plan.y === y && plan.rot === rot;
          const aside = HOLE.aside * (1 - straight) * Math.min(1, d / HOLE.arm);
          const seems = d + aside + (open ? 0 : HOLE.shut) - (same ? HOLE.stay : 0);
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
