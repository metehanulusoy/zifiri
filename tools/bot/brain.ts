import { Rng } from '../../src/core/rng.ts';
import { TICKS } from '../../src/data/game.ts';
import { BAG } from '../../src/data/items.ts';
import { WAVES } from '../../src/data/nights.ts';
import { WEAPONS, type WeaponId } from '../../src/data/weapons.ts';
import { LIGHT_RULE, ZOMBIE_KINDS, type ZombieKind } from '../../src/data/zombies.ts';
import { countIn } from '../../src/sim/bag.ts';
import { magSize } from '../../src/sim/guns.ts';
import { Btn, idleInput, type InputFrame } from '../../src/sim/input.ts';
import { lampLight } from '../../src/sim/light.ts';
import { strikes } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { sees } from '../../src/world/cast.ts';
import { EDGE_BULLET, MAP, TILE, type Building } from '../../src/world/grid.ts';
import { forMe, forThem, NEVER, SPAN, type Steps } from './ground.ts';
import { Harm } from './harm.ts';
import { Lamps } from './lamps.ts';
import { GRADE, type Level, type LightHabit } from './skill.ts';

const HITS = { lit: 0.72, dim: 0.58, dark: 0.42 } as const;
const REACT = [0.2, 0.6] as const;
/** Aimed shots per second of an average player. */
const PACE = { pistol: 3, shotgun: 1 } as const;
const GUN_RANGE = { pistol: 165, shotgun: 72 } as const;

const isBlade = (id?: string): boolean => WEAPONS[id as WeaponId]?.type === 'melee';

/** Steps of half a tile that count as being at arm's length. */
const CLOSE = 9;
/** So many steps longer must the way of the horde be before a place outside is better than one in the house. */
const YARD = 14;

/** Worth shooting first when it comes near. */
const URGENT: Partial<Record<ZombieKind, number>> = {
  spitter: 70,
  screamer: 60,
  boomer: 50,
  shade: 20,
  runner: 25,
};

/**
 * Plays one night as a person would: stays behind the walls, strikes and shoots over them, runs when they are inside,
 * bandages itself when it is quiet and works the lights in its own way.
 */
export class Bot {
  private readonly sim: Sim;
  private readonly rng: Rng;
  private readonly grade: number;
  private readonly lamps: Lamps;
  private readonly house: Building;
  private readonly mine: Steps = forMe();
  private readonly open: Steps = forThem();
  private readonly theirs: Steps = forThem();
  private prey = -1;
  private readyAt = 0;
  private shotAt = 0;
  private goal = -1;
  private flee = false;
  /** Zombies that could be here in a few steps without breaking anything. */
  private loose = 0;
  private crowd: { x: number; y: number; until: number } | null = null;
  /** Those that could spit at a place, apart from the one that is being shot at. */
  private readonly spitters: [number, number][] = [];
  private readonly harm = new Harm();

  constructor(sim: Sim, level: Level, habit: LightHabit, seed: number) {
    this.sim = sim;
    this.rng = new Rng(seed, 'bot');
    this.grade = GRADE[level];
    this.lamps = new Lamps(sim, level, habit, this.rng);
    const { base } = sim.s;
    const id = sim.world.building[Math.floor(base.y / TILE) * MAP + Math.floor(base.x / TILE)];
    this.house = sim.world.buildings.find(b => b.id === id)!;
  }

  think(): InputFrame {
    const f = idleInput();
    const { s } = this.sim;
    const { player: p } = s;
    if (p.mode === 'dead') return f;
    this.lamps.work(f, this.prey >= 0 && this.far(this.prey) < 190);
    this.harm.look(this.sim, this.grade);
    if (s.tick % 12 === 0) this.survey();
    this.walk(f);
    this.fight(f);
    this.mend(f);
    return f;
  }

  private kind(i: number): ZombieKind {
    return ZOMBIE_KINDS[this.sim.s.zombies.kind[i]];
  }

  private far(i: number): number {
    const { player: p, zombies: z } = this.sim.s;
    return Math.sqrt((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2);
  }

  /** Looks around six times a second: who can get here, whom to fight and where to stand. */
  private survey(): void {
    const { sim, mine, open, theirs } = this;
    const { player: p, zombies: z } = sim.s;
    for (const m of [mine, open, theirs]) m.look(sim, p.x, p.y);
    const here = mine.near(p.x, p.y);
    open.spread(sim, [here]);
    const sources: number[] = [];
    this.spitters.length = 0;
    this.loose = 0;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const d = this.far(i);
      if (d > 460) continue;
      const at = open.near(z.x[i], z.y[i]);
      sources.push(at);
      const steps = at < 0 ? NEVER : open.at[at];
      // A giant is kept at a distance by anybody who has met one.
      if (this.kind(i) === 'giant' || this.kind(i) === 'shepherd') this.loose += steps <= CLOSE + 7 ? 4 : 0;
      else if (steps <= CLOSE) this.loose++;
      if (this.kind(i) === 'spitter' && d < 190 && i !== this.prey) this.spitters.push([z.x[i], z.y[i]]);
      // Far away only those are worth a bullet that are coming here.
      if (d > ((z.flags[i] & ZFlag.Wave) !== 0 ? 230 : 110)) continue;
      const v =
        d - (steps <= CLOSE ? 90 : 0) - (d < 170 ? (URGENT[this.kind(i)] ?? 0) : 0) - (i === this.prey ? 22 : 0);
      if (v >= score) continue;
      const clear = sees(sim.world, p.x, p.y, z.x[i], z.y[i], EDGE_BULLET);
      if (!clear && steps > CLOSE + 2) {
        if (v + 120 < score) {
          score = v + 120;
          best = i;
        }
        continue;
      }
      score = v;
      best = i;
    }
    theirs.spread(sim, sources);
    mine.spread(sim, [here], theirs.at);
    if (best !== this.prey) {
      this.prey = best;
      this.readyAt = sim.s.tick + Math.round((this.rng.range(...REACT) / this.grade) * TICKS);
    }
    const bold = this.shells() > 0 ? 4 : 3;
    this.flee = this.loose >= bold || (this.loose > 0 && p.hp < 40);
    this.goal = this.flee ? this.refuge() : this.post();
    // Nowhere better to go: then with the back to the wall.
    if (this.flee && (this.goal < 0 || this.mine.at[this.goal] < 3)) {
      this.flee = false;
      this.goal = this.post();
    }
  }

  /** The tile that the horde reaches last. Under a roof if there is any choice: the dark yard is theirs. */
  private refuge(): number {
    const { mine, theirs } = this;
    let best = -1;
    let score = -Infinity;
    for (let i = 0; i < SPAN * SPAN; i++) {
      const m = mine.at[i];
      if (m > 46) continue;
      const t = theirs.at[i];
      if (t <= m * 0.6 || this.harm.at(...mine.centre(i), 9)) continue;
      const v = Math.min(t, 42) - m * 0.35 - (this.inside(...mine.centre(i)) ? 0 : YARD);
      if (v > score) {
        score = v;
        best = i;
      }
    }
    return best;
  }

  /** A safe tile from which the prey can be hit. */
  private post(): number {
    const { sim, mine, theirs, prey } = this;
    if (prey < 0) return this.home();
    const { zombies: z } = sim.s;
    const x = z.x[prey];
    const y = z.y[prey];
    const want = this.shotsLeft() > 0 ? 62 : 24;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < SPAN * SPAN; i++) {
      const m = mine.at[i];
      if (m > 30 || (theirs.at[i] < CLOSE && this.loose === 0)) continue;
      const [cx, cy] = mine.centre(i);
      if (!this.inside(cx, cy)) continue;
      const d = Math.sqrt((cx - x) ** 2 + (cy - y) ** 2);
      let v = Math.abs(d - want) / 16 + m * 0.1;
      if (v >= score || this.harm.at(cx, cy, 9)) continue;
      for (const [sx, sy] of this.spitters) if (sees(sim.world, cx, cy, sx, sy, EDGE_BULLET)) v += 8;
      if (v >= score) continue;
      if (!sees(sim.world, cx, cy, x, y, EDGE_BULLET)) v += 40;
      if (v < score) {
        score = v;
        best = i;
      }
    }
    return best;
  }

  /** Nobody leaves the house in the middle of the night to look for a fight. */
  private inside(x: number, y: number): boolean {
    const { x: bx, y: by, w, l } = this.house;
    return x > bx * TILE - 6 && y > by * TILE - 6 && x < (bx + w) * TILE + 6 && y < (by + l) * TILE + 6;
  }

  /** The tile nearest to the bed that can be walked to. */
  private home(): number {
    const { base } = this.sim.s;
    const { mine } = this;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < SPAN * SPAN; i++) {
      if (mine.at[i] === NEVER) continue;
      const [x, y] = mine.centre(i);
      const d = (x - base.x) ** 2 + (y - base.y) ** 2;
      if (d >= score) continue;
      score = d;
      best = i;
    }
    return best;
  }

  private walk(f: InputFrame): void {
    const { sim, mine, goal, prey } = this;
    const { player: p, zombies: z, tick } = sim.s;
    if (this.dodge(f)) return;
    if (!this.flee && prey >= 0) {
      const d = this.far(prey);
      // Out of its arms, but near enough to strike.
      if (d < 60 && (this.loose > 0 || strikes(sim, p.x, p.y, z.x[prey], z.y[prey])) && this.blunt()) {
        const s = d < 17 ? -1 : d > 23 ? 1 : 0;
        const mx = ((z.x[prey] - p.x) / Math.max(1, d)) * s;
        const my = ((z.y[prey] - p.y) / Math.max(1, d)) * s;
        // Whoever defends a gap stands behind it and lets them come.
        if (s === 1 && !this.inside(p.x + mx * 12, p.y + my * 12)) return;
        f.mx = mx;
        f.my = my;
        return;
      }
    }
    if (goal < 0 || mine.at[goal] === NEVER || this.harm.at(...mine.centre(goal), 6)) return;
    this.stepTo(f, goal);
    if (f.mx === 0 && f.my === 0) return;
    if (this.flee && p.stamina > 15) f.buttons |= Btn.Run;
    if (this.flee && this.loose > 0 && p.stamina > 60 && tick % 50 === 0 && prey >= 0 && this.far(prey) < 20)
      f.buttons |= Btn.Roll;
  }

  /** Steps aside when acid is about to land here, and out of a puddle. */
  private dodge(f: InputFrame): boolean {
    const { mine } = this;
    const { player: p } = this.sim.s;
    if (!this.harm.any || !this.harm.at(p.x, p.y, 2)) return false;
    let best = -1;
    let least = 20;
    for (let i = 0; i < SPAN * SPAN; i++) {
      if (mine.at[i] >= least || this.harm.at(...mine.centre(i), 7)) continue;
      least = mine.at[i];
      best = i;
    }
    if (best < 0) return false;
    this.stepTo(f, best);
    return true;
  }

  /** One step on the way to a cell. */
  private stepTo(f: InputFrame, goal: number): void {
    const { player: p } = this.sim.s;
    const [x, y] = this.mine.centre(this.mine.toward(goal));
    const d = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
    if (d < 3) return;
    f.mx = (x - p.x) / d;
    f.my = (y - p.y) / d;
  }

  private slotOf(id: string): number {
    return this.sim.s.player.slots
      .slice(0, BAG.hot)
      .findIndex(q => (id === 'blade' ? isBlade(q?.id) : q?.id === id));
  }

  private shells(): number {
    const { slots } = this.sim.s.player;
    const i = this.slotOf('shotgun');
    return i < 0 ? 0 : countIn(slots, 'shells') + (slots[i]!.mag ?? 0);
  }

  private rounds(): number {
    const { slots } = this.sim.s.player;
    const i = this.slotOf('pistol');
    return i < 0 ? 0 : countIn(slots, 'ammo9') + (slots[i]!.mag ?? 0);
  }

  private shotsLeft(): number {
    return this.rounds() + this.shells();
  }

  /** Is a blow the better answer to the prey? */
  private blunt(): boolean {
    const { prey, loose } = this;
    const { player: p } = this.sim.s;
    if (this.shotsLeft() === 0) return true;
    const k = this.kind(prey);
    const small = k === 'walker' || k === 'crawler' || k === 'runner' || k === 'screamer';
    return small && loose <= 2 && p.stamina > 14 && this.far(prey) < 34;
  }

  private choose(): 'blade' | 'pistol' | 'shotgun' {
    const { sim, prey } = this;
    const { player: p, zombies: z } = sim.s;
    const d = this.far(prey);
    if (this.blunt() && (this.loose > 0 || strikes(sim, p.x, p.y, z.x[prey], z.y[prey]))) return 'blade';
    const shells = this.shells();
    if (shells > 0 && d < GUN_RANGE.shotgun) {
      let crowd = 0;
      for (let i = 0; i < z.n && crowd < 4; i++)
        if (z.alive[i] === 1 && (z.x[i] - z.x[prey]) ** 2 + (z.y[i] - z.y[prey]) ** 2 < 24 ** 2) crowd++;
      if (crowd >= 3 || this.kind(prey) === 'giant' || this.rounds() === 0) return 'shotgun';
    }
    return this.rounds() > 0 ? 'pistol' : shells > 0 ? 'shotgun' : 'blade';
  }

  /** A bottle for the thickest crowd, as long as nothing of one's own stands in it. */
  private lob(f: InputFrame): boolean {
    const { player: p, zombies: z, structures, tick } = this.sim.s;
    const slot = this.slotOf('molotov');
    if (slot < 0) {
      this.crowd = null;
      return false;
    }
    if (!this.crowd && tick % 30 === 0) {
      let most = 6;
      for (let i = 0; i < z.n; i++) {
        if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Wave) === 0) continue;
        const d = this.far(i);
        if (d < 66 || d > 165) continue;
        let n = 0;
        for (let k = 0; k < z.n; k++)
          if (z.alive[k] === 1 && (z.x[k] - z.x[i]) ** 2 + (z.y[k] - z.y[i]) ** 2 < 34 ** 2) n++;
        if (n <= most) continue;
        if (
          structures.some(st => st && (st.x * TILE + 8 - z.x[i]) ** 2 + (st.y * TILE + 8 - z.y[i]) ** 2 < 50 ** 2)
        )
          continue;
        most = n;
        this.crowd = { x: z.x[i], y: z.y[i], until: tick + 40 };
      }
    }
    if (!this.crowd) return false;
    if (tick > this.crowd.until) {
      this.crowd = null;
      return false;
    }
    f.ax = this.crowd.x - p.x;
    f.ay = this.crowd.y - p.y;
    if (p.hot !== slot) {
      if (tick % 6 === 0) f.cmds.push({ type: 'slot', i: slot });
      return true;
    }
    if (p.cool > 0 || p.action) return true;
    f.buttons |= Btn.Fire;
    this.crowd = null;
    return true;
  }

  private fight(f: InputFrame): void {
    const { sim, prey, rng } = this;
    const { player: p, zombies: z, tick } = sim.s;
    if (prey < 0 || z.alive[prey] === 0) {
      f.ax = Math.cos(p.angle) * 100;
      f.ay = Math.sin(p.angle) * 100;
      this.reload(f);
      return;
    }
    if (this.lob(f)) return;
    const dx = z.x[prey] - p.x;
    const dy = z.y[prey] - p.y;
    const d = this.far(prey);
    f.ax = dx;
    f.ay = dy;
    if (p.action) return;
    const arm = this.choose();
    const slot = this.slotOf(arm);
    if (slot >= 0 && slot !== p.hot) {
      if (tick % 6 === 0) f.cmds.push({ type: 'slot', i: slot });
      return;
    }
    if (tick < this.readyAt) return;
    if (arm === 'blade') {
      if (d < 31 && p.cool <= 0) f.buttons |= tick % 2 === 0 ? Btn.Fire : 0;
      else if (this.loose >= 3 && d < 24 && tick % 40 === 0) f.buttons |= Btn.Alt;
      return;
    }
    const light = lampLight(sim, z.x[prey], z.y[prey]);
    const range = GUN_RANGE[arm] * (light < LIGHT_RULE.dark ? 0.6 : 1);
    if (d > range || p.reload > 0 || tick < this.shotAt) return;
    if (!sees(sim.world, p.x, p.y, z.x[prey], z.y[prey], EDGE_BULLET)) return;
    this.shotAt = tick + Math.round(TICKS / (PACE[arm] * this.grade));
    const sure = Math.min(
      0.96,
      (light >= LIGHT_RULE.bright ? HITS.lit : light >= LIGHT_RULE.dark ? HITS.dim : HITS.dark) * this.grade,
    );
    if (!rng.chance(sure)) {
      const off = (rng.chance(0.5) ? 1 : -1) * (9 / d + 0.07) * rng.range(1, 1.8);
      f.ax = dx * Math.cos(off) - dy * Math.sin(off);
      f.ay = dx * Math.sin(off) + dy * Math.cos(off);
    }
    f.buttons |= Btn.Fire;
  }

  private reload(f: InputFrame): void {
    const { player: p, tick } = this.sim.s;
    if (tick % 30 !== 0 || p.reload > 0 || p.action) return;
    for (const id of ['pistol', 'shotgun'] as const) {
      const i = this.slotOf(id);
      const gun = i < 0 ? null : p.slots[i];
      const spare = countIn(p.slots, id === 'pistol' ? 'ammo9' : 'shells');
      if (!gun || spare === 0 || (gun.mag ?? 0) >= magSize(gun) * 0.7) continue;
      if (p.hot !== i) f.cmds.push({ type: 'slot', i });
      else f.buttons |= Btn.Reload;
      return;
    }
  }

  private mend(f: InputFrame): void {
    const { player: p, tick } = this.sim.s;
    if (tick % 30 !== 0 || p.action || this.loose > 0 || (p.hp > 62 && p.bleed <= 0)) return;
    if (this.prey >= 0 && this.far(this.prey) < 30) return;
    // The last one is for a wound that bleeds, unless nothing has been learnt yet.
    if (p.bleed <= 0 && p.hp > 30 && this.grade >= 1 && countIn(p.slots, 'bandage') === 1) return;
    const i = p.slots.findIndex(q => q?.id === 'bandage');
    if (i >= 0) f.cmds.push({ type: 'use', i });
  }

  /** Seconds a whole night lasts at most, for the caller. */
  static readonly longest = WAVES.first + WAVES.normal.gap * 5 + 60;
}
