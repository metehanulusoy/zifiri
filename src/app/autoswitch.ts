import { AUTO_SWITCH } from '../data/player.ts';
import { TICKS } from '../data/game.ts';
import { canSwitch } from '../sim/economy/devices.ts';
import type { Command } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import { ZFlag } from '../sim/state.ts';

/**
 * Works the master switch for whoever does not want to: lamps on a moment after the horn of a wave and whenever one
 * is close, off when the yard has been empty for a while. It presses the same key as the player, only later than a
 * good one would. A hand on the switch overrules it until the next horn.
 */
export class AutoSwitch {
  private warned = -1;
  private lampsAt = -1;
  private danger = 0;
  /** What it wants the lamps to be; null while the player has taken over. */
  private wanted: boolean | null = null;

  /** Forgets everything, for another game. */
  reset(): void {
    this.warned = this.lampsAt = -1;
    this.danger = 0;
    this.wanted = null;
  }

  /** Once per step. Returns the key press, if one is due. */
  work(sim: Sim): Command | null {
    const { night, structures, base, tick } = sim.s;
    if (night.warned === this.warned && tick % 15 !== 0) return null;
    const lamps = structures.filter(st => st?.kind === 'projector');
    const lit = lamps.some(st => st?.on) || base.street;
    if (night.warned !== this.warned) {
      // A new night starts counting from zero.
      const horn = night.warned > Math.max(0, this.warned);
      this.warned = night.warned;
      if (!horn) return null;
      this.wanted = lit;
      if (!lit) this.lampsAt = tick + AUTO_SWITCH.on * TICKS;
      this.danger = tick + AUTO_SWITCH.wait * TICKS;
    }
    if (this.wanted === null) return null;
    if (this.wanted !== lit && this.lampsAt < 0) {
      this.wanted = null;
      return null;
    }
    if (this.close(sim)) this.danger = Math.max(this.danger, tick);
    if (!lit && this.danger === tick && this.lampsAt < 0) this.lampsAt = tick + AUTO_SWITCH.on * TICKS;
    if (this.lampsAt >= 0 && tick >= this.lampsAt) {
      this.lampsAt = -1;
      return lit ? null : this.press(sim, true);
    }
    return lit && tick - this.danger > AUTO_SWITCH.off * TICKS ? this.press(sim, false) : null;
  }

  private press(sim: Sim, on: boolean): Command | null {
    // Too far from the generator: then it stays as it is.
    if (!canSwitch(sim.s, null)) return null;
    this.wanted = on;
    return { type: 'master' };
  }

  private close(sim: Sim): boolean {
    const { zombies: z, base } = sim.s;
    for (let i = 0; i < z.n; i++)
      if (
        z.alive[i] === 1 &&
        (z.flags[i] & ZFlag.Wave) !== 0 &&
        (z.x[i] - base.x) ** 2 + (z.y[i] - base.y) ** 2 < AUTO_SWITCH.near ** 2
      )
        return true;
    return false;
  }
}
