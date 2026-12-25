import { sealState } from '../sim/create.ts';
import { regionAt } from '../sim/population.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import { claim, isMine } from './claim.ts';
import type { SaveStore } from './contracts.ts';
import { SPARE } from './saves.ts';
import { clearSuspend, writeSuspend } from './suspend.ts';

/** The running game is put aside this often, in case the page goes away. */
const ASIDE_EVERY = 10;

const isSingle = (s: GameState): boolean => s.oneLife || s.mode === 'daily';

/** With a single life the last blow ends the game, not the black screen two seconds later. */
const isOver = ({ s }: Sim): boolean => s.over !== '' || (s.player.mode === 'dead' && isSingle(s));

/** Nobody is saved while falling: that moment leads nowhere. */
const isLasting = ({ s }: Sim): boolean => s.over === '' && s.player.mode !== 'dead';

const placeOf = (sim: Sim): string => regionAt(sim, sim.s.player.x, sim.s.player.y) ?? '';

/** Knows which slot the running game belongs to, and writes it down there when it is time. */
export class Keeper {
  slot = 0;
  private aside = 0;
  private closed = false;
  /** Null for a look into another day: any number of those may stand side by side. */
  private mark: string | null = null;
  private readonly saves: SaveStore;

  constructor(saves: SaveStore) {
    this.saves = saves;
  }

  open(sim: Sim, slot: number): void {
    this.slot = slot;
    this.aside = 0;
    this.closed = sim.s.over !== '';
    this.mark = slot === SPARE ? null : claim(slot);
  }

  /** True once the game was opened in another tab. From then on nothing is written down here any more. */
  get lost(): boolean {
    return !this.closed && this.mark !== null && !isMine(this.slot, this.mark);
  }

  /** A save the player can see. False when there was something to save and it did not work. */
  async save(sim: Sim, picture: () => string): Promise<boolean> {
    if (!isLasting(sim)) return true;
    if (this.lost) return false;
    try {
      return this.saves.available && (await this.saves.write(this.slot, sealState(sim), picture(), placeOf(sim)));
    } catch {
      return false;
    }
  }

  /** Keeps the game as it is this moment, beside the real saves. */
  putAside(sim: Sim | null): void {
    this.aside = 0;
    if (sim && isLasting(sim) && !this.lost) writeSuspend(this.slot, sealState(sim), placeOf(sim));
  }

  /** Once per frame. A game that is over leaves nothing behind that would lead back into it. */
  watch(sim: Sim, dt: number): void {
    this.aside += dt;
    if (this.aside > ASIDE_EVERY) this.putAside(sim);
    if (this.closed || !isOver(sim)) return;
    this.closed = true;
    clearSuspend(this.slot);
    if (isSingle(sim.s)) void this.saves.remove(this.slot);
  }
}
