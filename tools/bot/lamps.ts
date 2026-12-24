import type { Rng } from '../../src/core/rng.ts';
import { TICKS } from '../../src/data/game.ts';
import { yardIsEmpty } from '../../src/sim/glare.ts';
import { Btn, type InputFrame } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { LAG, type Level, type LightHabit } from './skill.ts';

/** The hand on the master switch: burns the lamps while a wave is there, always, or never. */
export class Lamps {
  private readonly sim: Sim;
  private readonly level: Level;
  private readonly habit: LightHabit;
  private readonly rng: Rng;
  private wanted: boolean;
  private empty = true;
  private turnAt = 0;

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

  /** Lamps on at the horn of a wave, off when the yard is empty: as fast as this player is. */
  private watch(): void {
    const { s } = this.sim;
    if (s.tick % 10 !== 0) return;
    const empty = yardIsEmpty(s);
    if (empty !== this.empty) {
      this.empty = empty;
      this.turnAt = s.tick + Math.round((this.rng.range(...LAG[this.level]) + (empty ? 1 : 0)) * TICKS);
    }
    if (s.tick >= this.turnAt) this.wanted = !this.empty;
  }
}
