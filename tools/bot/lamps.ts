import type { Rng } from '../../src/core/rng.ts';
import { TICKS } from '../../src/data/game.ts';
import { Btn, type InputFrame } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { LAG, type Level, type LightHabit } from './skill.ts';

/** A wave closer to the bed than this keeps the lamps burning. */
const NEAR = 330;

/** The hand on the master switch: burns the lamps while a wave is there, always, or never. */
export class Lamps {
  private readonly sim: Sim;
  private readonly level: Level;
  private readonly habit: LightHabit;
  private readonly rng: Rng;
  private wanted: boolean;
  private warned = 0;
  private lampsAt = -1;
  private danger = 0;

  constructor(sim: Sim, level: Level, habit: LightHabit, rng: Rng) {
    this.sim = sim;
    this.level = level;
    this.habit = habit;
    this.rng = rng;
    this.wanted = habit === 'on';
  }

  /** `near`: something worth pointing the torch in the hand at. */
  work(f: InputFrame, near: boolean): void {
    const { habit } = this;
    if (habit === 'off' || habit === 'torch') return;
    const { structures, player: p, tick } = this.sim.s;
    if (habit === 'timed') this.watch();
    if (tick % 20 === 0) {
      const lit = structures.some(st => st?.kind === 'projector' && st.on);
      if (lit !== this.wanted) f.cmds.push({ type: 'master' });
    }
    if (tick % 30 === 0 && near !== p.light.on && p.light.charge > 0) f.buttons |= Btn.Light;
  }

  /**
   * Lamps on at the horn of a wave and whenever it is close, off when the yard is empty. An old hand does not trust
   * the horn and waits for the first shapes.
   */
  private watch(): void {
    const { night, zombies: z, base, tick } = this.sim.s;
    const soon = (): number => tick + Math.round(this.rng.range(...LAG[this.level]) * TICKS);
    if (night.warned > this.warned) {
      this.warned = night.warned;
      if (this.level !== 'expert') this.lampsAt = soon();
    }
    if (tick % 15 !== 0) return;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Wave) === 0) continue;
      if ((z.x[i] - base.x) ** 2 + (z.y[i] - base.y) ** 2 < NEAR * NEAR) this.danger = tick;
    }
    if (!this.wanted && this.danger === tick && this.lampsAt < 0) this.lampsAt = soon();
    if (this.lampsAt >= 0 && tick >= this.lampsAt) {
      this.wanted = true;
      this.danger = Math.max(this.danger, tick + 9 * TICKS);
      this.lampsAt = -1;
    } else if (this.wanted && tick - this.danger > 4 * TICKS) this.wanted = false;
  }
}
