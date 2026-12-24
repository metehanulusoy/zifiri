import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import type { Plan } from '../render/ghost.ts';
import { owned } from '../sim/bag.ts';
import { canBuild, costOf } from '../sim/build.ts';
import { Btn, type InputFrame } from '../sim/input.ts';
import { canBeLit } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { TILE } from '../world/grid.ts';

/** Without a mouse the structure stands this far in front of the player. */
const ARM = 34;
/** Checking a place is cheap, but not free. */
const CHECK_EVERY = 0.1;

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
    if (!this.kind) {
      this.held = 0;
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
    const d = Math.sqrt(ax * ax + ay * ay) || 1;
    const k = exact ? 1 : ARM / d;
    this.snap(kind, (p.x + ax * k) / TILE, (p.y + ay * k) / TILE);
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

  private snap(kind: StructureKind, x: number, y: number): void {
    const { plan } = this;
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
