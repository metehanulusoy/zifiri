import { BAG } from '../../src/data/items.ts';
import { WEAPONS, type WeaponId } from '../../src/data/weapons.ts';
import { countIn } from '../../src/sim/bag.ts';
import type { Sim } from '../../src/sim/sim.ts';

const isBlade = (id?: string): boolean => WEAPONS[id as WeaponId]?.type === 'melee';

/** What the bot carries. */
export class Pockets {
  private readonly sim: Sim;

  constructor(sim: Sim) {
    this.sim = sim;
  }

  /** The quick slot of a thing, -1 without one. */
  slotOf(id: string): number {
    return this.sim.s.player.slots
      .slice(0, BAG.hot)
      .findIndex(q => (id === 'blade' ? isBlade(q?.id) : q?.id === id));
  }

  private loads(gun: string, ammo: string): number {
    const { slots } = this.sim.s.player;
    const i = this.slotOf(gun);
    return i < 0 ? 0 : countIn(slots, ammo as never) + (slots[i]!.mag ?? 0);
  }

  shells(): number {
    return this.loads('shotgun', 'shells');
  }

  rounds(): number {
    return this.loads('pistol', 'ammo9');
  }

  shotsLeft(): number {
    return this.rounds() + this.shells();
  }
}
