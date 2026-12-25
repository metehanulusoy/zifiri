import type { ItemId } from '../../data/items.ts';
import type { ContainerKind } from '../../data/loot-def.ts';
import { findProp } from '../rooms.ts';
import { propDef } from './site.ts';
import { beforeProp, type Marks } from './marks.ts';

interface Gift {
  /** Name of the building, see Site.named. */
  at: string;
  in: readonly ContainerKind[];
  items: readonly (readonly [ItemId, number])[];
  /** First edition of the town that has it. */
  since?: number;
}

/** What is always there to be found, whatever the seed rolls for everything else. */
const GIFTS: readonly Gift[] = [
  {
    at: 'grocery',
    in: ['counter', 'desk'],
    items: [
      ['pistol', 1],
      ['ammo9', 24],
    ],
  },
  { at: 'pharmacy', in: ['medicine', 'counter'], items: [['antibiotic', 1]] },
  { at: 'school', in: ['medicine', 'desk'], items: [['antibiotic', 1]] },
  { at: 'hospital', in: ['medicine', 'hospitalCart'], items: [['antibiotic', 1]] },
  { at: 'hospital', in: ['hospitalCart', 'medicine'], items: [['antibiotic', 1]] },
  { at: 'hospital', in: ['labCabinet', 'locker', 'medicine'], items: [['antibiotic', 1]] },
  {
    at: 'hunting',
    in: ['hunting', 'counter'],
    items: [
      ['shotgun', 1],
      ['shells', 8],
    ],
  },
  {
    at: 'sawmill',
    in: ['toolbox', 'machine'],
    items: [
      ['nailgun', 1],
      ['nails', 40],
    ],
  },
  {
    at: 'barracks',
    in: ['weaponRack', 'locker'],
    items: [
      ['smg', 1],
      ['ammo9', 30],
    ],
  },
  { at: 'mess', in: ['locker', 'weaponRack'], items: [['vest', 1]] },
  { at: 'barracks', in: ['locker', 'crate', 'cupboard'], items: [['bag36', 1]] },
  {
    at: 'towerHut',
    in: ['locker', 'toolbox', 'machine', 'desk'],
    items: [
      ['sniper', 1],
      ['rifle', 10],
    ],
  },
  { at: 'school', in: ['locker', 'backpack'], items: [['bag28', 1]] },
  { at: 'station', in: ['locker', 'cupboard', 'toolbox'], items: [['axe', 1]] },
  { at: 'station', in: ['toolbox', 'cupboard', 'locker', 'crate'], items: [['flare', 1]] },
  { at: 'teaFactory', in: ['toolbox', 'locker', 'machine'], items: [['machete', 1]] },
  { at: 'teaFactory', in: ['labCabinet'], items: [['chem', 6]], since: 2 },
  { at: 'repair', in: ['toolbox', 'machine'], items: [['carBattery', 1]] },
  { at: 'depot', in: ['shelfGoods', 'crate'], items: [['carBattery', 1]] },
  { at: 'smith', in: ['machine', 'toolbox'], items: [['tyre', 1]] },
  { at: 'filling', in: ['toolbox', 'shelfGoods', 'counter'], items: [['tyre', 1]] },
];

/** Puts each fixed find into a cupboard that can be reached, never two into the same one. */
export function hideGifts(m: Marks): void {
  const { w, named } = m.s;
  for (const g of GIFTS) {
    const b = named.get(g.at);
    if (!b || w.plan < (g.since ?? 1)) continue;
    const free = (k: number): boolean => !w.gifts.has(k) && beforeProp(m, w.props[k]) >= 0;
    let k = g.in.flatMap(kind => findProp(w, b.id, kind)).find(free);
    // The furnisher had no room for it: any other thing with a lid will do.
    k ??= w.props.findIndex((p, i) => p.building === b.id && propDef(p.kind).loot !== undefined && free(i));
    if (k < 0) continue;
    w.gifts.set(
      k,
      g.items.map(([id, n]) => ({ id, n })),
    );
  }
}
