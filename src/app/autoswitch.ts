import { AUTO_SWITCH } from '../data/player.ts';
import { TICKS } from '../data/game.ts';
import { canSwitch } from '../sim/economy/devices.ts';
import { hasPower } from '../sim/economy/places.ts';
import { yardIsEmpty } from '../sim/glare.ts';
import type { Command } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';

/**
 * Works the master switch for whoever does not want to: lamps on a moment after the horn of a wave, off when the
 * yard is empty again. It presses the same key as the player, only later than a good one would. A hand on the
 * switch overrules it until the yard changes the next time.
 */
export class AutoSwitch {
  private empty = true;
  /** When it will press, -1 for not at all. */
  private at = -1;

  /** Forgets everything, for another game. */
  reset(): void {
    this.empty = true;
    this.at = -1;
  }

  /** Once per step. Returns the key press, if one is due. */
  work(sim: Sim): Command | null {
    const { s } = sim;
    if (s.tick % 15 !== 0) return null;
    const empty = yardIsEmpty(s);
    if (empty !== this.empty) {
      this.empty = empty;
      this.at = s.tick + (empty ? AUTO_SWITCH.off : AUTO_SWITCH.on) * TICKS;
    }
    // A blown fuse or a cold generator holds it up: the lamps get what the yard asks for as soon as there is current.
    if (this.at < 0 || s.tick < this.at || s.base.fuse || !hasPower(s)) return null;
    this.at = -1;
    const lit = s.base.street || s.structures.some(st => st?.kind === 'projector' && st.on);
    // Too far from the generator, or somebody was faster: then it stays as it is.
    return lit === empty && canSwitch(s, null) ? { type: 'master' } : null;
  }
}
