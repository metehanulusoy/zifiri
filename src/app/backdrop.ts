import { Rng } from '../core/rng.ts';
import { DAY } from '../data/game.ts';
import { STRUCTURES, type StructureKind } from '../data/structures.ts';
import type { ZombieKind } from '../data/zombies.ts';
import { createState, openSim } from '../sim/create.ts';
import { linkStructure } from '../sim/gridmap.ts';
import { hearthOf, mindOf } from '../sim/people/mind.ts';
import type { Sim } from '../sim/sim.ts';
import { spawnZombie } from '../sim/spawn.ts';
import { ZState, type Person, type Structure } from '../sim/state.ts';
import { TILE } from '../world/grid.ts';
import { targetStreet } from '../world/street.ts';

/** The middle of the yard, which the dead walk around, in tiles. */
const VIEW = { x: 141, y: 137 } as const;
/** What the picture is about: the fire in front of the station and its sign. */
const LOOK = { x: 133.1, y: 134.2 } as const;
const CROWD: readonly ZombieKind[] = ['walker', 'walker', 'walker', 'walker', 'runner', 'armored', 'spitter'];
/** The dead circle around the yard, outside the wire: from and to, in pixels from its middle. */
const RING = { from: 205, to: 330 } as const;

/**
 * The living picture behind the title: the fire station at night, rain, a fire, two lamps, and eyes in the
 * dark. No rules run here. The figures only walk their rounds, so it can never go wrong or end.
 */
export class Backdrop {
  readonly sim: Sim;
  private readonly rng = new Rng(11, 'title');
  private time = 0;

  constructor() {
    const s = createState({ seed: 5, mode: 'story', difficulty: 'normal', day: 4 });
    this.sim = openSim(s, targetStreet(), [], true);
    s.t = DAY.dawn + DAY.day + DAY.dusk + Math.round(DAY.night * 0.4);
    s.sky.now = s.sky.next = 'rain';
    s.base.x = 131 * TILE;
    s.base.y = 126 * TILE;
    // The player is not here yet.
    s.player.x = s.player.px = 8 * TILE;
    s.player.y = s.player.py = 8 * TILE;
    this.furnish();
    this.people();
    for (let i = 0; i < 70; i++) this.wanderer(i);
  }

  private put(kind: StructureKind, x: number, y: number, rot = 0, angle = 0): void {
    const { structures } = this.sim.s;
    const st: Structure = {
      id: structures.length,
      kind,
      x,
      y,
      rot,
      hp: STRUCTURES[kind].hp,
      on: true,
      powered: true,
      angle,
      // A floodlight keeps here how far it has warmed up, everything else what it still has to burn.
      fuel: kind === 'projector' ? 1 : 1e6,
      level: 1,
      uses: 8,
      t: 0,
      store: null,
    };
    structures.push(st);
    linkStructure(this.sim, st, true);
  }

  private furnish(): void {
    for (let y = 129; y < 134; y++) this.put('barricade', 144, y, 1);
    for (let y = 134; y < 139; y++) this.put('steelWall', 144, y, 1);
    for (let x = 137; x < 144; x++) this.put(x > 139 ? 'steelWall' : 'barricade', x, 139);
    for (let x = 131; x < 134; x++) this.put('barricade', x, 139);
    for (let y = 129; y < 141; y++) this.put('barbed', 146, y, 1);
    for (let x = 134; x < 146; x++) this.put('barbed', x, 141);
    this.put('projector', 142, 134, 0, -0.05);
    this.put('projector', 133, 137, 0, 1.4);
    this.put('generator', 128, 134);
    this.put('campfire', 135, 134);
    this.put('rainCatcher', 127, 131);
  }

  private people(): void {
    const add = (role: Person['role'], x: number, y: number, angle: number, doing: 'sit' | 'guard'): void => {
      const p: Person = {
        id: this.sim.s.people.length,
        role,
        who: 0,
        x: x * TILE,
        y: y * TILE,
        px: x * TILE,
        py: y * TILE,
        angle,
        hp: 100,
        state: 'base',
        job: doing === 'guard' ? 'guard' : 'rest',
        region: 0,
        morale: 60,
        hurt: false,
        bite: 0,
        biteDay: 0,
        cool: 0,
        hunger: 0,
        tx: 0,
        ty: 0,
      };
      this.sim.s.people.push(p);
      mindOf(hearthOf(this.sim), p).doing = doing;
    };
    add('doctor', 133.5, 134.4, 0.1, 'sit');
    add('cook', 135.2, 132.4, 1.6, 'sit');
    add('mechanic', 134.6, 137.9, 1.35, 'guard');
    add('marksman', 142.9, 131.6, 0.05, 'guard');
  }

  /** Every one of them has a place on the ring and shuffles around it, now and then towards the light. */
  private wanderer(i: number): void {
    const { rng } = this;
    const a = (i / 70) * Math.PI * 2;
    const r = rng.range(RING.from, RING.to);
    const x = VIEW.x * TILE + Math.cos(a) * r * 1.25;
    const y = VIEW.y * TILE + Math.sin(a) * r;
    // The town lies behind the station; the dead come over the roads and the meadow in front of it.
    if (this.taken(x, y)) return;
    const z = spawnZombie(this.sim, x, y, CROWD[rng.int(CROWD.length)], ZState.Wander);
    if (z >= 0) this.sim.s.zombies.angle[z] = rng.range(-3, 3);
  }

  private taken(x: number, y: number): boolean {
    const { world, s } = this.sim;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (world.building[ty * 256 + tx] !== 0) return true;
    // Nobody inside the wire.
    if (tx >= 124 && tx <= 147 && ty >= 119 && ty <= 142) return true;
    return world.solid[ty * 2 * 512 + tx * 2] !== 0 || s.structures.some(q => q && q.x === tx && q.y === ty);
  }

  /** Moves the figures by one frame and says where the camera looks. */
  frame(dt: number, calm: boolean): { x: number; y: number } {
    this.time += dt;
    const { s } = this.sim;
    const { zombies: z } = s;
    s.tick++;
    for (let i = 0; i < z.n; i++) {
      z.px[i] = z.x[i];
      z.py[i] = z.y[i];
      const speed = 9 + (z.look[i] & 7);
      const a = z.angle[i];
      const x = z.x[i] + Math.cos(a) * speed * dt;
      const y = z.y[i] + Math.sin(a) * speed * dt;
      if (this.taken(x + Math.cos(a) * 14, y + Math.sin(a) * 14)) z.angle[i] = a + dt * 1.5;
      else {
        z.x[i] = x;
        z.y[i] = y;
        z.vx[i] = Math.cos(a) * speed;
        z.vy[i] = Math.sin(a) * speed;
        z.walked[i] += speed * dt;
      }
      // They drift towards the fire, and turn away where the light begins.
      const dx = VIEW.x * TILE - x;
      const dy = VIEW.y * TILE - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const goal = Math.atan2(dy, dx) + (d < RING.from ? Math.PI : d < RING.to ? Math.PI / 2 : 0);
      let turn = goal - z.angle[i];
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      z.angle[i] += turn * dt * 0.35 + (this.rng.float() - 0.5) * dt * 2;
    }
    const k = calm ? 0 : this.time;
    return { x: LOOK.x * TILE + Math.sin(k * 0.05) * 22, y: LOOK.y * TILE + Math.sin(k * 0.037 + 1) * 14 };
  }
}
