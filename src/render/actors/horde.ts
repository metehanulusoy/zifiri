import { ZOMBIE_KINDS } from '../../data/zombies.ts';
import { inReach } from '../../sim/combat.ts';
import type { Sim } from '../../sim/sim.ts';
import { MAX_ZOMBIES, ZFlag, ZState } from '../../sim/state.ts';
import { sees } from '../../world/cast.ts';
import type { Camera } from '../camera.ts';
import { ALIVE, FLAG, rimmed } from '../color.ts';
import { NEAR } from '../hud/edges.ts';
import { Shade, type Behind } from './behind.ts';
import type { Cast } from './cast.ts';
import { Act, OLD, Tint, VIEWS, type Dead } from './dead.ts';

const TAU = Math.PI * 2;
/** Pixels of way per picture of the shuffle. */
const PACE = 4.6;
const SHEPHERD = ZOMBIE_KINDS.indexOf('shepherd');
const CRAWLER = ZOMBIE_KINDS.indexOf('crawler');
/** Seconds a killed body still stands before it lies. */
const FALL = 0.09;
/** Hunters this close get a pale border when they stand in the dark: danger must be seen in time. */
const RIM = 0x8c9bd6;
const RIM_NEAR = 96;
/** The border of those whom the next blow would strike: so far reaches what is in the hand. */
const RIM_REACH = 0xf4ead0;
/** Seven tiles: whoever is on his feet as close as this matters, even if he has noticed nothing yet. */
const CLOSE = 112;

/** Draws the dead, awake or for good. */
export class Horde {
  private readonly dead: Dead;
  /** How well each one can be made out in the rooms, 0 to 1: walls hide them. */
  private readonly plain = new Float32Array(MAX_ZOMBIES).fill(1);
  /** Whom the figure of the player has in sight, whatever the picture shows of it. */
  private readonly seen = new Uint8Array(MAX_ZOMBIES);
  private turn = 0;
  /** Zombies in the picture right now. */
  shown = 0;
  /** So many bodies may turn white at once when they are hit: a blast must not light up the whole screen. */
  flashes = 5;

  constructor(dead: Dead) {
    this.dead = dead;
  }

  /** Another game begins; what has been baked stays. */
  forget(): void {
    this.plain.fill(1);
  }

  /** Posture of one zombie. */
  private act(sim: Sim, i: number, time: number): number {
    const { zombies: z } = sim.s;
    const fl = z.flags[i];
    const state = z.state[i];
    const step = Math.floor(z.walked[i] / PACE + (i & 3)) & 3;
    if (state === ZState.Sleep) return (fl & ZFlag.Lying) !== 0 ? (i & 1 ? Act.Back : Act.Face) : Act.Stand;
    if ((fl & ZFlag.Charging) !== 0) return Act.Reach + (Math.floor(time * 14 + i) & 3);
    if ((fl & ZFlag.Preparing) !== 0) return Act.Special;
    if (state === ZState.Stun) return Act.Stand;
    if (state === ZState.Attack) return z.t[i] < 0.33 ? Act.Wind : z.t[i] < 0.55 ? Act.Hit : Act.Reach;
    const speed = z.vx[i] * z.vx[i] + z.vy[i] * z.vy[i];
    if (speed < 9) return state === ZState.Chase ? Act.Reach : Act.Stand;
    return (state === ZState.Chase || (fl & ZFlag.Wave) !== 0 ? Act.Reach : Act.Shuffle) + step;
  }

  /** Can the player make out who is in the same house? Asked for a few of them per frame. */
  private look(sim: Sim, i: number, inside: number, house: number, dt: number): boolean {
    const { zombies: z, player: p } = sim.s;
    const same = inside !== 0 && house === inside;
    if (((i + this.turn) & 3) === 0) {
      const clear = sees(sim.world, p.x, p.y, z.x[i], z.y[i]);
      this.seen[i] = clear ? 1 : 0;
      if (same) this.plain[i] = Math.min(1, Math.max(0, this.plain[i] + (clear ? 24 : -8) * dt));
    }
    if (!same) this.plain[i] = 1;
    return this.plain[i] > 0.4;
  }

  /**
   * What the player knows of one whom a roof or a wall may hide from the picture, -1 for nothing. Whoever is after him
   * is known as far as the rim of the picture tells of those outside of it. Who sleeps in a closed house is a secret.
   */
  private known(sim: Sim, i: number, far: number, inside: number, house: number): number {
    const { zombies: z } = sim.s;
    const state = z.state[i];
    const seen = this.seen[i] === 1;
    if (state === ZState.Sleep) return seen && (house === 0 || house === inside) ? Shade.Sleeps : -1;
    const hunts = state === ZState.Chase || state === ZState.Attack;
    const seeks = state === ZState.Investigate;
    if (far > CLOSE && !seen && (far > NEAR || z.prey[i] !== 0 || !(hunts || seeks))) return -1;
    return hunts ? Shade.Hunts : seeks ? Shade.Seeks : Shade.Roams;
  }

  /** `behind` takes those whom something may hide; without it there is no player from whom it could be hidden. */
  draw(
    sim: Sim,
    cast: Cast,
    cam: Camera,
    alpha: number,
    time: number,
    dt: number,
    inside: number,
    behind: Behind | null = null,
  ): void {
    const { zombies: z, player: p } = sim.s;
    const { dead } = this;
    this.turn++;
    this.shown = 0;
    let white = this.flashes;
    const near = behind ? inReach(sim) : [];
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const x = z.px[i] + (z.x[i] - z.px[i]) * alpha;
      const y = z.py[i] + (z.y[i] - z.py[i]) * alpha;
      if (!cam.sees(x, y)) continue;
      const house = cast.indoors(x, y);
      const plain = this.look(sim, i, inside, house, dt);
      const shade = behind ? this.known(sim, i, Math.hypot(x - p.x, y - p.y), inside, house) : -1;
      if (!plain && shade < 0) continue;
      const figure = (z.flags[i] & ZFlag.Old) !== 0 ? OLD : z.kind[i];
      const act = this.act(sim, i, time);
      const tint = z.flash[i] > 0 && white-- > 0 ? Tint.Flash : z.burn[i] > 0 ? Tint.Burn : Tint.None;
      const lift = (z.flags[i] & ZFlag.Climbing) !== 0 ? 8 : 0;
      let pal = dead.palette(figure, act, z.look[i], tint);
      const after = z.state[i] === ZState.Chase || z.state[i] === ZState.Attack;
      const reach = near.length > 0 && near.includes(i);
      if (reach) pal = rimmed(pal, RIM_REACH);
      else if (after && (z.flags[i] & ZFlag.Dark) !== 0 && Math.abs(x - p.x) + Math.abs(y - p.y) < RIM_NEAR * 1.3)
        pal = rimmed(pal, RIM);
      const sprite = dead.sprite(figure, act, z.angle[i] + cam.angle);
      const tone = tint === Tint.Flash ? Shade.Struck : reach ? Shade.Reach : shade;
      if (shade >= 0) behind?.add(sprite, pal, x, y, lift, tone, !plain);
      if (!plain) continue;
      cast.add(sprite, pal, x, y, lift, ALIVE);
      this.shown++;
    }
  }

  /** Those that will not get up again. They lie the way they fell, and their eyes are out: in the dark, eyes are alive. */
  bodies(sim: Sim, cast: Cast, cam: Camera, inside: number): void {
    const { dead } = this;
    const { player: p } = sim.s;
    let white = this.flashes;
    for (const b of sim.s.bodies) {
      if (!cam.sees(b.x, b.y)) continue;
      const house = cast.indoors(b.x, b.y);
      if (house !== 0 && house === inside && !sees(sim.world, p.x, p.y, b.x, b.y)) continue;
      const act =
        b.t < FALL && b.kind !== CRAWLER ? Act.Special : b.kind === SHEPHERD || b.look & 1 ? Act.Back : Act.Face;
      cast.add(
        dead.sprite(b.kind, act, b.angle + cam.angle),
        dead.palette(b.kind, act, b.look, b.t >= FALL ? Tint.Out : white-- > 0 ? Tint.Flash : Tint.None),
        b.x,
        b.y,
        0,
        FLAG.SHADE,
      );
    }
  }

  /** Bakes the common postures ahead of time. Returns true when there is nothing left to do. */
  warm(budgetMs: number): boolean {
    const until = performance.now() + budgetMs;
    while (this.next < COMMON.length * VIEWS) {
      const [figure, act] = COMMON[Math.floor(this.next / VIEWS)];
      this.dead.sprite(figure, act, ((this.next % VIEWS) / VIEWS) * TAU);
      this.next++;
      if (performance.now() > until) return false;
    }
    return true;
  }
  private next = 0;
  get warmth(): number {
    return this.next / (COMMON.length * VIEWS);
  }
}

/** Walkers and runners first: they fill the screen on the first nights. */
const COMMON: [number, number][] = [];
for (let act = 0; act < 13; act++) COMMON.push([0, act]);
for (let act = 0; act < 13; act++) COMMON.push([1, act]);
for (const kind of [2, 5, 6]) for (let act = 0; act < 4; act++) COMMON.push([kind, act]);
